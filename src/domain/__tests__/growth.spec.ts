import { describe, expect, it } from 'vitest'

import { resolveStage } from '@/domain/growth'

describe('resolveStage', () => {
  it.each([
    [0, 0, 0],
    [2, 100, 0],
    [3, 89, 0],
    [3, 90, 0],
    [9, 300, 0],
    [10, 299, 0],
    [10, 300, 1],
    [29, 9999, 1],
    [30, 900, 2],
    [99, 2900, 2],
    [100, 2899, 2],
    [100, 2900, 3],
    [365, 9999, 3],
  ])('累计 %i 天、亲密度 %i 时阶段为 %i', (totalDays, intimacy, expected) => {
    expect(resolveStage(totalDays, intimacy)).toBe(expected)
  })

  it('天数达标但亲密度不足时不进入下一阶段', () => {
    expect(resolveStage(30, 899)).toBe(1)
  })
})
