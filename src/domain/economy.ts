/**
 * 积分数值表与纯函数计算。
 * UI 与 store 不得出现魔法数字，产品调参只改这张表并同步单测。
 */

export const ECONOMY = {
  /** 当日至少完成 1 个启用习惯 */
  checkinBase: 15,
  /** 当日全部启用习惯完成 */
  allHabitsBonus: 10,
  /** 当日结算时自然连续天数 ≥ 7 */
  streak7Bonus: 10,
  /** 打卡单日硬上限 */
  checkinDailyCap: 35,
  /** 喂养每日次数上限 */
  feedDailyLimit: 3,
  /** 养成 4 阶段所需累计打卡天数 */
  stageDays: [3, 10, 30, 100],
  /** 各阶段对应的亲密度门槛 */
  stageIntimacy: [90, 300, 900, 2900],
} as const

export type ScoreItemKey = 'base' | 'allHabits' | 'streak7'

export interface ScoreBreakdownItem {
  key: ScoreItemKey
  points: number
  /** 本次结算是否生效，用于 UI 解释"为什么是这些分" */
  applied: boolean
}

export interface ScoreBreakdown {
  /** 应用单日上限后的结果 */
  total: number
  /** 上限前的合计，便于解释被封顶 */
  rawTotal: number
  capApplied: boolean
  items: ScoreBreakdownItem[]
}

/**
 * 每日打卡积分明细（每日结算一次）。
 * 当日无完成习惯时所有加成均不生效，返回 0 分。
 */
export function buildScoreBreakdown(
  completed: number,
  active: number,
  naturalStreak: number,
): ScoreBreakdown {
  const hasCheckin = completed > 0
  const items: ScoreBreakdownItem[] = [
    { key: 'base', points: ECONOMY.checkinBase, applied: hasCheckin },
    {
      key: 'allHabits',
      points: ECONOMY.allHabitsBonus,
      applied: hasCheckin && completed >= active,
    },
    {
      key: 'streak7',
      points: ECONOMY.streak7Bonus,
      applied: hasCheckin && naturalStreak >= 7,
    },
  ]

  const rawTotal = items.reduce((sum, item) => sum + (item.applied ? item.points : 0), 0)
  const total = Math.min(rawTotal, ECONOMY.checkinDailyCap)

  return { total, rawTotal, capApplied: rawTotal > total, items }
}

/** 每日打卡积分（每日结算一次），等价于明细的 total */
export function calcDailyCheckinPoints(
  completed: number,
  active: number,
  naturalStreak: number,
): number {
  return buildScoreBreakdown(completed, active, naturalStreak).total
}

/**
 * 喂养规则由外部配置驱动。
 * 产品正在调整为「积分在商城兑换食物」，单次消耗由商城商品定价决定，
 * 因此这里只定义结构与判定逻辑，不写死食物价格。
 */

export interface FeedingCost {
  /** 商城食物商品 ID */
  foodId: string
  /** 单次喂养消耗的积分 */
  points: number
}

export interface FeedingConfig {
  /** 每日喂养次数上限 */
  dailyLimit: number
  /** 单次喂养消耗；未定价时为 null */
  foodCost: FeedingCost | null
}

export interface FeedingState {
  /** 今日已喂养次数 */
  fedCountToday: number
  /** 当前可用积分 */
  availablePoints: number
}

export type FeedingBlockReason =
  'daily_limit_reached' | 'cost_not_configured' | 'insufficient_points'

export interface FeedingCheckResult {
  allowed: boolean
  reason?: FeedingBlockReason
}

export interface FeedingResult extends FeedingCheckResult {
  /** 本次实际消耗积分，未执行时为 0 */
  costPoints: number
  /** 执行后的状态；未执行时保持原状态 */
  nextState: FeedingState
}

export function checkFeeding(state: FeedingState, config: FeedingConfig): FeedingCheckResult {
  if (state.fedCountToday >= config.dailyLimit) {
    return { allowed: false, reason: 'daily_limit_reached' }
  }

  if (!config.foodCost) {
    return { allowed: false, reason: 'cost_not_configured' }
  }

  if (state.availablePoints < config.foodCost.points) {
    return { allowed: false, reason: 'insufficient_points' }
  }

  return { allowed: true }
}

export function performFeeding(state: FeedingState, config: FeedingConfig): FeedingResult {
  const check = checkFeeding(state, config)

  if (!check.allowed || !config.foodCost) {
    return {
      ...check,
      costPoints: 0,
      nextState: { ...state },
    }
  }

  return {
    allowed: true,
    costPoints: config.foodCost.points,
    nextState: {
      fedCountToday: state.fedCountToday + 1,
      availablePoints: state.availablePoints - config.foodCost.points,
    },
  }
}
