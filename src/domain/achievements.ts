/**
 * 成就系统的唯一规则来源：纯函数、无 IO、无副作用。
 *
 * 设计边界（与产品文档一致）：
 * - 只做记录层：成就状态、达成时间、证据全部由 append-only 事件派生，不写事件、不发积分/星星/料理。
 * - 幂等：重复重放结果完全一致；奖励是投影结果（ownedDecorations = f(unlocked)），物理上无法重复发放。
 * - 可审计：每条成就携带 evidence: eventId[]，指向满足条件的关键事件。
 *
 * 判定口径：
 * - 自然连续 = 真实打卡（source='manual'），补签不计入。
 * - 累计天数 = 真实打卡 + 补签（与 projection 的 totalCheckinDays 一致）。
 * - 全勤 = 当日全部启用中的每日类习惯完成；周目标不计入分母。
 */

import { addDays, diffDays, monthKeyOf, parseLocalDateKey } from './calendar'
import { ECONOMY } from './economy'
import type { AppEvent, Habit, ISODateTime, LocalDate } from './types'

export type AchievementCategory = 'streak' | 'interaction' | 'collection'
export type AchievementRarity = 'common' | 'rare' | 'epic' | 'legendary'
export type InteractionAction = 'rename' | 'stroke' | 'restock'

export type AchievementReward =
  | { kind: 'badge' }
  | { kind: 'title'; title: string }
  | { kind: 'decoration'; decorationId: string; decorationName: string }
  | {
      kind: 'decorationEntrance'
      decorationId: string
      decorationName: string
      entranceId: string
    }

export interface AchievementProgress {
  current: number
  target: number
}

export interface AchievementView {
  id: string
  name: string
  category: AchievementCategory
  rarity: AchievementRarity
  /** 隐藏成就：未解锁时连条件都不展示 */
  hidden: boolean
  condition: string
  unlocked: boolean
  unlockedAt: ISODateTime | null
  /** 满足条件的关键事件 id，最多 8 条 */
  evidence: string[]
  progress: AchievementProgress
  reward: AchievementReward
  rewardLabel: string
}

export interface AchievementContext {
  /** 判定历史全勤需要的习惯快照（含 createdAt / archivedAt） */
  habits?: readonly Habit[]
  /** 食物图鉴全集；缺省时图鉴类成就保持未解锁 */
  foodIds?: readonly string[]
  /** 商店可购买装饰全集；缺省时「衣帽间」保持未解锁 */
  decorationIds?: readonly string[]
  /** 库存上限；缺省时「冰箱管理大师」保持未解锁 */
  inventoryLimit?: number
}

export interface AchievementSummary {
  total: number
  unlocked: number
  byCategory: Record<AchievementCategory, { total: number; unlocked: number }>
  byRarity: Record<AchievementRarity, { total: number; unlocked: number }>
}

export const ACHIEVEMENT_CATEGORY_LABELS: Record<AchievementCategory, string> = {
  streak: '坚持',
  interaction: '互动',
  collection: '收集',
}

export const ACHIEVEMENT_RARITY_LABELS: Record<AchievementRarity, string> = {
  common: '普通',
  rare: '稀有',
  epic: '史诗',
  legendary: '传说',
}

interface DayBucket {
  date: LocalDate
  events: AppEvent[]
}

interface RunInfo {
  days: DayBucket[]
  /** 统计单位：自然连续按天，周末连续按「周末个数」 */
  units: number
}

interface Outcome {
  current: number
  target: number
  unlockedAt: ISODateTime | null
  events: AppEvent[]
}

interface Metrics {
  ordered: AppEvent[]
  firstCheckin: AppEvent | null
  runs: RunInfo[]
  monthlyManual: Map<string, DayBucket[]>
  perfectDays: DayBucket[]
  weekendRuns: RunInfo[]
  gapReturn: { previous: DayBucket; next: DayBucket } | null
  feedEvents: AppEvent[]
  firstFeed: AppEvent | null
  fedFoodIds: Set<string>
  feedFirstByFood: AppEvent[]
  feedFoodTrigger: AppEvent | null
  obtainedFoodIds: Set<string>
  foodFirstEvents: AppEvent[]
  foodCollectionTrigger: AppEvent | null
  inventoryLimitHit: AppEvent | null
  firstMakeup: AppEvent | null
  makeupEvents: AppEvent[]
  interactions: Record<InteractionAction, AppEvent[]>
  stageCount: number
  stageEvents: (AppEvent | null)[]
  firstEquip: AppEvent | null
  ownedDecorations: Set<string>
  decorationCollectionTrigger: AppEvent | null
  feastQuantity: number
  feastEvents: AppEvent[]
  feastTrigger: AppEvent | null
  maxMonthlyManualDays: number
  maxMakeupMonthDays: {
    count: number
    trigger: AppEvent | null
    makeup: AppEvent | null
    checkins: AppEvent[]
  }
}

function eventTime(event: AppEvent): string {
  return event.createdAt
}

function groupByDate(events: readonly AppEvent[]): Map<LocalDate, DayBucket> {
  const map = new Map<LocalDate, DayBucket>()
  for (const event of events) {
    const bucket = map.get(event.date)
    if (bucket) bucket.events.push(event)
    else map.set(event.date, { date: event.date, events: [event] })
  }
  for (const bucket of map.values()) {
    bucket.events.sort(
      (a, b) => eventTime(a).localeCompare(eventTime(b)) || a.id.localeCompare(b.id),
    )
  }
  return map
}

function toRuns(days: readonly DayBucket[]): RunInfo[] {
  const runs: RunInfo[] = []
  for (let index = 0; index < days.length; index += 1) {
    const day = days[index]
    if (!day) continue
    const previous = days[index - 1]
    const lastRun = runs[runs.length - 1]
    if (lastRun && previous && diffDays(previous.date, day.date) === 1) {
      lastRun.days.push(day)
      lastRun.units = lastRun.days.length
    } else {
      runs.push({ days: [day], units: 1 })
    }
  }
  return runs
}

function lastEventOf(day: DayBucket | undefined): AppEvent | null {
  return day?.events[day.events.length - 1] ?? null
}

function flattenDays(days: readonly DayBucket[]): AppEvent[] {
  return days.flatMap((day) => day.events)
}

/** 历史全勤：用事件发生当日「已创建且未归档」的每日类习惯做分母 */
function buildPerfectDays(
  days: readonly DayBucket[],
  habits: readonly Habit[] | undefined,
): DayBucket[] {
  if (!habits || habits.length === 0) return []

  return days.filter((day) => {
    const required = habits.filter((habit) => {
      if (!habitCreatedOnOrBefore(habit, day.date)) return false
      if (habitArchivedOnOrBefore(habit, day.date)) return false
      return habit.type !== 'weekly'
    })
    if (required.length === 0) return false
    const completed = new Set(
      day.events.filter((event) => event.kind === 'checkin').map((event) => event.habitId),
    )
    return required.every((habit) => completed.has(habit.id))
  })
}

function habitCreatedOnOrBefore(habit: Habit, date: LocalDate): boolean {
  return habit.createdAt.slice(0, 10) <= date
}

function habitArchivedOnOrBefore(habit: Habit, date: LocalDate): boolean {
  return habit.archivedAt !== null && habit.archivedAt.slice(0, 10) <= date
}

function buildWeekendRuns(manualDays: readonly DayBucket[]): RunInfo[] {
  const dateSet = new Set(manualDays.map((day) => day.date))
  const byDate = new Map(manualDays.map((day) => [day.date, day]))
  const weekends = new Map<LocalDate, DayBucket[]>()

  for (const day of manualDays) {
    const weekday = parseLocalDateKey(day.date).getDay()
    if (weekday !== 6 && weekday !== 0) continue
    const saturday = weekday === 6 ? day.date : addDays(day.date, -1)
    const sunday = addDays(saturday, 1)
    if (!dateSet.has(saturday) || !dateSet.has(sunday)) continue
    const saturdayDay = byDate.get(saturday)
    const sundayDay = byDate.get(sunday)
    if (!saturdayDay || !sundayDay) continue
    weekends.set(saturday, [saturdayDay, sundayDay])
  }

  const keys = [...weekends.keys()].sort()
  const runs: RunInfo[] = []
  let previousKey: LocalDate | null = null
  for (const key of keys) {
    const days = weekends.get(key)
    if (!days) continue
    const lastRun = runs[runs.length - 1]
    if (lastRun && previousKey && diffDays(previousKey, key) === 7) {
      lastRun.days.push(...days)
      lastRun.units = lastRun.days.length / 2
    } else {
      runs.push({ days: [...days], units: 1 })
    }
    previousKey = key
  }
  return runs
}

function buildMetrics(events: readonly AppEvent[], context: AchievementContext): Metrics {
  const ordered = [...events].sort(
    (a, b) =>
      eventTime(a).localeCompare(eventTime(b)) ||
      (a.kind === 'feed' ? 1 : 0) - (b.kind === 'feed' ? 1 : 0) ||
      a.id.localeCompare(b.id),
  )

  const manualEvents = ordered.filter(
    (event) => event.kind === 'checkin' && event.source === 'manual',
  )
  const manualBuckets = [...groupByDate(manualEvents).values()].sort((a, b) =>
    a.date.localeCompare(b.date),
  )
  const runs = toRuns(manualBuckets)

  const monthlyManual = new Map<string, DayBucket[]>()
  for (const bucket of manualBuckets) {
    const month = monthKeyOf(bucket.date)
    const list = monthlyManual.get(month)
    if (list) list.push(bucket)
    else monthlyManual.set(month, [bucket])
  }

  const perfectDays = buildPerfectDays(manualBuckets, context.habits)
  const weekendRuns = buildWeekendRuns(manualBuckets)

  let gapReturn: Metrics['gapReturn'] = null
  for (let index = 1; index < manualBuckets.length; index += 1) {
    const previous = manualBuckets[index - 1]
    const next = manualBuckets[index]
    if (!previous || !next) continue
    const gap = diffDays(previous.date, next.date)
    if (gap >= 2 && gap <= 8) {
      gapReturn = { previous, next }
      break
    }
  }

  const feedEvents = ordered.filter((event) => event.kind === 'feed')
  const fedFoodIds = new Set<string>()
  const feedFirstByFood: AppEvent[] = []
  let feedFoodTrigger: AppEvent | null = null
  for (const event of feedEvents) {
    if (event.kind !== 'feed' || !event.foodId) continue
    if (fedFoodIds.has(event.foodId)) continue
    fedFoodIds.add(event.foodId)
    feedFirstByFood.push(event)
    if (context.foodIds && fedFoodIds.size >= context.foodIds.length) {
      feedFoodTrigger = event
      break
    }
  }

  const obtainedFoodIds = new Set<string>()
  const foodFirstEvents: AppEvent[] = []
  let foodCollectionTrigger: AppEvent | null = null
  for (const event of ordered) {
    const foodId =
      event.kind === 'foodGrant' || event.kind === 'foodPurchase' || event.kind === 'feed'
        ? event.foodId
        : undefined
    if (!foodId || obtainedFoodIds.has(foodId)) continue
    obtainedFoodIds.add(foodId)
    foodFirstEvents.push(event)
    if (context.foodIds && obtainedFoodIds.size >= context.foodIds.length) {
      foodCollectionTrigger = event
      break
    }
  }

  const inventoryLimit = context.inventoryLimit ?? 0
  let inventoryTotal = 0
  let inventoryLimitHit: AppEvent | null = null
  for (const event of ordered) {
    if (event.kind === 'foodGrant' || event.kind === 'foodPurchase') {
      inventoryTotal += event.quantity
    } else if (event.kind === 'feed') {
      inventoryTotal = Math.max(0, inventoryTotal - 1)
    } else {
      continue
    }
    if (inventoryLimit > 0 && inventoryLimitHit === null && inventoryTotal >= inventoryLimit) {
      inventoryLimitHit = event
    }
  }

  const makeupEvents = ordered.filter((event) => event.kind === 'makeup')
  const firstMakeup = makeupEvents[0] ?? null
  const firstCheckin = ordered.find((event) => event.kind === 'checkin') ?? null
  const firstFeed = feedEvents[0] ?? null

  const interactions: Record<InteractionAction, AppEvent[]> = {
    rename: [],
    stroke: [],
    restock: [],
  }
  for (const event of ordered) {
    if (event.kind === 'interaction') interactions[event.action].push(event)
  }

  const stage = computeStages(ordered)

  const firstEquip =
    ordered.find((event) => event.kind === 'decorationEquip' && event.decorationId !== null) ?? null

  const ownedDecorations = new Set<string>()
  const decorationCatalog = new Set(context.decorationIds ?? [])
  let decorationCollectionTrigger: AppEvent | null = null
  for (const event of ordered) {
    if (event.kind !== 'decorationPurchase') continue
    if (!decorationCatalog.has(event.decorationId)) continue
    ownedDecorations.add(event.decorationId)
    if (ownedDecorations.size >= decorationCatalog.size && decorationCollectionTrigger === null) {
      decorationCollectionTrigger = event
    }
  }

  const feastEvents = ordered.filter(
    (event) => event.kind === 'foodGrant' && event.foodId === 'feast',
  )
  let feastQuantity = 0
  let feastTrigger: AppEvent | null = null
  for (const event of feastEvents) {
    if (event.kind !== 'foodGrant') continue
    feastQuantity += event.quantity
    if (feastQuantity >= 3 && feastTrigger === null) feastTrigger = event
  }

  const maxMonthlyManualDays = Math.max(
    0,
    ...[...monthlyManual.values()].map((days) => days.length),
  )

  let maxMakeupMonthDays: Metrics['maxMakeupMonthDays'] = {
    count: 0,
    trigger: null,
    makeup: null,
    checkins: [],
  }
  for (const makeup of makeupEvents) {
    if (makeup.kind !== 'makeup') continue
    const month = monthKeyOf(makeup.date)
    const days = (monthlyManual.get(month) ?? []).filter((day) =>
      day.events.some((event) => event.createdAt > makeup.createdAt),
    )
    if (days.length > maxMakeupMonthDays.count) {
      maxMakeupMonthDays = {
        count: days.length,
        trigger: lastEventOf(days[14]),
        makeup,
        checkins: flattenDays(days.slice(0, 15)),
      }
    }
  }

  return {
    ordered,
    firstCheckin,
    runs,
    monthlyManual,
    perfectDays,
    weekendRuns,
    gapReturn,
    feedEvents,
    firstFeed,
    fedFoodIds,
    feedFirstByFood,
    feedFoodTrigger,
    obtainedFoodIds,
    foodFirstEvents,
    foodCollectionTrigger,
    inventoryLimitHit,
    firstMakeup,
    makeupEvents,
    interactions,
    stageCount: stage.count,
    stageEvents: stage.events,
    firstEquip,
    ownedDecorations,
    decorationCollectionTrigger,
    feastQuantity,
    feastEvents,
    feastTrigger,
    maxMonthlyManualDays,
    maxMakeupMonthDays,
  }
}

function computeStages(ordered: readonly AppEvent[]): {
  count: number
  events: (AppEvent | null)[]
} {
  const dates = new Set<LocalDate>()
  let intimacy = 0
  let count = 0
  const events: (AppEvent | null)[] = []

  for (const event of ordered) {
    if (event.kind === 'checkin') {
      dates.add(event.date)
      intimacy += event.intimacy
    } else if (event.kind === 'feed') {
      intimacy += event.intimacy
    } else if (event.kind === 'makeup') {
      dates.add(event.date)
    } else {
      continue
    }

    while (count < ECONOMY.stageDays.length) {
      const days = ECONOMY.stageDays[count]
      const required = ECONOMY.stageIntimacy[count]
      if (days === undefined || required === undefined) break
      if (dates.size < days || intimacy < required) break
      count += 1
      events[count - 1] = event
    }
  }

  return { count, events }
}

/* ------------------------------------------------------------------ *
 * 判定工具
 * ------------------------------------------------------------------ */

function firstEventOutcome(event: AppEvent | null): Outcome {
  return {
    current: event ? 1 : 0,
    target: 1,
    unlockedAt: event?.createdAt ?? null,
    events: event ? [event] : [],
  }
}

function countOutcome(events: readonly AppEvent[], target: number): Outcome {
  const value = events.length
  const unlocked = target > 0 && value >= target
  const unlockIndex = unlocked ? target - 1 : -1
  return {
    current: Math.min(value, target),
    target,
    unlockedAt: unlocked ? (events[unlockIndex]?.createdAt ?? null) : null,
    events: unlocked ? events.slice(Math.max(0, target - 8), target) : [],
  }
}

function runOutcome(runs: readonly RunInfo[], target: number): Outcome {
  const longest = runs.reduce((max, run) => Math.max(max, run.units), 0)
  const hit = runs.find((run) => run.units >= target)
  if (!hit) {
    return {
      current: Math.min(longest, Math.max(1, target)),
      target,
      unlockedAt: null,
      events: [],
    }
  }
  const dayCount = hit.days.length / hit.units === 2 ? target * 2 : target
  const days = hit.days.slice(0, dayCount)
  const trigger = lastEventOf(days[days.length - 1])
  return {
    current: Math.min(longest, target),
    target,
    unlockedAt: trigger?.createdAt ?? null,
    events: flattenDays(days).slice(-8),
  }
}

function compoundOutcome(parts: { event: AppEvent | null }[]): Outcome {
  const achieved = parts.every((part) => part.event !== null)
  const events = parts
    .map((part) => part.event)
    .filter((event): event is AppEvent => event !== null)
  const unlockedAt = achieved
    ? events.reduce((latest, event) => (event.createdAt > latest ? event.createdAt : latest), '')
    : null
  return {
    current: parts.filter((part) => part.event !== null).length,
    target: parts.length,
    unlockedAt: unlockedAt || null,
    events: achieved ? events : [],
  }
}

function maxOutcome(input: {
  value: number
  target: number
  trigger: AppEvent | null
  events: AppEvent[]
}): Outcome {
  const unlocked = input.target > 0 && input.value >= input.target && input.trigger !== null
  return {
    current: Math.min(input.value, input.target),
    target: input.target,
    unlockedAt: unlocked ? (input.trigger?.createdAt ?? null) : null,
    events: unlocked ? input.events.slice(-8) : [],
  }
}

/* ------------------------------------------------------------------ *
 * 成就清单（28 条）
 * ------------------------------------------------------------------ */

export interface AchievementDefinition {
  id: string
  name: string
  category: AchievementCategory
  rarity: AchievementRarity
  hidden?: boolean
  condition: string
  reward: AchievementReward
  judge: (metrics: Metrics, context: AchievementContext) => Outcome
}

const TITLE = (title: string): AchievementReward => ({ kind: 'title', title })
const BADGE: AchievementReward = { kind: 'badge' }
const DECO = (decorationId: string, decorationName: string): AchievementReward => ({
  kind: 'decoration',
  decorationId,
  decorationName,
})
const DECO_ENTRANCE = (
  decorationId: string,
  decorationName: string,
  entranceId = 'legendary-arrival',
): AchievementReward => ({
  kind: 'decorationEntrance',
  decorationId,
  decorationName,
  entranceId,
})

export const ACHIEVEMENT_DEFINITIONS: readonly AchievementDefinition[] = [
  {
    id: 'S01',
    name: '第一天，先活下来',
    category: 'streak',
    rarity: 'common',
    condition: '完成第一次打卡',
    reward: BADGE,
    judge: (m) => firstEventOutcome(m.firstCheckin),
  },
  {
    id: 'S02',
    name: '七天不痒',
    category: 'streak',
    rarity: 'rare',
    condition: '自然连续打卡 7 天',
    reward: TITLE('七天不痒'),
    judge: (m) => runOutcome(m.runs, 7),
  },
  {
    id: 'S03',
    name: '十四天，还在',
    category: 'streak',
    rarity: 'rare',
    condition: '自然连续打卡 14 天',
    reward: TITLE('还在的人'),
    judge: (m) => runOutcome(m.runs, 14),
  },
  {
    id: 'S04',
    name: '它开始认你的脚步声',
    category: 'streak',
    rarity: 'epic',
    condition: '自然连续打卡 30 天',
    reward: DECO('ach-doormat', '门口的小垫子'),
    judge: (m) => runOutcome(m.runs, 30),
  },
  {
    id: 'S05',
    name: '一百天，它没跑',
    category: 'streak',
    rarity: 'legendary',
    condition: '自然连续打卡 100 天',
    reward: DECO_ENTRANCE('ach-hundred-day', '百日记号'),
    judge: (m) => runOutcome(m.runs, 100),
  },
  {
    id: 'S06',
    name: '断了一次，又爬回来',
    category: 'streak',
    rarity: 'rare',
    condition: '断签后 7 个自然日内再次打卡',
    reward: TITLE('爬回来的人'),
    judge: (m) => {
      if (!m.gapReturn) return { current: 0, target: 1, unlockedAt: null, events: [] }
      const previous = lastEventOf(m.gapReturn.previous)
      const next = lastEventOf(m.gapReturn.next)
      const events = [previous, next].filter((event): event is AppEvent => event !== null)
      return {
        current: 1,
        target: 1,
        unlockedAt: next?.createdAt ?? null,
        events,
      }
    },
  },
  {
    id: 'S07',
    name: '月度在场证明',
    category: 'streak',
    rarity: 'rare',
    condition: '单月真实打卡 25 天',
    reward: TITLE('在场证明'),
    judge: (m) => {
      const month = [...m.monthlyManual.entries()].sort(
        (a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]),
      )[0]
      const days = month?.[1] ?? []
      const trigger = lastEventOf(days[24])
      return maxOutcome({
        value: days.length,
        target: 25,
        trigger,
        events: flattenDays(days.slice(0, 25)),
      })
    },
  },
  {
    id: 'S10',
    name: '一个不落',
    category: 'streak',
    rarity: 'epic',
    condition: '单日全勤累计 20 天',
    reward: DECO('ach-flower', '满分小红花'),
    judge: (m) => {
      const trigger = lastEventOf(m.perfectDays[19])
      return maxOutcome({
        value: m.perfectDays.length,
        target: 20,
        trigger,
        events: flattenDays(m.perfectDays.slice(0, 20)),
      })
    },
  },
  {
    id: 'S11',
    name: '周末也没荒',
    category: 'streak',
    rarity: 'rare',
    hidden: true,
    condition: '连续 4 个周末（周六与周日都打卡）',
    reward: TITLE('周末在岗'),
    judge: (m) => runOutcome(m.weekendRuns, 4),
  },
  {
    id: 'I01',
    name: '第一口',
    category: 'interaction',
    rarity: 'common',
    condition: '第一次喂养',
    reward: BADGE,
    judge: (m) => firstEventOutcome(m.firstFeed),
  },
  {
    id: 'I02',
    name: '食堂常客',
    category: 'interaction',
    rarity: 'common',
    condition: '累计喂养 50 次',
    reward: BADGE,
    judge: (m) => countOutcome(m.feedEvents, 50),
  },
  {
    id: 'I03',
    name: '专业饲养员',
    category: 'interaction',
    rarity: 'epic',
    condition: '累计喂养 200 次',
    reward: DECO('ach-apron', '饲养员围裙'),
    judge: (m) => countOutcome(m.feedEvents, 200),
  },
  {
    id: 'I04',
    name: '米其林评委',
    category: 'interaction',
    rarity: 'rare',
    condition: '喂过全部食物品类各至少 1 次',
    reward: TITLE('米其林评委'),
    judge: (m, context) => {
      const target = context.foodIds?.length ?? 0
      const trigger = m.feedFoodTrigger
      return maxOutcome({
        value: m.fedFoodIds.size,
        target,
        trigger,
        events: m.feedFirstByFood,
      })
    },
  },
  {
    id: 'I05',
    name: '冰箱管理大师',
    category: 'interaction',
    rarity: 'common',
    hidden: true,
    condition: '库存首次达到上限',
    reward: BADGE,
    judge: (m, context) => firstEventOutcome(context.inventoryLimit ? m.inventoryLimitHit : null),
  },
  {
    id: 'I06',
    name: '时光倒流（收费版）',
    category: 'interaction',
    rarity: 'common',
    condition: '第一次使用补签',
    reward: BADGE,
    judge: (m) => firstEventOutcome(m.firstMakeup),
  },
  {
    id: 'I07',
    name: '我记性好，但我原谅你',
    category: 'interaction',
    rarity: 'rare',
    condition: '补签后该自然月继续打卡 15 天',
    reward: TITLE('原谅你了'),
    judge: (m) => {
      const { count, trigger, makeup, checkins } = m.maxMakeupMonthDays
      const events = [...(makeup ? [makeup] : []), ...checkins]
      return maxOutcome({
        value: count,
        target: 15,
        trigger,
        events,
      })
    },
  },
  {
    id: 'I08',
    name: '改名一时爽',
    category: 'interaction',
    rarity: 'common',
    condition: '累计改名 3 次',
    reward: BADGE,
    judge: (m) => countOutcome(m.interactions.rename, 3),
  },
  {
    id: 'I09',
    name: '摸摸头管理员',
    category: 'interaction',
    rarity: 'common',
    condition: '累计抚摸 30 次',
    reward: BADGE,
    judge: (m) => countOutcome(m.interactions.stroke, 30),
  },
  {
    id: 'I10',
    name: '一键补货学家',
    category: 'interaction',
    rarity: 'common',
    condition: '使用一键补货 20 次',
    reward: BADGE,
    judge: (m) => countOutcome(m.interactions.restock, 20),
  },
  {
    id: 'C01',
    name: '破壳',
    category: 'collection',
    rarity: 'common',
    condition: '阶段达到 2（熟悉）',
    reward: BADGE,
    judge: (m) => stageOutcome(m, 2),
  },
  {
    id: 'C02',
    name: '抽条',
    category: 'collection',
    rarity: 'rare',
    condition: '阶段达到 3（亲密）',
    reward: TITLE('抽条了'),
    judge: (m) => stageOutcome(m, 3),
  },
  {
    id: 'C03',
    name: '成年了，恭喜',
    category: 'collection',
    rarity: 'legendary',
    condition: '阶段达到 4（羁绊）',
    reward: DECO_ENTRANCE('ach-bond-ring', '羁绊之环'),
    judge: (m) => stageOutcome(m, 4),
  },
  {
    id: 'C04',
    name: '换个壳',
    category: 'collection',
    rarity: 'common',
    condition: '第一次更换装饰',
    reward: BADGE,
    judge: (m) => firstEventOutcome(m.firstEquip),
  },
  {
    id: 'C05',
    name: '衣帽间',
    category: 'collection',
    rarity: 'epic',
    condition: '拥有全部商店装饰',
    reward: DECO('ach-wardrobe-plate', '衣帽间铭牌'),
    judge: (m, context) =>
      maxOutcome({
        value: m.ownedDecorations.size,
        target: context.decorationIds?.length ?? 0,
        trigger: m.decorationCollectionTrigger,
        events: m.ordered.filter(
          (event) =>
            event.kind === 'decorationPurchase' && m.ownedDecorations.has(event.decorationId),
        ),
      }),
  },
  {
    id: 'C06',
    name: '布景师',
    category: 'collection',
    rarity: 'epic',
    condition: '阶段 4 且换过装饰',
    reward: DECO('ach-director-chair', '导演椅'),
    judge: (m) => compoundOutcome([{ event: m.stageEvents[3] ?? null }, { event: m.firstEquip }]),
  },
  {
    id: 'C07',
    name: '吃过蛋糕的那一天',
    category: 'collection',
    rarity: 'common',
    condition: '首次获得特别料理',
    reward: BADGE,
    judge: (m) => firstEventOutcome(m.feastEvents[0] ?? null),
  },
  {
    id: 'C08',
    name: '料理图鉴',
    category: 'collection',
    rarity: 'epic',
    condition: '累计获得 3 份特别料理',
    reward: DECO('ach-menu-stand', '菜单立牌'),
    judge: (m) =>
      maxOutcome({
        value: m.feastQuantity,
        target: 3,
        trigger: m.feastTrigger,
        events: m.feastEvents,
      }),
  },
  {
    id: 'C09',
    name: '味道记忆',
    category: 'collection',
    rarity: 'rare',
    condition: '食物图鉴集齐',
    reward: TITLE('有记忆的舌头'),
    judge: (m, context) =>
      maxOutcome({
        value: m.obtainedFoodIds.size,
        target: context.foodIds?.length ?? 0,
        trigger: m.foodCollectionTrigger,
        events: m.foodFirstEvents,
      }),
  },
]

function stageOutcome(metrics: Metrics, target: number): Outcome {
  if (metrics.stageCount < target) {
    return {
      current: Math.min(metrics.stageCount, target),
      target,
      unlockedAt: null,
      events: [],
    }
  }
  const events = metrics.stageEvents
    .slice(0, target)
    .filter((event): event is AppEvent => event !== null)
  return {
    current: target,
    target,
    unlockedAt: events[events.length - 1]?.createdAt ?? null,
    events,
  }
}

function rewardLabel(reward: AchievementReward): string {
  if (reward.kind === 'badge') return '勋章'
  if (reward.kind === 'title') return `称号「${reward.title}」`
  if (reward.kind === 'decoration') return `专属装饰「${reward.decorationName}」`
  return `专属装饰「${reward.decorationName}」 + 专属入场动作`
}

function uniqueEventIds(events: readonly AppEvent[]): string[] {
  const ids: string[] = []
  const seen = new Set<string>()
  for (const event of events) {
    if (seen.has(event.id)) continue
    seen.add(event.id)
    ids.push(event.id)
  }
  return ids.slice(-8)
}

/**
 * 事件流 → 28 条成就视图。纯函数：不读存储、不写事件、不依赖当前时间。
 * 未解锁时 evidence 为空；unlockedAt 取首次满足条件的事件时间。
 */
export function deriveAchievements(
  events: readonly AppEvent[],
  context: AchievementContext = {},
): AchievementView[] {
  const metrics = buildMetrics(events, context)

  return ACHIEVEMENT_DEFINITIONS.map((definition) => {
    const outcome = definition.judge(metrics, context)
    const target = Math.max(1, outcome.target)
    const unlocked = outcome.unlockedAt !== null
    const current = unlocked ? target : Math.min(outcome.current, Math.max(0, target - 1))

    return {
      id: definition.id,
      name: definition.name,
      category: definition.category,
      rarity: definition.rarity,
      hidden: definition.hidden === true,
      condition: definition.condition,
      unlocked,
      unlockedAt: outcome.unlockedAt,
      evidence: unlocked ? uniqueEventIds(outcome.events) : [],
      progress: { current, target },
      reward: definition.reward,
      rewardLabel: rewardLabel(definition.reward),
    }
  })
}

export function summarizeAchievements(
  achievements: readonly AchievementView[],
): AchievementSummary {
  const summary: AchievementSummary = {
    total: achievements.length,
    unlocked: 0,
    byCategory: {
      streak: { total: 0, unlocked: 0 },
      interaction: { total: 0, unlocked: 0 },
      collection: { total: 0, unlocked: 0 },
    },
    byRarity: {
      common: { total: 0, unlocked: 0 },
      rare: { total: 0, unlocked: 0 },
      epic: { total: 0, unlocked: 0 },
      legendary: { total: 0, unlocked: 0 },
    },
  }

  for (const achievement of achievements) {
    summary.byCategory[achievement.category].total += 1
    summary.byRarity[achievement.rarity].total += 1
    if (!achievement.unlocked) continue
    summary.unlocked += 1
    summary.byCategory[achievement.category].unlocked += 1
    summary.byRarity[achievement.rarity].unlocked += 1
  }

  return summary
}

/** 已解锁成就带来的限定装饰 id（去重、按成就顺序） */
export function achievementDecorationIds(achievements: readonly AchievementView[]): string[] {
  const ids: string[] = []
  for (const achievement of achievements) {
    if (!achievement.unlocked) continue
    const reward = achievement.reward
    if (reward.kind === 'decoration' || reward.kind === 'decorationEntrance') {
      if (!ids.includes(reward.decorationId)) ids.push(reward.decorationId)
    }
  }
  return ids
}

export function findAchievement(
  achievements: readonly AchievementView[],
  id: string,
): AchievementView | null {
  return achievements.find((achievement) => achievement.id === id) ?? null
}
