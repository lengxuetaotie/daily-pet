import { createDefaultSettings, normalizeSettings } from '@/domain/settings'
import type { AppEvent, Habit, ISODateTime, PetState, Settings } from '@/domain/types'

import type { AppDatabase, BackupRecord } from '../db'
import { db } from '../db'
import { buildEnvelope, type SnapshotEnvelope } from '../transfer/serialize'
import { createEventRepository } from './eventRepo'
import { createMetaRepository } from './metaRepo'
import { createSnapshotRepository } from './snapshotRepo'

export interface AppSnapshot {
  pet: PetState | null
  habits: Habit[]
  settings: Settings
  events: AppEvent[]
  maxStageReached: number
}

export interface AppData {
  pet: PetState
  habits: Habit[]
  settings: Settings
  events: AppEvent[]
}

export interface AppRepository {
  load(): Promise<AppSnapshot>
  savePet(pet: PetState): Promise<void>
  saveHabits(habits: Habit[]): Promise<void>
  saveSettings(settings: Settings): Promise<void>
  appendEvent(event: AppEvent): Promise<AppEvent>
  setMaxStageReached(stageCount: number): Promise<void>
  getMeta<T>(key: string): Promise<T | null>
  setMeta(key: string, value: unknown): Promise<void>
  exportEnvelope(input: { deviceId: string; exportedAt: ISODateTime }): Promise<SnapshotEnvelope>
  /** 覆盖导入：事务内先备份当前数据，再整体替换，失败不留半成品 */
  replaceAll(data: AppData, backupAt: ISODateTime): Promise<void>
  listBackups(): Promise<BackupRecord[]>
}

export function createAppRepository(database: AppDatabase): AppRepository {
  const events = createEventRepository(database)
  const snapshot = createSnapshotRepository(database)
  const meta = createMetaRepository(database)

  async function load(): Promise<AppSnapshot> {
    const [pet, habits, settings, allEvents, maxStageReached] = await Promise.all([
      snapshot.getPet(),
      snapshot.getHabits(),
      snapshot.getSettings(),
      events.listAll(),
      meta.getMaxStageReached(),
    ])

    return {
      pet,
      habits,
      settings: normalizeSettings(settings ?? createDefaultSettings()),
      events: allEvents,
      maxStageReached,
    }
  }

  return {
    load,

    savePet: (pet) => snapshot.savePet(pet),
    saveHabits: (habits) => snapshot.saveHabits(habits),
    saveSettings: (settings) => snapshot.saveSettings(settings),
    appendEvent: (event) => events.append(event),
    setMaxStageReached: (stageCount) => meta.setMaxStageReached(stageCount),
    getMeta: (key) => meta.get(key),
    setMeta: (key, value) => meta.set(key, value),

    async exportEnvelope({ deviceId, exportedAt }) {
      const current = await load()
      if (!current.pet) throw new Error('宠物尚未初始化，暂时无法导出')

      return buildEnvelope({
        pet: current.pet,
        habits: current.habits,
        events: current.events,
        settings: current.settings,
        meta: { maxStageReached: current.maxStageReached },
        deviceId,
        exportedAt,
      })
    },

    async replaceAll(data, backupAt) {
      await database.transaction(
        'rw',
        [database.events, database.snapshot, database.backups, database.meta],
        async () => {
          const current = await load()
          await snapshot.addBackup(
            {
              pet: current.pet,
              habits: current.habits,
              settings: current.settings,
              events: current.events,
            },
            backupAt,
          )

          await database.events.clear()
          if (data.events.length > 0) await database.events.bulkAdd(data.events)

          await database.snapshot.bulkPut([
            { key: 'pet', value: data.pet },
            { key: 'habits', value: data.habits },
            { key: 'settings', value: data.settings },
          ])
        },
      )
    },

    async listBackups() {
      return snapshot.listBackups()
    },
  }
}

export const appRepo = createAppRepository(db)
