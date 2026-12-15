/**
 * 领域数据契约唯一来源。
 * 该文件只包含类型，不依赖任何框架、存储或平台 API。
 */

/** 本地日历日，唯一日期口径：'YYYY-MM-DD' */
export type LocalDate = string

/** 带时区偏移的 ISO 时间：'2026-12-15T09:30:00+08:00' */
export type ISODateTime = string

export interface PetState {
  id: string
  name: string
  createdAt: ISODateTime
  // 无 level / exp 字段：阶段与亲密度均为派生值，避免双写不一致
}

export interface Habit {
  id: string
  name: string
  /** 图标 key，避免存 emoji 造成跨端差异 */
  icon: string
  color: string
  /** 0..2，受上限 3 约束 */
  order: number
  createdAt: ISODateTime
  /** 归档不删除，保护历史统计 */
  archivedAt: ISODateTime | null
}

export type Mood = 'happy' | 'normal' | 'down' | 'sad'

/** 事件：唯一写入单位，append-only，不可修改 */
export type AppEvent =
  | {
      id: string
      kind: 'checkin'
      /** 补签时为目标日，不是操作日 */
      date: LocalDate
      habitId: string
      /** 当日结算的打卡亲密值 */
      intimacy: number
      balance: number
      createdAt: ISODateTime
      source: 'manual' | 'makeup'
    }
  | {
      id: string
      kind: 'feed'
      date: LocalDate
      intimacy: number
      balance: number
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'makeup'
      /** 被补签的日期 */
      date: LocalDate
      habitId: string
      /** 正数，结算时从 balance 扣；intimacy 不增 */
      cost: number
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'star'
      date: LocalDate
      /** 可为负（未来兑换装饰） */
      stars: number
      reason: 'stageUp' | 'streak7' | 'streak30' | 'days100' | 'redeem'
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'appearanceSeen'
      date: LocalDate
      mood: Mood
      createdAt: ISODateTime
    }

export interface Settings {
  reminderEnabled: boolean
  /** 'HH:mm'，单个全局时间 */
  reminderTime: string
  lastReminderScheduledFor?: LocalDate
  petName: string
  theme: 'system' | 'light' | 'dark'
  lastExportAt?: ISODateTime
  lastBackupAt?: ISODateTime
  /** 用于判定跨天 & 通知补发 */
  lastSeenDate?: LocalDate
  schemaVersion: number
}
