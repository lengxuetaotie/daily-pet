import type { Habit } from './types'

/** 启用中的习惯上限（已定稿 3 个） */
export const MAX_ACTIVE_HABITS = 3
/** 习惯名称长度上限，避免移动端卡片换行溢出 */
export const HABIT_NAME_MAX_LENGTH = 12

/** 启用中的习惯，按 order 排序 */
export function listActiveHabits(habits: readonly Habit[]): Habit[] {
  return habits.filter((habit) => habit.archivedAt === null).sort((a, b) => a.order - b.order)
}

/** 是否还能再新增习惯 */
export function canAddHabit(habits: readonly Habit[]): boolean {
  return listActiveHabits(habits).length < MAX_ACTIVE_HABITS
}

/** 取最小可用的展示顺序（0..2），归档习惯不占用名额 */
export function nextHabitOrder(habits: readonly Habit[]): number {
  const used = new Set(listActiveHabits(habits).map((habit) => habit.order))
  for (let order = 0; order < MAX_ACTIVE_HABITS; order += 1) {
    if (!used.has(order)) return order
  }
  return listActiveHabits(habits).length
}

/** 名称是否合法：去空格后 1..12 字 */
export function isValidHabitName(name: string): boolean {
  const trimmed = name.trim()
  return trimmed.length > 0 && trimmed.length <= HABIT_NAME_MAX_LENGTH
}

/** 归一化习惯名称 */
export function normalizeHabitName(name: string): string {
  return name.trim().slice(0, HABIT_NAME_MAX_LENGTH)
}
