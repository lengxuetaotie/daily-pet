/**
 * 每月回顾的唯一规则来源：纯函数、无 IO、无副作用。
 *
 * 边界（与产品文档第 8 章一致）：
 * - 全部字段由 append-only 事件流派生，不新增存储、不写事件。
 * - 当月打卡 < 5 天只返回轻量卡（kind='light'），类型上不存在完成率 / 中断次数 / 环比字段，
 *   避免 UI 误渲染「对低活跃用户纯打击」的数字。
 * - 不做图表，只给数字与宠物。
 */

import {
  addDays,
  formatMonthLabel,
  monthKeyOf,
  parseLocalDateKey,
  toLocalDateKey,
} from './calendar'
import type { AchievementRarity, AchievementView } from './achievements'
import { resolveStage } from './growth'
import { collectManualCheckinDates } from './streak'
import type { AppEvent, Habit, LocalDate } from './types'

/** 少于该天数不生成完整月报（产品文档 8.4） */
export const MONTHLY_REVIEW_MIN_DAYS = 5
/** 月初自动出现的最早小时（06:00 之前不打扰熬夜打卡的人） */
export const MONTHLY_REVIEW_AUTO_HOUR = 6

export interface MonthlyReviewHabitRate {
  habitId: string
  name: string
  /** 当月已完成天数（真实打卡 + 补签） */
  completedDays: number
  /** 当月该习惯处于启用状态的天数 */
  activeDays: number
  /** 0..1 */
  rate: number
}

export interface MonthlyReviewAchievement {
  id: string
  name: string
  rarity: AchievementRarity
}

interface MonthlyReviewBase {
  monthKey: string
  /** 2026 年 12 月 */
  label: string
  /** 当月打卡天数（真实打卡 + 补签，去重） */
  checkinDays: number
}

/** 低活跃轻量卡：只有月份与打卡天数，不含任何打击性指标 */
export interface LightMonthlyReview extends MonthlyReviewBase {
  kind: 'light'
}

/** 完整月报：全部字段可由事件流派生 */
export interface FullMonthlyReview extends MonthlyReviewBase {
  kind: 'full'
  /** 应打卡天数：当月有每日类习惯启用的天数（周目标不计入分母） */
  expectedDays: number
  /** 中断次数：自然连续归零的天数 */
  breaks: number
  /** 本月内最长自然连续 */
  longestStreak: number
  /** 月末时点的自然连续 */
  endStreak: number
  feedCount: number
  topFoodId: string | null
  makeupCount: number
  pointsEarned: number
  pointsSpent: number
  endBalance: number
  starsEarned: number
  starsSpent: number
  endStars: number
  mostImproved: MonthlyReviewHabitRate | null
  /** 完成率差（0..1），mostImproved 为 null 时为 0 */
  mostImprovedDelta: number
  needsCare: MonthlyReviewHabitRate | null
  /** 上月是否已有数据；false 表示这是首个完整月 */
  hasPreviousMonth: boolean
  /** 最常打卡时段，如「21:00–22:00」；无打卡为 null */
  peakHourRange: string | null
  stageStart: number
  stageEnd: number
  intimacyDelta: number
  unlockedAchievements: MonthlyReviewAchievement[]
}

export type MonthlyReview = LightMonthlyReview | FullMonthlyReview

export interface MonthlyReviewInput {
  monthKey: string
  events: readonly AppEvent[]
  habits: readonly Habit[]
  /** 成就投影结果；缺省时成就部分为空 */
  achievements?: readonly AchievementView[]
}

export interface AutoReviewInput {
  today: LocalDate
  /** 本地小时 0..23 */
  hour: number
  /** 宠物创建时间（ISO） */
  createdAt: string
  /** 已经自动展示过的回顾月份；同月不再自动出现 */
  shownMonth: string | null
}

/** 当月所有日期键 */
export function monthDays(monthKey: string): LocalDate[] {
  const first = parseLocalDateKey(`${monthKey}-01`)
  const year = first.getFullYear()
  const month = first.getMonth()
  // new Date(y, m + 1, 0) = 当月最后一天
  const total = new Date(year, month + 1, 0).getDate()
  return Array.from({ length: total }, (_, index) => `${monthKey}-${pad(index + 1)}`)
}

export function previousMonth(monthKey: string): string {
  const first = parseLocalDateKey(`${monthKey}-01`)
  first.setMonth(first.getMonth() - 1)
  return monthKeyOf(toLocalDateKey(first))
}

export function nextMonth(monthKey: string): string {
  const first = parseLocalDateKey(`${monthKey}-01`)
  first.setMonth(first.getMonth() + 1)
  return monthKeyOf(toLocalDateKey(first))
}

/**
 * 数据页可回看的月份：从首次使用当月到「上一个自然月」，最近在前。
 * 当月尚未结束，不生成回顾。
 */
export function listReviewMonths(input: { firstUseDate: LocalDate; today: LocalDate }): string[] {
  const last = previousMonth(monthKeyOf(input.today))
  let cursor = monthKeyOf(input.firstUseDate)
  const months: string[] = []
  while (cursor <= last && months.length < 360) {
    months.push(cursor)
    cursor = nextMonth(cursor)
  }
  return months.reverse()
}

/**
 * 月初自动回顾的判定：1 日 06:00 之后首次打开，回溯上一个自然月。
 * - 首次使用未满一个自然月（创建月不早于回顾月）不弹，避免无基线；
 * - 同一回顾月只自动出现一次。
 */
export function resolveAutoReviewMonth(input: AutoReviewInput): string | null {
  const today = parseLocalDateKey(input.today)
  if (today.getDate() !== 1 || input.hour < MONTHLY_REVIEW_AUTO_HOUR) return null

  const target = previousMonth(monthKeyOf(input.today))
  if (monthKeyOf(input.createdAt.slice(0, 10)) >= target) return null
  if (input.shownMonth === target) return null
  return target
}

interface Accumulated {
  days: Set<LocalDate>
  intimacy: number
  balance: number
  stars: number
}

function accumulate(
  events: readonly AppEvent[],
  include: (event: AppEvent) => boolean,
): Accumulated {
  const days = new Set<LocalDate>()
  let intimacy = 0
  let balance = 0
  let stars = 0

  for (const event of events) {
    if (!include(event)) continue
    switch (event.kind) {
      case 'checkin':
        days.add(event.date)
        intimacy += event.intimacy
        balance += event.balance
        break
      case 'feed':
        intimacy += event.intimacy
        balance += event.balance
        break
      case 'makeup':
        days.add(event.date)
        balance -= event.cost
        break
      case 'foodPurchase':
        balance -= event.totalCost
        break
      case 'star':
        stars += event.stars
        break
      case 'decorationPurchase':
        stars -= event.costStars
        break
      default:
        break
    }
  }

  return { days, intimacy, balance, stars }
}

function isHabitActiveOn(habit: Habit, date: LocalDate): boolean {
  if (habit.createdAt.slice(0, 10) > date) return false
  return habit.archivedAt === null || habit.archivedAt.slice(0, 10) > date
}

/** 某月各习惯的完成率（真实打卡 + 补签都算完成当天） */
function habitRates(input: {
  monthKey: string
  events: readonly AppEvent[]
  habits: readonly Habit[]
}): MonthlyReviewHabitRate[] {
  const days = monthDays(input.monthKey)
  const rates: MonthlyReviewHabitRate[] = []

  for (const habit of input.habits) {
    const active = days.filter((day) => isHabitActiveOn(habit, day))
    if (active.length === 0) continue

    const activeSet = new Set(active)
    const completed = new Set<LocalDate>()
    for (const event of input.events) {
      if (event.kind !== 'checkin' && event.kind !== 'makeup') continue
      if (event.habitId !== habit.id) continue
      if (activeSet.has(event.date)) completed.add(event.date)
    }

    rates.push({
      habitId: habit.id,
      name: habit.name,
      completedDays: completed.size,
      activeDays: active.length,
      rate: completed.size / active.length,
    })
  }

  return rates
}

function pickMostImproved(
  current: readonly MonthlyReviewHabitRate[],
  previous: readonly MonthlyReviewHabitRate[],
): { rate: MonthlyReviewHabitRate; delta: number } | null {
  const previousById = new Map(previous.map((rate) => [rate.habitId, rate]))
  let best: { rate: MonthlyReviewHabitRate; delta: number } | null = null

  for (const rate of current) {
    const before = previousById.get(rate.habitId)
    if (!before || before.activeDays === 0) continue
    const delta = rate.rate - before.rate
    if (delta <= 0) continue
    if (!best || delta > best.delta || (delta === best.delta && rate.rate > best.rate.rate)) {
      best = { rate, delta }
    }
  }

  return best
}

function pickNeedsCare(rates: readonly MonthlyReviewHabitRate[]): MonthlyReviewHabitRate | null {
  let worst: MonthlyReviewHabitRate | null = null
  for (const rate of rates) {
    // 启用不足 3 天的习惯样本太小，不参与「最需要照顾」
    if (rate.activeDays < 3) continue
    if (!worst || rate.rate < worst.rate) worst = rate
  }
  return worst
}

function peakHourRange(events: readonly AppEvent[], monthKey: string): string | null {
  const counts = new Map<number, number>()

  for (const event of events) {
    if (event.kind !== 'checkin' || event.source !== 'manual') continue
    if (monthKeyOf(event.date) !== monthKey) continue
    const hour = Number(event.createdAt.slice(11, 13))
    if (!Number.isInteger(hour) || hour < 0 || hour > 23) continue
    counts.set(hour, (counts.get(hour) ?? 0) + 1)
  }

  let bestHour: number | null = null
  let bestCount = 0
  for (const [hour, count] of counts) {
    if (count > bestCount || (count === bestCount && bestHour !== null && hour < bestHour)) {
      bestHour = hour
      bestCount = count
    }
  }

  if (bestHour === null) return null
  return `${pad(bestHour)}:00–${pad(bestHour + 1)}:00`
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function emptyLight(monthKey: string, checkinDays: number): LightMonthlyReview {
  return {
    kind: 'light',
    monthKey,
    label: formatMonthLabel(monthKey),
    checkinDays,
  }
}

/**
 * 事件流 → 月报。纯函数：不读存储、不依赖当前时间。
 * 当月打卡 < 5 天只返回轻量卡。
 */
export function buildMonthlyReview(input: MonthlyReviewInput): MonthlyReview {
  const { monthKey } = input
  const days = monthDays(monthKey)
  const monthStart = days[0] ?? `${monthKey}-01`
  const monthEnd = days[days.length - 1] ?? `${monthKey}-01`

  const inMonth = (event: AppEvent) => monthKeyOf(event.date) === monthKey
  const manual = collectManualCheckinDates(input.events)

  let checkinDays = 0
  let feedCount = 0
  let makeupCount = 0
  let pointsEarned = 0
  let pointsSpent = 0
  let starsEarned = 0
  let starsSpent = 0
  const foodCounts = new Map<string, number>()
  const checkinDates = new Set<LocalDate>()

  for (const event of input.events) {
    if (!inMonth(event)) continue
    switch (event.kind) {
      case 'checkin':
        checkinDates.add(event.date)
        pointsEarned += event.balance
        break
      case 'makeup':
        checkinDates.add(event.date)
        makeupCount += 1
        pointsSpent += event.cost
        break
      case 'feed':
        feedCount += 1
        if (event.foodId) foodCounts.set(event.foodId, (foodCounts.get(event.foodId) ?? 0) + 1)
        break
      case 'foodPurchase':
        pointsSpent += event.totalCost
        break
      case 'star':
        if (event.stars >= 0) starsEarned += event.stars
        else starsSpent -= event.stars
        break
      default:
        break
    }
  }

  checkinDays = checkinDates.size
  if (checkinDays < MONTHLY_REVIEW_MIN_DAYS) return emptyLight(monthKey, checkinDays)

  const before = accumulate(input.events, (event) => event.date < monthStart)
  const through = accumulate(input.events, (event) => event.date <= monthEnd)
  const stageStart = resolveStage(before.days.size, before.intimacy)
  const stageEnd = resolveStage(through.days.size, through.intimacy)

  const expectedDays = days.filter((day) =>
    input.habits.some((habit) => habit.type !== 'weekly' && isHabitActiveOn(habit, day)),
  ).length

  let breaks = 0
  let longestStreak = 0
  let running = 0
  // 用全局首个打卡日判断「开始使用之后」：月初承接上月连续时，1 号漏卡也算一次中断
  const firstManual = [...manual].sort()[0] ?? null
  for (const day of days) {
    if (!manual.has(day)) {
      running = 0
      if (firstManual !== null && day > firstManual && manual.has(addDays(day, -1))) breaks += 1
    } else {
      running += 1
      longestStreak = Math.max(longestStreak, running)
    }
  }

  let endStreak = 0
  let cursor = monthEnd
  while (manual.has(cursor)) {
    endStreak += 1
    cursor = addDays(cursor, -1)
  }

  const topFoodId =
    [...foodCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ??
    null

  const currentRates = habitRates({ monthKey, events: input.events, habits: input.habits })
  const previousRates = habitRates({
    monthKey: previousMonth(monthKey),
    events: input.events,
    habits: input.habits,
  })
  const improved = pickMostImproved(currentRates, previousRates)
  const hasPreviousMonth = input.events.some((event) => event.date < monthStart)
  const unlockedAchievements = (input.achievements ?? [])
    .filter((achievement) => achievement.unlockedAt?.slice(0, 7) === monthKey)
    .map((achievement) => ({
      id: achievement.id,
      name: achievement.name,
      rarity: achievement.rarity,
    }))

  return {
    kind: 'full',
    monthKey,
    label: formatMonthLabel(monthKey),
    checkinDays,
    expectedDays,
    breaks,
    longestStreak,
    endStreak,
    feedCount,
    topFoodId,
    makeupCount,
    pointsEarned,
    pointsSpent,
    endBalance: through.balance,
    starsEarned,
    starsSpent,
    endStars: through.stars,
    mostImproved: improved?.rate ?? null,
    mostImprovedDelta: improved?.delta ?? 0,
    needsCare: pickNeedsCare(currentRates),
    hasPreviousMonth,
    peakHourRange: peakHourRange(input.events, monthKey),
    stageStart,
    stageEnd,
    intimacyDelta: through.intimacy - before.intimacy,
    unlockedAchievements,
  }
}
