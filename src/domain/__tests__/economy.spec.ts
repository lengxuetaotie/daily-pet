import { describe, expect, it } from 'vitest'

import { ECONOMY, buildScoreBreakdown, calcDailyCheckinPoints } from '@/domain/economy'

describe('calcDailyCheckinPoints', () => {
  it('当日未完成任何习惯时返回 0', () => {
    expect(
      calcDailyCheckinPoints({
        completed: 0,
        dailyRequired: 3,
        dailyCompleted: 0,
        naturalStreak: 10,
      }),
    ).toBe(0)
  })

  it.each([
    [1, 3, 1, 0, 15],
    [1, 3, 1, 6, 15],
    [1, 3, 1, 7, 25],
    [3, 3, 3, 6, 25],
    [3, 3, 3, 7, 35],
  ])(
    '完成 %i 个习惯（每日类 %i / %i）、连续 %i 天时结算 %i 分',
    (completed, dailyRequired, dailyCompleted, streak, expected) => {
      expect(
        calcDailyCheckinPoints({ completed, dailyRequired, dailyCompleted, naturalStreak: streak }),
      ).toBe(expected)
    },
  )

  it('全勤与连续加成的合计不超过单日上限', () => {
    const points = calcDailyCheckinPoints({
      completed: 3,
      dailyRequired: 3,
      dailyCompleted: 3,
      naturalStreak: 30,
    })

    expect(points).toBe(35)
    expect(points).toBeLessThanOrEqual(ECONOMY.checkinDailyCap)
  })

  it('明细逐项标记加成是否生效', () => {
    const breakdown = buildScoreBreakdown({
      completed: 3,
      dailyRequired: 3,
      dailyCompleted: 3,
      naturalStreak: 7,
    })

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
    const breakdown = buildScoreBreakdown({
      completed: 0,
      dailyRequired: 3,
      dailyCompleted: 0,
      naturalStreak: 30,
    })

    expect(breakdown.total).toBe(0)
    expect(breakdown.items.every((item) => !item.applied)).toBe(true)
  })

  it('全勤只按每日类习惯：周目标没做不进分母', () => {
    const breakdown = buildScoreBreakdown({
      // 今日只完成了 1 条每日习惯，另有一条周目标没做
      completed: 1,
      dailyRequired: 1,
      dailyCompleted: 1,
      naturalStreak: 1,
    })

    expect(breakdown.total).toBe(25)
    expect(breakdown.items.find((item) => item.key === 'allHabits')?.applied).toBe(true)
  })

  it('今日没有每日类习惯时全勤不设门槛', () => {
    const breakdown = buildScoreBreakdown({
      completed: 1,
      dailyRequired: 0,
      dailyCompleted: 0,
      naturalStreak: 1,
    })

    expect(breakdown.total).toBe(25)
  })

  it('每日类习惯没做完时全勤不生效', () => {
    const breakdown = buildScoreBreakdown({
      completed: 2,
      dailyRequired: 3,
      dailyCompleted: 2,
      naturalStreak: 1,
    })

    expect(breakdown.total).toBe(15)
    expect(breakdown.items.find((item) => item.key === 'allHabits')?.applied).toBe(false)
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
