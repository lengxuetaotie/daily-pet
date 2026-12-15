import { describe, expect, it } from 'vitest'

import { buildMonthHeatmap, resolveHeatLevel } from '@/domain/stats'

import { makeCheckin, makeFeed, makeMakeup } from './fixtures'

describe('月历热力', () => {
  it('按月份聚合打卡积分与天数', () => {
    const events = [
      makeCheckin('c1', '2026-12-01', 'h1', { intimacy: 35 }),
      makeCheckin('c2', '2026-12-02', 'h1', { intimacy: 15 }),
      makeMakeup('m1', '2026-12-03'),
      makeFeed('f1', '2026-12-04'),
      makeCheckin('c3', '2027-01-01', 'h1', { intimacy: 35 }),
    ]

    const heatmap = buildMonthHeatmap('2026-12', events)
    const cells = heatmap.weeks.flat()

    expect(heatmap.checkinDays).toBe(3)
    expect(heatmap.points).toBe(50)

    const cell = (date: string) => cells.find((item) => item.date === date)
    expect(cell('2026-12-01')?.level).toBe(4)
    expect(cell('2026-12-02')?.level).toBe(2)
    expect(cell('2026-12-03')).toMatchObject({ level: 1, checked: true, points: 0 })
    expect(cell('2026-12-04')).toMatchObject({ level: 0, checked: false })
    expect(cells).toHaveLength(42)
  })

  it('无事件的月份返回全空网格', () => {
    const heatmap = buildMonthHeatmap('2026-02', [])

    expect(heatmap.checkinDays).toBe(0)
    expect(heatmap.points).toBe(0)
    expect(heatmap.weeks.flat().every((cell) => cell.level === 0)).toBe(true)
  })

  it('热力等级边界', () => {
    expect(resolveHeatLevel(0, false)).toBe(0)
    expect(resolveHeatLevel(0, true)).toBe(1)
    expect(resolveHeatLevel(15, true)).toBe(2)
    expect(resolveHeatLevel(24, true)).toBe(2)
    expect(resolveHeatLevel(25, true)).toBe(3)
    expect(resolveHeatLevel(34, true)).toBe(3)
    expect(resolveHeatLevel(35, true)).toBe(4)
  })
})
