/**
 * 积分数值表与纯函数计算。
 * UI 与 store 不得出现魔法数字，产品调参只改这张表并同步单测。
 */

export const ECONOMY = {
  /** 当日至少完成 1 个启用习惯 */
  checkinBase: 15,
  /** 当日全部每日类习惯完成（周目标习惯不进分母） */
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

export interface ScoreBreakdownInput {
  /** 当日已完成的有效习惯数（含周目标习惯当天完成），只用来判定有没有基础分 */
  completed: number
  /** 当日计入全勤的每日类习惯数：daily / count，周目标习惯一律不计入 */
  dailyRequired: number
  /** 当日已完成的每日类习惯数 */
  dailyCompleted: number
  naturalStreak: number
}

/**
 * 每日打卡积分明细（每日结算一次）。
 * 当日无完成习惯时所有加成均不生效，返回 0 分。
 * 全勤只按每日类习惯判定：周目标习惯没做不进分母，做了也不会让全勤变成"超额完成"。
 */
export function buildScoreBreakdown(input: ScoreBreakdownInput): ScoreBreakdown {
  const { completed, dailyRequired, dailyCompleted, naturalStreak } = input
  const hasCheckin = completed > 0
  const items: ScoreBreakdownItem[] = [
    { key: 'base', points: ECONOMY.checkinBase, applied: hasCheckin },
    {
      key: 'allHabits',
      // 每日类习惯全部完成即算全勤；今天本来就没有每日类习惯时视为不设门槛
      points: ECONOMY.allHabitsBonus,
      applied: hasCheckin && dailyCompleted >= dailyRequired,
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
export function calcDailyCheckinPoints(input: ScoreBreakdownInput): number {
  return buildScoreBreakdown(input).total
}
