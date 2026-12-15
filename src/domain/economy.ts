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
  /** 各阶段对应的亲密度门槛（Lv.2 按产品 V0.2 调整为 240） */
  stageIntimacy: [90, 240, 900, 2900],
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

