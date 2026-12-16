import type { AppEvent, Habit, HabitType } from '@/domain/types'

export function makeHabit(
  id: string,
  order = 0,
  options: { archived?: boolean; type?: HabitType; target?: number } = {},
): Habit {
  return {
    id,
    name: `习惯-${id}`,
    icon: 'clock-o',
    color: '#07c160',
    order,
    ...(options.type ? { type: options.type } : {}),
    ...(options.target !== undefined ? { target: options.target } : {}),
    createdAt: '2026-01-01T08:00:00+08:00',
    archivedAt: options.archived ? '2026-01-02T08:00:00+08:00' : null,
  }
}

export function makeCheckin(
  id: string,
  date: string,
  habitId = 'habit-1',
  options: { intimacy?: number; source?: 'manual' | 'makeup' } = {},
): AppEvent {
  const intimacy = options.intimacy ?? 15
  return {
    id,
    kind: 'checkin',
    date,
    habitId,
    intimacy,
    balance: intimacy,
    createdAt: `${date}T09:00:00+08:00`,
    source: options.source ?? 'manual',
  }
}

/** 计数型习惯的单次进度事件 */
export function makeProgress(
  id: string,
  date: string,
  habitId = 'habit-1',
  delta = 1,
): AppEvent {
  return {
    id,
    kind: 'habitProgress',
    date,
    habitId,
    delta,
    createdAt: `${date}T08:30:00+08:00`,
  }
}

export function makeFeed(
  id: string,
  date: string,
  intimacy = 10,
  foodId = 'basic',
): AppEvent {
  return {
    id,
    kind: 'feed',
    date,
    foodId,
    intimacy,
    // 食物在兑换时已扣积分，喂养不扣分
    balance: 0,
    createdAt: `${date}T12:00:00+08:00`,
  }
}

export function makeGrant(
  id: string,
  date: string,
  options: { foodId?: string; quantity?: number; source?: 'onboarding' | 'milestone' | 'evolution' } = {},
): AppEvent {
  return {
    id,
    kind: 'foodGrant',
    date,
    foodId: options.foodId ?? 'basic',
    quantity: options.quantity ?? 2,
    source: options.source ?? 'onboarding',
    createdAt: `${date}T08:00:00+08:00`,
  }
}

export function makeFoodPurchase(
  id: string,
  date: string,
  options: { foodId?: string; quantity?: number; unitCost?: number } = {},
): AppEvent {
  const quantity = options.quantity ?? 1
  const unitCost = options.unitCost ?? 10
  return {
    id,
    kind: 'foodPurchase',
    date,
    foodId: options.foodId ?? 'basic',
    quantity,
    unitCost,
    totalCost: unitCost * quantity,
    createdAt: `${date}T12:30:00+08:00`,
  }
}

export function makeDecorationPurchase(
  id: string,
  date: string,
  options: { decorationId?: string; costStars?: number } = {},
): AppEvent {
  return {
    id,
    kind: 'decorationPurchase',
    date,
    decorationId: options.decorationId ?? 'scarf',
    costStars: options.costStars ?? 8,
    createdAt: `${date}T13:00:00+08:00`,
  }
}

export function makeDecorationEquip(
  id: string,
  date: string,
  decorationId: string | null,
): AppEvent {
  return {
    id,
    kind: 'decorationEquip',
    date,
    decorationId,
    createdAt: `${date}T13:30:00+08:00`,
  }
}

export function makeMakeup(
  id: string,
  date: string,
  cost = 40,
  payment?: 'card' | 'points',
): AppEvent {
  return {
    id,
    kind: 'makeup',
    date,
    habitId: 'habit-1',
    cost,
    ...(payment ? { payment } : {}),
    createdAt: `${date}T12:00:00+08:00`,
  }
}

export function makeCardGrant(id: string, date: string, quantity = 1): AppEvent {
  return {
    id,
    kind: 'makeupCardGrant',
    date,
    quantity,
    source: 'milestone',
    createdAt: `${date}T08:00:00+08:00`,
  }
}

export function makeStar(id: string, date: string, stars = 5): AppEvent {
  return {
    id,
    kind: 'star',
    date,
    stars,
    reason: 'stageUp',
    createdAt: `${date}T12:00:00+08:00`,
  }
}

export function makeInteraction(
  id: string,
  date: string,
  action: 'rename' | 'stroke' | 'restock',
): AppEvent {
  return {
    id,
    kind: 'interaction',
    date,
    action,
    createdAt: `${date}T12:00:00+08:00`,
  }
}
