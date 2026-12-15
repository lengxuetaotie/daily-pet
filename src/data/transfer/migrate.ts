import { SCHEMA_VERSION } from '@/domain/settings'

import type { SnapshotEnvelope } from './serialize'

/**
 * schemaVersion 升级链入口。
 * v1 → v2 为纯新增：习惯的 type / target 与 habitProgress 事件都是可选项，
 * v1 文件原样通过校验即可回放（旧习惯按 daily 处理），无需改写数据。
 */
export function migrateEnvelope(envelope: SnapshotEnvelope): SnapshotEnvelope {
  if (envelope.schemaVersion > SCHEMA_VERSION) {
    throw new Error(`不支持的文件版本：v${envelope.schemaVersion}`)
  }
  return envelope
}
