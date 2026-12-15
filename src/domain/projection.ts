import { resolveMood } from './appearance'
import { monthKeyOf } from './calendar'
import { buildScoreBreakdown, ECONOMY, type ScoreBreakdown } from './economy'
import { listActiveHabits } from './habits'
import { projectInventory, type InventoryBatch } from './inventory'
import { countMakeupCards } from './makeup'
import {
  calcCurrentStreak,
  calcLongestStreak,
  collectCheckinDays,
  collectManualCheckinDates,
} from './streak'
import type { AppEvent, Habit, LocalDate, Mood } from './types'

export interface ThresholdProgress {
  current: number
  target: number
  remaining: number
}

export interface StageProgress {
  /** 下一阶段序号；已达最高阶段时为 null */
  nextStageIndex: number | null
  days: ThresholdProgress | null
  intimacy: ThresholdProgress | null
}

export interface AppProjection {
  today: LocalDate
  totalCheckinDays: number
  currentStreak: number
  longestStreak: number
  /** 累计打卡事件条数（不含补签） */
  totalCheckinEvents: number
  checkinDates: LocalDate[]
  todayCompletedHabitIds: string[]
  todayPoints: number
  intimacy: number
  balance: number
  stars: number
  mood: Mood
  lastCheckinDate: LocalDate | null
  /** 已解锁阶段数 0..4 */
  reachedStageCount: number
  /** 当前展示阶段 0..3（未解锁任何阶段时为 0） */
  stageIndex: number
  /** 历史最高已解锁阶段数（0..4），保证阶段只增不减 */
  maxStageReached: number
  stageProgress: StageProgress
  todayBreakdown: ScoreBreakdown
  activeHabitIds: string[]
  /** 库存批次（先进先出） */
  inventoryBatches: InventoryBatch[]
  /** 各食物剩余份数 */
  inventoryQuantities: Record<string, number>
  inventoryTotal: number
  /** 今日页自动喂养会吃掉的最老批次食物 */
  oldestFoodId: string | null
  /** 今日已喂养次数 */
  fedCountToday: number
  /** 今日各食物已购买份数（用于限购） */
  todayPurchases: Record<string, number>
  /** 已拥有的装饰 id */
  ownedDecorations: string[]
  /** 当前佩戴的装饰；null 表示未佩戴 */
  equippedDecoration: string | null
  /** 可用的补签卡 */
  makeupCards: number
  /** 本月（按被补日期归属）已补签天数 */
  makeupUsedThisMonth: number
  /** 各月已补签天数，key 为 YYYY-MM */
  makeupUsedByMonth: Record<string, number>
}

export interface ProjectionInput {
  events: readonly AppEvent[]
  habits: readonly Habit[]
  today: LocalDate
  /** 历史最高已解锁阶段数（0..4），保证阶段只增不减（即使调高阈值也不掉阶） */
  maxStageReached?: number
}

function maxDate(dates: ReadonlySet<LocalDate>): LocalDate | null {
  let latest: LocalDate | null = null
  for (const date of dates) {
    if (latest === null || date > latest) latest = date
  }
  return latest
}

function thresholdProgress(current: number, target: number): ThresholdProgress {
  return { current, target, remaining: Math.max(0, target - current) }
}

/** 事件日志 → 派生状态；不做任何 IO，重放结果与重启后完全一致 */
export function projectAppState(input: ProjectionInput): AppProjection {
  const { events, habits, today } = input

  const manualDates = collectManualCheckinDates(events)
  const allCheckinDates = collectCheckinDays(events)
  const totalCheckinDays = allCheckinDates.size
  const currentStreak = calcCurrentStreak(manualDates, today)
  const longestStreak = calcLongestStreak(manualDates)

  const activeHabits = listActiveHabits(habits)
  const activeHabitIds = activeHabits.map((habit) => habit.id)
  const activeIdSet = new Set(activeHabitIds)

  const todayEvents = events.filter(
    (event): event is Extract<AppEvent, { kind: 'checkin' }> =>
      event.date === today && event.kind === 'checkin' && activeIdSet.has(event.habitId),
  )
  const todayCompletedHabitIds = [...new Set(todayEvents.map((event) => event.habitId))]
  const todayPoints = events.reduce(
    (sum, event) => (event.kind === 'checkin' && event.date === today ? sum + event.intimacy : sum),
    0,
  )

  let intimacy = 0
  let balance = 0
  let stars = 0
  let totalCheckinEvents = 0
  let fedCountToday = 0
  const todayPurchases: Record<string, number> = {}
  const ownedDecorations = new Set<string>()
  let equippedDecoration: string | null = null
  const makeupUsedByMonth: Record<string, number> = {}

  for (const event of events) {
    switch (event.kind) {
      case 'checkin':
        intimacy += event.intimacy
        balance += event.balance
        totalCheckinEvents += 1
        break
      case 'feed':
        intimacy += event.intimacy
        balance += event.balance
        if (event.date === today) fedCountToday += 1
        break
      case 'makeup':
        balance -= event.cost
        makeupUsedByMonth[monthKeyOf(event.date)] =
          (makeupUsedByMonth[monthKeyOf(event.date)] ?? 0) + 1
        break
      case 'makeupCardGrant':
        break
      case 'star':
        stars += event.stars
        break
      case 'foodPurchase':
        // 积分在兑换时扣除
        balance -= event.totalCost
        if (event.date === today) {
          todayPurchases[event.foodId] = (todayPurchases[event.foodId] ?? 0) + event.quantity
        }
        break
      case 'foodGrant':
        break
      case 'decorationPurchase':
        stars -= event.costStars
        ownedDecorations.add(event.decorationId)
        break
      case 'decorationEquip':
        // 只记外观，不参与任何成长数值
        equippedDecoration = event.decorationId
        break
      case 'appearanceSeen':
        break
    }
  }

  const inventory = projectInventory(events)

  let reachedStageCount = 0
  for (let index = 0; index < ECONOMY.stageDays.length; index += 1) {
    const requiredDays = ECONOMY.stageDays[index]
    const requiredIntimacy = ECONOMY.stageIntimacy[index]
    if (
      requiredDays !== undefined &&
      requiredIntimacy !== undefined &&
      totalCheckinDays >= requiredDays &&
      intimacy >= requiredIntimacy
    ) {
      reachedStageCount = index + 1
    }
  }

  const computedStageCount = reachedStageCount
  const maxStageReached = Math.min(
    Math.max(computedStageCount, input.maxStageReached ?? 0),
    ECONOMY.stageDays.length,
  )
  const stageIndex = Math.max(0, maxStageReached - 1)
  const nextStageIndex = maxStageReached >= ECONOMY.stageDays.length ? null : maxStageReached
  const nextDays = nextStageIndex === null ? undefined : ECONOMY.stageDays[nextStageIndex]
  const nextIntimacy = nextStageIndex === null ? undefined : ECONOMY.stageIntimacy[nextStageIndex]
  const stageProgress: StageProgress =
    nextStageIndex === null || nextDays === undefined || nextIntimacy === undefined
      ? { nextStageIndex: null, days: null, intimacy: null }
      : {
          nextStageIndex,
          days: thresholdProgress(totalCheckinDays, nextDays),
          intimacy: thresholdProgress(intimacy, nextIntimacy),
        }

  const todayBreakdown = buildScoreBreakdown(
    todayCompletedHabitIds.length,
    activeHabitIds.length,
    currentStreak,
  )

  return {
    today,
    totalCheckinDays,
    currentStreak,
    longestStreak,
    totalCheckinEvents,
    checkinDates: [...allCheckinDates].sort(),
    todayCompletedHabitIds,
    todayPoints,
    intimacy,
    balance,
    stars,
    mood: resolveMood(maxDate(manualDates), today),
    lastCheckinDate: maxDate(manualDates),
    reachedStageCount: maxStageReached,
    stageIndex,
    maxStageReached,
    stageProgress,
    todayBreakdown,
    activeHabitIds,
    inventoryBatches: inventory.batches,
    inventoryQuantities: inventory.quantities,
    inventoryTotal: inventory.total,
    oldestFoodId: inventory.oldestFoodId,
    fedCountToday,
    todayPurchases,
    ownedDecorations: [...ownedDecorations],
    equippedDecoration,
    makeupCards: countMakeupCards(events).available,
    makeupUsedThisMonth: makeupUsedByMonth[monthKeyOf(today)] ?? 0,
    makeupUsedByMonth,
  }
}
