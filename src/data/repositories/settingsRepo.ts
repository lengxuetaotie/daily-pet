import type { Settings } from '@/domain/types'

import { db, type AppDatabase } from '../db'
import { createSnapshotRepository } from './snapshotRepo'

export interface SettingsRepository {
  get(): Promise<Settings | null>
  save(settings: Settings): Promise<void>
}

/** 设置单独成仓储，方便后续接提醒调度时只依赖这一层 */
export function createSettingsRepository(database: AppDatabase): SettingsRepository {
  const snapshot = createSnapshotRepository(database)

  return {
    get: () => snapshot.getSettings(),
    save: (settings) => snapshot.saveSettings(settings),
  }
}

export const settingsRepo = createSettingsRepository(db)
