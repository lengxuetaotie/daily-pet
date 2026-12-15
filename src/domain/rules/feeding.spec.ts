import { describe, expect, it } from 'vitest'

import { FEEDING_DAILY_LIMIT } from '@/domain/constants/economy'
import { gameplayConfig } from '@/config/gameplay'
import { checkFeeding, performFeeding, type FeedingConfig } from '@/domain/rules/feeding'

const config: FeedingConfig = {
  dailyLimit: 3,
  foodCost: { foodId: 'food-basic', points: 20 },
}

describe('checkFeeding', () => {
  it('默认配置每日上限 3 次，食物价格未配置时不可喂养', () => {
    expect(gameplayConfig.feeding.dailyLimit).toBe(FEEDING_DAILY_LIMIT)
    expect(gameplayConfig.feeding.foodCost).toBeNull()
    expect(
      checkFeeding({ fedCountToday: 0, availablePoints: 100 }, gameplayConfig.feeding),
    ).toEqual({ allowed: false, reason: 'cost_not_configured' })
  })

  it('食物消耗可配置且不写死在 domain 中', () => {
    expect(checkFeeding({ fedCountToday: 0, availablePoints: 19 }, config)).toEqual({
      allowed: false,
      reason: 'insufficient_points',
    })
    expect(checkFeeding({ fedCountToday: 0, availablePoints: 20 }, config)).toEqual({
      allowed: true,
    })
  })

  it('达到每日上限后不可继续喂养', () => {
    expect(checkFeeding({ fedCountToday: 2, availablePoints: 999 }, config)).toEqual({
      allowed: true,
    })
    expect(checkFeeding({ fedCountToday: 3, availablePoints: 999 }, config)).toEqual({
      allowed: false,
      reason: 'daily_limit_reached',
    })
  })

  it('每日上限本身也可配置', () => {
    const customConfig: FeedingConfig = { ...config, dailyLimit: 5 }
    expect(checkFeeding({ fedCountToday: 4, availablePoints: 999 }, customConfig).allowed).toBe(
      true,
    )
  })
})

describe('performFeeding', () => {
  it('喂养成功后扣除配置的积分并累加次数', () => {
    const result = performFeeding({ fedCountToday: 1, availablePoints: 100 }, config)

    expect(result.allowed).toBe(true)
    expect(result.costPoints).toBe(20)
    expect(result.nextState).toEqual({ fedCountToday: 2, availablePoints: 80 })
  })

  it('达到每日上限时状态保持不变', () => {
    const state = { fedCountToday: 3, availablePoints: 100 }
    const result = performFeeding(state, config)

    expect(result.allowed).toBe(false)
    expect(result.reason).toBe('daily_limit_reached')
    expect(result.costPoints).toBe(0)
    expect(result.nextState).toEqual(state)
  })

  it('食物价格未配置时不扣积分', () => {
    const state = { fedCountToday: 0, availablePoints: 100 }
    const result = performFeeding(state, gameplayConfig.feeding)

    expect(result.allowed).toBe(false)
    expect(result.nextState).toEqual(state)
    expect(result.costPoints).toBe(0)
  })
})
