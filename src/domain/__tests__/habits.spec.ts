import { describe, expect, it } from 'vitest'

import {
  canAddHabit,
  isValidHabitName,
  listActiveHabits,
  MAX_ACTIVE_HABITS,
  nextHabitOrder,
  normalizeHabitName,
} from '@/domain/habits'

import { makeHabit } from './fixtures'

describe('习惯规则', () => {
  it('启用习惯上限为 3，归档不占名额', () => {
    const habits = [makeHabit('h1', 0), makeHabit('h2', 1), makeHabit('h3', 2, { archived: true })]

    expect(MAX_ACTIVE_HABITS).toBe(3)
    expect(listActiveHabits(habits).map((habit) => habit.id)).toEqual(['h1', 'h2'])
    expect(canAddHabit(habits)).toBe(true)
  })

  it('已有 3 个启用习惯时不能再新增', () => {
    const habits = [makeHabit('h1', 0), makeHabit('h2', 1), makeHabit('h3', 2)]

    expect(canAddHabit(habits)).toBe(false)
  })

  it('新增习惯复用最小空闲顺序', () => {
    expect(nextHabitOrder([])).toBe(0)
    expect(nextHabitOrder([makeHabit('h1', 0), makeHabit('h2', 2)])).toBe(1)
    expect(nextHabitOrder([makeHabit('h1', 1)])).toBe(0)
  })

  it('名称去空格后 1..12 字', () => {
    expect(isValidHabitName('早睡')).toBe(true)
    expect(isValidHabitName('  喝水  ')).toBe(true)
    expect(isValidHabitName('   ')).toBe(false)
    expect(isValidHabitName('一二三四五六七八九十一二三')).toBe(false)
    expect(normalizeHabitName('  早睡早起  ')).toBe('早睡早起')
  })
})
