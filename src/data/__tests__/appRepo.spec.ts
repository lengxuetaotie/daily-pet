import 'fake-indexeddb/auto'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { AppDatabase } from '@/data/db'
import { createAppRepository, type AppRepository } from '@/data/repositories/appRepo'
import type { AppEvent, Habit, PetState } from '@/domain/types'

function makePet(): PetState {
  return { id: 'pet-1', name: '糯米', createdAt: '2026-12-01T08:00:00+08:00' }
}

function makeHabit(id: string, order: number): Habit {
  return {
    id,
    name: `习惯 ${id}`,
    icon: 'clock-o',
    color: '#07c160',
    order,
    createdAt: '2026-12-01T08:00:00+08:00',
    archivedAt: null,
  }
}

function makeCheckin(id: string, date: string, habitId = 'habit-1'): AppEvent {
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

describe('appRepo', () => {
  let database: AppDatabase
  let repository: AppRepository

  beforeEach(() => {
    database = new AppDatabase(`pet-habit-app-test-${Date.now()}-${Math.random()}`)
    repository = createAppRepository(database)
  })

  afterEach(async () => {
    await database.delete()
  })

  it('空库返回默认设置与空数据', async () => {
    const snapshot = await repository.load()

    expect(snapshot.pet).toBeNull()
    expect(snapshot.habits).toEqual([])
    expect(snapshot.events).toEqual([])
    expect(snapshot.settings.reminderEnabled).toBe(false)
    expect(snapshot.maxStageReached).toBe(0)
  })

  it('写入宠物、习惯、设置与事件后可完整读回', async () => {
    await repository.savePet(makePet())
    await repository.saveHabits([makeHabit('habit-1', 0)])
    await repository.saveSettings({
      reminderEnabled: true,
      reminderTime: '07:30',
      petName: '糯米',
      theme: 'system',
      schemaVersion: 1,
    })
    await repository.appendEvent(makeCheckin('event-1', '2026-12-15'))
    await repository.setMaxStageReached(1)

    const snapshot = await repository.load()

    expect(snapshot.pet?.name).toBe('糯米')
    expect(snapshot.habits).toHaveLength(1)
    expect(snapshot.settings.reminderTime).toBe('07:30')
    expect(snapshot.events.map((event) => event.id)).toEqual(['event-1'])
    expect(snapshot.maxStageReached).toBe(1)
  })

  it('覆盖导入整体替换并保留导入前的备份', async () => {
    await repository.savePet(makePet())
    await repository.saveHabits([makeHabit('habit-1', 0)])
    await repository.appendEvent(makeCheckin('event-old', '2026-12-14'))

    const nextPet: PetState = {
      id: 'pet-2',
      name: '豆子',
      createdAt: '2026-12-02T08:00:00+08:00',
    }
    await repository.replaceAll(
      {
        pet: nextPet,
        companions: [
          {
            id: nextPet.id,
            roleId: 'mochi',
            name: nextPet.name,
            metAt: nextPet.createdAt,
            active: true,
          },
        ],
        habits: [makeHabit('habit-2', 0)],
        settings: {
          reminderEnabled: false,
          reminderTime: '21:00',
          petName: '豆子',
          theme: 'system',
          schemaVersion: 1,
        },
        events: [makeCheckin('event-new', '2026-12-15', 'habit-2')],
      },
      '2026-12-15T10:00:00+08:00',
    )

    const snapshot = await repository.load()
    const backups = await repository.listBackups()

    expect(snapshot.pet?.id).toBe('pet-2')
    expect(snapshot.habits.map((habit) => habit.id)).toEqual(['habit-2'])
    expect(snapshot.events.map((event) => event.id)).toEqual(['event-new'])
    expect(backups).toHaveLength(1)
    expect(backups[0]?.at).toBe('2026-12-15T10:00:00+08:00')
  })

  it('自动备份最多保留 3 份', async () => {
    for (let index = 0; index < 5; index += 1) {
      await repository.replaceAll(
        {
          pet: makePet(),
          companions: [
            {
              id: 'pet-1',
              roleId: 'mochi',
              name: '糯米',
              metAt: '2026-12-01T08:00:00+08:00',
              active: true,
            },
          ],
          habits: [],
          settings: {
            reminderEnabled: false,
            reminderTime: '21:00',
            petName: '糯米',
            theme: 'system',
            schemaVersion: 1,
          },
          events: [],
        },
        `2026-12-${String(10 + index).padStart(2, '0')}T10:00:00+08:00`,
      )
    }

    const backups = await repository.listBackups()
    expect(backups).toHaveLength(3)
    expect(backups.map((backup) => backup.at)).toEqual([
      '2026-12-12T10:00:00+08:00',
      '2026-12-13T10:00:00+08:00',
      '2026-12-14T10:00:00+08:00',
    ])
  })
})
