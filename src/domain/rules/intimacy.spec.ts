import { describe, expect, it } from 'vitest'

import { INTIMACY_THRESHOLDS } from '@/domain/constants/economy'
import { getIntimacyLevel, getNextIntimacyThreshold } from '@/domain/rules/intimacy'

describe('getIntimacyLevel', () => {
  it.each([
    [0, 1],
    [89, 1],
    [90, 2],
    [299, 2],
    [300, 3],
    [899, 3],
    [900, 4],
    [2899, 4],
    [2900, 5],
    [9999, 5],
  ])('亲密度 %i 点对应等级 %i', (points, expectedLevel) => {
    expect(getIntimacyLevel(points)).toBe(expectedLevel)
  })

  it('门槛常量顺序为 90 / 300 / 900 / 2900', () => {
    expect(INTIMACY_THRESHOLDS).toEqual([90, 300, 900, 2900])
  })
})

describe('getNextIntimacyThreshold', () => {
  it('返回下一个未达到的门槛', () => {
    expect(getNextIntimacyThreshold(0)).toBe(90)
    expect(getNextIntimacyThreshold(90)).toBe(300)
    expect(getNextIntimacyThreshold(1800)).toBe(2900)
  })

  it('达到最高等级后返回 null', () => {
    expect(getNextIntimacyThreshold(2900)).toBeNull()
  })
})
