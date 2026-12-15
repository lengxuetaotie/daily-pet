import type { AppEvent, LocalDate } from '@/domain/types'

import { db, type AppDatabase } from '../db'

export interface EventRepository {
  /** 唯一写入口：事件 append-only，主键冲突会直接失败 */
  append(event: AppEvent): Promise<AppEvent>
  listAll(): Promise<AppEvent[]>
  listByDate(date: LocalDate): Promise<AppEvent[]>
  listByKindAndDate(kind: AppEvent['kind'], date: LocalDate): Promise<AppEvent[]>
  findByHabitAndDate(habitId: string, date: LocalDate): Promise<AppEvent[]>
  countByKindAndDate(kind: AppEvent['kind'], date: LocalDate): Promise<number>
  clear(): Promise<void>
}

/** 事件表最小读写封装，便于在测试中注入独立数据库 */
export function createEventRepository(database: AppDatabase): EventRepository {
  return {
    async append(event) {
      await database.events.add(event)
      return event
    },

    async listAll() {
      const events = await database.events.toArray()
      return events.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    },

    async listByDate(date) {
      const events = await database.events.where('date').equals(date).toArray()
      return events.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    },

    listByKindAndDate(kind, date) {
      return database.events.where('[kind+date]').equals([kind, date]).toArray()
    },

    findByHabitAndDate(habitId, date) {
      return database.events.where('[habitId+date]').equals([habitId, date]).toArray()
    },

    countByKindAndDate(kind, date) {
      return database.events.where('[kind+date]').equals([kind, date]).count()
    },

    async clear() {
      await database.events.clear()
    },
  }
}

export const eventRepo = createEventRepository(db)
