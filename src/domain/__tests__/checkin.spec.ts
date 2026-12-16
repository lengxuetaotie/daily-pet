import { describe, expect, it } from 'vitest'

import { settleCheckin } from '@/domain/checkin'

import { makeCheckin, makeHabit, makeProgress } from './fixtures'

const habits = [makeHabit('h1', 0), makeHabit('h2', 1), makeHabit('h3', 2)]

describe('settleCheckin', () => {
  it('当日首次打卡按公式预结算 15 分', () => {
    const result = settleCheckin({
      habitId: 'h1',
      date: '2026-12-15',
      today: '2026-12-15',
      habits,
      events: [],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settlement).toMatchObject({
      completedHabits: 1,
      activeHabits: 3,
      naturalStreak: 1,
      earnedToday: 0,
      delta: 15,
    })
    expect(result.settlement.breakdown.total).toBe(15)
  })

  it('后续打卡只补齐差额，不重复发分', () => {
    const firstCheckin = [makeCheckin('c1', '2026-12-15', 'h1', { intimacy: 15 })]

    const second = settleCheckin({
      habitId: 'h2',
      date: '2026-12-15',
      today: '2026-12-15',
      habits,
      events: firstCheckin,
    })

    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.settlement.earnedToday).toBe(15)
    expect(second.settlement.breakdown.total).toBe(15)
    expect(second.settlement.delta).toBe(0)

    const third = settleCheckin({
      habitId: 'h3',
      date: '2026-12-15',
      today: '2026-12-15',
      habits,
      events: [...firstCheckin, makeCheckin('c2', '2026-12-15', 'h2', { intimacy: 0 })],
    })

    expect(third.ok).toBe(true)
    if (!third.ok) return
    expect(third.settlement.breakdown.total).toBe(25)
    expect(third.settlement.delta).toBe(10)
  })

  it('全勤 + 连续 7 天命中 35 分上限', () => {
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

    const result = settleCheckin({
      habitId: 'h3',
      date: '2026-12-15',
      today: '2026-12-15',
      habits,
      events,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settlement.naturalStreak).toBe(7)
    expect(result.settlement.completedHabits).toBe(3)
    expect(result.settlement.breakdown.total).toBe(35)
  })

  it('连续 7 天但未全勤时只有基础与连续加成', () => {
    const events = [
      makeCheckin('c1', '2026-12-09', 'h1'),
      makeCheckin('c2', '2026-12-10', 'h1'),
      makeCheckin('c3', '2026-12-11', 'h1'),
      makeCheckin('c4', '2026-12-12', 'h1'),
      makeCheckin('c5', '2026-12-13', 'h1'),
      makeCheckin('c6', '2026-12-14', 'h1'),
    ]

    const result = settleCheckin({
      habitId: 'h1',
      date: '2026-12-15',
      today: '2026-12-15',
      habits,
      events,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settlement.naturalStreak).toBe(7)
    expect(result.settlement.breakdown.total).toBe(25)
  })

  it('已归档、已打卡、非今日与不存在的习惯都会被拒绝', () => {
    const archived = [makeHabit('h1', 0, { archived: true })]

    expect(
      settleCheckin({
        habitId: 'h1',
        date: '2026-12-15',
        today: '2026-12-15',
        habits: archived,
        events: [],
      }),
    ).toEqual({ ok: false, reason: 'habit_archived' })

    expect(
      settleCheckin({
        habitId: 'missing',
        date: '2026-12-15',
        today: '2026-12-15',
        habits,
        events: [],
      }),
    ).toEqual({ ok: false, reason: 'habit_not_found' })

    expect(
      settleCheckin({
        habitId: 'h1',
        date: '2026-12-14',
        today: '2026-12-15',
        habits,
        events: [],
      }),
    ).toEqual({ ok: false, reason: 'not_today' })

    expect(
      settleCheckin({
        habitId: 'h1',
        date: '2026-12-15',
        today: '2026-12-15',
        habits,
        events: [makeCheckin('c1', '2026-12-15', 'h1')],
      }),
    ).toEqual({ ok: false, reason: 'already_checked' })
  })
})

describe('全勤只按每日类习惯判定', () => {
  const mixed = [makeHabit('daily', 0), makeHabit('weekly', 1, { type: 'weekly', target: 3 })]

  it('每日 + 每周三次，只打每日那条也拿满 15 + 10', () => {
    const result = settleCheckin({
      habitId: 'daily',
      date: '2026-12-16',
      today: '2026-12-16',
      habits: mixed,
      events: [],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settlement.delta).toBe(25)
    expect(result.settlement.breakdown.total).toBe(25)
    expect(result.settlement.breakdown.items.map((item) => item.applied)).toEqual([
      true,
      true,
      false,
    ])
    expect(result.settlement.allHabits).toMatchObject({
      required: 1,
      completed: 1,
      satisfied: true,
      noDailyHabits: false,
    })
    expect(result.settlement.allHabits.weekly).toEqual([
      {
        habitId: 'weekly',
        name: '习惯-weekly',
        weekCurrent: 0,
        weekTarget: 3,
        satisfied: false,
        remaining: 3,
      },
    ])
  })

  it('周目标当天完成照旧只补差额，不重复发分', () => {
    const events = [makeCheckin('c1', '2026-12-16', 'daily', { intimacy: 25 })]

    const result = settleCheckin({
      habitId: 'weekly',
      date: '2026-12-16',
      today: '2026-12-16',
      habits: mixed,
      events,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settlement.earnedToday).toBe(25)
    expect(result.settlement.breakdown.total).toBe(25)
    expect(result.settlement.delta).toBe(0)
    expect(result.settlement.allHabits.satisfied).toBe(true)
    expect(result.settlement.allHabits.weekly[0]).toMatchObject({ weekCurrent: 1, remaining: 2 })
  })

  it('只有周目标习惯时全勤不设门槛，打卡照常 15 + 10', () => {
    const weeklyOnly = [makeHabit('weekly', 0, { type: 'weekly', target: 3 })]

    const result = settleCheckin({
      habitId: 'weekly',
      date: '2026-12-16',
      today: '2026-12-16',
      habits: weeklyOnly,
      events: [],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settlement.delta).toBe(25)
    expect(result.settlement.allHabits).toMatchObject({
      required: 0,
      completed: 0,
      satisfied: true,
      noDailyHabits: true,
      gaps: [],
    })
  })

  it('每日类习惯全部归档后，周目标打卡照常 15 + 10', () => {
    const archivedDaily = [
      makeHabit('daily', 0, { archived: true }),
      makeHabit('weekly', 1, { type: 'weekly', target: 2 }),
    ]

    const result = settleCheckin({
      habitId: 'weekly',
      date: '2026-12-16',
      today: '2026-12-16',
      habits: archivedDaily,
      events: [],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settlement.delta).toBe(25)
    expect(result.settlement.allHabits.noDailyHabits).toBe(true)
  })

  it('周目标本周已达标后，每日打卡照常拿全勤', () => {
    const events = [makeCheckin('c0', '2026-12-15', 'weekly', { intimacy: 25 })]
    const habits = [makeHabit('daily', 0), makeHabit('weekly', 1, { type: 'weekly', target: 1 })]

    const result = settleCheckin({
      habitId: 'daily',
      date: '2026-12-16',
      today: '2026-12-16',
      habits,
      events,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settlement.breakdown.total).toBe(25)
    expect(result.settlement.allHabits.satisfied).toBe(true)
    expect(result.settlement.allHabits.weekly[0]).toMatchObject({
      weekCurrent: 1,
      weekTarget: 1,
      satisfied: true,
      remaining: 0,
    })
  })

  it('每日计数型没做完时明确还差几次', () => {
    const habits = [makeHabit('count', 0, { type: 'count', target: 3 }), makeHabit('daily', 1)]

    const result = settleCheckin({
      habitId: 'count',
      date: '2026-12-16',
      today: '2026-12-16',
      habits,
      events: [makeProgress('p1', '2026-12-16', 'count')],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settlement.delta).toBe(0)
    expect(result.settlement.allHabits.satisfied).toBe(false)
    expect(result.settlement.allHabits.gaps).toEqual([
      { habitId: 'count', name: '习惯-count', type: 'count', remaining: 2 },
      { habitId: 'daily', name: '习惯-daily', type: 'daily', remaining: 1 },
    ])
  })
})

describe('计数型与周目标的完成判定', () => {
  const mixedHabits = [
    makeHabit('c1', 0, { type: 'count', target: 3 }),
    makeHabit('h2', 1),
    makeHabit('h3', 2),
  ]

  it('计数型未达标只推进次数不发分，达标当次按原公式结算', () => {
    const first = settleCheckin({
      habitId: 'c1',
      date: '2026-12-15',
      today: '2026-12-15',
      habits: mixedHabits,
      events: [],
    })

    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.settlement.delta).toBe(0)
    expect(first.settlement.completedHabits).toBe(0)
    expect(first.settlement.activeHabits).toBe(3)
    expect(first.settlement.breakdown.total).toBe(0)
    expect(first.settlement.habitProgress).toMatchObject({
      type: 'count',
      current: 1,
      target: 3,
      completedToday: false,
    })

    const final = settleCheckin({
      habitId: 'c1',
      date: '2026-12-15',
      today: '2026-12-15',
      habits: mixedHabits,
      events: [makeProgress('p1', '2026-12-15', 'c1'), makeProgress('p2', '2026-12-15', 'c1')],
    })

    expect(final.ok).toBe(true)
    if (!final.ok) return
    expect(final.settlement.habitProgress).toMatchObject({
      current: 3,
      completedToday: true,
    })
    expect(final.settlement.completedHabits).toBe(1)
    expect(final.settlement.activeHabits).toBe(3)
    expect(final.settlement.breakdown.total).toBe(15)
    expect(final.settlement.delta).toBe(15)
  })

  it('计数型目标为 1 时与每日布尔型等价', () => {
    const single = [makeHabit('c1', 0, { type: 'count', target: 1 }), makeHabit('h2', 1)]

    const result = settleCheckin({
      habitId: 'c1',
      date: '2026-12-15',
      today: '2026-12-15',
      habits: single,
      events: [],
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settlement.habitProgress.completedToday).toBe(true)
    expect(result.settlement.breakdown.total).toBe(15)
  })

  it('周目标提前达标后不再计入全勤分母，公式仍是 15 + 10 + 连续', () => {
    const weeklyHabits = [
      makeHabit('h1', 0),
      makeHabit('h2', 1),
      makeHabit('w1', 2, { type: 'weekly', target: 1 }),
    ]
    const events = [
      makeCheckin('c0', '2026-12-14', 'w1', { intimacy: 25 }),
      makeCheckin('c1', '2026-12-15', 'h1', { intimacy: 15 }),
    ]

    const result = settleCheckin({
      habitId: 'h2',
      date: '2026-12-15',
      today: '2026-12-15',
      habits: weeklyHabits,
      events,
    })

    expect(result.ok).toBe(true)
    if (!result.ok) return
    // 周目标习惯已在本周完成，只统计今天仍需完成的 h1 / h2
    expect(result.settlement.activeHabits).toBe(2)
    expect(result.settlement.completedHabits).toBe(2)
    expect(result.settlement.breakdown.total).toBe(25)
    expect(result.settlement.delta).toBe(10)
  })

  it('周目标达标当天只记一次，本周后续天不再接受打卡', () => {
    const weeklyHabits = [makeHabit('w1', 0, { type: 'weekly', target: 1 })]

    const sameDay = settleCheckin({
      habitId: 'w1',
      date: '2026-12-14',
      today: '2026-12-14',
      habits: weeklyHabits,
      events: [makeCheckin('c1', '2026-12-14', 'w1')],
    })
    expect(sameDay).toEqual({ ok: false, reason: 'already_checked' })

    const restOfWeek = settleCheckin({
      habitId: 'w1',
      date: '2026-12-16',
      today: '2026-12-16',
      habits: weeklyHabits,
      events: [makeCheckin('c1', '2026-12-14', 'w1')],
    })
    expect(restOfWeek).toEqual({ ok: false, reason: 'weekly_goal_met' })
  })
})
