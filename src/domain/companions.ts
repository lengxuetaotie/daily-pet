/**
 * 伙伴（多宠物）领域模型：一条共享成长账本 + 一只在场主宠 + 每只独立的情感档案。
 *
 * 硬边界（产品模型 R1–R8）：
 * - 累计天数、亲密度、阶段、星星、装饰、成就、月报全部账号级，切换不改任何一个数；
 * - 档案字段只记录、不改判，不参与门槛 / 发奖 / 成就；
 * - 切换留痕为 append-only 的 petSwitch 事件，档案与月报归属全部由它重放得出。
 */

import type { LocalDate, Companion, AppEvent, ISODateTime, Mood, PetRoleId } from './types'
import { PET_ROLES, findPetRole, isRoleUnlocked, type PetRoleDefinition } from './petRoles'
import { collectManualCheckinDates } from './streak'
import { ECONOMY } from './economy'

/** 切宠原因：只用于伙伴页的 toast，不参与任何判定 */
export type CompanionSwitchReason = 'same' | 'locked' | 'unknown'

export interface SwitchPlan {
  ok: boolean
  reason: CompanionSwitchReason | null
  from: PetRoleId
  to: PetRoleId
  companionId: string | null
}

/** 当天心情：账号级，按最后一次真实打卡的间隔判定；所有伙伴同一档 */
export const COMPANION_MOOD_LINES: Record<Mood, string> = {
  happy: '今天也在。它假装淡定。',
  normal: '在边上待着，不吵。',
  down: '没催你，只是把垫子挪近了点。',
  sad: '位置还留在原地，不着急。',
}

export interface CompanionProfile {
  id: string
  roleId: PetRoleId
  name: string
  metAt: ISODateTime
  /** 是否在场主宠 */
  current: boolean
  /** 已解锁（累计天数达标）；锁定时卡片只显示剪影与条件 */
  unlocked: boolean
  /** 作为主宠期间的真实打卡天数（不含补签） */
  togetherDays: number
  /** 作为主宠期间被喂养的次数 */
  feedCount: number
  /** 作为主宠期间账号达到的最高阶段（0..4） */
  maxStageSeen: number
  /** 在栏伙伴只说中性台词，不撒娇不索取 */
  line: string
  tagline: string
}

interface SwitchPoint {
  date: LocalDate
  to: PetRoleId
  createdAt: ISODateTime
}

function listSwitchPoints(events: readonly AppEvent[]): SwitchPoint[] {
  return events
    .filter((event): event is Extract<AppEvent, { kind: 'petSwitch' }> => event.kind === 'petSwitch')
    .map((event) => ({ date: event.date, to: event.to, createdAt: event.createdAt }))
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0))
}

/** 某一天结束时在场的是谁：最后一条不晚于该日的切换记录 */
export function roleOnDate(
  date: LocalDate,
  switches: readonly SwitchPoint[],
  fallback: PetRoleId,
): PetRoleId {
  let role = fallback
  for (const point of switches) {
    if (point.date > date) break
    role = point.to
  }
  return role
}

/** 当前在场角色：最后一条切换记录，没有记录则取伙伴 #1 */
export function resolveActiveRole(
  companions: readonly Companion[],
  events: readonly AppEvent[],
  fallback: PetRoleId = 'mochi',
): PetRoleId {
  const switches = listSwitchPoints(events)
  if (switches.length === 0) {
    // 没有切换留痕时（老数据 / 刚导入 / 外部种子），优先用落库的在场标记与设置，
    // 不能直接取列表第一只 —— 否则导入一份「在场是啾啾」的备份会退回糯米。
    const flagged = companions.find((companion) => companion.active)?.roleId
    if (flagged) return flagged
    if (companions.some((companion) => companion.roleId === fallback)) return fallback
    return companions[0]?.roleId ?? fallback
  }
  return switches[switches.length - 1]!.to
}

/**
 * 每只伙伴的档案：一起的日子 / 喂过几顿 / 见过最高阶段。
 * 全部由事件流重放，不落库、不写事件，重开结果一致。
 */
export function deriveCompanionStats(input: {
  events: readonly AppEvent[]
  companions: readonly Companion[]
  /** 账号当前已解锁阶段数，用于补齐「在场者见过当前阶段」 */
  reachedStageCount?: number
}): Map<PetRoleId, { togetherDays: number; feedCount: number; maxStageSeen: number }> {
  const { events, companions } = input
  const switches = listSwitchPoints(events)
  const fallback = companions[0]?.roleId ?? 'mochi'
  const stats = new Map<
    PetRoleId,
    { togetherDays: number; feedCount: number; maxStageSeen: number }
  >()
  for (const role of PET_ROLES) {
    stats.set(role.id, { togetherDays: 0, feedCount: 0, maxStageSeen: 0 })
  }

  const touch = (role: PetRoleId) => {
    let entry = stats.get(role)
    if (!entry) {
      entry = { togetherDays: 0, feedCount: 0, maxStageSeen: 0 }
      stats.set(role, entry)
    }
    return entry
  }

  const manualDates = [...collectManualCheckinDates(events)].sort()
  for (const date of manualDates) touch(roleOnDate(date, switches, fallback)).togetherDays += 1

  for (const event of events) {
    if (event.kind !== 'feed') continue
    touch(roleOnDate(event.date, switches, fallback)).feedCount += 1
  }

  // 「见过最高阶段」：按日期累计天数与亲密度，取该角色在场期间的最高阶段
  const earnedDates = new Set<LocalDate>()
  const intimacyByDate = new Map<LocalDate, number>()
  for (const event of events) {
    if (event.kind === 'checkin' || event.kind === 'makeup') earnedDates.add(event.date)
    if (event.kind === 'checkin' || event.kind === 'feed') {
      intimacyByDate.set(event.date, (intimacyByDate.get(event.date) ?? 0) + event.intimacy)
    }
  }

  let days = 0
  let intimacy = 0
  for (const date of [...earnedDates].sort()) {
    days += 1
    intimacy += intimacyByDate.get(date) ?? 0
    const stage = stageCountFor(days, intimacy)
    const role = roleOnDate(date, switches, fallback)
    const record = touch(role)
    if (stage > record.maxStageSeen) record.maxStageSeen = stage
  }
  // 只有喂养、没有打卡的日期也可能提升亲密度，单独补一轮
  for (const date of [...intimacyByDate.keys()].sort()) {
    if (earnedDates.has(date)) continue
    const record = touch(roleOnDate(date, switches, fallback))
    const stage = stageCountFor(days, intimacy)
    if (stage > record.maxStageSeen) record.maxStageSeen = stage
  }

  // 在场者至少见过账号当前阶段：切换发生在阶段达成之后时，档案不能比现实更旧
  const activeRole = switches.length > 0 ? switches[switches.length - 1]!.to : fallback
  const activeRecord = touch(activeRole)
  activeRecord.maxStageSeen = Math.max(
    activeRecord.maxStageSeen,
    Math.min(input.reachedStageCount ?? 0, ECONOMY.stageDays.length),
  )

  return stats
}

function stageCountFor(days: number, intimacy: number): number {
  let reached = 0
  for (let index = 0; index < ECONOMY.stageDays.length; index += 1) {
    if ((ECONOMY.stageDays[index] ?? 0) <= days && (ECONOMY.stageIntimacy[index] ?? 0) <= intimacy) {
      reached = index + 1
    }
  }
  return reached
}

/** 伙伴页视图：已拥有 + 未解锁角色一起列出，未解锁只显示剪影与条件 */
export function buildCompanionProfiles(input: {
  companions: readonly Companion[]
  events: readonly AppEvent[]
  totalCheckinDays: number
  activeRoleId: PetRoleId
  reachedStageCount: number
}): CompanionProfile[] {
  const stats = deriveCompanionStats({
    events: input.events,
    companions: input.companions,
    reachedStageCount: input.reachedStageCount,
  })
  const owned = new Map<PetRoleId, Companion>()
  for (const companion of input.companions) owned.set(companion.roleId, companion)

  return PET_ROLES.map((role: PetRoleDefinition) => {
    const companion = owned.get(role.id)
    const record = stats.get(role.id) ?? { togetherDays: 0, feedCount: 0, maxStageSeen: 0 }
    const unlocked = Boolean(companion) || isRoleUnlocked(role, input.totalCheckinDays)
    return {
      id: companion?.id ?? `role-${role.id}`,
      roleId: role.id,
      name: companion?.name ?? role.name,
      metAt: companion?.metAt ?? '',
      current: unlocked && input.activeRoleId === role.id,
      unlocked,
      togetherDays: record.togetherDays,
      feedCount: record.feedCount,
      maxStageSeen: record.maxStageSeen,
      line: COMPANION_MOOD_LINES.normal,
      tagline: role.tagline,
    }
  })
}

/**
 * 切换前置校验：免费、无限次、无二次确认。
 * 只拦「同一只」与「未解锁」，其余全部放行。
 */
export function planCompanionSwitch(input: {
  companions: readonly Companion[]
  activeRoleId: PetRoleId
  targetRoleId: PetRoleId
  totalCheckinDays: number
}): SwitchPlan {
  const from = input.activeRoleId
  const to = input.targetRoleId
  const definition = findPetRole(to)
  if (!definition) return { ok: false, reason: 'unknown', from, to, companionId: null }
  if (from === to) return { ok: false, reason: 'same', from, to, companionId: null }
  if (!isRoleUnlocked(definition, input.totalCheckinDays)) {
    return { ok: false, reason: 'locked', from, to, companionId: null }
  }
  const companion = input.companions.find((item) => item.roleId === to)
  if (!companion) return { ok: false, reason: 'locked', from, to, companionId: null }
  return { ok: true, reason: null, from, to, companionId: companion.id }
}

/** 标记在场主宠：只有一只 active，用于快照写库前的归一化 */
export function markActiveCompanion(
  companions: readonly Companion[],
  activeRoleId: PetRoleId,
): Companion[] {
  const exists = companions.some((companion) => companion.roleId === activeRoleId)
  const resolved = exists ? activeRoleId : (companions[0]?.roleId ?? activeRoleId)
  return companions.map((companion) => ({
    ...companion,
    active: companion.roleId === resolved,
  }))
}

/** 月份天数（YYYY-MM），不依赖本地时区 */
export function daysInMonth(monthKey: string): number {  const [yearPart, monthPart] = monthKey.split('-')
  const year = Number(yearPart)
  const month = Number(monthPart)
  if (!Number.isInteger(year) || !Number.isInteger(month) || month < 1 || month > 12) return 0
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export interface MonthlyCompanion {
  roleId: PetRoleId
  companionId: string
  days: number
}

/**
 * 月报 / 分享图归属：当月在场天数最多的伙伴；平手取月末（或今天）在场者。
 * 只统计有档案的日子（metAt 之后），历史月份在补发前不计入新伙伴。
 */
export function resolveMonthlyCompanion(input: {
  monthKey: string
  events: readonly AppEvent[]
  companions: readonly Companion[]
  today: LocalDate
}): MonthlyCompanion | null {
  const { monthKey, events, companions, today } = input
  const total = daysInMonth(monthKey)
  if (total === 0 || companions.length === 0) return null

  const switches = listSwitchPoints(events)
  const fallback = companions[0]!.roleId
  const counts = new Map<PetRoleId, number>()
  const metAtByRole = new Map<PetRoleId, LocalDate>()
  for (const companion of companions) {
    metAtByRole.set(companion.roleId, companion.metAt.slice(0, 10))
  }

  let lastRole: PetRoleId | null = null
  for (let day = 1; day <= total; day += 1) {
    const date = `${monthKey}-${String(day).padStart(2, '0')}`
    if (date > today) break
    const role = roleOnDate(date, switches, fallback)
    const metAt = metAtByRole.get(role)
    if (metAt && date < metAt) continue
    counts.set(role, (counts.get(role) ?? 0) + 1)
    lastRole = role
  }

  if (counts.size === 0) {
    const companion = companions.find((item) => item.roleId === lastRole) ?? companions[0]!
    return { roleId: companion.roleId, companionId: companion.id, days: 0 }
  }

  let best: PetRoleId | null = null
  let bestDays = -1
  for (const [role, days] of counts) {
    if (days > bestDays) {
      best = role
      bestDays = days
    }
  }
  // 平手取月末在场者
  if (lastRole && best && counts.get(lastRole) === bestDays) best = lastRole
  const companion = companions.find((item) => item.roleId === best) ?? companions[0]!
  return { roleId: companion.roleId, companionId: companion.id, days: bestDays }
}
