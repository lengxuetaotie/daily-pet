import { describe, expect, it } from 'vitest'

import {
  REMINDER_BODY,
  REMINDER_NOTIFICATION_ID,
  REMINDER_TITLE,
  buildDailyReminderPlan,
  nextReminderAt,
  parseReminderTime,
} from '@/domain/reminder'

describe('parseReminderTime', () => {
  it('接受 HH:mm 格式', () => {
    expect(parseReminderTime('00:00')).toEqual({ hour: 0, minute: 0 })
    expect(parseReminderTime('21:05')).toEqual({ hour: 21, minute: 5 })
    expect(parseReminderTime('23:59')).toEqual({ hour: 23, minute: 59 })
  })

  it('拒绝越界与格式不合法的时间', () => {
    expect(parseReminderTime('24:00')).toBeNull()
    expect(parseReminderTime('21:60')).toBeNull()
    expect(parseReminderTime('7:00')).toBeNull()
    expect(parseReminderTime('21:5')).toBeNull()
    expect(parseReminderTime('')).toBeNull()
  })
})

describe('buildDailyReminderPlan', () => {
  it('固定 id 与每天重复所需的时间字段', () => {
    expect(buildDailyReminderPlan('21:30')).toEqual({
      id: REMINDER_NOTIFICATION_ID,
      title: REMINDER_TITLE,
      body: REMINDER_BODY,
      hour: 21,
      minute: 30,
    })
  })

  it('时间不合法时不排期', () => {
    expect(buildDailyReminderPlan('25:00')).toBeNull()
  })

  it('文案轻搞怪，但不催命、不制造负罪感', () => {
    const plan = buildDailyReminderPlan('21:00')
    if (!plan) throw new Error('plan should exist')

    expect(plan.title).toBe('喂——在吗')
    expect(plan.body).toBe('你再不来，我要开始啃桌角了。')
    expect(`${plan.title}${plan.body}`).not.toMatch(
      /必须|失败|懒|欠|惩罚|又忘|坚持不住|没救了|丢人|废物/,
    )
  })
})

describe('nextReminderAt', () => {
  it('当天未到点则返回当天，已过点则顺延到明天', () => {
    const morning = new Date(2026, 11, 15, 8, 0, 0)
    const evening = new Date(2026, 11, 15, 22, 0, 0)

    expect(nextReminderAt('21:00', morning)?.getTime()).toBe(
      new Date(2026, 11, 15, 21, 0, 0).getTime(),
    )
    expect(nextReminderAt('21:00', evening)?.getTime()).toBe(
      new Date(2026, 11, 16, 21, 0, 0).getTime(),
    )
    expect(nextReminderAt('bad', morning)).toBeNull()
  })
})
