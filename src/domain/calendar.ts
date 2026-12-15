import type { LocalDate } from './types'

/** 将本地时间格式化为 YYYY-MM-DD，全应用统一日期口径 */
export function toLocalDateKey(date: Date): LocalDate {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
