import { describe, expect, it } from 'vitest'

import { forecastStageGrowth } from '@/domain/growthForecast'
import type { StageProgress } from '@/domain/projection'

import { makeCheckin, makeFeed, makeMakeup } from './fixtures'

function progress(daysRemaining: number, intimacyRemaining: number): StageProgress {
  return {
    nextStageIndex: 1,
    days: { current: 3 - daysRemaining, target: 3, remaining: daysRemaining },
    intimacy: { current: 100 - intimacyRemaining, target: 100, remaining: intimacyRemaining },
  }
}

const TODAY = '2026-12-16'

describe('forecastStageGrowth 口径', () => {
  it('0 天：没有任何记录时算不出来，也不乱猜', () => {
    const forecast = forecastStageGrowth({ events: [], today: TODAY, progress: progress(3, 100) })

    expect(forecast.sampledDays).toBe(0)
    expect(forecast.daysPerDay).toBe(0)
    expect(forecast.intimacyPerDay).toBe(0)
    expect(forecast.daysEta).toBeNull()
    expect(forecast.intimacyEta).toBeNull()
    expect(forecast.etaDays).toBeNull()
    expect(forecast.bottleneck).toBe('unknown')
    expect(forecast.maxed).toBe(false)
  })

  it('单习惯：只按已有 1 天数据折算，日增速 = 当天增量', () => {
    const forecast = forecastStageGrowth({
      events: [makeCheckin('c1', TODAY, 'habit-1', { intimacy: 15 })],
      today: TODAY,
      progress: progress(2, 20),
    })

    expect(forecast.sampledDays).toBe(1)
    expect(forecast.daysPerDay).toBe(1)
    expect(forecast.intimacyPerDay).toBe(15)
    expect(forecast.daysEta).toBe(2)
    // 20 / 15 向上取整 = 2 天
    expect(forecast.intimacyEta).toBe(2)
    expect(forecast.etaDays).toBe(2)
    expect(forecast.bottleneck).toBe('both')
  })

  it('达标临界：两个门槛都刚好达标时 ETA 为 0', () => {
    const forecast = forecastStageGrowth({
      events: [makeCheckin('c1', TODAY, 'habit-1', { intimacy: 20 })],
      today: TODAY,
      progress: progress(0, 0),
    })

    expect(forecast.daysEta).toBe(0)
    expect(forecast.intimacyEta).toBe(0)
    expect(forecast.etaDays).toBe(0)
    expect(forecast.bottleneck).toBe('both')
    expect(forecast.bottleneckRemaining).toBe(0)
  })

  it('取更慢的一项：亲密度跟不上时瓶颈是亲密度', () => {
    const events = [
      makeCheckin('c1', '2026-12-15', 'habit-1', { intimacy: 10 }),
      makeCheckin('c2', TODAY, 'habit-1', { intimacy: 10 }),
    ]
    const forecast = forecastStageGrowth({ events, today: TODAY, progress: progress(1, 50) })

    // 每天打卡 1 天、亲密度每天 +10
    expect(forecast.daysEta).toBe(1)
    expect(forecast.intimacyEta).toBe(5)
    expect(forecast.etaDays).toBe(5)
    expect(forecast.bottleneck).toBe('intimacy')
    expect(forecast.bottleneckRemaining).toBe(50)
  })

  it('天数门槛更慢时瓶颈是天数（补签也计入天数，但不加亲密度）', () => {
    const events = [
      makeCheckin('c1', '2026-12-14', 'habit-1', { intimacy: 30 }),
      makeFeed('f1', '2026-12-14', 30),
      makeCheckin('c2', TODAY, 'habit-1', { intimacy: 30 }),
      makeFeed('f2', TODAY, 30),
      makeMakeup('m1', '2026-12-15'),
    ]
    const forecast = forecastStageGrowth({ events, today: TODAY, progress: progress(3, 5) })

    // 只有 3 天数据，按已有数据折算而不是硬除以 7
    expect(forecast.sampledDays).toBe(3)
    expect(forecast.daysPerDay).toBe(1)
    expect(forecast.intimacyPerDay).toBe(40)
    expect(forecast.bottleneck).toBe('days')
    expect(forecast.bottleneckRemaining).toBe(3)
  })

  it('最近 7 天没有动作：窗口内速率为 0，估算为未知而不是 0 天', () => {
    const forecast = forecastStageGrowth({
      events: [makeCheckin('old', '2026-11-01', 'habit-1', { intimacy: 40 })],
      today: TODAY,
      progress: progress(2, 30),
    })

    expect(forecast.sampledDays).toBe(7)
    expect(forecast.daysPerDay).toBe(0)
    expect(forecast.etaDays).toBeNull()
    expect(forecast.bottleneck).toBe('unknown')
  })

  it('已满级：不再给 ETA，避免承诺不存在的进化', () => {
    const forecast = forecastStageGrowth({
      events: [makeCheckin('c1', TODAY)],
      today: TODAY,
      progress: { nextStageIndex: null, days: null, intimacy: null },
    })

    expect(forecast.maxed).toBe(true)
    expect(forecast.etaDays).toBeNull()
    expect(forecast.bottleneck).toBe('done')
  })
})
