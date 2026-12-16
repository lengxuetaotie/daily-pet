import 'fake-indexeddb/auto'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { AppDatabase } from '@/data/db'
import { createEventRepository, type EventRepository } from '@/data/repositories/eventRepo'
import type { AppEvent } from '@/domain/types'

function checkinEvent(id: string, date: string, habitId = 'habit-1'): AppEvent {
  return {
    id,
    kind: 'checkin',
    date,
    habitId,
    intimacy: 15,
    balance: 15,
    createdAt: `${date}T09:00:00+08:00`,
    source: 'manual',
  }
}

function feedEvent(id: string, date: string): AppEvent {
  return {
    id,
    kind: 'feed',
    date,
    intimacy: 10,
    balance: 10,
    createdAt: `${date}T12:00:00+08:00`,
  }
}

describe('eventRepo', () => {
  let database: AppDatabase
  let repository: EventRepository

  beforeEach(() => {
    database = new AppDatabase(`pet-habit-test-${Date.now()}-${Math.random()}`)
    repository = createEventRepository(database)
  })

  afterEach(async () => {
    await database.delete()
  })

  it('追加事件并按日期读回', async () => {
    const event = checkinEvent('event-1', '2026-01-05')

    const appended = await repository.append(event)
    const events = await repository.listByDate('2026-01-05')

    expect(appended).toEqual(event)
    expect(events).toHaveLength(1)
    expect(events[0]).toEqual(event)
  })

  it('同一事件主键不允许重复写入', async () => {
    await repository.append(checkinEvent('event-1', '2026-01-05'))

    await expect(repository.append(checkinEvent('event-1', '2026-01-05'))).rejects.toThrow()
  })

  it('按事件类型与日期查询并统计次数', async () => {
    await repository.append(feedEvent('feed-1', '2026-01-05'))
    await repository.append(feedEvent('feed-2', '2026-01-05'))
    await repository.append(checkinEvent('checkin-1', '2026-01-05'))
    await repository.append(feedEvent('feed-3', '2026-01-06'))

    await expect(repository.countByKindAndDate('feed', '2026-01-05')).resolves.toBe(2)
    await expect(repository.listByKindAndDate('feed', '2026-01-05')).resolves.toHaveLength(2)
    await expect(repository.countByKindAndDate('feed', '2026-01-06')).resolves.toBe(1)
  })

  it('按习惯与日期查询', async () => {
    await repository.append(checkinEvent('checkin-1', '2026-01-05', 'habit-1'))
    await repository.append(checkinEvent('checkin-2', '2026-01-05', 'habit-2'))
    await repository.append(checkinEvent('checkin-3', '2026-01-06', 'habit-1'))

    const events = await repository.findByHabitAndDate('habit-1', '2026-01-05')
    expect(events.map((event) => event.id)).toEqual(['checkin-1'])
  })

  it('可以清空事件表', async () => {
    await repository.append(checkinEvent('checkin-1', '2026-01-05'))

    await repository.clear()

    await expect(repository.listByDate('2026-01-05')).resolves.toEqual([])
  })
})
