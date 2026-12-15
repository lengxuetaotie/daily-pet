import { buildMonthGrid, monthKeyOf } from './calendar'
import type { AppEvent, LocalDate } from './types'

export type HeatmapLevel = 0 | 1 | 2 | 3 | 4

export interface HeatmapCell {
  date: LocalDate
  inMonth: boolean
  points: number
  checked: boolean
  level: HeatmapLevel
}

export interface MonthHeatmap {
  monthKey: string
  weeks: HeatmapCell[][]
  checkinDays: number
  points: number
}

/** 积分 → 热力等级（0 无打卡，4 为满额 35 分） */
export function resolveHeatLevel(points: number, checked: boolean): HeatmapLevel {
  if (!checked) return 0
  if (points <= 0) return 1
  if (points < 25) return 2
  if (points < 35) return 3
  return 4
}

/** 月历热力：按日期聚合当日打卡积分，只做展示派生 */
export function buildMonthHeatmap(monthKey: string, events: readonly AppEvent[]): MonthHeatmap {
  const pointsByDate = new Map<LocalDate, number>()
  const checkedDates = new Set<LocalDate>()
  let totalPoints = 0

  for (const event of events) {
    if (monthKeyOf(event.date) !== monthKey) continue

    if (event.kind === 'checkin') {
      checkedDates.add(event.date)
      pointsByDate.set(event.date, (pointsByDate.get(event.date) ?? 0) + event.intimacy)
      totalPoints += event.intimacy
    } else if (event.kind === 'makeup') {
      checkedDates.add(event.date)
    }
  }

  const weeks = buildMonthGrid(monthKey).map((week) =>
    week.map<HeatmapCell>((day) => {
      const points = pointsByDate.get(day.date) ?? 0
      const checked = checkedDates.has(day.date)
      return {
        date: day.date,
        inMonth: day.inMonth,
        points,
        checked,
        level: resolveHeatLevel(points, checked),
      }
    }),
  )

  return {
    monthKey,
    weeks,
    checkinDays: [...checkedDates].filter((date) => monthKeyOf(date) === monthKey).length,
    points: totalPoints,
  }
}
