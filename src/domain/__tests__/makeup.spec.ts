import { describe, expect, it } from 'vitest'

import {
  countMakeupCards,
  countMakeupInMonth,
  listMissedDates,
  planMakeupCardGrant,
  settleMakeup,
  type MakeupConfig,
} from '@/domain/makeup'

import { makeCardGrant, makeCheckin, makeMakeup } from './fixtures'

const config: MakeupConfig = {
  monthlyLimit: 2,
  pointsCost: 40,
  maxBackfillDays: 30,
  cardMilestoneDays: 7,
  cardsPerMilestone: 1,
}

describe('countMakeupInMonth / countMakeupCards', () => {
  const events = [
    makeCardGrant('g1', '2026-12-01', 2),
    makeMakeup('m1', '2026-12-05', 0, 'card'),
    makeMakeup('m2', '2026-11-20', 40, 'points'),
    makeMakeup('m3', '2026-12-06'),
  ]

  it('按被补日期归属月份统计', () => {
    expect(countMakeupInMonth(events, '2026-12')).toBe(2)
    expect(countMakeupInMonth(events, '2026-11')).toBe(1)
  })

  it('补签卡 = 发放 - 卡片补签，旧数据缺省按积分补签处理', () => {
    expect(countMakeupCards(events)).toEqual({ granted: 2, used: 1, available: 1 })
  })
})

describe('planMakeupCardGrant', () => {
  it('每满 7 天真实打卡发 1 张，已发部分不重复', () => {
    expect(planMakeupCardGrant({ manualCheckinDays: 6, granted: 0, config })).toBe(0)
    expect(planMakeupCardGrant({ manualCheckinDays: 7, granted: 0, config })).toBe(1)
    expect(planMakeupCardGrant({ manualCheckinDays: 13, granted: 1, config })).toBe(0)
    expect(planMakeupCardGrant({ manualCheckinDays: 14, granted: 1, config })).toBe(1)
  })

  it('里程碑步长可配置为 0 时关闭卡片发放', () => {
    expect(
      planMakeupCardGrant({
        manualCheckinDays: 99,
        granted: 0,
        config: { ...config, cardMilestoneDays: 0 },
      }),
    ).toBe(0)
  })
})

describe('listMissedDates', () => {
  it('只统计最早记录之后、昨天之前的漏卡日期，最近的排在前面', () => {
    const events = [
      makeCheckin('c1', '2026-12-10', 'habit-1'),
      makeCheckin('c2', '2026-12-12', 'habit-1'),
      makeMakeup('m1', '2026-12-13', 0, 'card'),
    ]

    expect(
      listMissedDates({ events, today: '2026-12-15', maxBackfillDays: 30 }),
    ).toEqual(['2026-12-14', '2026-12-11'])
  })

  it('不把应用开始使用之前的日子算作漏卡，也遵守回溯窗口', () => {
    const events = [makeCheckin('c1', '2026-12-10', 'habit-1')]

    expect(
      listMissedDates({ events, today: '2026-12-15', maxBackfillDays: 2 }),
    ).toEqual(['2026-12-14', '2026-12-13'])
    expect(listMissedDates({ events: [], today: '2026-12-15', maxBackfillDays: 30 })).toEqual([])
  })
})

describe('settleMakeup', () => {
  const base = {
    today: '2026-12-15',
    habitId: 'habit-1',
    events: [makeCheckin('c1', '2026-12-10', 'habit-1')],
    balance: 100,
    config,
  }

  it('补签卡优先：消耗卡片不扣积分', () => {
    const result = settleMakeup({
      ...base,
      date: '2026-12-14',
      payment: 'card',
      events: [...base.events, makeCardGrant('g1', '2026-12-11', 2)],
    })

    expect(result).toEqual({
      ok: true,
      settlement: {
        date: '2026-12-14',
        habitId: 'habit-1',
        payment: 'card',
        cost: 0,
        cardsLeft: 1,
      },
    })
  })

  it('积分补签扣配置的价格', () => {
    const result = settleMakeup({ ...base, date: '2026-12-14', payment: 'points' })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settlement.cost).toBe(config.pointsCost)
  })

  it('拒绝今天 / 未来、过于久远与已有记录的日期', () => {
    expect(settleMakeup({ ...base, date: '2026-12-15', payment: 'points' })).toEqual({
      ok: false,
      reason: 'not_past',
    })
    expect(settleMakeup({ ...base, date: '2026-12-16', payment: 'points' })).toEqual({
      ok: false,
      reason: 'not_past',
    })
    expect(
      settleMakeup({ ...base, date: '2026-10-01', payment: 'points' }),
    ).toEqual({ ok: false, reason: 'too_old' })
    expect(settleMakeup({ ...base, date: '2026-12-10', payment: 'points' })).toEqual({
      ok: false,
      reason: 'already_checked',
    })
    expect(
      settleMakeup({
        ...base,
        date: '2026-12-11',
        payment: 'points',
        events: [...base.events, makeMakeup('m1', '2026-12-11')],
      }),
    ).toEqual({ ok: false, reason: 'already_checked' })
  })

  it('每月上限由卡片与积分共用，超出后拒绝', () => {
    const events = [
      ...base.events,
      makeMakeup('m1', '2026-12-11', 0, 'card'),
      makeMakeup('m2', '2026-12-12', 40, 'points'),
    ]

    expect(
      settleMakeup({ ...base, events, date: '2026-12-14', payment: 'points' }),
    ).toEqual({ ok: false, reason: 'monthly_limit_reached' })
  })

  it('卡片用尽或积分不足时分别拒绝，没有习惯也不能补签', () => {
    expect(settleMakeup({ ...base, date: '2026-12-14', payment: 'card' })).toEqual({
      ok: false,
      reason: 'no_cards',
    })
    expect(
      settleMakeup({ ...base, date: '2026-12-14', payment: 'points', balance: 39 }),
    ).toEqual({ ok: false, reason: 'insufficient_points' })
    expect(
      settleMakeup({ ...base, date: '2026-12-14', payment: 'points', habitId: null }),
    ).toEqual({ ok: false, reason: 'no_habit' })
  })
})
