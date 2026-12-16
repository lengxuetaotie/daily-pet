import { describe, expect, it } from 'vitest'

import {
  calcCurrentStreak,
  calcLongestStreak,
  collectCheckinDays,
  collectManualCheckinDates,
} from '@/domain/streak'

import { makeCheckin, makeFeed, makeMakeup } from './fixtures'

describe('连续与累计天数', () => {
  it('只把真实打卡计入自然连续', () => {
    const events = [
      makeCheckin('c1', '2026-12-13'),
      makeCheckin('c2', '2026-12-14', 'habit-1', { source: 'makeup' }),
      makeMakeup('m1', '2026-12-14'),
      makeFeed('f1', '2026-12-14'),
    ]

    expect([...collectManualCheckinDates(events)]).toEqual(['2026-12-13'])
    expect([...collectCheckinDays(events)].sort()).toEqual(['2026-12-13', '2026-12-14'])
  })

  it('今天已打卡时连续天数包含今天', () => {
    const dates = new Set(['2026-12-13', '2026-12-14', '2026-12-15'])

    expect(calcCurrentStreak(dates, '2026-12-15')).toBe(3)
  })

  it('今天未打卡但昨天打卡，连续仍从昨天回数', () => {
    const dates = new Set(['2026-12-13', '2026-12-14'])

    expect(calcCurrentStreak(dates, '2026-12-15')).toBe(2)
  })

  it('断档两天后连续归零', () => {
    const dates = new Set(['2026-12-10', '2026-12-11'])

    expect(calcCurrentStreak(dates, '2026-12-15')).toBe(0)
  })

  it('最长连续取历史最大连击', () => {
    const dates = new Set(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-10', '2026-11-11'])

    expect(calcLongestStreak(dates)).toBe(3)
  })

  it('空集合返回 0', () => {
    expect(calcCurrentStreak(new Set(), '2026-12-15')).toBe(0)
    expect(calcLongestStreak(new Set())).toBe(0)
  })
})
