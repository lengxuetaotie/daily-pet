import { toLocalDateKey } from '@/domain/time'

import { db, type EventType, type HabitDatabase, type StoredEvent } from './schema'

export interface AppendEventInput {
  type: EventType
  payload?: Record<string, unknown>
  /** 默认取当前时间 */
  occurredAt?: number
  /** 默认按 occurredAt 的本地日期生成 */
  localDate?: string
}

export interface EventRepository {
  append(input: AppendEventInput): Promise<number>
  listByDate(localDate: string): Promise<StoredEvent[]>
  listRecent(limit?: number): Promise<StoredEvent[]>
  countByTypeAndDate(type: EventType, localDate: string): Promise<number>
  clear(): Promise<void>
}

/** 事件表最小读写封装，便于在测试中注入独立数据库 */
export function createEventRepository(database: HabitDatabase): EventRepository {
  return {
    append(input) {
      const occurredAt = input.occurredAt ?? Date.now()

      return database.events.add({
        type: input.type,
        localDate: input.localDate ?? toLocalDateKey(new Date(occurredAt)),
        occurredAt,
        payload: input.payload ?? {},
        createdAt: Date.now(),
      })
    },

    listByDate(localDate) {
      return database.events.where('localDate').equals(localDate).sortBy('occurredAt')
    },

    listRecent(limit = 20) {
      return database.events.orderBy('occurredAt').reverse().limit(limit).toArray()
    },

    countByTypeAndDate(type, localDate) {
      return database.events.where('[type+localDate]').equals([type, localDate]).count()
    },

    async clear() {
      await database.events.clear()
    },
  }
}

export const eventRepository = createEventRepository(db)
