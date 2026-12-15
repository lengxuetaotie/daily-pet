import 'fake-indexeddb/auto'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { createEventRepository, type EventRepository } from '@/db/eventRepository'
import { HabitDatabase } from '@/db/schema'

describe('eventRepository', () => {
  let database: HabitDatabase
  let repository: EventRepository

  beforeEach(() => {
    database = new HabitDatabase(`daily-habit-test-${Date.now()}-${Math.random()}`)
    repository = createEventRepository(database)
  })

  afterEach(async () => {
    await database.delete()
  })

  it('写入事件并按日期读回', async () => {
    const id = await repository.append({
      type: 'checkin.settled',
      localDate: '2026-01-05',
      occurredAt: 100,
      payload: { points: 35 },
    })

    const events = await repository.listByDate('2026-01-05')

    expect(id).toBeGreaterThan(0)
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({
      type: 'checkin.settled',
      localDate: '2026-01-05',
      payload: { points: 35 },
    })
    expect(events[0]?.createdAt).toBeTypeOf('number')
  })

  it('未传 occurredAt 时按当前本地日期归档', async () => {
    const occurredAt = new Date(2026, 4, 1, 12, 0).getTime()

    await repository.append({ type: 'feeding.performed', occurredAt })

    const events = await repository.listByDate('2026-05-01')
    expect(events).toHaveLength(1)
  })

  it('按类型与日期统计次数', async () => {
    await repository.append({ type: 'feeding.performed', localDate: '2026-01-05', occurredAt: 1 })
    await repository.append({ type: 'feeding.performed', localDate: '2026-01-05', occurredAt: 2 })
    await repository.append({ type: 'checkin.settled', localDate: '2026-01-05', occurredAt: 3 })
    await repository.append({ type: 'feeding.performed', localDate: '2026-01-06', occurredAt: 4 })

    await expect(repository.countByTypeAndDate('feeding.performed', '2026-01-05')).resolves.toBe(2)
    await expect(repository.countByTypeAndDate('feeding.performed', '2026-01-06')).resolves.toBe(1)
    await expect(repository.countByTypeAndDate('checkin.settled', '2026-01-05')).resolves.toBe(1)
  })

  it('按发生时间倒序返回最近事件', async () => {
    await repository.append({ type: 'checkin.settled', localDate: '2026-01-05', occurredAt: 10 })
    await repository.append({ type: 'feeding.performed', localDate: '2026-01-05', occurredAt: 30 })
    await repository.append({ type: 'shop.food_redeemed', localDate: '2026-01-05', occurredAt: 20 })

    const events = await repository.listRecent(2)

    expect(events.map((event) => event.type)).toEqual(['feeding.performed', 'shop.food_redeemed'])
  })

  it('可以清空事件表', async () => {
    await repository.append({ type: 'checkin.settled', localDate: '2026-01-05', occurredAt: 10 })

    await repository.clear()

    await expect(repository.listByDate('2026-01-05')).resolves.toEqual([])
  })
})
