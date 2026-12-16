import { endOfWeek, startOfWeek } from './calendar'
import { listActiveHabits, resolveHabitTarget, resolveHabitType } from './habits'
import type { AppEvent, Habit, HabitType, LocalDate } from './types'

/**
 * 习惯进度：只回答「这个习惯今天算不算完成 / 今天还要不要做」。
 * 不发分、不加亲密度，积分仍由 checkin 的每日结算统一决定。
 */
export interface HabitDayProgress {
  habitId: string
  type: HabitType
  /** 目标次数：daily 恒为 1，count 为每日次数，weekly 为每周次数 */
  target: number
  /** 今日进度次数：daily 为 0/1，count 为 0..target */
  current: number
  /** 今日是否已有完成记录（写入 checkin） */
  completedToday: boolean
  /** 本周已完成次数；仅 weekly 有值 */
  weekCurrent: number | null
  /** 本周目标；仅 weekly 有值 */
  weekTarget: number | null
  /** 本周目标在昨天之前已达成，今天不算待办 */
  weekSatisfiedBeforeToday: boolean
  /** 今天是否仍需完成（weekly 达标后的剩余天数不再计入待办） */
  requiredToday: boolean
}

export interface HabitDayState {
  /** key 为习惯 id，仅包含启用中的习惯 */
  byId: Record<string, HabitDayProgress>
  /** 今日已完成（today 有 checkin）的习惯 */
  completedIds: string[]
  /** 今日仍算待办的习惯（分母） */
  requiredIds: string[]
  /** 今日已完成且属于待办的习惯（分子） */
  completedRequiredIds: string[]
}

/**
 * 渲染兜底：启用中的习惯理论上都会有进度，
 * 这里只在索引取值可能为空时提供一个「待完成」的默认值，避免模板空值。
 */
export function defaultHabitProgress(habit: Habit): HabitDayProgress {
  const type = resolveHabitType(habit)
  const target = resolveHabitTarget(habit)
  return {
    habitId: habit.id,
    type,
    target,
    current: 0,
    completedToday: false,
    weekCurrent: type === 'weekly' ? 0 : null,
    weekTarget: type === 'weekly' ? target : null,
    weekSatisfiedBeforeToday: false,
    requiredToday: true,
  }
}

/**
 * 事件 + 习惯定义 → 今日进度。
 * 纯函数，只读 checkin / habitProgress 两类事件，重放结果与重启后一致。
 */
export function computeHabitDayState(input: {
  habits: readonly Habit[]
  events: readonly AppEvent[]
  date: LocalDate
}): HabitDayState {
  const { habits, events, date } = input
  const activeHabits = listActiveHabits(habits)
  const activeIdSet = new Set(activeHabits.map((habit) => habit.id))

  const checkinDates = new Map<string, Set<LocalDate>>()
  const checkedToday = new Set<string>()
  const progressToday = new Map<string, number>()

  for (const event of events) {
    if (event.kind !== 'checkin' && event.kind !== 'habitProgress') continue
    if (!activeIdSet.has(event.habitId)) continue

    if (event.kind === 'checkin') {
      const dates = checkinDates.get(event.habitId) ?? new Set<LocalDate>()
      dates.add(event.date)
      checkinDates.set(event.habitId, dates)
      if (event.date === date) checkedToday.add(event.habitId)
    } else if (event.date === date) {
      progressToday.set(event.habitId, (progressToday.get(event.habitId) ?? 0) + event.delta)
    }
  }

  const weekStart = startOfWeek(date)
  const weekEnd = endOfWeek(date)

  const byId: Record<string, HabitDayProgress> = {}
  const completedIds: string[] = []
  const requiredIds: string[] = []
  const completedRequiredIds: string[] = []

  for (const habit of activeHabits) {
    const type = resolveHabitType(habit)
    const target = resolveHabitTarget(habit)
    const checked = checkedToday.has(habit.id)

    let current = 0
    let weekCurrent: number | null = null
    let weekSatisfiedBeforeToday = false

    if (type === 'count') {
      // 到达目标的那一次同时写入 checkin，因此进度 = 逐步次数 + 1
      current = Math.min(target, (progressToday.get(habit.id) ?? 0) + (checked ? 1 : 0))
    } else if (type === 'weekly') {
      const dates = checkinDates.get(habit.id) ?? new Set<LocalDate>()
      let inWeek = 0
      let beforeToday = 0
      for (const day of dates) {
        if (day < weekStart || day > weekEnd) continue
        inWeek += 1
        if (day < date) beforeToday += 1
      }
      weekCurrent = inWeek
      weekSatisfiedBeforeToday = beforeToday >= target
      current = checked ? 1 : 0
    } else {
      current = checked ? 1 : 0
    }

    const requiredToday = !(type === 'weekly' && weekSatisfiedBeforeToday)

    byId[habit.id] = {
      habitId: habit.id,
      type,
      target,
      current,
      completedToday: checked,
      weekCurrent,
      weekTarget: type === 'weekly' ? target : null,
      weekSatisfiedBeforeToday,
      requiredToday,
    }

    if (checked) completedIds.push(habit.id)
    if (requiredToday) requiredIds.push(habit.id)
    if (checked && requiredToday) completedRequiredIds.push(habit.id)
  }

  return { byId, completedIds, requiredIds, completedRequiredIds }
}
