import { listActiveHabits, resolveHabitTarget, resolveHabitType } from './habits'
import type { HabitDayState } from './habitProgress'
import type { Habit } from './types'

/**
 * 今日全勤口径：只统计每日类习惯（daily / count）。
 * 周目标习惯（weekly）本周还没做也不进分母，做了也不会让全勤"超额"，
 * 这里同时给出缺口与周目标状态，供 UI 解释"为什么没拿到全勤"。
 */
export interface AllHabitsGap {
  habitId: string
  name: string
  /** 每日类习惯类型；weekly 不会出现在缺口里 */
  type: 'daily' | 'count'
  /** 今日还差多少次：daily 恒为 1，count 为剩余次数 */
  remaining: number
}

export interface WeeklyHabitStatus {
  habitId: string
  name: string
  weekCurrent: number
  weekTarget: number
  /** 本周是否已达标（含今天完成）；达标后本周不再要求 */
  satisfied: boolean
  /** 本周还差多少次；已达标为 0 */
  remaining: number
}

export interface AllHabitsStatus {
  /** 全勤分母：今日计入全勤的每日类习惯数；0 表示今天没有每日类习惯 */
  required: number
  /** 全勤分子：今日已完成的每日类习惯数 */
  completed: number
  /** 未完成的每日类习惯，用于解释"还差哪条、还差几次" */
  gaps: AllHabitsGap[]
  /** 今日不计入全勤的周目标习惯，用于解释"周目标为什么不算" */
  weekly: WeeklyHabitStatus[]
  /** 全勤是否达成（required 为 0 时视为不设门槛，只要当天有打卡即可） */
  satisfied: boolean
  /** 今天没有每日类习惯，走的是"不设门槛"规则 */
  noDailyHabits: boolean
}

export interface AllHabitsStatusInput {
  habits: readonly Habit[]
  state: HabitDayState
  /** 结算时把本次打卡计入（尚未写入事件），用于预结算 */
  extraCompletedIds?: readonly string[]
}

/** 事件投影 / 预结算 → 今日全勤状态；纯函数，不写入任何数据 */
export function buildAllHabitsStatus(input: AllHabitsStatusInput): AllHabitsStatus {
  const extra = new Set(input.extraCompletedIds ?? [])
  const activeHabits = listActiveHabits(input.habits)

  const gaps: AllHabitsGap[] = []
  const weekly: WeeklyHabitStatus[] = []
  let required = 0
  let completed = 0

  for (const habit of activeHabits) {
    const progress = input.state.byId[habit.id]
    const type = progress?.type ?? resolveHabitType(habit)
    const target = progress?.target ?? resolveHabitTarget(habit)
    const checked = progress?.completedToday ?? false
    const doneToday = checked || extra.has(habit.id)

    if (type === 'weekly') {
      const weekCurrent = (progress?.weekCurrent ?? 0) + (doneToday && !checked ? 1 : 0)
      const weekTarget = progress?.weekTarget ?? target
      weekly.push({
        habitId: habit.id,
        name: habit.name,
        weekCurrent,
        weekTarget,
        satisfied: weekCurrent >= weekTarget,
        remaining: Math.max(0, weekTarget - weekCurrent),
      })
      continue
    }

    required += 1
    if (doneToday) {
      completed += 1
      continue
    }

    const current = progress?.current ?? 0
    gaps.push({
      habitId: habit.id,
      name: habit.name,
      type: type === 'count' ? 'count' : 'daily',
      remaining: type === 'count' ? Math.max(1, target - current) : 1,
    })
  }

  return {
    required,
    completed,
    gaps,
    weekly,
    satisfied: completed >= required,
    noDailyHabits: required === 0,
  }
}
