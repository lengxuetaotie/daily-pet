/**
 * 喂养规则完全由外部配置驱动。
 * 当前产品方向是「积分在商城兑换食物」，单次喂养消耗由商城商品定价决定，
 * 因此这里只描述结构与判定逻辑，不写死任何食物价格。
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
