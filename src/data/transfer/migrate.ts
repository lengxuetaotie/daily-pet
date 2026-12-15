import { SCHEMA_VERSION } from '@/domain/settings'

import type { SnapshotEnvelope } from './serialize'

/**
 * schemaVersion 升级链入口。
 * 当前只有 v1；后续新增版本时在此按 v1→v2→… 单步升级，保证老文件始终可进新版本。
 */
export function migrateEnvelope(envelope: SnapshotEnvelope): SnapshotEnvelope {
  if (envelope.schemaVersion > SCHEMA_VERSION) {
    throw new Error(`不支持的文件版本：v${envelope.schemaVersion}`)
  }
  return envelope
}
