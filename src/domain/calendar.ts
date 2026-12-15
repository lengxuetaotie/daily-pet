import type { LocalDate } from './types'

const LOCAL_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000

/** 将本地时间格式化为 YYYY-MM-DD，全应用统一日期口径 */
export function toLocalDateKey(date: Date): LocalDate {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** 带本地时区偏移的 ISO 时间（含毫秒），用于 createdAt / exportedAt */
export function toLocalISODateTime(date: Date): string {
  const offsetMinutes = -date.getTimezoneOffset()
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const offsetHour = String(Math.floor(Math.abs(offsetMinutes) / 60)).padStart(2, '0')
  const offsetMinute = String(Math.abs(offsetMinutes) % 60).padStart(2, '0')
  const time = [
    String(date.getHours()).padStart(2, '0'),
    String(date.getMinutes()).padStart(2, '0'),
    String(date.getSeconds()).padStart(2, '0'),
  ].join(':')
  const milliseconds = String(date.getMilliseconds()).padStart(3, '0')

  return `${toLocalDateKey(date)}T${time}.${milliseconds}${sign}${offsetHour}:${offsetMinute}`
}

/** 由日期键解析为本地零点时间 */
export function parseLocalDateKey(date: LocalDate): Date {
  const [year, month, day] = date.split('-').map(Number)
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1)
}

/** 日期键是否合法（含 2026-02-30 这类越界值） */
export function isValidLocalDate(value: unknown): value is LocalDate {
  if (typeof value !== 'string' || !LOCAL_DATE_PATTERN.test(value)) return false
  return toLocalDateKey(parseLocalDateKey(value)) === value
}

/** 日期加减，返回新的日期键 */
export function addDays(date: LocalDate, amount: number): LocalDate {
  const next = parseLocalDateKey(date)
  next.setDate(next.getDate() + amount)
  return toLocalDateKey(next)
}

/** 两个日期相差的自然天数（to - from），不受夏令时影响 */
export function diffDays(from: LocalDate, to: LocalDate): number {
  const start = parseLocalDateKey(from)
  const end = parseLocalDateKey(to)
  const startStamp = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())
  const endStamp = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate())
  return Math.round((endStamp - startStamp) / MILLISECONDS_PER_DAY)
}

/** 日期所属月份键：YYYY-MM */
export function monthKeyOf(date: LocalDate): string {
  return date.slice(0, 7)
}

/** 所在自然周的周一（周目标习惯的统计起点） */
export function startOfWeek(date: LocalDate): LocalDate {
  const parsed = parseLocalDateKey(date)
  const offset = (parsed.getDay() + 6) % 7
  return addDays(date, -offset)
}

/** 所在自然周的周日 */
export function endOfWeek(date: LocalDate): LocalDate {
  return addDays(startOfWeek(date), 6)
}

export interface MonthDay {
  date: LocalDate
  inMonth: boolean
}

/**
 * 生成整月日历网格（周一为每周第一天，固定 6 行 42 格）。
 * 用于数据页月历热力，保证不同月份高度一致。
 */
export function buildMonthGrid(monthKey: string): MonthDay[][] {
  const [yearPart, monthPart] = monthKey.split('-')
  const year = Number(yearPart)
  const month = Number(monthPart)
  const firstDay = new Date(year, month - 1, 1)
  // getDay(): 0=周日；换算为周一开头
  const offset = (firstDay.getDay() + 6) % 7
  const firstKey = toLocalDateKey(firstDay)
  const gridStart = addDays(firstKey, -offset)

  const weeks: MonthDay[][] = []
  for (let week = 0; week < 6; week += 1) {
    const days: MonthDay[] = []
    for (let weekday = 0; weekday < 7; weekday += 1) {
      const date = addDays(gridStart, week * 7 + weekday)
      days.push({ date, inMonth: monthKeyOf(date) === monthKey })
    }
    weeks.push(days)
  }
  return weeks
}

/** 月份标题：2026 年 12 月 */
export function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-')
  return `${year} 年 ${Number(month)} 月`
}
