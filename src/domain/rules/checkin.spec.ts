import { describe, expect, it } from 'vitest'

import { CHECKIN_REWARD_CONFIG, type CheckinRewardConfig } from '@/domain/constants/economy'
import { settleDailyCheckin } from '@/domain/rules/checkin'

const baseInput = {
  streakDays: 1,
  isPerfectAttendance: false,
  alreadySettledToday: false,
}

describe('settleDailyCheckin', () => {
  it('普通打卡只发放基础 15 分', () => {
    const result = settleDailyCheckin(baseInput)

    expect(result.settled).toBe(true)
    expect(result.points).toBe(15)
    expect(result.rawPoints).toBe(15)
    expect(result.capped).toBe(false)
  })

  it('全勤额外加 10 分', () => {
    const result = settleDailyCheckin({ ...baseInput, isPerfectAttendance: true })

    expect(result.points).toBe(25)
    expect(result.breakdown.perfectAttendanceBonus).toBe(10)
  })

  it('连续 7 天触发连续加成，连续 6 天不触发', () => {
    const sixDays = settleDailyCheckin({ ...baseInput, streakDays: 6 })
    const sevenDays = settleDailyCheckin({ ...baseInput, streakDays: 7 })

    expect(sixDays.breakdown.streakBonus).toBe(0)
    expect(sixDays.points).toBe(15)
    expect(sevenDays.breakdown.streakBonus).toBe(10)
    expect(sevenDays.points).toBe(25)
  })

  it('基础 + 全勤 + 连续加成合计正好等于默认上限 35', () => {
    const result = settleDailyCheckin({
      ...baseInput,
      streakDays: 30,
      isPerfectAttendance: true,
    })

    expect(result.rawPoints).toBe(35)
    expect(result.points).toBe(35)
    expect(result.capped).toBe(false)
    expect(CHECKIN_REWARD_CONFIG.dailyCap).toBe(35)
  })

  it('超过上限时按上限截断并标记 capped', () => {
    const config: CheckinRewardConfig = {
      ...CHECKIN_REWARD_CONFIG,
      dailyCap: 30,
    }

    const result = settleDailyCheckin(
      { ...baseInput, streakDays: 10, isPerfectAttendance: true },
      config,
    )

    expect(result.rawPoints).toBe(35)
    expect(result.points).toBe(30)
    expect(result.capped).toBe(true)
  })

  it('当天已结算时不再重复发放', () => {
    const result = settleDailyCheckin({
      ...baseInput,
      streakDays: 10,
      isPerfectAttendance: true,
      alreadySettledToday: true,
    })

    expect(result.settled).toBe(false)
    expect(result.points).toBe(0)
    expect(result.rawPoints).toBe(0)
    expect(result.breakdown).toEqual({
      basePoints: 0,
      perfectAttendanceBonus: 0,
      streakBonus: 0,
    })
  })
})
