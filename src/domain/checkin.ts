import { buildAllHabitsStatus, type AllHabitsStatus } from './allHabits'
import { buildScoreBreakdown, type ScoreBreakdown } from './economy'
import { computeHabitDayState, type HabitDayProgress } from './habitProgress'
import { collectManualCheckinDates, calcCurrentStreak } from './streak'
import type { AppEvent, Habit, LocalDate } from './types'

export type CheckinBlockReason =
  | 'not_today'
  | 'habit_not_found'
  | 'habit_archived'
  | 'already_checked'
  | 'no_active_habits'
  | 'weekly_goal_met'

export interface CheckinSettlement {
  habitId: string
  date: LocalDate
  /** 今日已完成的有效习惯数（只统计今天仍算待办的习惯） */
  completedHabits: number
  /** 今日仍算待办的习惯总数（周目标提前达标的习惯不再计入） */
  activeHabits: number
  naturalStreak: number
  breakdown: ScoreBreakdown
  /** 本次打卡后的今日全勤状态：分母只含每日类习惯，含未完成缺口 */
  allHabits: AllHabitsStatus
  /** 今日已经落库的积分 */
  earnedToday: number
  /** 本次需要追加写入的积分增量（当日后续打卡补齐差额） */
  delta: number
  /** 本次操作后该习惯的今日进度；completedToday=false 表示只推进了次数 */
  habitProgress: HabitDayProgress
}

export type CheckinSettlementResult =
  { ok: true; settlement: CheckinSettlement } | { ok: false; reason: CheckinBlockReason }

export interface CheckinSettlementInput {
  habitId: string
  date: LocalDate
  today: LocalDate
  habits: readonly Habit[]
  events: readonly AppEvent[]
}

/**
 * 打卡结算：纯函数，先校验后计算，不写任何数据。
 * 积分按"当日首次打卡预结算、后续补齐差额"实现，天然支持跨天不重算。
 * 计数型习惯未达标时只推进次数（delta 恒为 0），不写 checkin、不发分。
 */
export function settleCheckin(input: CheckinSettlementInput): CheckinSettlementResult {
  const { habitId, date, today, habits, events } = input

  if (date !== today) return { ok: false, reason: 'not_today' }

  const habit = habits.find((item) => item.id === habitId)
  if (!habit) return { ok: false, reason: 'habit_not_found' }
  if (habit.archivedAt !== null) return { ok: false, reason: 'habit_archived' }

  const activeHabits = habits.filter((item) => item.archivedAt === null)
  if (activeHabits.length === 0) return { ok: false, reason: 'no_active_habits' }

  const state = computeHabitDayState({ habits, events, date })
  const progress = state.byId[habitId]
  if (!progress) return { ok: false, reason: 'no_active_habits' }

  if (progress.completedToday) return { ok: false, reason: 'already_checked' }
  // 周目标在昨天之前已完成：本周剩余天数不再计入待办，也不允许再补次数
  if (progress.type === 'weekly' && progress.weekSatisfiedBeforeToday) {
    return { ok: false, reason: 'weekly_goal_met' }
  }

  const completesToday =
    progress.type === 'count' ? progress.current + 1 >= progress.target : true

  const completedHabits =
    state.completedRequiredIds.length + (completesToday && progress.requiredToday ? 1 : 0)
  const naturalDates = collectManualCheckinDates(events)
  if (completesToday) naturalDates.add(today)
  const naturalStreak = calcCurrentStreak(naturalDates, today)
  // 全勤只看每日类习惯：把本次打卡预支进状态后再判定，周目标习惯不进分母
  const allHabits = buildAllHabitsStatus({
    habits,
    state,
    extraCompletedIds: completesToday ? [habitId] : [],
  })
  const breakdown = buildScoreBreakdown({
    completed: completedHabits,
    dailyRequired: allHabits.required,
    dailyCompleted: allHabits.completed,
    naturalStreak,
  })

  const earnedToday = events.reduce((sum, event) => {
    if (event.kind === 'checkin' && event.date === date) return sum + event.intimacy
    return sum
  }, 0)

  const habitProgress: HabitDayProgress = {
    ...progress,
    current: completesToday
      ? progress.type === 'count'
        ? progress.target
        : 1
      : Math.min(progress.target, progress.current + 1),
    completedToday: completesToday,
    weekCurrent:
      progress.type === 'weekly'
        ? (progress.weekCurrent ?? 0) + (completesToday ? 1 : 0)
        : progress.weekCurrent,
  }

  return {
    ok: true,
    settlement: {
      habitId,
      date,
      completedHabits,
      activeHabits: state.requiredIds.length,
      naturalStreak,
      breakdown,
      allHabits,
      earnedToday,
      delta: Math.max(0, breakdown.total - earnedToday),
      habitProgress,
    },
  }
}
