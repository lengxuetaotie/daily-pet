import { describe, expect, it } from 'vitest'

import { ECONOMY, calcDailyCheckinPoints } from '@/domain/economy'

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

  it('经济常量与定稿值一致', () => {
    expect(ECONOMY.checkinBase).toBe(15)
    expect(ECONOMY.allHabitsBonus).toBe(10)
    expect(ECONOMY.streak7Bonus).toBe(10)
    expect(ECONOMY.checkinDailyCap).toBe(35)
    expect(ECONOMY.feedDailyLimit).toBe(3)
    expect(ECONOMY.stageDays).toEqual([3, 10, 30, 100])
    expect(ECONOMY.stageIntimacy).toEqual([90, 300, 900, 2900])
  })
})
