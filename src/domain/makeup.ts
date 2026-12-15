import { addDays, diffDays, monthKeyOf } from './calendar'
import type { AppEvent, LocalDate } from './types'

/** 补签规则配置；补签卡为主、积分补签为备选，数值全部来自 config 层 */
export interface MakeupConfig {
  /** 每个自然月最多补签几天（卡片与积分共用额度） */
  monthlyLimit: number
  /** 积分补签单次消耗 */
  pointsCost: number
  /** 最多可回溯补签的天数 */
  maxBackfillDays: number
  /** 累计真实打卡每满多少天赠送补签卡 */
  cardMilestoneDays: number
  /** 每达到一个里程碑赠送的张数 */
  cardsPerMilestone: number
}

export type MakeupPayment = 'card' | 'points'

export type MakeupBlockReason =
  | 'not_past'
  | 'too_old'
  | 'already_checked'
  | 'monthly_limit_reached'
  | 'no_cards'
  | 'insufficient_points'
  | 'no_habit'

export interface MakeupSettlement {
  date: LocalDate
  habitId: string
  payment: MakeupPayment
  /** 本次消耗积分，卡片补签为 0 */
  cost: number
  /** 结算后剩余补签卡 */
  cardsLeft: number
}

export type MakeupSettlementResult =
  | { ok: true; settlement: MakeupSettlement }
  | { ok: false; reason: MakeupBlockReason }

/** 补签事件按被补日期归属月份计数（每月额度按目标日期所在月计算） */
export function countMakeupInMonth(events: readonly AppEvent[], monthKey: string): number {
  return events.filter((event) => event.kind === 'makeup' && monthKeyOf(event.date) === monthKey)
    .length
}

/** 补签卡：里程碑发放 - 卡片补签消耗 */
export function countMakeupCards(events: readonly AppEvent[]): {
  granted: number
  used: number
  available: number
} {
  let granted = 0
  let used = 0

  for (const event of events) {
    if (event.kind === 'makeupCardGrant') granted += event.quantity
    if (event.kind === 'makeup' && event.payment === 'card') used += 1
  }

  return { granted, used, available: Math.max(0, granted - used) }
}

/**
 * 里程碑补签卡计划：按「应发 - 已发」返回需要补发的张数。
 * 只统计真实打卡天数（补签不产生新的补签卡），避免自我循环。
 */
export function planMakeupCardGrant(input: {
  manualCheckinDays: number
  granted: number
  config: MakeupConfig
}): number {
  const { manualCheckinDays, granted, config } = input
  if (config.cardMilestoneDays <= 0) return 0

  const milestones = Math.floor(manualCheckinDays / config.cardMilestoneDays)
  const target = milestones * config.cardsPerMilestone
  return Math.max(0, target - granted)
}

/** 真实打卡日期集合（补签不算） */
function collectManualDates(events: readonly AppEvent[]): Set<LocalDate> {
  const dates = new Set<LocalDate>()
  for (const event of events) {
    if (event.kind === 'checkin' && event.source === 'manual') dates.add(event.date)
  }
  return dates
}

/** 补签日期集合 */
function collectMakeupDates(events: readonly AppEvent[]): Set<LocalDate> {
  const dates = new Set<LocalDate>()
  for (const event of events) {
    if (event.kind === 'makeup') dates.add(event.date)
  }
  return dates
}

/**
 * 可补签日期：从「最早一条记录」到「昨天」之间、既无真实打卡也无补签的日子。
 * 不会把应用开始使用之前的日子算作漏卡。结果按日期倒序（最近的在前）。
 */
export function listMissedDates(input: {
  events: readonly AppEvent[]
  today: LocalDate
  maxBackfillDays: number
}): LocalDate[] {
  const { events, today, maxBackfillDays } = input
  const manualDates = collectManualDates(events)
  const makeupDates = collectMakeupDates(events)

  let earliest: LocalDate | null = null
  for (const date of [...manualDates, ...makeupDates]) {
    if (earliest === null || date < earliest) earliest = date
  }
  if (earliest === null) return []

  const windowStart = addDays(today, -Math.max(1, maxBackfillDays))
  let cursor = earliest > windowStart ? earliest : windowStart
  const missed: LocalDate[] = []

  while (cursor < today) {
    if (!manualDates.has(cursor) && !makeupDates.has(cursor)) missed.push(cursor)
    cursor = addDays(cursor, 1)
  }

  return missed.reverse()
}

/** 补签结算：纯函数，不写数据；所有拦截原因都可由 UI 直接展示 */
export function settleMakeup(input: {
  date: LocalDate
  today: LocalDate
  habitId: string | null
  payment: MakeupPayment
  events: readonly AppEvent[]
  balance: number
  config: MakeupConfig
}): MakeupSettlementResult {
  const { date, today, habitId, payment, events, balance, config } = input

  if (date >= today) return { ok: false, reason: 'not_past' }
  if (diffDays(date, today) > config.maxBackfillDays) return { ok: false, reason: 'too_old' }
  if (!habitId) return { ok: false, reason: 'no_habit' }

  const alreadyChecked =
    collectManualDates(events).has(date) || collectMakeupDates(events).has(date)
  if (alreadyChecked) return { ok: false, reason: 'already_checked' }

  if (countMakeupInMonth(events, monthKeyOf(date)) >= config.monthlyLimit) {
    return { ok: false, reason: 'monthly_limit_reached' }
  }

  const cards = countMakeupCards(events).available
  if (payment === 'card') {
    if (cards <= 0) return { ok: false, reason: 'no_cards' }
    return {
      ok: true,
      settlement: { date, habitId, payment, cost: 0, cardsLeft: cards - 1 },
    }
  }

  if (balance < config.pointsCost) return { ok: false, reason: 'insufficient_points' }
  return {
    ok: true,
    settlement: { date, habitId, payment, cost: config.pointsCost, cardsLeft: cards },
  }
}
