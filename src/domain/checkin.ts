import { buildScoreBreakdown, type ScoreBreakdown } from './economy'
import { collectManualCheckinDates, calcCurrentStreak } from './streak'
import type { AppEvent, Habit, LocalDate } from './types'

export type CheckinBlockReason =
  'not_today' | 'habit_not_found' | 'habit_archived' | 'already_checked' | 'no_active_habits'

export interface CheckinSettlement {
  habitId: string
  date: LocalDate
  /** 今日已完成的有效习惯数 */
  completedHabits: number
  /** 当前启用习惯总数 */
  activeHabits: number
  naturalStreak: number
  breakdown: ScoreBreakdown
  /** 今日已经落库的积分 */
  earnedToday: number
  /** 本次需要追加写入的积分增量（当日后续打卡补齐差额） */
  delta: number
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
 */
export function settleCheckin(input: CheckinSettlementInput): CheckinSettlementResult {
  const { habitId, date, today, habits, events } = input

  if (date !== today) return { ok: false, reason: 'not_today' }

  const habit = habits.find((item) => item.id === habitId)
  if (!habit) return { ok: false, reason: 'habit_not_found' }
  if (habit.archivedAt !== null) return { ok: false, reason: 'habit_archived' }

  const activeHabits = habits.filter((item) => item.archivedAt === null)
  if (activeHabits.length === 0) return { ok: false, reason: 'no_active_habits' }

  const alreadyChecked = events.some(
    (event) => event.kind === 'checkin' && event.habitId === habitId && event.date === date,
  )
  if (alreadyChecked) return { ok: false, reason: 'already_checked' }

  const completedIds = new Set<string>()
  for (const event of events) {
    if (event.kind === 'checkin' && event.date === date) completedIds.add(event.habitId)
  }
  completedIds.add(habitId)

  const completedHabits = completedIds.size
  const naturalDates = collectManualCheckinDates(events)
  naturalDates.add(today)
  const naturalStreak = calcCurrentStreak(naturalDates, today)
  const breakdown = buildScoreBreakdown(completedHabits, activeHabits.length, naturalStreak)

  const earnedToday = events.reduce((sum, event) => {
    if (event.kind === 'checkin' && event.date === date) return sum + event.intimacy
    return sum
  }, 0)

  return {
    ok: true,
    settlement: {
      habitId,
      date,
      completedHabits,
      activeHabits: activeHabits.length,
      naturalStreak,
      breakdown,
      earnedToday,
      delta: Math.max(0, breakdown.total - earnedToday),
    },
  }
}
