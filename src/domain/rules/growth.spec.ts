import { describe, expect, it } from 'vitest'

import { getGrowthProgress } from '@/domain/rules/growth'

describe('getGrowthProgress', () => {
  it('未达到 3 天时停留在第 0 阶段', () => {
    const progress = getGrowthProgress(2)

    expect(progress.stage).toBe(0)
    expect(progress.nextStage?.stage).toBe(1)
    expect(progress.daysToNextStage).toBe(1)
    expect(progress.progressToNextStage).toBeCloseTo(2 / 3)
  })

  it.each([
    [0, 0],
    [2, 0],
    [3, 1],
    [9, 1],
    [10, 2],
    [29, 2],
    [30, 3],
    [99, 3],
    [100, 4],
    [365, 4],
  ])('累计 %i 天对应阶段 %i', (totalDays, expectedStage) => {
    expect(getGrowthProgress(totalDays).stage).toBe(expectedStage)
  })

  it('满级后没有下一阶段，进度为 1', () => {
    const progress = getGrowthProgress(100)

    expect(progress.nextStage).toBeNull()
    expect(progress.daysToNextStage).toBeNull()
    expect(progress.progressToNextStage).toBe(1)
  })

  it('负数与小数按 0 和向下取整处理', () => {
    expect(getGrowthProgress(-5).stage).toBe(0)
    expect(getGrowthProgress(9.9).stage).toBe(1)
    expect(getGrowthProgress(10.1).stage).toBe(2)
  })
})
