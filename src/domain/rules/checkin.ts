import { CHECKIN_REWARD_CONFIG, type CheckinRewardConfig } from '@/domain/constants/economy'

export interface CheckinSettlementInput {
  /** 含当天在内的连续打卡天数 */
  streakDays: number
  /** 当天是否满足全勤条件 */
  isPerfectAttendance: boolean
  /** 当天是否已经结算过，保证每日只结算一次 */
  alreadySettledToday: boolean
}

export interface CheckinBreakdown {
  basePoints: number
  perfectAttendanceBonus: number
  streakBonus: number
}

export interface CheckinSettlementResult {
  /** 本次是否产生结算 */
  settled: boolean
  /** 实际发放积分（已应用上限） */
  points: number
  /** 应用上限前的积分合计 */
  rawPoints: number
  /** 是否触发了单日上限 */
  capped: boolean
  breakdown: CheckinBreakdown
}

const EMPTY_BREAKDOWN: CheckinBreakdown = {
  basePoints: 0,
  perfectAttendanceBonus: 0,
  streakBonus: 0,
}

export function settleDailyCheckin(
  input: CheckinSettlementInput,
  config: CheckinRewardConfig = CHECKIN_REWARD_CONFIG,
): CheckinSettlementResult {
  if (input.alreadySettledToday) {
    return {
      settled: false,
      points: 0,
      rawPoints: 0,
      capped: false,
      breakdown: { ...EMPTY_BREAKDOWN },
    }
  }

  const breakdown: CheckinBreakdown = {
    basePoints: config.basePoints,
    perfectAttendanceBonus: input.isPerfectAttendance ? config.perfectAttendanceBonus : 0,
    streakBonus: input.streakDays >= config.streakBonusMinDays ? config.streakBonus : 0,
  }

  const rawPoints = breakdown.basePoints + breakdown.perfectAttendanceBonus + breakdown.streakBonus
  const points = Math.min(rawPoints, config.dailyCap)

  return {
    settled: true,
    points,
    rawPoints,
    capped: rawPoints > config.dailyCap,
    breakdown,
  }
}
