import { describe, expect, it } from 'vitest'

import {
  addDays,
  buildMonthGrid,
  diffDays,
  formatMonthLabel,
  isValidLocalDate,
  monthKeyOf,
  toLocalDateKey,
  toLocalISODateTime,
} from '@/domain/calendar'

describe('toLocalDateKey', () => {
  it('按本地时间输出 YYYY-MM-DD', () => {
    expect(toLocalDateKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
    expect(toLocalDateKey(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31')
  })

  it('月份和日期始终补零', () => {
    expect(toLocalDateKey(new Date(2026, 8, 9))).toBe('2026-09-09')
  })
})

describe('日期运算', () => {
  it('addDays 跨月跨年', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29')
  })

  it('diffDays 计算自然日差', () => {
    expect(diffDays('2026-01-01', '2026-01-01')).toBe(0)
    expect(diffDays('2026-01-01', '2026-01-08')).toBe(7)
    expect(diffDays('2026-03-01', '2026-02-28')).toBe(-1)
  })

  it('isValidLocalDate 拒绝越界与非法格式', () => {
    expect(isValidLocalDate('2026-12-15')).toBe(true)
    expect(isValidLocalDate('2026-02-30')).toBe(false)
    expect(isValidLocalDate('2026-1-5')).toBe(false)
    expect(isValidLocalDate('')).toBe(false)
    expect(isValidLocalDate(20261215)).toBe(false)
  })

  it('toLocalISODateTime 带本地时区偏移与毫秒', () => {
    const value = toLocalISODateTime(new Date(2026, 0, 5, 9, 30, 5, 123))
    expect(value).toMatch(/^2026-01-05T09:30:05\.123[+-]\d{2}:\d{2}$/)
  })
})

describe('月份网格', () => {
  it('固定 6 行、周一开头，并包含相邻月补位', () => {
    const weeks = buildMonthGrid('2026-12')

    expect(weeks).toHaveLength(6)
    expect(weeks.every((week) => week.length === 7)).toBe(true)
    // 2026-12-01 是周二，网格从 2026-11-30（周一）开始
    expect(weeks[0]?.[0]?.date).toBe('2026-11-30')
    expect(weeks[0]?.[0]?.inMonth).toBe(false)
    expect(weeks[0]?.[1]?.date).toBe('2026-12-01')
    expect(weeks[0]?.[1]?.inMonth).toBe(true)
    expect(monthKeyOf(weeks[5]?.[6]?.date ?? '')).toBe('2027-01')
  })

  it('月份标签可读', () => {
    expect(formatMonthLabel('2026-03')).toBe('2026 年 3 月')
  })
})
