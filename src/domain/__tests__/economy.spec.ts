import { describe, expect, it } from 'vitest'

import { ECONOMY, buildScoreBreakdown, calcDailyCheckinPoints } from '@/domain/economy'

describe('calcDailyCheckinPoints', () => {
  it('当日未完成任何习惯时返回 0', () => {
    expect(calcDailyCheckinPoints(0, 3, 10)).toBe(0)
  })

  it.each([
    [1, 3, 0, 15],
    [1, 3, 6, 15],
    [1, 3, 7, 25],
    [3, 3, 6, 25],
    [3, 3, 7, 35],
  ])('完成 %i / %i 个习惯、连续 %i 天时结算 %i 分', (completed, active, streak, expected) => {
    expect(calcDailyCheckinPoints(completed, active, streak)).toBe(expected)
  })

  it('全勤与连续加成的合计不超过单日上限', () => {
    const points = calcDailyCheckinPoints(3, 3, 30)

    expect(points).toBe(35)
    expect(points).toBeLessThanOrEqual(ECONOMY.checkinDailyCap)
  })

  it('明细逐项标记加成是否生效', () => {
    const breakdown = buildScoreBreakdown(3, 3, 7)

    expect(breakdown.total).toBe(35)
    expect(breakdown.rawTotal).toBe(35)
    expect(breakdown.capApplied).toBe(false)
    expect(breakdown.items).toEqual([
      { key: 'base', points: 15, applied: true },
      { key: 'allHabits', points: 10, applied: true },
      { key: 'streak7', points: 10, applied: true },
    ])
  })

  it('无打卡时所有加成都不生效', () => {
    const breakdown = buildScoreBreakdown(0, 3, 30)

    expect(breakdown.total).toBe(0)
    expect(breakdown.items.every((item) => !item.applied)).toBe(true)
  })

  it('经济常量与定稿值一致', () => {
    expect(ECONOMY.checkinBase).toBe(15)
    expect(ECONOMY.allHabitsBonus).toBe(10)
    expect(ECONOMY.streak7Bonus).toBe(10)
    expect(ECONOMY.checkinDailyCap).toBe(35)
    expect(ECONOMY.feedDailyLimit).toBe(3)
    expect(ECONOMY.stageDays).toEqual([3, 10, 30, 100])
    expect(ECONOMY.stageIntimacy).toEqual([90, 240, 900, 2900])
  })
})
