import 'fake-indexeddb/auto'

import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/data/db'
import { useAppStore } from '@/stores/useAppStore'

function freshStore() {
  setActivePinia(createPinia())
  return useAppStore()
}

describe('useAppStore', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    setActivePinia(createPinia())
  })

  afterEach(async () => {
    await db.delete()
  })

  it('首启自动创建宠物，打卡后重开应用数据一致', async () => {
    const store = freshStore()
    await store.init()

    expect(store.pet?.name).toBe('团子')
    expect(store.ready).toBe(true)

    const added = await store.addHabit({ name: '早睡', icon: 'clock-o', color: '#07c160' })
    expect(added.ok).toBe(true)
    if (!added.ok) return

    const result = await store.checkin(added.habit.id)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settlement.delta).toBe(25)
    expect(store.projection.todayPoints).toBe(25)
    expect(store.projection.todayCompletedHabitIds).toEqual([added.habit.id])

    // 新 Pinia 实例模拟重启，数据必须从 Dexie 事件表重建
    const reopened = freshStore()
    await reopened.init()

    expect(reopened.projection.todayPoints).toBe(25)
    expect(reopened.projection.totalCheckinDays).toBe(1)
    expect(reopened.activeHabits).toHaveLength(1)
    expect(reopened.projection.todayCompletedHabitIds).toEqual([added.habit.id])
  })

  it('习惯上限 3 个，归档后释放名额', async () => {
    const store = freshStore()
    await store.init()

    const first = await store.addHabit({ name: '早睡', icon: 'clock-o', color: '#07c160' })
    await store.addHabit({ name: '喝水', icon: 'smile-o', color: '#1989fa' })
    await store.addHabit({ name: '读书', icon: 'bookmark-o', color: '#ff976a' })
    expect(store.canCreateHabit).toBe(false)

    const fourth = await store.addHabit({ name: '跑步', icon: 'fire-o', color: '#ee0a24' })
    expect(fourth).toEqual({ ok: false, reason: 'limit_reached' })

    if (!first.ok) return
    await store.archiveHabit(first.habit.id)

    expect(store.canCreateHabit).toBe(true)
    expect(store.activeHabits).toHaveLength(2)
    expect(store.habits).toHaveLength(3)
  })

  it('重复打卡同一习惯会被拒绝', async () => {
    const store = freshStore()
    await store.init()
    const added = await store.addHabit({ name: '早睡', icon: 'clock-o', color: '#07c160' })
    if (!added.ok) return

    await store.checkin(added.habit.id)
    const again = await store.checkin(added.habit.id)

    expect(again).toEqual({ ok: false, reason: 'already_checked' })
    expect(store.events).toHaveLength(1)
  })

  it('导出 → 修改 → 导入后恢复到导出时刻', async () => {
    const store = freshStore()
    await store.init()
    const added = await store.addHabit({ name: '早睡', icon: 'clock-o', color: '#07c160' })
    if (!added.ok) return
    await store.checkin(added.habit.id)

    const exported = await store.exportSnapshot()
    expect(exported).not.toBeNull()
    if (!exported) return
    expect(exported.content).toContain('sha256:')

    await store.addHabit({ name: '喝水', icon: 'smile-o', color: '#1989fa' })
    expect(store.activeHabits).toHaveLength(2)

    const plan = await store.prepareImportText(exported.content)
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.plan.preview.checkinDays).toBe(1)

    await store.applyImport(plan.plan)

    expect(store.activeHabits).toHaveLength(1)
    expect(store.projection.todayPoints).toBe(25)
    expect(store.projection.totalCheckinDays).toBe(1)
  })
})
