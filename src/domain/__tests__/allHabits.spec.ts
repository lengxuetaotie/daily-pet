import { describe, expect, it } from 'vitest'

import { buildAllHabitsStatus } from '@/domain/allHabits'
import { computeHabitDayState } from '@/domain/habitProgress'

import { makeCheckin, makeHabit, makeProgress } from './fixtures'

const TODAY = '2026-12-16'

function statusOf(
  habits: Parameters<typeof computeHabitDayState>[0]['habits'],
  events: Parameters<typeof computeHabitDayState>[0]['events'] = [],
) {
  const state = computeHabitDayState({ habits, events, date: TODAY })
  return buildAllHabitsStatus({ habits, state })
}

describe('buildAllHabitsStatus', () => {
  it('每日 + 每周组合：周目标不进分母，缺口只列每日类习惯', () => {
    const habits = [
      makeHabit('daily', 0),
      makeHabit('count', 1, { type: 'count', target: 3 }),
      makeHabit('weekly', 2, { type: 'weekly', target: 3 }),
    ]
    const events = [makeCheckin('c1', TODAY, 'daily')]

    const status = statusOf(habits, events)

    expect(status.required).toBe(2)
    expect(status.completed).toBe(1)
    expect(status.satisfied).toBe(false)
    expect(status.noDailyHabits).toBe(false)
    expect(status.gaps).toEqual([
      { habitId: 'count', name: '习惯-count', type: 'count', remaining: 3 },
    ])
    // 周目标照实展示：本周 0/3，但不算进全勤分母
    expect(status.weekly).toEqual([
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

  it('每日类习惯全部完成时全勤达成，缺口为空', () => {
    const habits = [
      makeHabit('daily', 0),
      makeHabit('count', 1, { type: 'count', target: 2 }),
      makeHabit('weekly', 2, { type: 'weekly', target: 3 }),
    ]
    const events = [
      makeCheckin('c1', TODAY, 'daily'),
      makeCheckin('c2', TODAY, 'count'),
      makeProgress('p1', TODAY, 'count'),
    ]

    const status = statusOf(habits, events)

    expect(status.required).toBe(2)
    expect(status.completed).toBe(2)
    expect(status.satisfied).toBe(true)
    expect(status.gaps).toEqual([])
    expect(status.weekly[0]?.weekCurrent).toBe(0)
  })

  it('只有周目标习惯时，全勤不设门槛', () => {
    const status = statusOf([makeHabit('weekly', 0, { type: 'weekly', target: 3 })])

    expect(status.required).toBe(0)
    expect(status.noDailyHabits).toBe(true)
    expect(status.satisfied).toBe(true)
    expect(status.gaps).toEqual([])
    expect(status.weekly[0]).toMatchObject({ weekCurrent: 0, remaining: 3 })
  })

  it('每日类习惯全部归档后，同周目标习惯一样不参与全勤', () => {
    const habits = [
      makeHabit('daily', 0, { archived: true }),
      makeHabit('weekly', 1, { type: 'weekly', target: 2 }),
    ]

    const status = statusOf(habits)

    expect(status.required).toBe(0)
    expect(status.noDailyHabits).toBe(true)
    expect(status.satisfied).toBe(true)
    expect(status.weekly).toHaveLength(1)
  })

  it('周目标本周已达标时给出 satisfied 与剩余 0', () => {
    const habits = [makeHabit('daily', 0), makeHabit('weekly', 1, { type: 'weekly', target: 1 })]
    const events = [makeCheckin('c0', '2026-12-15', 'weekly')]

    const status = statusOf(habits, events)

    expect(status.required).toBe(1)
    expect(status.completed).toBe(0)
    expect(status.weekly[0]).toMatchObject({ weekCurrent: 1, satisfied: true, remaining: 0 })
    expect(status.gaps).toEqual([
      { habitId: 'daily', name: '习惯-daily', type: 'daily', remaining: 1 },
    ])
  })

  it('预结算可以把本次打卡先算进完成数', () => {
    const habits = [makeHabit('daily', 0), makeHabit('daily2', 1)]
    const state = computeHabitDayState({ habits, events: [], date: TODAY })

    const status = buildAllHabitsStatus({ habits, state, extraCompletedIds: ['daily'] })

    expect(status.completed).toBe(1)
    expect(status.gaps.map((gap) => gap.habitId)).toEqual(['daily2'])
  })
})
