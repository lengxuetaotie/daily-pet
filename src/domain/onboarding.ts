import type { AppEvent, Habit } from './types'

/**
 * 首次引导状态：只读取事件与习惯，不写设置。
 * 完成（或中途跳过）都会写入一条 onboardingComplete，旧数据没有该事件即视为未完成。
 */
export function hasCompletedOnboarding(events: readonly AppEvent[]): boolean {
  return events.some((event) => event.kind === 'onboardingComplete')
}

/** 已有使用痕迹的事件类型：升级上来的老用户不该再被引导一次 */
const USAGE_EVENT_KINDS = new Set<AppEvent['kind']>(['checkin', 'habitProgress', 'makeup'])

/** 是否已有使用痕迹：建过习惯或打过卡 */
export function hasOnboardingUsage(input: {
  events: readonly AppEvent[]
  habits: readonly Habit[]
}): boolean {
  if (input.habits.length > 0) return true
  return input.events.some((event) => USAGE_EVENT_KINDS.has(event.kind))
}

/**
 * 是否需要在启动时进入引导：
 * 没有完成记录且没有任何使用痕迹（真正的新用户）。
 * 升级前已在使用、但没有新事件记录的老用户直接按原逻辑进今日页。
 */
export function shouldShowOnboarding(input: {
  events: readonly AppEvent[]
  habits: readonly Habit[]
}): boolean {
  return !hasCompletedOnboarding(input.events) && !hasOnboardingUsage(input)
}

/** 引导步骤顺序，供进度指示与「上一步」使用 */
export const ONBOARDING_STEPS = ['welcome', 'pet', 'habit', 'reminder', 'done'] as const

export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]
