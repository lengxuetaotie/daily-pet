import type { Habit, HabitType } from './types'

/** 启用中的习惯上限（已定稿 3 个） */
export const MAX_ACTIVE_HABITS = 3
/** 习惯名称长度上限，避免移动端卡片换行溢出 */
export const HABIT_NAME_MAX_LENGTH = 12

/** 各类型的目标次数范围；daily 恒为 1 次 */
export const HABIT_TARGET_RANGE: Record<HabitType, { min: number; max: number }> = {
  daily: { min: 1, max: 1 },
  count: { min: 1, max: 20 },
  weekly: { min: 1, max: 7 },
}

/** 新建习惯时的默认目标值 */
export const DEFAULT_HABIT_TARGET: Record<HabitType, number> = {
  daily: 1,
  count: 8,
  weekly: 3,
}

const HABIT_TYPES: readonly HabitType[] = ['daily', 'count', 'weekly']

export function isHabitType(value: unknown): value is HabitType {
  return typeof value === 'string' && (HABIT_TYPES as readonly string[]).includes(value)
}

/** 旧数据没有 type 字段，一律按每日布尔型回放 */
export function resolveHabitType(habit: Pick<Habit, 'type'>): HabitType {
  return isHabitType(habit.type) ? habit.type : 'daily'
}

/** 目标次数是否合法：整数且落在类型允许区间 */
export function isValidHabitTarget(type: HabitType, target: unknown): target is number {
  const range = HABIT_TARGET_RANGE[type]
  return (
    typeof target === 'number' &&
    Number.isInteger(target) &&
    target >= range.min &&
    target <= range.max
  )
}

/** 目标次数归一化：非法/缺失回退默认值，越界收敛到区间内 */
export function normalizeHabitTarget(type: HabitType, target: unknown): number {
  if (type === 'daily') return 1
  const range = HABIT_TARGET_RANGE[type]
  if (typeof target !== 'number' || !Number.isFinite(target)) return DEFAULT_HABIT_TARGET[type]
  return Math.min(range.max, Math.max(range.min, Math.round(target)))
}

/** 旧数据 / 缺省 target 的容错读取，供投影与展示使用 */
export function resolveHabitTarget(habit: Pick<Habit, 'type' | 'target'>): number {
  return normalizeHabitTarget(resolveHabitType(habit), habit.target)
}

/** 「每天 8 次」「每周 3 次」「每日一次」，用于设置页与详情说明 */
export function describeHabitGoal(habit: Pick<Habit, 'type' | 'target'>): string {
  const type = resolveHabitType(habit)
  const target = resolveHabitTarget(habit)
  if (type === 'count') return `每日目标 ${target} 次`
  if (type === 'weekly') return `每周目标 ${target} 次`
  return '每日一次'
}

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
