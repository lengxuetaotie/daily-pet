import { describe, expect, it } from 'vitest'

import {
  DECORATION_IDS,
  DECORATIONS,
  FEAST_GRANTS,
  FOODS,
  INVENTORY_LIMIT,
  PURCHASABLE_FOODS,
  STAR_REWARDS,
  findFood,
} from '@/config/commerce'
import {
  planDecorationEquip,
  planDecorationPurchase,
  planFeastGrants,
  planFoodPurchase,
  planRestock,
  planStarRewards,
  settleFeed,
} from '@/domain/commerce'

const basic = findFood('basic')
const snack = findFood('snack')
const special = findFood('special')
const feast = findFood('feast')

function foodIds(lines: { foodId: string; quantity: number }[]) {
  return lines.map((line) => [line.foodId, line.quantity])
}

describe('商城食物目录', () => {
  it('四种食物数值与产品定稿一致', () => {
    expect(FOODS.map((food) => [food.id, food.points, food.intimacy])).toEqual([
      ['basic', 10, 10],
      ['snack', 6, 5],
      ['special', 18, 20],
      ['feast', 0, 30],
    ])
    expect(snack?.dailyLimit).toBe(2)
    expect(special?.dailyLimit).toBe(1)
    expect(special?.unlockStageCount).toBe(2)
    expect(feast?.purchasable).toBe(false)
    expect(PURCHASABLE_FOODS).toHaveLength(3)
    expect(INVENTORY_LIMIT).toBe(12)
  })

  it('装饰只用星星且不影响成长数值', () => {
    expect(DECORATIONS.map((decoration) => [decoration.id, decoration.costStars])).toEqual([
      ['scarf', 8],
      ['straw-hat', 12],
      ['star-charm', 20],
    ])
  })
})

describe('settleFeed', () => {
  it('有库存且未到上限时可以喂养，喂养不扣积分', () => {
    expect(
      settleFeed({
        food: basic,
        fedCountToday: 0,
        dailyLimit: 3,
        inventory: { basic: 1 },
      }),
    ).toEqual({ ok: true, foodId: 'basic', foodName: '基础干粮', intimacy: 10 })
  })

  it('达到每日上限后拒绝', () => {
    expect(
      settleFeed({ food: basic, fedCountToday: 3, dailyLimit: 3, inventory: { basic: 5 } }),
    ).toEqual({ ok: false, reason: 'daily_limit_reached' })
  })

  it('库存不足或食物不存在时拒绝', () => {
    expect(
      settleFeed({ food: snack, fedCountToday: 0, dailyLimit: 3, inventory: { basic: 1 } }),
    ).toEqual({ ok: false, reason: 'out_of_stock' })
    expect(
      settleFeed({ food: null, fedCountToday: 0, dailyLimit: 3, inventory: { basic: 1 } }),
    ).toEqual({ ok: false, reason: 'unknown_food' })
  })
})

describe('planFoodPurchase', () => {
  const base = {
    balance: 100,
    inventoryTotal: 0,
    inventoryLimit: INVENTORY_LIMIT,
    unlockStageCount: 0,
    purchasedToday: 0,
  }

  it('按定价结算并返回单价 / 总价', () => {
    const result = planFoodPurchase({ ...base, food: snack, quantity: 2 })

    expect(result).toEqual({
      ok: true,
      plan: { foodId: 'snack', foodName: '小零食', quantity: 2, unitCost: 6, totalCost: 12 },
    })
  })

  it('每日限购、解锁阶段、库存上限、积分不足都会被拦截', () => {
    expect(planFoodPurchase({ ...base, food: snack, quantity: 1, purchasedToday: 2 })).toEqual({
      ok: false,
      reason: 'daily_limit_reached',
    })
    expect(planFoodPurchase({ ...base, food: special, quantity: 1 })).toEqual({
      ok: false,
      reason: 'locked',
    })
    expect(
      planFoodPurchase({ ...base, food: basic, quantity: 1, inventoryTotal: INVENTORY_LIMIT }),
    ).toEqual({ ok: false, reason: 'inventory_full' })
    expect(planFoodPurchase({ ...base, food: basic, quantity: 1, balance: 5 })).toEqual({
      ok: false,
      reason: 'insufficient_balance',
    })
    expect(planFoodPurchase({ ...base, food: basic, quantity: 0 })).toEqual({
      ok: false,
      reason: 'invalid_quantity',
    })
  })

  it('特别料理不售卖，不能直接兑换', () => {
    expect(planFoodPurchase({ ...base, food: feast, quantity: 1 })).toEqual({
      ok: false,
      reason: 'not_purchasable',
    })
  })
})

describe('planRestock', () => {
  const base = {
    balance: 100,
    inventoryTotal: 0,
    inventoryLimit: INVENTORY_LIMIT,
    foods: PURCHASABLE_FOODS,
    todayPurchases: {},
  }

  it('按今日剩余喂养次数补满，默认优先基础干粮', () => {
    const plan = planRestock({ ...base, feedsRemaining: 3, unlockStageCount: 0 })

    expect(foodIds(plan.lines)).toEqual([['basic', 3]])
    expect(plan.servings).toBe(3)
    expect(plan.needed).toBe(3)
    expect(plan.totalCost).toBe(30)
    expect(plan.shortfall).toBe(0)
  })

  it('Lv.2 解锁特餐后，同等份数下优先更高亲密度的组合', () => {
    const plan = planRestock({ ...base, feedsRemaining: 3, unlockStageCount: 2 })

    expect(foodIds(plan.lines)).toEqual([
      ['basic', 2],
      ['special', 1],
    ])
    expect(plan.totalCost).toBe(38)
  })

  it('积分不足时只补买得起的份数，并给出缺口', () => {
    const plan = planRestock({ ...base, feedsRemaining: 3, balance: 20, unlockStageCount: 0 })

    expect(foodIds(plan.lines)).toEqual([['basic', 2]])
    expect(plan.totalCost).toBe(20)
    expect(plan.servings).toBe(2)
    expect(plan.shortfall).toBe(1)
  })

  it('遵守每日限购与库存上限', () => {
    const limited = planRestock({
      ...base,
      feedsRemaining: 3,
      unlockStageCount: 0,
      todayPurchases: { basic: 0, snack: 2 },
    })
    expect(foodIds(limited.lines)).toEqual([['basic', 3]])

    const capped = planRestock({
      ...base,
      feedsRemaining: 3,
      inventoryLimit: 2,
      unlockStageCount: 0,
    })
    expect(capped.needed).toBe(2)
    expect(capped.servings).toBe(2)
  })

  it('现有库存已够今日喂养时不需要补货', () => {
    const plan = planRestock({
      ...base,
      feedsRemaining: 3,
      inventoryTotal: 2,
      unlockStageCount: 0,
    })

    expect(plan.needed).toBe(1)
    expect(foodIds(plan.lines)).toEqual([['basic', 1]])

    const enough = planRestock({
      ...base,
      feedsRemaining: 2,
      inventoryTotal: 2,
      unlockStageCount: 0,
    })
    expect(enough).toMatchObject({ lines: [], servings: 0, needed: 0, shortfall: 0 })
  })

  it('今日已喂满或没有积分时不生成购买项', () => {
    expect(planRestock({ ...base, feedsRemaining: 0, unlockStageCount: 0 })).toMatchObject({
      lines: [],
      servings: 0,
      needed: 0,
      shortfall: 0,
    })
    expect(planRestock({ ...base, feedsRemaining: 3, balance: 0, unlockStageCount: 0 })).toMatchObject(
      {
        lines: [],
        servings: 0,
        shortfall: 3,
      },
    )
  })
})

describe('planDecorationPurchase', () => {
  const scarf = DECORATIONS[0] ?? null

  it('星星足够且未拥有时可按定价兑换', () => {
    expect(planDecorationPurchase({ decoration: scarf, stars: 8, owned: [] })).toEqual({
      ok: true,
      decorationId: 'scarf',
      decorationName: '小围巾',
      costStars: 8,
    })
  })

  it('已拥有或星星不足时拒绝', () => {
    expect(planDecorationPurchase({ decoration: scarf, stars: 99, owned: ['scarf'] })).toEqual({
      ok: false,
      reason: 'already_owned',
    })
    expect(planDecorationPurchase({ decoration: scarf, stars: 7, owned: [] })).toEqual({
      ok: false,
      reason: 'insufficient_stars',
    })
  })
})

describe('planDecorationEquip', () => {
  it('已拥有的装饰可以佩戴，null 表示摘下', () => {
    expect(
      planDecorationEquip({
        decorationId: 'scarf',
        owned: ['scarf'],
        knownIds: DECORATION_IDS,
      }),
    ).toEqual({ ok: true, decorationId: 'scarf' })
    expect(
      planDecorationEquip({ decorationId: null, owned: ['scarf'], knownIds: DECORATION_IDS }),
    ).toEqual({ ok: true, decorationId: null })
  })

  it('未拥有或未知装饰不能佩戴', () => {
    expect(
      planDecorationEquip({
        decorationId: 'straw-hat',
        owned: ['scarf'],
        knownIds: DECORATION_IDS,
      }),
    ).toEqual({ ok: false, reason: 'not_owned' })
    expect(
      planDecorationEquip({
        decorationId: 'unknown',
        owned: [],
        knownIds: DECORATION_IDS,
      }),
    ).toEqual({ ok: false, reason: 'unknown_decoration' })
  })
})

describe('planFeastGrants', () => {
  const base = {
    grantedEvolution: 0,
    grantedMilestone: 0,
    config: FEAST_GRANTS,
  }

  it('每解锁阶段与每达成累计天数里程碑各赠送 1 份', () => {
    expect(
      planFeastGrants({ ...base, reachedStageCount: 1, totalCheckinDays: 7 }),
    ).toEqual({ evolution: 1, milestone: 1, milestoneReached: 1 })

    expect(
      planFeastGrants({ ...base, reachedStageCount: 3, totalCheckinDays: 30 }),
    ).toEqual({ evolution: 3, milestone: 2, milestoneReached: 2 })
  })

  it('已发放数量会从目标中扣除，避免重复赠送', () => {
    expect(
      planFeastGrants({
        ...base,
        reachedStageCount: 2,
        totalCheckinDays: 100,
        grantedEvolution: 1,
        grantedMilestone: 2,
      }),
    ).toEqual({ evolution: 1, milestone: 1, milestoneReached: 3 })

    expect(
      planFeastGrants({
        ...base,
        reachedStageCount: 2,
        totalCheckinDays: 100,
        grantedEvolution: 2,
        grantedMilestone: 3,
      }),
    ).toEqual({ evolution: 0, milestone: 0, milestoneReached: 3 })
  })
})

describe('planStarRewards', () => {
  it('首次解锁阶段发放阶段星星', () => {
    expect(
      planStarRewards({
        rewards: STAR_REWARDS,
        reachedStageCount: 1,
        grantedStars: {},
        currentStreak: 3,
        longestStreak: 3,
        totalCheckinDays: 3,
      }),
    ).toEqual([{ reason: 'stageUp', stars: STAR_REWARDS.stageUp }])
  })

  it('已发放过的奖励不会重复发放', () => {
    expect(
      planStarRewards({
        rewards: STAR_REWARDS,
        reachedStageCount: 1,
        grantedStars: { stageUp: STAR_REWARDS.stageUp, streak7: STAR_REWARDS.streak7 },
        currentStreak: 8,
        longestStreak: 8,
        totalCheckinDays: 8,
      }),
    ).toEqual([])
  })

  it('跨多个阶段时只补发差额', () => {
    expect(
      planStarRewards({
        rewards: STAR_REWARDS,
        reachedStageCount: 3,
        grantedStars: { stageUp: STAR_REWARDS.stageUp },
        currentStreak: 1,
        longestStreak: 1,
        totalCheckinDays: 30,
      }),
    ).toEqual([{ reason: 'stageUp', stars: STAR_REWARDS.stageUp * 2 }])
  })

  it('连续 7 / 30 天与累计 100 天各发放一次', () => {
    expect(
      planStarRewards({
        rewards: STAR_REWARDS,
        reachedStageCount: 4,
        grantedStars: { stageUp: STAR_REWARDS.stageUp * 4 },
        currentStreak: 30,
        longestStreak: 30,
        totalCheckinDays: 100,
      }),
    ).toEqual([
      { reason: 'streak7', stars: STAR_REWARDS.streak7 },
      { reason: 'streak30', stars: STAR_REWARDS.streak30 },
      { reason: 'days100', stars: STAR_REWARDS.days100 },
    ])
  })
})
