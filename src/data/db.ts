import Dexie, { type EntityTable } from 'dexie'

import type { AppEvent, Companion, Habit, ISODateTime, PetState, Settings } from '@/domain/types'

export const DATABASE_NAME = 'pet-habit'

export type SnapshotKey = 'pet' | 'habits' | 'settings' | 'companions'

export interface SnapshotRecord {
  key: SnapshotKey
  value: PetState | Habit[] | Settings | Companion[]
}

export interface BackupRecord {
  seq?: number
  at: ISODateTime
  data: unknown
}

export interface MetaRecord {
  key: string
  value: unknown
}

export class AppDatabase extends Dexie {
  events!: EntityTable<AppEvent, 'id'>
  snapshot!: EntityTable<SnapshotRecord, 'key'>
  backups!: EntityTable<BackupRecord, 'seq'>
  meta!: EntityTable<MetaRecord, 'key'>

  constructor(name: string = DATABASE_NAME) {
    super(name)

    this.version(1).stores({
      // 事件 append-only；索引覆盖按日期、按习惯与组合查询
      events: 'id, kind, date, habitId, [kind+date], [habitId+date]',
      // 少量可变对象（宠物名、习惯列表、设置），单事务整体写入
      snapshot: 'key',
      // 自动备份轮转，保留最近 3 份
      backups: '++seq, at',
      // deviceId、installId、migrationFlags
      meta: 'key',
    })
  }
}

/** 应用内共享的数据库实例 */
export const db = new AppDatabase()
