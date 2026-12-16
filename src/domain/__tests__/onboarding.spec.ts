import { describe, expect, it } from 'vitest'

import { HABIT_TEMPLATES } from '@/config/onboarding'
import { HABIT_ICONS } from '@/constants/habits'
import { isValidHabitName, isValidHabitTarget } from '@/domain/habits'
import { hasCompletedOnboarding, ONBOARDING_STEPS, shouldShowOnboarding } from '@/domain/onboarding'
import { projectAppState } from '@/domain/projection'
import type { AppEvent } from '@/domain/types'

import { makeCheckin, makeHabit } from './fixtures'

function onboardingEvent(skipped: boolean): AppEvent {
  return {
    id: 'onboarding-1',
    kind: 'onboardingComplete',
    date: '2026-12-15',
    skipped,
    createdAt: '2026-12-15T08:00:00+08:00',
  }
}

describe('首次引导状态', () => {
  it('没有 onboardingComplete 事件时视为未完成', () => {
    expect(hasCompletedOnboarding([])).toBe(false)
    expect(hasCompletedOnboarding([makeCheckin('c1', '2026-12-15', 'h1')])).toBe(false)
  })

  it('完成或中途跳过都会写入完成标记', () => {
    expect(hasCompletedOnboarding([onboardingEvent(false)])).toBe(true)
    expect(hasCompletedOnboarding([onboardingEvent(true)])).toBe(true)
  })

  it('只有真正的新用户需要引导，已有使用痕迹的老用户直接进今日页', () => {
    expect(shouldShowOnboarding({ events: [], habits: [] })).toBe(true)
    expect(shouldShowOnboarding({ events: [], habits: [makeHabit('h1')] })).toBe(false)
    expect(
      shouldShowOnboarding({
        events: [makeCheckin('c1', '2026-12-15', 'h1')],
        habits: [],
      }),
    ).toBe(false)
    expect(shouldShowOnboarding({ events: [onboardingEvent(false)], habits: [] })).toBe(false)
    expect(shouldShowOnboarding({ events: [onboardingEvent(true)], habits: [] })).toBe(false)
  })

  it('投影响应引导状态：新用户需引导，老用户与已完成用户不需要', () => {
    const fresh = projectAppState({ events: [], habits: [], today: '2026-12-15' })
    expect(fresh.onboardingCompleted).toBe(false)
    expect(fresh.onboardingRequired).toBe(true)

    const existing = projectAppState({
      events: [],
      habits: [makeHabit('h1')],
      today: '2026-12-15',
    })
    expect(existing.onboardingCompleted).toBe(false)
    expect(existing.onboardingRequired).toBe(false)

    const completed = projectAppState({
      events: [onboardingEvent(false)],
      habits: [],
      today: '2026-12-15',
    })
    expect(completed.onboardingRequired).toBe(false)
  })

  it('步骤顺序固定为欢迎 → 宠物 → 习惯 → 提醒 → 完成', () => {
    expect(ONBOARDING_STEPS).toEqual(['welcome', 'pet', 'habit', 'reminder', 'done'])
  })

  it('内置习惯模板都是合法的习惯输入', () => {
    expect(HABIT_TEMPLATES.length).toBeGreaterThanOrEqual(3)
    const ids = new Set(HABIT_TEMPLATES.map((template) => template.id))
    expect(ids.size).toBe(HABIT_TEMPLATES.length)

    for (const template of HABIT_TEMPLATES) {
      expect(isValidHabitName(template.name)).toBe(true)
      expect(isValidHabitTarget(template.type, template.target)).toBe(true)
      expect((HABIT_ICONS as readonly string[]).includes(template.icon)).toBe(true)
      expect(template.hint.length).toBeGreaterThan(0)
    }
  })

  it('引导事件只影响引导状态，不改变任何经济与成长数值', () => {
    const habits = [makeHabit('h1')]
    const base = projectAppState({ events: [], habits, today: '2026-12-15' })
    const guided = projectAppState({
      events: [onboardingEvent(false)],
      habits,
      today: '2026-12-15',
    })

    expect(base.onboardingCompleted).toBe(false)
    expect(guided.onboardingCompleted).toBe(true)
    expect(guided.onboardingRequired).toBe(false)
    expect(guided.intimacy).toBe(base.intimacy)
    expect(guided.balance).toBe(base.balance)
    expect(guided.stars).toBe(base.stars)
    expect(guided.todayPoints).toBe(base.todayPoints)
    expect(guided.totalCheckinDays).toBe(base.totalCheckinDays)
    expect(guided.currentStreak).toBe(base.currentStreak)
    expect(guided.inventoryQuantities).toEqual(base.inventoryQuantities)
  })
})
