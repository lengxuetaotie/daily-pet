import { describe, expect, it } from 'vitest'

import { projectInventory } from '@/domain/inventory'
import type { AppEvent } from '@/domain/types'

import { makeFeed, makeFoodPurchase, makeGrant } from './fixtures'

describe('projectInventory', () => {
  it('赠送与购买按入库顺序入批，先进先出排在最前', () => {
    const state = projectInventory([
      makeGrant('g1', '2026-12-13', { quantity: 2 }),
      makeFoodPurchase('p1', '2026-12-14', { foodId: 'snack', quantity: 1, unitCost: 6 }),
    ])

    expect(state.batches.map((batch) => [batch.foodId, batch.quantity, batch.remaining])).toEqual([
      ['basic', 2, 2],
      ['snack', 1, 1],
    ])
    expect(state.quantities).toEqual({ basic: 2, snack: 1 })
    expect(state.total).toBe(3)
    expect(state.oldestFoodId).toBe('basic')
  })

  it('喂养扣减同食物的最老批次，不会越过前面的其他食物', () => {
    const state = projectInventory([
      makeGrant('g1', '2026-12-13', { quantity: 1 }),
      makeGrant('g2', '2026-12-14', { quantity: 2 }),
      makeFeed('f1', '2026-12-15', 10, 'basic'),
    ])

    expect(state.batches.map((batch) => batch.remaining)).toEqual([0, 2])
    expect(state.quantities).toEqual({ basic: 2 })
    expect(state.oldestFoodId).toBe('basic')
  })

  it('缺失 foodId 的历史喂养事件按最老批次兜底', () => {
    const legacyFeed: AppEvent = {
      id: 'f1',
      kind: 'feed',
      date: '2026-12-15',
      intimacy: 10,
      balance: 0,
      createdAt: '2026-12-15T12:00:00+08:00',
    }

    const state = projectInventory([
      makeGrant('g1', '2026-12-13', { quantity: 1 }),
      makeFoodPurchase('p1', '2026-12-14', { foodId: 'snack', quantity: 1, unitCost: 6 }),
      legacyFeed,
    ])

    expect(state.quantities).toEqual({ snack: 1 })
    expect(state.total).toBe(1)
    expect(state.oldestFoodId).toBe('snack')
  })

  it('库存吃完后 total 归零、oldestFoodId 为 null', () => {
    const state = projectInventory([
      makeGrant('g1', '2026-12-13', { quantity: 1 }),
      makeFeed('f1', '2026-12-14', 10, 'basic'),
      makeFeed('f2', '2026-12-15', 10, 'basic'),
    ])

    expect(state.quantities).toEqual({})
    expect(state.total).toBe(0)
    expect(state.oldestFoodId).toBeNull()
  })

  it('没有库存事件时为空库存', () => {
    expect(projectInventory([])).toEqual({
      batches: [],
      quantities: {},
      total: 0,
      oldestFoodId: null,
    })
  })
})
