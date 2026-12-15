import { describe, expect, it } from 'vitest'

import { toLocalDateKey } from '@/domain/calendar'

describe('toLocalDateKey', () => {
  it('按本地时间输出 YYYY-MM-DD', () => {
    expect(toLocalDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(toLocalDateKey(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31')
  })

  it('月份和日期始终补零', () => {
    expect(toLocalDateKey(new Date(2026, 8, 9))).toBe('2026-09-09')
  })
})
