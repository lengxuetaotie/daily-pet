import Dexie, { type EntityTable } from 'dexie'

export const DATABASE_NAME = 'daily-habit'

/** 事件类型使用命名空间式字符串，便于后续扩展 */
export type EventType =
  'checkin.settled' | 'feeding.performed' | 'shop.food_redeemed' | 'habit.stage_up'

export interface StoredEvent {
  id: number
  type: EventType
  /** 本地日期 YYYY-MM-DD，用于按天聚合与每日上限判断 */
  localDate: string
  /** 事件发生时间戳（毫秒） */
  occurredAt: number
  payload: Record<string, unknown>
  /** 写入时间戳（毫秒） */
  createdAt: number
}

export class HabitDatabase extends Dexie {
  events!: EntityTable<StoredEvent, 'id'>

  constructor(name: string = DATABASE_NAME) {
    super(name)

    this.version(1).stores({
      events: '++id, type, localDate, occurredAt, [type+localDate]',
    })
  }
}

/** 应用内共享的数据库实例 */
export const db = new HabitDatabase()
