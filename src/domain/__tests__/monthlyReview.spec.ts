import { describe, expect, it } from 'vitest'

import type { AchievementView } from '@/domain/achievements'
import {
  MONTHLY_REVIEW_MIN_DAYS,
  buildMonthlyReview,
  listReviewMonths,
  resolveAutoReviewMonth,
  type FullMonthlyReview,
  type LightMonthlyReview,
} from '@/domain/monthlyReview'
import type { Habit } from '@/domain/types'

import {
  makeCheckin,
  makeFoodPurchase,
  makeFeed,
  makeHabit,
  makeMakeup,
  makeStar,
} from './fixtures'

const habit: Habit = {
  ...makeHabit('habit-1'),
  name: '阅读',
  createdAt: '2026-10-01T08:00:00+08:00',
}

function fullReview(review: ReturnType<typeof buildMonthlyReview>): FullMonthlyReview {
  expect(review.kind).toBe('full')
  return review as FullMonthlyReview
}

function lightReview(review: ReturnType<typeof buildMonthlyReview>): LightMonthlyReview {
  expect(review.kind).toBe('light')
  return review as LightMonthlyReview
}

function checkinsOfMonth(monthKey: string, days: number[], startId = 1) {
  return days.map((day, index) =>
    makeCheckin(`c-${startId + index}`, `${monthKey}-${String(day).padStart(2, '0')}`),
  )
}

describe('buildMonthlyReview 取数边界', () => {
  it('当月 0 天只返回轻量卡，类型上不含完成率与中断次数', () => {
    const review = lightReview(
      buildMonthlyReview({ monthKey: '2026-11', events: [], habits: [habit] }),
    )

    expect(review.checkinDays).toBe(0)
    expect(review.label).toBe('2026 年 11 月')
    expect('breaks' in review).toBe(false)
    expect('expectedDays' in review).toBe(false)
    expect('mostImproved' in review).toBe(false)
  })

  it('当月 4 天仍是轻量卡，恰好 5 天才是完整月报', () => {
    const four = buildMonthlyReview({
      monthKey: '2026-11',
      events: checkinsOfMonth('2026-11', [1, 3, 5, 7]),
      habits: [habit],
    })
    expect(four.kind).toBe('light')
    expect(four.checkinDays).toBe(4)

    const five = fullReview(
      buildMonthlyReview({
        monthKey: '2026-11',
        events: checkinsOfMonth('2026-11', [1, 3, 5, 7, 9]),
        habits: [habit],
      }),
    )
    expect(MONTHLY_REVIEW_MIN_DAYS).toBe(5)
    expect(five.checkinDays).toBe(5)
    expect(five.expectedDays).toBe(30)
    expect(five.breaks).toBe(5)
    expect(five.longestStreak).toBe(1)
  })

  it('跨月事件不串月：只统计当月，月初断档记为一次中断', () => {
    const events = [
      ...checkinsOfMonth('2026-10', [30, 31], 100),
      ...checkinsOfMonth('2026-11', [2, 3, 4, 5, 6], 200),
    ]
    const review = fullReview(buildMonthlyReview({ monthKey: '2026-11', events, habits: [habit] }))

    expect(review.checkinDays).toBe(5)
    expect(review.longestStreak).toBe(5)
    expect(review.breaks).toBe(2)
    expect(review.hasPreviousMonth).toBe(true)
  })

  it('补签计入打卡天数与补签次数，但不计入自然连续', () => {
    const events = [
      ...checkinsOfMonth('2026-11', [3, 4, 5], 300),
      makeMakeup('m-1', '2026-11-06', 40),
      makeMakeup('m-2', '2026-11-07', 0, 'card'),
    ]
    const review = fullReview(buildMonthlyReview({ monthKey: '2026-11', events, habits: [habit] }))

    expect(review.checkinDays).toBe(5)
    expect(review.makeupCount).toBe(2)
    expect(review.longestStreak).toBe(3)
    expect(review.endStreak).toBe(0)
    expect(review.pointsSpent).toBe(40)
  })

  it('周目标习惯不进入应打卡天数分母', () => {
    const weekly: Habit = {
      ...makeHabit('habit-2', 1, { type: 'weekly', target: 3 }),
      createdAt: '2026-10-01T08:00:00+08:00',
    }
    const review = fullReview(
      buildMonthlyReview({
        monthKey: '2026-11',
        events: checkinsOfMonth('2026-11', [1, 2, 3, 4, 5]),
        habits: [habit, weekly],
      }),
    )

    expect(review.expectedDays).toBe(30)
  })

  it('喂养、积分、星星与库存支出按当月聚合', () => {
    const events = [
      ...checkinsOfMonth('2026-11', [1, 2, 3, 4, 5]),
      makeFeed('f-1', '2026-11-02', 5, 'snack'),
      makeFeed('f-2', '2026-11-03', 5, 'snack'),
      makeFeed('f-3', '2026-11-04', 10, 'basic'),
      makeFoodPurchase('p-1', '2026-11-02', { unitCost: 10 }),
      makeStar('s-1', '2026-11-05', 5),
    ]
    const review = fullReview(buildMonthlyReview({ monthKey: '2026-11', events, habits: [habit] }))

    expect(review.feedCount).toBe(3)
    expect(review.topFoodId).toBe('snack')
    expect(review.pointsEarned).toBe(75)
    expect(review.pointsSpent).toBe(10)
    expect(review.endBalance).toBe(65)
    expect(review.starsEarned).toBe(5)
    expect(review.endStars).toBe(5)
  })

  it('完成率环比取最大正差，低完成率习惯进入最需要照顾', () => {
    const second: Habit = {
      ...makeHabit('habit-2', 1),
      name: '早起',
      createdAt: '2026-10-01T08:00:00+08:00',
    }
    const events = [
      ...checkinsOfMonth('2026-10', [1, 2, 3, 4, 5], 400),
      ...checkinsOfMonth('2026-11', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 500),
      ...checkinsOfMonth('2026-11', [1], 600).map((event) => ({ ...event, habitId: 'habit-2' })),
    ]
    const review = fullReview(
      buildMonthlyReview({ monthKey: '2026-11', events, habits: [habit, second] }),
    )

    expect(review.mostImproved?.habitId).toBe('habit-1')
    expect(review.mostImprovedDelta).toBeGreaterThan(0)
    expect(review.needsCare?.habitId).toBe('habit-2')
  })

  it('本月解锁成就按 unlockedAt 所属月份筛选', () => {
    const makeAchievement = (id: string, unlockedAt: string | null): AchievementView => ({
      id,
      name: `成就-${id}`,
      category: 'streak',
      rarity: 'rare',
      hidden: false,
      condition: '',
      unlocked: unlockedAt !== null,
      unlockedAt,
      evidence: [],
      progress: { current: 1, target: 1 },
      reward: { kind: 'badge' },
      rewardLabel: '勋章',
    })
    const review = fullReview(
      buildMonthlyReview({
        monthKey: '2026-11',
        events: checkinsOfMonth('2026-11', [1, 2, 3, 4, 5]),
        habits: [habit],
        achievements: [
          makeAchievement('S01', '2026-11-01T09:00:00+08:00'),
          makeAchievement('S02', '2026-10-31T09:00:00+08:00'),
          makeAchievement('S03', null),
        ],
      }),
    )

    expect(review.unlockedAchievements.map((item) => item.id)).toEqual(['S01'])
  })
})

describe('回顾入口与自动弹出', () => {
  it('可回看月份从首次使用当月到上一个自然月，最近在前', () => {
    expect(listReviewMonths({ firstUseDate: '2025-12-20', today: '2026-02-15' })).toEqual([
      '2026-01',
      '2025-12',
    ])
    expect(listReviewMonths({ firstUseDate: '2026-02-03', today: '2026-02-15' })).toEqual([])
  })

  it('1 日 06:00 前不弹，06:00 后弹上一个自然月且同月只弹一次', () => {
    const base = {
      today: '2026-12-01',
      createdAt: '2026-10-05T08:00:00+08:00',
      shownMonth: null,
    }

    expect(resolveAutoReviewMonth({ ...base, hour: 5 })).toBeNull()
    expect(resolveAutoReviewMonth({ ...base, hour: 6 })).toBe('2026-11')
    expect(resolveAutoReviewMonth({ ...base, hour: 9, shownMonth: '2026-11' })).toBeNull()
  })

  it('非 1 日、或首次使用未满一个自然月时不弹', () => {
    expect(
      resolveAutoReviewMonth({
        today: '2026-12-02',
        hour: 9,
        createdAt: '2026-10-05T08:00:00+08:00',
        shownMonth: null,
      }),
    ).toBeNull()

    expect(
      resolveAutoReviewMonth({
        today: '2026-12-01',
        hour: 9,
        createdAt: '2026-11-20T08:00:00+08:00',
        shownMonth: null,
      }),
    ).toBeNull()
  })
})
