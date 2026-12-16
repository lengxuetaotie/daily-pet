import { toLocalDateKey } from '@/domain/calendar'
import type { LocalDate } from '@/domain/types'

let nowProvider: () => Date = () => new Date()

/** 当前时间；单元测试 / DEV 时间旅行可注入 */
export function now(): Date {
  return nowProvider()
}

/** 当前本地日期键 */
export function todayKey(): LocalDate {
  return toLocalDateKey(now())
}

/** 注入时钟，用于测试与调试时间旅行 */
export function setClock(provider: () => Date): void {
  nowProvider = provider
}

/** 恢复系统时钟 */
export function resetClock(): void {
  nowProvider = () => new Date()
}
