import { projectAppState } from '@/domain/projection'
import type { AppEvent, LocalDate } from '@/domain/types'

import { migrateEnvelope } from './migrate'
import type { SnapshotData, SnapshotEnvelope } from './serialize'
import { validateSnapshotEnvelope, verifyEnvelopeChecksum } from './validate'

export interface ImportPreview {
  petName: string
  /** 伙伴数量：导入预览必须显示，避免用户不知道会覆盖角色数据 */
  companionCount: number
  habitCount: number
  eventCount: number
  checkinDays: number
  intimacy: number
  stageCount: number
  exportedAt: string
  schemaVersion: number
  appVersion: string
}

export interface ImportPlan {
  envelope: SnapshotEnvelope
  data: SnapshotData
  preview: ImportPreview
  warnings: string[]
}

export type ImportPlanResult = { ok: true; plan: ImportPlan } | { ok: false; errors: string[] }

const KNOWN_KINDS = new Set<AppEvent['kind']>([
  'checkin',
  'feed',
  'makeup',
  'star',
  'appearanceSeen',
  'foodPurchase',
  'foodGrant',
  'decorationPurchase',
  'makeupCardGrant',
  'decorationEquip',
  'habitProgress',
  'onboardingComplete',
  'interaction',
  'petSwitch',
])

function keepKnownEvents(events: readonly AppEvent[]): AppEvent[] {
  return events.filter((event) => KNOWN_KINDS.has(event.kind))
}

/**
 * 导入流水线的纯内存阶段：解析 → 结构校验 → 校验和 → 版本迁移 → 影响预览。
 * 只有用户确认后才落库，任何失败都不会产生半成品数据。
 */
export async function prepareImport(raw: string, today: LocalDate): Promise<ImportPlanResult> {
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    return { ok: false, errors: ['文件不是合法的 JSON'] }
  }

  const validation = validateSnapshotEnvelope(parsed)
  if (!validation.ok) return { ok: false, errors: validation.errors }

  const envelope = parsed as SnapshotEnvelope
  const checksumValid = await verifyEnvelopeChecksum(envelope)
  if (!checksumValid) {
    return { ok: false, errors: ['校验和不匹配，文件可能被修改或损坏'] }
  }

  const migrated = migrateEnvelope(envelope)
  const warnings: string[] = []
  const events = keepKnownEvents(migrated.data.events)
  if (events.length !== migrated.data.events.length) {
    warnings.push(`已忽略 ${migrated.data.events.length - events.length} 条未知类型事件`)
  }

  const projection = projectAppState({
    events,
    habits: migrated.data.habits,
    today,
  })

  return {
    ok: true,
    plan: {
      envelope: migrated,
      data: { ...migrated.data, events },
      preview: {
        petName: migrated.data.pet.name,
        companionCount: migrated.data.companions.length,
        habitCount: migrated.data.habits.filter((habit) => habit.archivedAt === null).length,
        eventCount: events.length,
        checkinDays: projection.totalCheckinDays,
        intimacy: projection.intimacy,
        stageCount: projection.reachedStageCount,
        exportedAt: migrated.exportedAt,
        // 展示文件本身的版本（迁移前的版本号），迁移结果写进 data 即可
        schemaVersion: envelope.schemaVersion,
        appVersion: migrated.appVersion,
      },
      warnings,
    },
  }
}
