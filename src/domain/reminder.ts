import { NOTIFICATION_COPY } from '@/constants/copy'

/**
 * 每日提醒的纯规则：时间解析、通知内容与下一次触发时间。
 * 不依赖任何通知插件，便于单测与 Web 降级复用。
 */

export const REMINDER_NOTIFICATION_ID = 1001

/** 通知文案统一来自 copy.ts：可以搞怪，但不催命 */
export const REMINDER_TITLE = NOTIFICATION_COPY.title
export const REMINDER_BODY = NOTIFICATION_COPY.body

export interface ReminderTime {
  hour: number
  minute: number
}

export interface DailyReminderPlan extends ReminderTime {
  id: number
  title: string
  body: string
}

export function parseReminderTime(value: string): ReminderTime | null {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  if (!match) return null

  const hour = Number(match[1])
  const minute = Number(match[2])
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return null
  if (!Number.isInteger(minute) || minute < 0 || minute > 59) return null

  return { hour, minute }
}

export function buildDailyReminderPlan(time: string): DailyReminderPlan | null {
  const parsed = parseReminderTime(time)
  if (!parsed) return null

  return {
    id: REMINDER_NOTIFICATION_ID,
    title: REMINDER_TITLE,
    body: REMINDER_BODY,
    hour: parsed.hour,
    minute: parsed.minute,
  }
}

/** 下一次提醒时间；今天已过则顺延到明天（仅用于展示与测试） */
export function nextReminderAt(time: string, now: Date): Date | null {
  const parsed = parseReminderTime(time)
  if (!parsed) return null

  const next = new Date(now)
  next.setHours(parsed.hour, parsed.minute, 0, 0)
  if (next.getTime() <= now.getTime()) next.setDate(next.getDate() + 1)
  return next
}
