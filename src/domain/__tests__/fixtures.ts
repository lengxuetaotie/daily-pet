import type { AppEvent, Habit } from '@/domain/types'

export function makeHabit(id: string, order = 0, options: { archived?: boolean } = {}): Habit {
  return {
    id,
    name: `习惯-${id}`,
    icon: 'clock-o',
    color: '#07c160',
    order,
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

export function makeFeed(id: string, date: string, intimacy = 10): AppEvent {
  return {
    id,
    kind: 'feed',
    date,
    intimacy,
    balance: intimacy,
    createdAt: `${date}T12:00:00+08:00`,
  }
}

export function makeMakeup(id: string, date: string, cost = 40): AppEvent {
  return {
    id,
    kind: 'makeup',
    date,
    habitId: 'habit-1',
    cost,
    createdAt: `${date}T12:00:00+08:00`,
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
