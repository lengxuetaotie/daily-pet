import { addDays } from './calendar'
import type { AppEvent, LocalDate } from './types'

/** 真实打卡（source='manual'）的日期集合；补签不计入连续 */
export function collectManualCheckinDates(events: readonly AppEvent[]): Set<LocalDate> {
  const dates = new Set<LocalDate>()

  for (const event of events) {
    if (event.kind === 'checkin' && event.source === 'manual') {
      dates.add(event.date)
    }
  }

  return dates
}

/** 计入累计打卡天数的日期集合：真实打卡 + 补签 */
export function collectCheckinDays(events: readonly AppEvent[]): Set<LocalDate> {
  const dates = collectManualCheckinDates(events)

  for (const event of events) {
    if (event.kind === 'makeup') {
      dates.add(event.date)
    }
  }

  return dates
}

/** 自然连续天数：截止今天（今天未打卡则截止昨天），一旦断档立刻归零 */
export function calcCurrentStreak(dates: ReadonlySet<LocalDate>, today: LocalDate): number {
  let cursor: LocalDate | null = null

  if (dates.has(today)) {
    cursor = today
  } else if (dates.has(addDays(today, -1))) {
    cursor = addDays(today, -1)
  }

  if (!cursor) return 0

  let streak = 0
  while (dates.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }

  return streak
}

/** 历史最长连续天数 */
export function calcLongestStreak(dates: ReadonlySet<LocalDate>): number {
  let longest = 0

  for (const date of dates) {
    if (dates.has(addDays(date, -1))) continue
    let streak = 1
    let cursor = addDays(date, 1)
    while (dates.has(cursor)) {
      streak += 1
      cursor = addDays(cursor, 1)
    }
    longest = Math.max(longest, streak)
  }

  return longest
}
