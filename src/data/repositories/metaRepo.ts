import { db, type AppDatabase } from '../db'

export const META_KEYS = {
  maxStageReached: 'maxStageReached',
  deviceId: 'deviceId',
  /** 已查看过的成就数量：只做红点已读状态，不是解锁事实来源 */
  achievementSeenCount: 'achievementSeenCount',
  /** 已自动展示过月报的回顾月份：同月不再自动出现，不是月报数据来源 */
  reviewAutoShownMonth: 'reviewAutoShownMonth',
} as const

export interface MetaRepository {
  get<T>(key: string): Promise<T | null>
  set(key: string, value: unknown): Promise<void>
  getMaxStageReached(): Promise<number>
  setMaxStageReached(stageCount: number): Promise<void>
}

/** meta 表：存设备标识、历史最高阶段等少量非业务事实 */
export function createMetaRepository(database: AppDatabase): MetaRepository {
  return {
    async get<T>(key: string) {
      const record = await database.meta.get(key)
      return record ? (record.value as T) : null
    },

    async set(key, value) {
      await database.meta.put({ key, value })
    },

    async getMaxStageReached() {
      const value = await database.meta.get(META_KEYS.maxStageReached)
      return typeof value?.value === 'number' ? value.value : 0
    },

    setMaxStageReached(stageCount) {
      return this.set(META_KEYS.maxStageReached, stageCount)
    },
  }
}

export const metaRepo = createMetaRepository(db)
