import { markActiveCompanion } from '@/domain/companions'
import { normalizeRoleId } from '@/domain/petRoles'
import { SCHEMA_VERSION } from '@/domain/settings'
import type { Companion } from '@/domain/types'

import type { SnapshotEnvelope } from './serialize'

/**
 * schemaVersion 升级链入口。
 * v1 → v2 为纯新增：习惯的 type / target 与 habitProgress 事件都是可选项，
 * v2 → v3 新增 onboardingComplete 事件，同样可直接缺省；
 * v3 → v4 新增伙伴列表：旧文件补成「单伙伴 + 主宠」，id / 名字 / 见面日全部沿用 pet，
 * 其余初始伙伴由首启的 ensureCompanions 补发，避免旧备份凭空多出档案。
 * v1 文件原样通过校验即可回放（旧习惯按 daily 处理、旧数据视为未完成引导）。
 */
export function migrateEnvelope(envelope: SnapshotEnvelope): SnapshotEnvelope {
  if (envelope.schemaVersion > SCHEMA_VERSION) {
    throw new Error(`不支持的文件版本：v${envelope.schemaVersion}`)
  }

  const data = envelope.data
  const existing = Array.isArray(data.companions) ? data.companions : []
  const activeRoleId = normalizeRoleId(data.settings?.activeRoleId)

  const companions: Companion[] =
    existing.length > 0
      ? markActiveCompanion(existing, activeRoleId)
      : [
          {
            id: data.pet.id,
            roleId: 'mochi',
            name: data.pet.name,
            metAt: data.pet.createdAt,
            active: true,
          },
        ]

  return {
    ...envelope,
    schemaVersion: SCHEMA_VERSION,
    data: {
      ...data,
      companions,
      settings: { ...data.settings, activeRoleId: companions.find((item) => item.active)?.roleId },
    },
  }
}
