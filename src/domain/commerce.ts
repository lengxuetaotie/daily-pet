import type { StarReason } from './types'

/** 食物商品定义；数值由 config 层提供，domain 不写死价格 */
export interface FoodDefinition {
  id: string
  name: string
  icon: string
  /** 兑换单份消耗积分 */
  points: number
  /** 单份提供亲密度 */
  intimacy: number
  /** 每日限购份数；null 表示不限购 */
  dailyLimit: number | null
  /** 需要已解锁的阶段数（0 表示一开始就能买） */
  unlockStageCount: number
  /** false 表示不售卖，仅由里程碑 / 进化赠送 */
  purchasable: boolean
  description: string
}

export interface DecorationDefinition {
  id: string
  name: string
  icon: string
  /** 用星星兑换的单价 */
  costStars: number
  description: string
}

export interface StarRewardTable {
  /** 每解锁一个阶段奖励的星星（已解锁 N 个阶段即累计 N 份） */
  stageUp: number
  streak7: number
  streak30: number
  days100: number
}

export interface StarAward {
  reason: Exclude<StarReason, 'redeem'>
  stars: number
}

/**
 * 星星奖励计划：按「目标总量 - 已发放」计算缺口，保证重放不会重复发奖。
 */
export function planStarRewards(input: {
  rewards: StarRewardTable
  reachedStageCount: number
  grantedStars: Readonly<Partial<Record<StarReason, number>>>
  currentStreak: number
  longestStreak: number
  totalCheckinDays: number
}): StarAward[] {
  const { rewards, reachedStageCount, grantedStars, longestStreak, totalCheckinDays } = input
  const awards: StarAward[] = []

  const stageTarget = reachedStageCount * rewards.stageUp
  const stageDelta = stageTarget - (grantedStars.stageUp ?? 0)
  if (stageDelta > 0) awards.push({ reason: 'stageUp', stars: stageDelta })

  if (longestStreak >= 7 && (grantedStars.streak7 ?? 0) <= 0) {
    awards.push({ reason: 'streak7', stars: rewards.streak7 })
  }
  if (longestStreak >= 30 && (grantedStars.streak30 ?? 0) <= 0) {
    awards.push({ reason: 'streak30', stars: rewards.streak30 })
  }
  if (totalCheckinDays >= 100 && (grantedStars.days100 ?? 0) <= 0) {
    awards.push({ reason: 'days100', stars: rewards.days100 })
  }

  return awards
}

export type FeedBlockReason = 'unknown_food' | 'daily_limit_reached' | 'out_of_stock'

export type FeedSettlementResult =
  | { ok: true; foodId: string; foodName: string; intimacy: number }
  | { ok: false; reason: FeedBlockReason }

/** 喂养只校验次数与库存；积分在兑换时已扣除，喂养不再扣分 */
export function settleFeed(input: {
  food: FoodDefinition | null
  fedCountToday: number
  dailyLimit: number
  inventory: Readonly<Record<string, number>>
}): FeedSettlementResult {
  const { food, fedCountToday, dailyLimit, inventory } = input
  // 先判每日上限：库存被吃完时也应告诉用户「今天喂满了」而不是「没食物」
  if (fedCountToday >= dailyLimit) return { ok: false, reason: 'daily_limit_reached' }
  if (!food) return { ok: false, reason: 'unknown_food' }
  if ((inventory[food.id] ?? 0) <= 0) return { ok: false, reason: 'out_of_stock' }

  return { ok: true, foodId: food.id, foodName: food.name, intimacy: food.intimacy }
}

export type PurchaseBlockReason =
  | 'unknown_food'
  | 'not_purchasable'
  | 'locked'
  | 'daily_limit_reached'
  | 'inventory_full'
  | 'insufficient_balance'
  | 'invalid_quantity'

export interface FoodPurchasePlan {
  foodId: string
  foodName: string
  quantity: number
  unitCost: number
  totalCost: number
}

export type FoodPurchaseResult =
  | { ok: true; plan: FoodPurchasePlan }
  | { ok: false; reason: PurchaseBlockReason }

/** 单次直接购买（指定食物与份数） */
export function planFoodPurchase(input: {
  food: FoodDefinition | null
  quantity: number
  balance: number
  inventoryTotal: number
  inventoryLimit: number
  unlockStageCount: number
  purchasedToday: number
}): FoodPurchaseResult {
  const { food, quantity, balance, inventoryTotal, inventoryLimit, unlockStageCount } = input
  if (!food) return { ok: false, reason: 'unknown_food' }
  if (!food.purchasable) return { ok: false, reason: 'not_purchasable' }
  if (!Number.isInteger(quantity) || quantity <= 0) return { ok: false, reason: 'invalid_quantity' }
  if (unlockStageCount < food.unlockStageCount) return { ok: false, reason: 'locked' }

  if (food.dailyLimit !== null && input.purchasedToday + quantity > food.dailyLimit) {
    return { ok: false, reason: 'daily_limit_reached' }
  }
  if (inventoryTotal + quantity > inventoryLimit) return { ok: false, reason: 'inventory_full' }

  const totalCost = food.points * quantity
  if (balance < totalCost) return { ok: false, reason: 'insufficient_balance' }

  return {
    ok: true,
    plan: {
      foodId: food.id,
      foodName: food.name,
      quantity,
      unitCost: food.points,
      totalCost,
    },
  }
}

export interface RestockLine {
  foodId: string
  foodName: string
  quantity: number
  unitCost: number
  subtotal: number
}

export interface RestockPlan {
  /** 按食物聚合的购买明细 */
  lines: RestockLine[]
  /** 本次补货总份数 */
  servings: number
  totalCost: number
  /** 今日还需要补的份数（按今日剩余喂养次数与库存上限取小） */
  needed: number
  /** 因积分 / 限购 / 库存上限没补满的份数 */
  shortfall: number
}

/**
 * 一键补货：按「今日还能喂几次」减去现有库存后自动组合食物。
 * 优先级：补满份数 > 亲密度更高 > 花费更少，保证结果确定且可解释。
 */
export function planRestock(input: {
  feedsRemaining: number
  balance: number
  inventoryTotal: number
  inventoryLimit: number
  foods: readonly FoodDefinition[]
  unlockStageCount: number
  todayPurchases: Readonly<Record<string, number>>
}): RestockPlan {
  const capacity = Math.max(0, input.inventoryLimit - input.inventoryTotal)
  const gap = Math.max(0, input.feedsRemaining - input.inventoryTotal)
  const needed = Math.min(gap, capacity)

  const empty: RestockPlan = { lines: [], servings: 0, totalCost: 0, needed, shortfall: needed }
  if (needed <= 0 || input.balance <= 0) return empty

  const candidates = input.foods
    .filter((food) => food.purchasable && food.unlockStageCount <= input.unlockStageCount)
    .map((food) => {
      const purchased = input.todayPurchases[food.id] ?? 0
      const dailyLeft = food.dailyLimit === null ? needed : Math.max(0, food.dailyLimit - purchased)
      return { food, max: Math.min(dailyLeft, needed) }
    })
    .filter((candidate) => candidate.max > 0)
    .sort((a, b) => a.food.id.localeCompare(b.food.id))

  if (candidates.length === 0) return empty

  let best = { quantities: [] as number[], servings: 0, intimacy: 0, cost: 0 }

  const search = (index: number, quantities: number[], servings: number, intimacy: number, cost: number) => {
    if (index === candidates.length) {
      if (servings === 0 || cost > input.balance) return
      const better =
        servings > best.servings ||
        (servings === best.servings &&
          (intimacy > best.intimacy || (intimacy === best.intimacy && cost < best.cost)))
      if (better) best = { quantities: [...quantities], servings, intimacy, cost }
      return
    }

    const candidate = candidates[index]
    if (!candidate) return
    for (let quantity = 0; quantity <= candidate.max; quantity += 1) {
      const nextCost = cost + quantity * candidate.food.points
      if (nextCost > input.balance) break
      if (servings + quantity > needed) break
      search(
        index + 1,
        [...quantities, quantity],
        servings + quantity,
        intimacy + quantity * candidate.food.intimacy,
        nextCost,
      )
    }
  }
  search(0, [], 0, 0, 0)

  if (best.servings === 0) return empty

  const lines: RestockLine[] = []
  best.quantities.forEach((quantity, index) => {
    const candidate = candidates[index]
    if (!candidate || quantity <= 0) return
    lines.push({
      foodId: candidate.food.id,
      foodName: candidate.food.name,
      quantity,
      unitCost: candidate.food.points,
      subtotal: candidate.food.points * quantity,
    })
  })

  return {
    lines,
    servings: best.servings,
    totalCost: best.cost,
    needed,
    shortfall: needed - best.servings,
  }
}

export type DecorationBlockReason =
  | 'unknown_decoration'
  | 'already_owned'
  | 'insufficient_stars'

export type DecorationPurchaseResult =
  | { ok: true; decorationId: string; decorationName: string; costStars: number }
  | { ok: false; reason: DecorationBlockReason }

/** 装饰只花星星，不影响任何成长数值 */
export function planDecorationPurchase(input: {
  decoration: DecorationDefinition | null
  stars: number
  owned: readonly string[]
}): DecorationPurchaseResult {
  const { decoration, stars, owned } = input
  if (!decoration) return { ok: false, reason: 'unknown_decoration' }
  if (owned.includes(decoration.id)) return { ok: false, reason: 'already_owned' }
  if (stars < decoration.costStars) return { ok: false, reason: 'insufficient_stars' }

  return {
    ok: true,
    decorationId: decoration.id,
    decorationName: decoration.name,
    costStars: decoration.costStars,
  }
}
