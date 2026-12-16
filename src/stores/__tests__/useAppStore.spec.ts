import 'fake-indexeddb/auto'

import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/data/db'
import { appRepo } from '@/data/repositories/appRepo'
import { resetClock, setClock } from '@/platform'
import { useAppStore } from '@/stores/useAppStore'

function freshStore() {
  setActivePinia(createPinia())
  return useAppStore()
}

function clockAt(day: number) {
  setClock(() => new Date(2026, 11, day, 9, 0, 0))
}

describe('useAppStore', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    setActivePinia(createPinia())
  })

  afterEach(async () => {
    resetClock()
    await db.delete()
  })

  it('首启自动创建宠物，打卡后重开应用数据一致', async () => {
    const store = freshStore()
    await store.init()

    expect(store.pet?.name).toBe('糯米')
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
    expect(store.events.filter((event) => event.kind === 'checkin')).toHaveLength(1)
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

    // 导入后重新投影的结果必须和导入预览一致
    const verification = await store.applyImport(plan.plan)
    expect(verification.ok).toBe(true)
    expect(verification).toMatchObject({ checkinDays: 1, intimacy: 25 })
  })

  it('首次启动赠送 2 份基础干粮，重开与强制刷新都不重复发放', async () => {
    const store = freshStore()
    await store.init()

    expect(store.projection.inventoryQuantities).toEqual({ basic: 2 })
    expect(store.events.filter((event) => event.kind === 'foodGrant')).toHaveLength(1)

    const reopened = freshStore()
    await reopened.init()
    expect(reopened.projection.inventoryQuantities).toEqual({ basic: 2 })
    expect(reopened.events.filter((event) => event.kind === 'foodGrant')).toHaveLength(1)

    await reopened.init(true)
    expect(reopened.events.filter((event) => event.kind === 'foodGrant')).toHaveLength(1)
  })

  it('今日页原地喂养消耗最老批次，重开应用后数值一致', async () => {
    const store = freshStore()
    await store.init()

    const result = await store.feed()
    expect(result).toEqual({ ok: true, foodId: 'basic', foodName: '基础干粮', intimacy: 10 })
    expect(store.projection.intimacy).toBe(10)
    expect(store.projection.balance).toBe(0)
    expect(store.projection.inventoryQuantities).toEqual({ basic: 1 })
    expect(store.projection.fedCountToday).toBe(1)

    const reopened = freshStore()
    await reopened.init()
    expect(reopened.projection.intimacy).toBe(10)
    expect(reopened.projection.inventoryTotal).toBe(1)
    expect(reopened.projection.fedCountToday).toBe(1)
  })

  it('兑换食物扣积分入库，遵守每日限购，库存吃完后喂养失败', async () => {
    const store = freshStore()
    await store.init()
    const added = await store.addHabit({ name: '早睡', icon: 'clock-o', color: '#07c160' })
    if (!added.ok) return
    await store.checkin(added.habit.id)

    const bought = await store.buyFood('snack', 2)
    expect(bought.ok).toBe(true)
    expect(store.projection.balance).toBe(13)
    expect(store.projection.inventoryQuantities).toEqual({ basic: 2, snack: 2 })
    expect(store.projection.todayPurchases).toEqual({ snack: 2 })

    const overLimit = await store.buyFood('snack', 1)
    expect(overLimit).toEqual({ ok: false, reason: 'daily_limit_reached' })

    const reopened = freshStore()
    await reopened.init()
    expect(reopened.projection.inventoryQuantities).toEqual({ basic: 2, snack: 2 })
    expect(reopened.projection.balance).toBe(13)
  })

  it('一键补货按今日剩余喂养次数补足，喂养达到每日 3 次上限', async () => {
    const store = freshStore()
    await store.init()
    const added = await store.addHabit({ name: '早睡', icon: 'clock-o', color: '#07c160' })
    if (!added.ok) return
    await store.checkin(added.habit.id)

    // 库存已有 2 份、今日还能喂 3 次，只需再补 1 份
    const plan = await store.restock()
    expect(plan.servings).toBe(1)
    expect(plan.totalCost).toBe(10)
    expect(store.projection.inventoryQuantities).toEqual({ basic: 3 })
    expect(store.projection.balance).toBe(15)

    expect((await store.feed()).ok).toBe(true)
    expect((await store.feed()).ok).toBe(true)
    expect((await store.feed()).ok).toBe(true)
    expect(await store.feed()).toEqual({ ok: false, reason: 'daily_limit_reached' })

    const reopened = freshStore()
    await reopened.init()
    expect(reopened.projection.fedCountToday).toBe(3)
    expect(reopened.projection.inventoryTotal).toBe(0)
  })

  it('改名 / 抚摸只写互动事件并推进成就，不发任何资源', async () => {
    const store = freshStore()
    await store.init()
    const before = {
      balance: store.projection.balance,
      stars: store.projection.stars,
      intimacy: store.projection.intimacy,
    }

    for (const name of ['团子', '糯米团', '小糯米']) {
      expect(await store.updatePetName(name)).toBe(true)
    }
    for (let index = 0; index < 30; index += 1) await store.strokePet()

    const interactions = store.events.filter((event) => event.kind === 'interaction')
    expect(interactions).toHaveLength(33)
    expect(interactions.filter((event) => event.kind === 'interaction' && event.action === 'rename')).toHaveLength(3)
    expect(store.projection.balance).toBe(before.balance)
    expect(store.projection.stars).toBe(before.stars)
    expect(store.projection.intimacy).toBe(before.intimacy)

    const byId = new Map(store.achievements.map((achievement) => [achievement.id, achievement]))
    expect(byId.get('I08')?.unlocked).toBe(true)
    expect(byId.get('I09')?.unlocked).toBe(true)
    expect(store.hasNewAchievements).toBe(true)

    await store.markAchievementsSeen()
    expect(store.hasNewAchievements).toBe(false)
  })

  it('库存为 0 时只提示一次补货，拒绝后当天不再打扰', async () => {
    clockAt(10)
    const store = freshStore()
    await store.init()

    // 引导赠送 2 份，喂完后库存为 0，今日还剩 1 次
    await store.feed()
    await store.feed()
    expect(store.projection.inventoryTotal).toBe(0)
    expect(store.feedsRemaining).toBe(1)
    expect(store.shouldPromptRestock).toBe(true)

    await store.dismissRestockPrompt()
    expect(store.shouldPromptRestock).toBe(false)

    const reopened = freshStore()
    await reopened.init()
    expect(reopened.shouldPromptRestock).toBe(false)

    clockAt(11)
    reopened.refreshToday()
    expect(reopened.shouldPromptRestock).toBe(true)
  })

  it('里程碑赠送补签卡，补签只加天数不改亲密度与连续，每月守 2 天上限', async () => {
    clockAt(1)
    const store = freshStore()
    await store.init()
    const added = await store.addHabit({ name: '早睡', icon: 'clock-o', color: '#07c160' })
    if (!added.ok) return

    for (let day = 1; day <= 7; day += 1) {
      clockAt(day)
      store.refreshToday()
      await store.checkin(added.habit.id)
    }

    expect(store.projection.makeupCards).toBe(1)
    const intimacyBefore = store.projection.intimacy
    const balanceBefore = store.projection.balance

    clockAt(10)
    store.refreshToday()
    expect(store.makeupCandidates).toEqual(['2026-12-09', '2026-12-08'])

    const byCard = await store.makeup('2026-12-09', 'card')
    expect(byCard.ok).toBe(true)
    expect(store.projection.makeupCards).toBe(0)
    expect(store.projection.totalCheckinDays).toBe(8)
    expect(store.projection.intimacy).toBe(intimacyBefore)
    expect(store.projection.balance).toBe(balanceBefore)
    expect(store.projection.currentStreak).toBe(0)

    const byPoints = await store.makeup('2026-12-08', 'points')
    expect(byPoints.ok).toBe(true)
    expect(store.projection.balance).toBe(balanceBefore - 40)
    expect(store.projection.makeupUsedThisMonth).toBe(2)

    clockAt(11)
    store.refreshToday()
    expect(await store.makeup('2026-12-10', 'points')).toEqual({
      ok: false,
      reason: 'monthly_limit_reached',
    })

    const reopened = freshStore()
    await reopened.init()
    expect(reopened.projection.totalCheckinDays).toBe(9)
    expect(reopened.projection.makeupUsedThisMonth).toBe(2)
    expect(reopened.projection.makeupCards).toBe(0)
  })

  it('装饰可佩戴 / 摘下，同时只戴一件且不影响数值，重开保留状态', async () => {
    const store = freshStore()
    await store.init()

    await appRepo.appendEvent({
      id: 'star-equip',
      kind: 'star',
      date: store.today,
      stars: 20,
      reason: 'days100',
      createdAt: '2026-12-15T10:00:00+08:00',
    })
    await store.init(true)

    expect(await store.equipDecoration('scarf')).toEqual({ ok: false, reason: 'not_owned' })
    expect(await store.equipDecoration('unknown')).toEqual({
      ok: false,
      reason: 'unknown_decoration',
    })

    expect((await store.buyDecoration('scarf')).ok).toBe(true)
    expect((await store.buyDecoration('straw-hat')).ok).toBe(true)
    const intimacyBefore = store.projection.intimacy
    const balanceBefore = store.projection.balance

    expect(await store.equipDecoration('scarf')).toEqual({ ok: true, decorationId: 'scarf' })
    expect(store.projection.equippedDecoration).toBe('scarf')
    expect(store.projection.intimacy).toBe(intimacyBefore)
    expect(store.projection.balance).toBe(balanceBefore)

    // 切换佩戴：同时只戴一件
    expect(await store.equipDecoration('straw-hat')).toEqual({
      ok: true,
      decorationId: 'straw-hat',
    })
    expect(store.projection.equippedDecoration).toBe('straw-hat')

    const reopened = freshStore()
    await reopened.init()
    expect(reopened.projection.equippedDecoration).toBe('straw-hat')
    expect([...reopened.projection.ownedDecorations].sort()).toEqual(['scarf', 'straw-hat'])

    expect(await reopened.equipDecoration(null)).toEqual({ ok: true, decorationId: null })
    expect(reopened.projection.equippedDecoration).toBeNull()
  })

  it('进化与里程碑赠送特别料理，按差额补发且重开不重复', async () => {
    clockAt(7)
    const store = freshStore()
    await store.init()

    for (let day = 1; day <= 7; day += 1) {
      const date = `2026-12-${String(day).padStart(2, '0')}`
      await appRepo.appendEvent({
        id: `feast-checkin-${day}`,
        kind: 'checkin',
        date,
        habitId: 'seed-habit',
        intimacy: 25,
        balance: 25,
        createdAt: `${date}T09:00:00+08:00`,
        source: 'manual',
      })
    }

    await store.init(true)
    expect(store.projection.totalCheckinDays).toBe(7)
    expect(store.projection.reachedStageCount).toBe(1)
    expect(store.projection.inventoryQuantities).toMatchObject({ feast: 2 })

    const grants = () =>
      store.events.filter((event) => event.kind === 'foodGrant' && event.foodId === 'feast')
    expect(grants()).toHaveLength(2)
    expect(grants().map((event) => event.kind === 'foodGrant' && event.source)).toEqual([
      'evolution',
      'milestone',
    ])

    await store.init(true)
    expect(grants()).toHaveLength(2)
    expect(store.projection.inventoryQuantities).toMatchObject({ feast: 2 })
  })

  it('装饰只用星星兑换，重复购买会被拒绝，重开保留拥有状态', async () => {
    const store = freshStore()
    await store.init()

    expect(await store.buyDecoration('scarf')).toEqual({
      ok: false,
      reason: 'insufficient_stars',
    })

    await appRepo.appendEvent({
      id: 'star-1',
      kind: 'star',
      date: store.today,
      stars: 20,
      reason: 'days100',
      createdAt: '2026-12-15T10:00:00+08:00',
    })
    await store.init(true)

    const bought = await store.buyDecoration('scarf')
    expect(bought.ok).toBe(true)
    expect(store.projection.stars).toBe(12)
    expect(store.projection.ownedDecorations).toEqual(['scarf'])
    expect(store.projection.intimacy).toBe(0)
    expect(store.projection.balance).toBe(0)

    expect(await store.buyDecoration('scarf')).toEqual({
      ok: false,
      reason: 'already_owned',
    })

    const reopened = freshStore()
    await reopened.init()
    expect(reopened.projection.stars).toBe(12)
    expect(reopened.projection.ownedDecorations).toEqual(['scarf'])
  })

  it('提醒开关与时间落设置，Web 环境降级不抛错，重开保留', async () => {
    const store = freshStore()
    await store.init()

    expect(store.reminderStatus).toBe('disabled')
    expect(['web', 'unsupported']).toContain(store.reminderCapability)

    expect(await store.updateSettings({ reminderEnabled: true, reminderTime: '21:30' })).toBe(true)
    expect(store.settings.reminderEnabled).toBe(true)
    expect(store.settings.reminderTime).toBe('21:30')
    expect(store.reminderStatus).toBe('unsupported')

    expect(await store.updateSettings({ reminderTime: '25:00' })).toBe(false)
    expect(store.settings.reminderTime).toBe('21:30')

    const reopened = freshStore()
    await reopened.init()
    expect(reopened.settings.reminderEnabled).toBe(true)
    expect(reopened.settings.reminderTime).toBe('21:30')
  })

  it('解锁阶段与连续 7 天时发放星星，且不会重复发放', async () => {
    clockAt(10)
    const store = freshStore()
    await store.init()
    const added = await store.addHabit({ name: '早睡', icon: 'clock-o', color: '#07c160' })
    if (!added.ok) return

    // 连续 4 天：累计 4 天、亲密度 100，解锁第 1 阶段
    for (let day = 10; day <= 13; day += 1) {
      clockAt(day)
      store.refreshToday()
      await store.checkin(added.habit.id)
    }

    expect(store.projection.reachedStageCount).toBe(1)
    const stageStars = store.events.filter(
      (event) => event.kind === 'star' && event.reason === 'stageUp',
    )
    expect(stageStars).toHaveLength(1)
    expect(store.projection.stars).toBe(5)

    // 继续到第 7 天：触发连续 7 天奖励
    for (let day = 14; day <= 16; day += 1) {
      clockAt(day)
      store.refreshToday()
      await store.checkin(added.habit.id)
    }

    expect(store.projection.longestStreak).toBe(7)
    expect(
      store.events.filter((event) => event.kind === 'star' && event.reason === 'stageUp'),
    ).toHaveLength(1)
    expect(
      store.events.filter((event) => event.kind === 'star' && event.reason === 'streak7'),
    ).toHaveLength(1)
    expect(store.projection.stars).toBe(7)

    // 再打卡一天，不会重复发放里程碑星星
    clockAt(17)
    store.refreshToday()
    await store.checkin(added.habit.id)
    expect(store.events.filter((event) => event.kind === 'star')).toHaveLength(2)
    expect(store.projection.stars).toBe(7)
  })

  it('计数型习惯逐次推进，达标当次才发分且重开一致', async () => {
    clockAt(15)
    const store = freshStore()
    await store.init()

    const added = await store.addHabit({
      name: '喝水',
      icon: 'smile-o',
      color: '#1989fa',
      type: 'count',
      target: 3,
    })
    if (!added.ok) return
    await store.addHabit({ name: '早睡', icon: 'clock-o', color: '#07c160' })
    await store.addHabit({ name: '读书', icon: 'bookmark-o', color: '#ff976a' })

    const habitId = added.habit.id
    expect(added.habit).toMatchObject({ type: 'count', target: 3 })

    const first = await store.checkin(habitId)
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.settlement.delta).toBe(0)
    expect(first.settlement.habitProgress).toMatchObject({ current: 1, completedToday: false })
    expect(store.projection.todayPoints).toBe(0)
    expect(store.projection.todayCompletedHabitIds).toEqual([])
    expect(store.projection.habitProgressById[habitId]?.current).toBe(1)

    await store.checkin(habitId)
    const third = await store.checkin(habitId)
    expect(third.ok).toBe(true)
    if (!third.ok) return
    expect(third.settlement.habitProgress).toMatchObject({ current: 3, completedToday: true })
    expect(third.settlement.delta).toBe(15)
    expect(store.projection.todayPoints).toBe(15)
    expect(store.projection.todayCompletedHabitIds).toEqual([habitId])
    expect(store.events.filter((event) => event.kind === 'habitProgress')).toHaveLength(2)
    expect(store.events.filter((event) => event.kind === 'checkin')).toHaveLength(1)

    // 达标后不再接受追加次数
    expect(await store.checkin(habitId)).toEqual({ ok: false, reason: 'already_checked' })

    const reopened = freshStore()
    await reopened.init()
    expect(reopened.projection.habitProgressById[habitId]).toMatchObject({
      current: 3,
      completedToday: true,
    })
    expect(reopened.projection.todayPoints).toBe(15)
  })

  it('每日 + 每周三次：只打每日那条也能拿到今日全勤', async () => {
    clockAt(16)
    const store = freshStore()
    await store.init()

    const daily = await store.addHabit({ name: '早睡', icon: 'clock-o', color: '#07c160' })
    const weekly = await store.addHabit({
      name: '健身',
      icon: 'fire-o',
      color: '#ee0a24',
      type: 'weekly',
      target: 3,
    })
    if (!daily.ok || !weekly.ok) return

    const result = await store.checkin(daily.habit.id)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.settlement.breakdown.total).toBe(25)
    expect(result.settlement.delta).toBe(25)
    expect(result.settlement.allHabits.satisfied).toBe(true)
    expect(store.projection.todayPoints).toBe(25)
    expect(store.projection.todayAllHabits).toMatchObject({
      required: 1,
      completed: 1,
      satisfied: true,
      gaps: [],
    })
    expect(store.projection.todayAllHabits.weekly[0]).toMatchObject({
      habitId: weekly.habit.id,
      weekCurrent: 0,
      weekTarget: 3,
      remaining: 3,
    })
  })

  it('周目标习惯达标后本周剩余天数不再计入待办', async () => {
    clockAt(14)
    const store = freshStore()
    await store.init()

    const added = await store.addHabit({
      name: '健身',
      icon: 'fire-o',
      color: '#ee0a24',
      type: 'weekly',
      target: 1,
    })
    if (!added.ok) return
    const habitId = added.habit.id

    const first = await store.checkin(habitId)
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.settlement.habitProgress).toMatchObject({
      weekCurrent: 1,
      weekTarget: 1,
      completedToday: true,
    })

    clockAt(15)
    store.refreshToday()
    expect(store.projection.todayRequiredHabitIds).toEqual([])
    expect(store.projection.habitProgressById[habitId]).toMatchObject({
      weekCurrent: 1,
      requiredToday: false,
      weekSatisfiedBeforeToday: true,
    })
    expect(await store.checkin(habitId)).toEqual({ ok: false, reason: 'weekly_goal_met' })

    clockAt(21)
    store.refreshToday()
    expect(store.projection.todayRequiredHabitIds).toEqual([habitId])
  })

  it('编辑习惯可以改类型与目标，非法目标被拒绝', async () => {
    clockAt(15)
    const store = freshStore()
    await store.init()

    const added = await store.addHabit({ name: '喝水', icon: 'smile-o', color: '#1989fa' })
    if (!added.ok) return
    expect(added.habit).toMatchObject({ type: 'daily', target: 1 })

    const updated = await store.updateHabit(added.habit.id, {
      name: '喝水',
      icon: 'smile-o',
      color: '#1989fa',
      type: 'count',
      target: 5,
    })
    expect(updated.ok).toBe(true)
    if (!updated.ok) return
    expect(updated.habit).toMatchObject({ type: 'count', target: 5 })
    expect(store.projection.habitProgressById[added.habit.id]?.target).toBe(5)

    expect(
      await store.updateHabit(added.habit.id, {
        name: '喝水',
        icon: 'smile-o',
        color: '#1989fa',
        type: 'count',
        target: 0,
      }),
    ).toEqual({ ok: false, reason: 'invalid_target' })

    expect(
      await store.addHabit({
        name: '跑步',
        icon: 'fire-o',
        color: '#ee0a24',
        type: 'weekly',
        target: 8,
      }),
    ).toEqual({ ok: false, reason: 'invalid_target' })
  })

  it('首次引导完成状态写入事件表，幂等且重开保持', async () => {
    clockAt(15)
    const store = freshStore()
    await store.init()

    expect(store.projection.onboardingCompleted).toBe(false)
    expect(await store.completeOnboarding()).toBe(true)
    expect(store.projection.onboardingCompleted).toBe(true)

    const events = store.events.filter((event) => event.kind === 'onboardingComplete')
    expect(events).toHaveLength(1)
    expect(events[0]).toMatchObject({ kind: 'onboardingComplete', skipped: false })

    // 重复调用不会重复写事件，也不会重复发粮或改数值
    await store.completeOnboarding({ skipped: true })
    expect(store.events.filter((event) => event.kind === 'onboardingComplete')).toHaveLength(1)
    expect(store.projection.inventoryQuantities).toEqual({ basic: 2 })
    expect(store.projection.todayPoints).toBe(0)

    const reopened = freshStore()
    await reopened.init()
    expect(reopened.projection.onboardingCompleted).toBe(true)
  })

  it('中途跳过引导同样记录完成状态并标记 skipped', async () => {
    clockAt(15)
    const store = freshStore()
    await store.init()

    await store.completeOnboarding({ skipped: true })
    const event = store.events.find((item) => item.kind === 'onboardingComplete')
    expect(event).toMatchObject({ skipped: true })

    const reopened = freshStore()
    await reopened.init()
    expect(reopened.projection.onboardingCompleted).toBe(true)
  })

  it('导出记录时间，备份提醒按节奏升级且可「以后再说」', async () => {
    clockAt(1)
    const store = freshStore()
    await store.init()
    const added = await store.addHabit({ name: '早睡', icon: 'clock-o', color: '#07c160' })
    if (!added.ok) return
    await store.checkin(added.habit.id)

    // 刚使用：不提备份
    expect(store.backupStatus.neverExported).toBe(true)
    expect(store.backupStatus.showReminder).toBe(false)

    const exported = await store.exportSnapshot()
    expect(exported).not.toBeNull()
    expect(store.settings.lastExportAt).toMatch(/^2026-12-01T09:00:00/)
    expect(store.backupStatus.neverExported).toBe(false)

    // 9 天：还没到 14 天，不打扰
    clockAt(10)
    store.refreshToday()
    expect(store.backupStatus.tone).toBe('none')
    expect(store.backupStatus.showReminder).toBe(false)

    // 14 天：第一次温和提醒
    clockAt(15)
    store.refreshToday()
    expect(store.backupStatus.daysSince).toBe(14)
    expect(store.backupStatus.tone).toBe('gentle')
    expect(store.backupStatus.showReminder).toBe(true)

    await store.dismissBackupPrompt()
    expect(store.backupStatus.showReminder).toBe(false)
    expect(store.settings.backupPromptDismissedDate).toBe('2026-12-15')

    // 点过之后 7 天内不再出现，第 7 天恢复
    clockAt(21)
    store.refreshToday()
    expect(store.backupStatus.showReminder).toBe(false)
    clockAt(22)
    store.refreshToday()
    expect(store.backupStatus.showReminder).toBe(true)

    // 30 天：换成更轻的口气
    clockAt(31)
    store.refreshToday()
    expect(store.backupStatus.tone).toBe('softer')

    // 再导出一次后回到安静状态
    await store.exportSnapshot()
    expect(store.backupStatus.tone).toBe('none')

    const reopened = freshStore()
    await reopened.init()
    expect(reopened.settings.lastExportAt).toMatch(/^2026-12-31T09:00:00/)
  })
})

describe('useAppStore 一键完成今日待办', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    setActivePinia(createPinia())
    clockAt(16)
  })

  afterEach(async () => {
    resetClock()
    await db.delete()
  })

  it('每日 + 计数 + 周目标混排：各自走原结算路径，计数型按次补满', async () => {
    const store = freshStore()
    await store.init()

    const daily = await store.addHabit({ name: '早睡', icon: 'clock-o', color: '#07c160' })
    const count = await store.addHabit({
      name: '喝水',
      icon: 'smile-o',
      color: '#1989fa',
      type: 'count',
      target: 3,
    })
    const weekly = await store.addHabit({
      name: '运动',
      icon: 'fire-o',
      color: '#ee0a24',
      type: 'weekly',
      target: 2,
    })
    if (!daily.ok || !count.ok || !weekly.ok) throw new Error('习惯创建失败')

    const result = await store.completeAllToday()

    expect(result.ok).toBe(true)
    expect(result.completedHabitIds.sort()).toEqual(
      [daily.habit.id, count.habit.id, weekly.habit.id].sort(),
    )
    // 计数型没有被跳过：写入了 2 条 habitProgress 后才完成
    expect(result.filledProgress).toEqual([{ habitId: count.habit.id, name: '喝水', steps: 2 }])
    expect(store.events.filter((event) => event.kind === 'habitProgress')).toHaveLength(2)
    expect(store.events.filter((event) => event.kind === 'checkin')).toHaveLength(3)
    // 积分与原有结算一致：增量 = 今日总分，没有绕过校验
    expect(result.delta).toBe(store.projection.todayPoints)
    expect(result.total).toBe(store.projection.todayPoints)
    expect(store.projection.todayCompletedHabitIds.sort()).toEqual(
      [daily.habit.id, count.habit.id, weekly.habit.id].sort(),
    )

    // 再点一次：没有待办，不写任何事件
    const second = await store.completeAllToday()
    expect(second.reason).toBe('nothing_pending')
    expect(second.delta).toBe(0)
    expect(store.projection.todayPoints).toBe(result.total)
  })

  it('周目标本周已达标的不进入待办，也不会被一键跳过', async () => {
    const store = freshStore()
    await store.init()

    const daily = await store.addHabit({ name: '早睡', icon: 'clock-o', color: '#07c160' })
    const weekly = await store.addHabit({
      name: '运动',
      icon: 'fire-o',
      color: '#ee0a24',
      type: 'weekly',
      target: 2,
    })
    if (!daily.ok || !weekly.ok) throw new Error('习惯创建失败')

    // 本周一、周二已完成 2 次，今天（周三）不再计入待办
    await appRepo.appendEvent({
      id: 'manual-14',
      kind: 'checkin',
      date: '2026-12-14',
      habitId: weekly.habit.id,
      intimacy: 20,
      balance: 20,
      createdAt: '2026-12-14T09:00:00+08:00',
      source: 'manual',
    })
    await appRepo.appendEvent({
      id: 'manual-15',
      kind: 'checkin',
      date: '2026-12-15',
      habitId: weekly.habit.id,
      intimacy: 20,
      balance: 20,
      createdAt: '2026-12-15T09:00:00+08:00',
      source: 'manual',
    })

    const reloaded = freshStore()
    await reloaded.init()

    expect(reloaded.projection.todayRequiredHabitIds).toEqual([daily.habit.id])
    const result = await reloaded.completeAllToday()

    expect(result.ok).toBe(true)
    expect(result.completedHabitIds).toEqual([daily.habit.id])
    expect(result.skipped).toEqual([])
    expect(reloaded.projection.todayCompletedHabitIds).toEqual([daily.habit.id])
  })

  it('计数型已有部分进度时只补差额，不重复计分', async () => {
    const store = freshStore()
    await store.init()

    const count = await store.addHabit({
      name: '喝水',
      icon: 'smile-o',
      color: '#1989fa',
      type: 'count',
      target: 3,
    })
    if (!count.ok) throw new Error('习惯创建失败')

    await store.checkin(count.habit.id)
    expect(store.projection.habitProgressById[count.habit.id]?.current).toBe(1)

    const result = await store.completeAllToday()

    expect(result.filledProgress).toEqual([{ habitId: count.habit.id, name: '喝水', steps: 1 }])
    expect(store.projection.habitProgressById[count.habit.id]?.current).toBe(3)
    expect(store.projection.todayCompletedHabitIds).toEqual([count.habit.id])
    // 1 次手动进度 + 1 次一键进度 + 1 次完成结算
    expect(store.events.filter((event) => event.kind === 'habitProgress')).toHaveLength(2)
    expect(store.events.filter((event) => event.kind === 'checkin')).toHaveLength(1)
  })

  it('先手动打完一部分再一键收工，只补剩下的习惯', async () => {
    const store = freshStore()
    await store.init()

    const daily = await store.addHabit({ name: '早睡', icon: 'clock-o', color: '#07c160' })
    const read = await store.addHabit({ name: '读书', icon: 'bookmark-o', color: '#ff976a' })
    if (!daily.ok || !read.ok) throw new Error('习惯创建失败')

    await store.checkin(daily.habit.id)
    const pointsAfterOne = store.projection.todayPoints

    const result = await store.completeAllToday()

    expect(result.completedHabitIds).toEqual([read.habit.id])
    expect(result.delta).toBe(store.projection.todayPoints - pointsAfterOne)
    expect(store.projection.todayCompletedHabitIds.sort()).toEqual(
      [daily.habit.id, read.habit.id].sort(),
    )
  })
})
