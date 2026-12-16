import { describe, expect, it } from 'vitest'

import { projectAppState } from '@/domain/projection'

import {
  makeCardGrant,
  makeCheckin,
  makeDecorationEquip,
  makeDecorationPurchase,
  makeFeed,
  makeFoodPurchase,
  makeGrant,
  makeHabit,
  makeMakeup,
  makeProgress,
  makeStar,
} from './fixtures'
const habits = [makeHabit('h1', 0), makeHabit('h2', 1), makeHabit('h3', 2)]

describe('projectAppState', () => {
  it('从事件流派生累计天数、连续、今日积分与余额', () => {
    const events = [
      makeCheckin('c1', '2026-12-13', 'h1', { intimacy: 15 }),
      makeCheckin('c2', '2026-12-14', 'h1', { intimacy: 25 }),
      makeCheckin('c3', '2026-12-15', 'h1', { intimacy: 15 }),
      makeCheckin('c4', '2026-12-15', 'h2', { intimacy: 10 }),
    ]

    const projection = projectAppState({ events, habits, today: '2026-12-15' })

    expect(projection.totalCheckinDays).toBe(3)
    expect(projection.currentStreak).toBe(3)
    expect(projection.longestStreak).toBe(3)
    expect(projection.todayPoints).toBe(25)
    expect(projection.todayCompletedHabitIds).toEqual(['h1', 'h2'])
    expect(projection.intimacy).toBe(65)
    expect(projection.balance).toBe(65)
    expect(projection.totalCheckinEvents).toBe(4)
    expect(projection.mood).toBe('happy')
  })

  it('喂养增加亲密度，补签只加天数并扣可用积分，星星独立累计', () => {
    const events = [
      makeCheckin('c1', '2026-12-10', 'h1', { intimacy: 25 }),
      makeFeed('f1', '2026-12-11'),
      makeMakeup('m1', '2026-12-12', 40),
      makeStar('s1', '2026-12-13', 5),
    ]

    const projection = projectAppState({ events, habits, today: '2026-12-15' })

    expect(projection.intimacy).toBe(35)
    expect(projection.balance).toBe(-15)
    expect(projection.stars).toBe(5)
    expect(projection.totalCheckinDays).toBe(2)
    // 补签不计连续，最近真实打卡在 12-10
    expect(projection.currentStreak).toBe(0)
    expect(projection.lastCheckinDate).toBe('2026-12-10')
    expect(projection.mood).toBe('down')
  })

  it('阶段需要天数与亲密度双门槛，未达标时给出下一阶段进度', () => {
    const events = [
      makeCheckin('c1', '2026-12-13', 'h1', { intimacy: 15 }),
      makeCheckin('c2', '2026-12-14', 'h1', { intimacy: 15 }),
      makeCheckin('c3', '2026-12-15', 'h1', { intimacy: 15 }),
    ]

    const projection = projectAppState({ events, habits, today: '2026-12-15' })

    expect(projection.totalCheckinDays).toBe(3)
    expect(projection.intimacy).toBe(45)
    expect(projection.reachedStageCount).toBe(0)
    expect(projection.stageIndex).toBe(0)
    expect(projection.stageProgress.nextStageIndex).toBe(0)
    expect(projection.stageProgress.days).toEqual({ current: 3, target: 3, remaining: 0 })
    expect(projection.stageProgress.intimacy).toEqual({ current: 45, target: 90, remaining: 45 })
  })

  it('双门槛都达标后解锁第 1 阶段，并推进到下一阶段目标', () => {
    const events = [
      makeCheckin('c1', '2026-12-13', 'h1', { intimacy: 35 }),
      makeCheckin('c2', '2026-12-14', 'h1', { intimacy: 35 }),
      makeCheckin('c3', '2026-12-15', 'h1', { intimacy: 35 }),
    ]

    const projection = projectAppState({ events, habits, today: '2026-12-15' })

    expect(projection.intimacy).toBe(105)
    expect(projection.reachedStageCount).toBe(1)
    expect(projection.stageProgress.nextStageIndex).toBe(1)
    expect(projection.stageProgress.days?.target).toBe(10)
    expect(projection.stageProgress.intimacy?.target).toBe(240)
  })

  it('历史最高阶段保证只增不减', () => {
    const projection = projectAppState({
      events: [],
      habits,
      today: '2026-12-15',
      maxStageReached: 2,
    })

    expect(projection.stageIndex).toBe(1)
    expect(projection.reachedStageCount).toBe(2)
    expect(projection.stageProgress.nextStageIndex).toBe(2)
  })

  it('归档习惯不计入启用数与今日完成', () => {
    const withArchived = [makeHabit('h1', 0), makeHabit('h2', 1, { archived: true })]
    const events = [makeCheckin('c1', '2026-12-15', 'h2')]

    const projection = projectAppState({ events, habits: withArchived, today: '2026-12-15' })

    expect(projection.activeHabitIds).toEqual(['h1'])
    expect(projection.todayCompletedHabitIds).toEqual([])
    expect(projection.todayBreakdown.total).toBe(0)
  })

  it('今日明细按完成比例与连续天数解释得分', () => {
    const events = [
      makeCheckin('c1', '2026-12-09', 'h1'),
      makeCheckin('c2', '2026-12-10', 'h1'),
      makeCheckin('c3', '2026-12-11', 'h1'),
      makeCheckin('c4', '2026-12-12', 'h1'),
      makeCheckin('c5', '2026-12-13', 'h1'),
      makeCheckin('c6', '2026-12-14', 'h1'),
      makeCheckin('c7', '2026-12-15', 'h1'),
      makeCheckin('c8', '2026-12-15', 'h2'),
    ]

    const projection = projectAppState({ events, habits, today: '2026-12-15' })

    expect(projection.todayBreakdown.total).toBe(25)
    expect(projection.todayBreakdown.items.map((item) => item.applied)).toEqual([true, false, true])
  })

  it('食物库存按先进先出投影，喂养扣减最老批次', () => {
    const events = [
      makeGrant('g1', '2026-12-13', { quantity: 2 }),
      makeFoodPurchase('p1', '2026-12-14', { foodId: 'snack', quantity: 2, unitCost: 6 }),
      makeFeed('f1', '2026-12-15', 10, 'basic'),
    ]

    const projection = projectAppState({ events, habits, today: '2026-12-15' })

    expect(projection.inventoryQuantities).toEqual({ basic: 1, snack: 2 })
    expect(projection.inventoryTotal).toBe(3)
    expect(projection.oldestFoodId).toBe('basic')
    expect(projection.fedCountToday).toBe(1)
    expect(projection.inventoryBatches.map((batch) => [batch.foodId, batch.remaining])).toEqual([
      ['basic', 1],
      ['snack', 2],
    ])
  })

  it('购买食物扣积分并统计今日限购；装饰只扣星星', () => {
    const events = [
      makeCheckin('c1', '2026-12-15', 'h1', { intimacy: 25 }),
      makeFoodPurchase('p1', '2026-12-15', { foodId: 'snack', quantity: 2, unitCost: 6 }),
      makeStar('s1', '2026-12-15', 20),
      makeDecorationPurchase('d1', '2026-12-15', { decorationId: 'scarf', costStars: 8 }),
    ]

    const projection = projectAppState({ events, habits, today: '2026-12-15' })

    expect(projection.balance).toBe(13)
    expect(projection.todayPurchases).toEqual({ snack: 2 })
    expect(projection.stars).toBe(12)
    expect(projection.ownedDecorations).toEqual(['scarf'])
    expect(projection.inventoryTotal).toBe(2)
    expect(projection.intimacy).toBe(25)
  })

  it('补签卡与按月补签次数进入投影', () => {
    const events = [
      makeCardGrant('g1', '2026-11-01', 2),
      makeMakeup('m1', '2026-11-10', 40, 'points'),
      makeMakeup('m2', '2026-12-05', 0, 'card'),
      makeMakeup('m3', '2026-12-06', 40, 'points'),
    ]

    const projection = projectAppState({ events, habits, today: '2026-12-15' })

    expect(projection.makeupCards).toBe(1)
    expect(projection.makeupUsedThisMonth).toBe(2)
    expect(projection.makeupUsedByMonth).toEqual({ '2026-11': 1, '2026-12': 2 })
    expect(projection.balance).toBe(-80)
    // 补签只增加累计天数，不产生亲密度与连续
    expect(projection.totalCheckinDays).toBe(3)
    expect(projection.intimacy).toBe(0)
    expect(projection.currentStreak).toBe(0)
  })

  it('装饰佩戴以最后一条事件为准，摘下后为空，且不影响数值', () => {
    const events = [
      makeCheckin('c1', '2026-12-15', 'h1', { intimacy: 25 }),
      makeStar('s1', '2026-12-15', 20),
      makeDecorationPurchase('d1', '2026-12-15', { decorationId: 'scarf', costStars: 8 }),
      makeDecorationPurchase('d2', '2026-12-15', { decorationId: 'straw-hat', costStars: 12 }),
      makeDecorationEquip('e1', '2026-12-15', 'scarf'),
      makeDecorationEquip('e2', '2026-12-15', 'straw-hat'),
    ]

    const equipped = projectAppState({ events, habits, today: '2026-12-15' })
    expect(equipped.equippedDecoration).toBe('straw-hat')
    expect(equipped.ownedDecorations).toEqual(['scarf', 'straw-hat'])
    expect(equipped.intimacy).toBe(25)
    expect(equipped.stars).toBe(0)

    const removed = projectAppState({
      events: [...events, makeDecorationEquip('e3', '2026-12-15', null)],
      habits,
      today: '2026-12-15',
    })
    expect(removed.equippedDecoration).toBeNull()
    expect(removed.ownedDecorations).toEqual(['scarf', 'straw-hat'])
  })

  it('计数型进度只推进次数，不计分、不计天数与连续', () => {
    const countingHabits = [makeHabit('h1', 0), makeHabit('h2', 1, { type: 'count', target: 3 })]
    const events = [
      makeCheckin('c1', '2026-12-15', 'h1', { intimacy: 15 }),
      makeProgress('p1', '2026-12-15', 'h2'),
      makeProgress('p2', '2026-12-15', 'h2'),
    ]

    const projection = projectAppState({ events, habits: countingHabits, today: '2026-12-15' })

    expect(projection.todayPoints).toBe(15)
    expect(projection.intimacy).toBe(15)
    expect(projection.totalCheckinDays).toBe(1)
    expect(projection.currentStreak).toBe(1)
    expect(projection.todayCompletedHabitIds).toEqual(['h1'])
    expect(projection.todayRequiredHabitIds).toEqual(['h1', 'h2'])
    expect(projection.habitProgressById.h2).toMatchObject({
      type: 'count',
      current: 2,
      target: 3,
      completedToday: false,
    })
    expect(projection.todayBreakdown.total).toBe(15)
  })

  it('周目标提前达标后从今日待办与全勤分母中移除', () => {
    const weeklyHabits = [makeHabit('h1', 0), makeHabit('w1', 1, { type: 'weekly', target: 1 })]
    const events = [
      makeCheckin('c0', '2026-12-14', 'w1', { intimacy: 15 }),
      makeCheckin('c1', '2026-12-15', 'h1', { intimacy: 15 }),
    ]

    const projection = projectAppState({ events, habits: weeklyHabits, today: '2026-12-15' })

    expect(projection.todayRequiredHabitIds).toEqual(['h1'])
    expect(projection.todayCompletedHabitIds).toEqual(['h1'])
    expect(projection.habitProgressById.w1).toMatchObject({
      weekCurrent: 1,
      weekTarget: 1,
      completedToday: false,
      requiredToday: false,
      weekSatisfiedBeforeToday: true,
    })
    // 今日只考核 h1，完成后仍按「基础 15 + 全勤 10」结算
    expect(projection.todayBreakdown.total).toBe(25)
    expect(projection.todayBreakdown.items.map((item) => item.applied)).toEqual([true, true, false])
    // 全勤分母只含每日类习惯
    expect(projection.todayAllHabits).toMatchObject({ required: 1, completed: 1, satisfied: true })
    expect(projection.todayAllHabits.weekly[0]).toMatchObject({
      weekCurrent: 1,
      satisfied: true,
      remaining: 0,
    })
  })

  it('每日 + 每周三次，只打每日那条也按全勤结算', () => {
    const mix = [makeHabit('daily', 0), makeHabit('weekly', 1, { type: 'weekly', target: 3 })]
    const events = [makeCheckin('c1', '2026-12-16', 'daily', { intimacy: 25 })]

    const projection = projectAppState({ events, habits: mix, today: '2026-12-16' })

    expect(projection.todayPoints).toBe(25)
    expect(projection.todayBreakdown.total).toBe(25)
    expect(projection.todayBreakdown.items.map((item) => item.applied)).toEqual([true, true, false])
    expect(projection.todayAllHabits).toMatchObject({
      required: 1,
      completed: 1,
      satisfied: true,
      noDailyHabits: false,
      gaps: [],
    })
    expect(projection.todayAllHabits.weekly[0]).toMatchObject({
      weekCurrent: 0,
      weekTarget: 3,
      satisfied: false,
      remaining: 3,
    })
  })

  it('只有周目标习惯时全勤不设门槛，打卡照常 25 分', () => {
    const weeklyOnly = [makeHabit('weekly', 0, { type: 'weekly', target: 3 })]
    const events = [makeCheckin('c1', '2026-12-16', 'weekly', { intimacy: 25 })]

    const projection = projectAppState({ events, habits: weeklyOnly, today: '2026-12-16' })

    expect(projection.todayPoints).toBe(25)
    expect(projection.todayBreakdown.total).toBe(25)
    expect(projection.todayAllHabits).toMatchObject({
      required: 0,
      satisfied: true,
      noDailyHabits: true,
      gaps: [],
    })
  })

  it('每日类习惯全部归档后，全勤同样不设门槛', () => {
    const archivedDaily = [
      makeHabit('daily', 0, { archived: true }),
      makeHabit('weekly', 1, { type: 'weekly', target: 3 }),
    ]
    const events = [makeCheckin('c1', '2026-12-16', 'weekly', { intimacy: 25 })]

    const projection = projectAppState({ events, habits: archivedDaily, today: '2026-12-16' })

    expect(projection.todayBreakdown.total).toBe(25)
    expect(projection.todayAllHabits.noDailyHabits).toBe(true)
    expect(projection.todayAllHabits.weekly).toHaveLength(1)
  })

  it('每日类习惯没做完时明细给出缺口与还差次数', () => {
    const mix = [
      makeHabit('daily', 0),
      makeHabit('count', 1, { type: 'count', target: 3 }),
      makeHabit('weekly', 2, { type: 'weekly', target: 3 }),
    ]
    const events = [
      makeCheckin('c1', '2026-12-16', 'daily', { intimacy: 15 }),
      makeProgress('p1', '2026-12-16', 'count'),
    ]

    const projection = projectAppState({ events, habits: mix, today: '2026-12-16' })

    expect(projection.todayBreakdown.total).toBe(15)
    expect(projection.todayAllHabits.satisfied).toBe(false)
    expect(projection.todayAllHabits.gaps).toEqual([
      { habitId: 'count', name: '习惯-count', type: 'count', remaining: 2 },
    ])
  })
})
