/**
 * 经济规则常量入口。
 * 所有数值均来自产品定稿规则，业务代码禁止再写死同等数字。
 */

export interface CheckinRewardConfig {
  /** 每日打卡基础积分 */
  basePoints: number
  /** 当日全勤额外积分 */
  perfectAttendanceBonus: number
  /** 连续打卡达到门槛的额外积分 */
  streakBonus: number
  /** 连续打卡加成所需的最少天数（含当天） */
  streakBonusMinDays: number
  /** 单日打卡结算积分上限 */
  dailyCap: number
}

/** 每日结算一次：基础 15 + 全勤 10 + 连续 7 天以上 10，上限 35 */
export const CHECKIN_REWARD_CONFIG: CheckinRewardConfig = {
  basePoints: 15,
  perfectAttendanceBonus: 10,
  streakBonus: 10,
  streakBonusMinDays: 7,
  dailyCap: 35,
}

export interface GrowthStage {
  /** 阶段序号，从 1 开始 */
  stage: number
  /** 进入该阶段所需的累计打卡天数 */
  requiredDays: number
}

/** 养成 4 阶段：累计 3 / 10 / 30 / 100 天 */
export const HABIT_GROWTH_STAGES: readonly GrowthStage[] = [
  { stage: 1, requiredDays: 3 },
  { stage: 2, requiredDays: 10 },
  { stage: 3, requiredDays: 30 },
  { stage: 4, requiredDays: 100 },
]

/**
 * 亲密度门槛：90 / 300 / 900 / 2900。
 * 亲密度等级从 1 开始，达到第 n 个门槛即提升到第 n + 1 级。
 */
export const INTIMACY_THRESHOLDS = [90, 300, 900, 2900] as const

/** 喂养每日次数上限 */
export const FEEDING_DAILY_LIMIT = 3
