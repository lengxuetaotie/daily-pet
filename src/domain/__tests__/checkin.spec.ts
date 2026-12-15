import { describe, expect, it } from 'vitest'

import { settleCheckin } from '@/domain/checkin'

import { makeCheckin, makeHabit } from './fixtures'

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
