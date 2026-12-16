import { describe, expect, it } from 'vitest'

import { computeHabitDayState, defaultHabitProgress } from '@/domain/habitProgress'

import { makeCheckin, makeHabit, makeProgress } from './fixtures'

describe('computeHabitDayState', () => {
  it('旧习惯没有 type 时按每日布尔型处理，打一次卡即完成', () => {
    const habits = [makeHabit('h1', 0)]
    const state = computeHabitDayState({
      habits,
      events: [makeCheckin('c1', '2026-12-15', 'h1')],
      date: '2026-12-15',
    })

    expect(state.byId.h1).toMatchObject({
      type: 'daily',
      target: 1,
      current: 1,
      completedToday: true,
      requiredToday: true,
    })
    expect(state.completedIds).toEqual(['h1'])
    expect(state.requiredIds).toEqual(['h1'])
    expect(state.completedRequiredIds).toEqual(['h1'])
  })

  it('计数型按次累计，未达目标不算当天完成', () => {
    const habits = [makeHabit('h1', 0, { type: 'count', target: 3 })]
    const partial = computeHabitDayState({
      habits,
      events: [
        makeProgress('p1', '2026-12-15', 'h1'),
        makeProgress('p2', '2026-12-15', 'h1'),
      ],
      date: '2026-12-15',
    })

    expect(partial.byId.h1).toMatchObject({ current: 2, completedToday: false })
    expect(partial.completedIds).toEqual([])
    expect(partial.requiredIds).toEqual(['h1'])

    const completed = computeHabitDayState({
      habits,
      events: [
        makeProgress('p1', '2026-12-15', 'h1'),
        makeProgress('p2', '2026-12-15', 'h1'),
        makeCheckin('c1', '2026-12-15', 'h1'),
      ],
      date: '2026-12-15',
    })
    expect(completed.byId.h1).toMatchObject({ current: 3, completedToday: true })
    expect(completed.completedRequiredIds).toEqual(['h1'])
  })

  it('计数型进度按目标封顶，多余事件不影响展示', () => {
    const habits = [makeHabit('h1', 0, { type: 'count', target: 2 })]
    const state = computeHabitDayState({
      habits,
      events: [
        makeProgress('p1', '2026-12-15', 'h1'),
        makeProgress('p2', '2026-12-15', 'h1'),
        makeProgress('p3', '2026-12-15', 'h1'),
        makeCheckin('c1', '2026-12-15', 'h1'),
      ],
      date: '2026-12-15',
    })

    expect(state.byId.h1?.current).toBe(2)
    expect(state.byId.h1?.completedToday).toBe(true)
  })

  it('周目标按自然周统计，达标后本周剩余天数不再计入待办', () => {
    const habits = [makeHabit('h1', 0, { type: 'weekly', target: 2 })]
    const events = [
      makeCheckin('c1', '2026-12-14', 'h1'),
      makeCheckin('c2', '2026-12-15', 'h1'),
    ]

    const tuesday = computeHabitDayState({ habits, events, date: '2026-12-15' })
    expect(tuesday.byId.h1).toMatchObject({
      weekCurrent: 2,
      weekTarget: 2,
      completedToday: true,
      requiredToday: true,
    })

    const wednesday = computeHabitDayState({ habits, events, date: '2026-12-16' })
    expect(wednesday.byId.h1).toMatchObject({
      weekCurrent: 2,
      completedToday: false,
      requiredToday: false,
      weekSatisfiedBeforeToday: true,
    })
    expect(wednesday.requiredIds).toEqual([])

    // 下周一进入新的一周，重新计入待办
    const nextMonday = computeHabitDayState({ habits, events, date: '2026-12-21' })
    expect(nextMonday.byId.h1).toMatchObject({ weekCurrent: 0, requiredToday: true })
  })

  it('周目标未达标时跨天继续计入待办，且只看当前自然周', () => {
    const habits = [makeHabit('h1', 0, { type: 'weekly', target: 2 })]
    const events = [
      makeCheckin('c1', '2026-12-07', 'h1'),
      makeCheckin('c2', '2026-12-08', 'h1'),
    ]

    const wednesday = computeHabitDayState({ habits, events, date: '2026-12-16' })
    expect(wednesday.byId.h1).toMatchObject({
      weekCurrent: 0,
      requiredToday: true,
      weekSatisfiedBeforeToday: false,
    })
  })

  it('归档习惯不进入今日状态', () => {
    const habits = [makeHabit('h1', 0, { archived: true })]
    const state = computeHabitDayState({
      habits,
      events: [makeCheckin('c1', '2026-12-15', 'h1')],
      date: '2026-12-15',
    })

    expect(state.byId.h1).toBeUndefined()
    expect(state.completedIds).toEqual([])
    expect(state.requiredIds).toEqual([])
  })

  it('渲染兜底按习惯类型给出待完成状态', () => {
    expect(defaultHabitProgress(makeHabit('h1', 0))).toMatchObject({
      type: 'daily',
      target: 1,
      requiredToday: true,
      completedToday: false,
    })
    expect(
      defaultHabitProgress(makeHabit('h2', 1, { type: 'weekly', target: 4 })),
    ).toMatchObject({ weekCurrent: 0, weekTarget: 4, type: 'weekly' })
  })
})
