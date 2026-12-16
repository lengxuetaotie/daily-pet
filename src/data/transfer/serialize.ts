import { toLocalDateKey } from '@/domain/calendar'
import { SCHEMA_VERSION } from '@/domain/settings'
import type {
  AppEvent,
  Companion,
  Habit,
  ISODateTime,
  PetState,
  Settings,
} from '@/domain/types'

import { APP_NAME, APP_VERSION } from '@/constants/app'

export const SNAPSHOT_FORMAT = 'full-snapshot'

/** 只导出原始事实，不导出亲密度 / 阶段 / 余额等聚合值 */
export interface SnapshotData {
  pet: PetState
  /** 伙伴列表 + 切换留痕（事件里的 petSwitch）一起导出，否则换机后档案归零 */
  companions: Companion[]
  habits: Habit[]
  events: AppEvent[]
  settings: Settings
  meta: Record<string, unknown>
}

export interface SnapshotEnvelope {
  app: typeof APP_NAME
  format: typeof SNAPSHOT_FORMAT
  schemaVersion: number
  appVersion: string
  exportedAt: ISODateTime
  deviceId: string
  checksum: string
  data: SnapshotData
}

/** 键排序、无空白的规范化 JSON，保证 checksum 稳定 */
export function canonicalStringify(value: unknown): string {
  return JSON.stringify(sortValue(value))
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue)
  if (value === null || typeof value !== 'object') return value

  const record = value as Record<string, unknown>
  return Object.keys(record)
    .sort()
    .reduce<Record<string, unknown>>((sorted, key) => {
      sorted[key] = sortValue(record[key])
      return sorted
    }, {})
}

function toHex(buffer: ArrayBuffer): string {
  return [...new Uint8Array(buffer)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

export type ChecksumAlgorithm = 'sha256' | 'fnv1a'

function supportsSha256(): boolean {
  return typeof crypto !== 'undefined' && typeof crypto.subtle?.digest === 'function'
}

/** 非安全上下文（手机局域网 http 调试）没有 crypto.subtle，降级为 FNV-1a 64 位 */
function fnv1aChecksum(text: string): string {
  let hash = 0xcbf29ce484222325n
  const prime = 0x100000001b3n
  const mask = 0xffffffffffffffffn

  for (const byte of new TextEncoder().encode(text)) {
    hash ^= BigInt(byte)
    hash = (hash * prime) & mask
  }

  return `fnv1a:${hash.toString(16).padStart(16, '0')}`
}

/** 从校验和前缀识别算法，保证跨环境导出/导入仍可校验 */
export function detectChecksumAlgorithm(checksum: string): ChecksumAlgorithm {
  return checksum.startsWith('sha256:') ? 'sha256' : 'fnv1a'
}

/** sha256(canonicalJSON(data))，用于检测文件被截断或手改 */
export async function computeChecksum(
  data: unknown,
  algorithm: ChecksumAlgorithm = supportsSha256() ? 'sha256' : 'fnv1a',
): Promise<string> {
  const text = canonicalStringify(data)
  if (algorithm === 'fnv1a') return fnv1aChecksum(text)

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return `sha256:${toHex(digest)}`
}

export interface BuildEnvelopeInput {
  pet: PetState
  companions: Companion[]
  habits: Habit[]
  events: AppEvent[]
  settings: Settings
  meta?: Record<string, unknown>
  deviceId: string
  exportedAt?: ISODateTime
}

export async function buildEnvelope(input: BuildEnvelopeInput): Promise<SnapshotEnvelope> {
  const data: SnapshotData = {
    pet: input.pet,
    companions: input.companions,
    habits: input.habits,
    events: input.events,
    settings: input.settings,
    meta: input.meta ?? {},
  }

  return {
    app: APP_NAME,
    format: SNAPSHOT_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    appVersion: APP_VERSION,
    exportedAt: input.exportedAt ?? new Date().toISOString(),
    deviceId: input.deviceId,
    checksum: await computeChecksum(data),
    data,
  }
}

/** pet-checkin-20261215-1010.json：可读、可排序、避免中文文件名编码问题 */
export function snapshotFileName(exportedAt: ISODateTime): string {
  const date = new Date(exportedAt)
  const day = toLocalDateKey(date).replaceAll('-', '')
  const hour = String(date.getHours()).padStart(2, '0')
  const minute = String(date.getMinutes()).padStart(2, '0')
  return `pet-checkin-${day}-${hour}${minute}.json`
}
