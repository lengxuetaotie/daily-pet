import type { Companion, Habit, ISODateTime, PetState, Settings } from '@/domain/types'

import { db, type AppDatabase, type BackupRecord, type SnapshotRecord } from '../db'

/** 自动备份保留份数 */
const MAX_BACKUPS = 3

export interface SnapshotRepository {
  getPet(): Promise<PetState | null>
  savePet(pet: PetState): Promise<void>
  getCompanions(): Promise<Companion[]>
  saveCompanions(companions: Companion[]): Promise<void>
  getHabits(): Promise<Habit[]>
  saveHabits(habits: Habit[]): Promise<void>
  getSettings(): Promise<Settings | null>
  saveSettings(settings: Settings): Promise<void>
  addBackup(data: unknown, at: ISODateTime): Promise<void>
  listBackups(): Promise<BackupRecord[]>
  clear(): Promise<void>
}

function readValue<T>(record: SnapshotRecord | undefined): T | null {
  return record ? (record.value as T) : null
}

/** 从 Pinia 传入的对象可能是响应式代理，写入 IndexedDB 前必须转成纯数据 */
function toPlain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/** 可变小对象（宠物 / 习惯 / 设置）的统一读写封装，单事务整体写入 */
export function createSnapshotRepository(database: AppDatabase): SnapshotRepository {
  return {
    async getPet() {
      return readValue<PetState>(await database.snapshot.get('pet'))
    },

    async savePet(pet) {
      await database.snapshot.put({ key: 'pet', value: toPlain(pet) })
    },

    async getCompanions() {
      return readValue<Companion[]>(await database.snapshot.get('companions')) ?? []
    },

    async saveCompanions(companions) {
      await database.snapshot.put({ key: 'companions', value: toPlain(companions) })
    },

    async getHabits() {
      return readValue<Habit[]>(await database.snapshot.get('habits')) ?? []
    },

    async saveHabits(habits) {
      await database.snapshot.put({ key: 'habits', value: toPlain(habits) })
    },

    async getSettings() {
      return readValue<Settings>(await database.snapshot.get('settings'))
    },

    async saveSettings(settings) {
      await database.snapshot.put({ key: 'settings', value: toPlain(settings) })
    },

    async addBackup(data, at) {
      // 数据可能来自 Pinia / Vue ref（响应式 Proxy），结构化克隆前必须转纯数据
      await database.backups.add(toPlain({ at, data }))
      const backups = await database.backups.orderBy('seq').toArray()
      const expired = backups.slice(0, Math.max(0, backups.length - MAX_BACKUPS))
      if (expired.length > 0) {
        await database.backups.bulkDelete(
          expired.map((backup) => backup.seq).filter((seq): seq is number => seq !== undefined),
        )
      }
    },

    listBackups() {
      return database.backups.orderBy('seq').toArray()
    },

    async clear() {
      await database.snapshot.clear()
    },
  }
}

export const snapshotRepo = createSnapshotRepository(db)
