import 'fake-indexeddb/auto'

import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { db } from '@/data/db'
import { appRepo } from '@/data/repositories/appRepo'
import { META_KEYS } from '@/data/repositories/metaRepo'
import { computeChecksum, detectChecksumAlgorithm } from '@/data/transfer/serialize'
import { createDefaultSettings } from '@/domain/settings'
import type { AppEvent, Companion, Habit, PetState } from '@/domain/types'
import { resetClock, setClock } from '@/platform'
import { useAppStore } from '@/stores/useAppStore'

function freshStore() {
  setActivePinia(createPinia())
  return useAppStore()
}

function clockAt(day: number) {
  setClock(() => new Date(2026, 11, day, 9, 0, 0))
}

function makeHabit(): Habit {
  return {
    id: 'habit-1',
    name: '早睡',
    icon: 'clock-o',
    color: '#07c160',
    order: 0,
    createdAt: '2026-10-01T08:00:00+08:00',
    archivedAt: null,
  }
}

function makeCheckin(id: string, date: string): AppEvent {
  return {
    id,
    kind: 'checkin',
    date,
    habitId: 'habit-1',
    intimacy: 15,
    balance: 15,
    createdAt: `${date}T09:00:00+08:00`,
    source: 'manual',
  }
}

/** 29 天历史：差一天到啾啾门槛 */
function makeHistory(days: number): AppEvent[] {
  return Array.from({ length: days }, (_, index) => {
    const day = index + 1
    return makeCheckin(`c${day}`, `2026-11-${String(day).padStart(2, '0')}`)
  })
}

async function seedLegacy(options: { name: string; days: number; petId?: string }) {
  const pet: PetState = {
    id: options.petId ?? 'legacy-pet',
    name: options.name,
    createdAt: '2026-10-01T08:00:00+08:00',
  }
  await appRepo.savePet(pet)
  await appRepo.saveHabits([makeHabit()])
  await appRepo.saveSettings({
    ...createDefaultSettings(),
    petName: options.name,
  })
  for (const event of makeHistory(options.days)) await appRepo.appendEvent(event)
  await appRepo.setMeta(META_KEYS.achievementSeenCount, 999)
  await appRepo.setMeta(META_KEYS.maxStageReached, 2)
  return pet
}

describe('多宠物：伙伴补发、切换与迁移', () => {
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

  it('首启补发糯米与布丁，默认在场是糯米', async () => {
    const store = freshStore()
    await store.init()

    expect(store.companions.map((companion) => companion.roleId)).toEqual(['mochi', 'seal'])
    expect(store.activeRole).toBe('mochi')
    expect(store.petName).toBe('糯米')
    expect(store.companions.filter((companion) => companion.active)).toHaveLength(1)
    expect(store.companionProfiles.filter((profile) => profile.unlocked)).toHaveLength(2)
  })

  it('老用户单宠数据映射为伙伴一号：名字 / 阶段 / 历史天数 / 喂养记录全部保留', async () => {
    const pet = await seedLegacy({ name: '豆子', days: 12 })
    await appRepo.appendEvent({
      id: 'f1',
      kind: 'feed',
      date: '2026-11-12',
      foodId: 'basic',
      intimacy: 10,
      balance: 0,
      createdAt: '2026-11-12T12:00:00+08:00',
    })

    const store = freshStore()
    await store.init()

    const primary = store.companions[0]!
    expect(primary.id).toBe(pet.id)
    expect(primary.roleId).toBe('mochi')
    expect(primary.name).toBe('豆子')
    expect(primary.metAt).toBe(pet.createdAt)
    expect(store.pet?.name).toBe('豆子')
    expect(store.projection.totalCheckinDays).toBe(12)
    expect(store.companionProfiles[0]?.togetherDays).toBe(12)
    expect(store.companionProfiles[0]?.feedCount).toBe(1)
    // 布丁直接补发，不需要用户做任何事
    expect(store.companions.some((companion) => companion.roleId === 'seal')).toBe(true)
    // 升级不弹引导：不新增 onboarding 事件
    expect(store.events.filter((event) => event.kind === 'onboardingComplete')).toHaveLength(0)
    // 红点计数与成就状态不变
    expect(await appRepo.getMeta<number>(META_KEYS.achievementSeenCount)).toBe(999)
    expect(store.hasNewAchievements).toBe(false)
  })

  it('切换免费无限次，且不改任何数值', async () => {
    const store = freshStore()
    await store.init()
    const before = {
      days: store.projection.totalCheckinDays,
      intimacy: store.projection.intimacy,
      balance: store.projection.balance,
      stars: store.projection.stars,
      stage: store.projection.stageIndex,
      reached: store.projection.reachedStageCount,
      achievements: store.achievementSummary.unlocked,
    }

    for (let index = 0; index < 3; index += 1) {
      const plan = await store.switchCompanion('seal')
      expect(plan.ok).toBe(true)
      expect(store.activeRole).toBe('seal')
      expect(store.petName).toBe('布丁')
      const back = await store.switchCompanion('mochi')
      expect(back.ok).toBe(true)
      expect(store.activeRole).toBe('mochi')
    }

    expect(store.projection).toMatchObject({
      totalCheckinDays: before.days,
      intimacy: before.intimacy,
      balance: before.balance,
      stars: before.stars,
      stageIndex: before.stage,
      reachedStageCount: before.reached,
    })
    expect(store.achievementSummary.unlocked).toBe(before.achievements)
    // 每次切换只留一条 petSwitch 留痕
    expect(store.events.filter((event) => event.kind === 'petSwitch')).toHaveLength(6)
  })

  it('累计 29 天只有两只；打卡到 30 天当次解锁啾啾，边界不提前', async () => {
    await seedLegacy({ name: '豆子', days: 29 })
    const store = freshStore()
    await store.init()

    expect(store.projection.totalCheckinDays).toBe(29)
    expect(store.companions.map((companion) => companion.roleId)).toEqual(['mochi', 'seal'])
    expect((await store.switchCompanion('bird')).reason).toBe('locked')

    const result = await store.checkin('habit-1')
    expect(result.ok).toBe(true)
    expect(store.projection.totalCheckinDays).toBe(30)
    expect(store.companions.map((companion) => companion.roleId)).toEqual([
      'mochi',
      'seal',
      'bird',
    ])
    expect((await store.switchCompanion('bird')).ok).toBe(true)
    expect(store.activeRole).toBe('bird')
  })

  it('改名只改当前伙伴，不写数值、不改变成就', async () => {
    const store = freshStore()
    await store.init()
    await store.switchCompanion('seal')
    const target = store.activeCompanion!
    expect(await store.renameCompanion(target.id, '奶盖')).toBe(true)
    expect(store.petName).toBe('奶盖')
    expect(store.companions.find((companion) => companion.roleId === 'mochi')?.name).toBe('糯米')
    expect(store.projection.totalCheckinDays).toBe(0)
  })

  it('导出覆盖伙伴与切换记录，导入后在场与档案一致', async () => {
    const store = freshStore()
    await store.init()
    await store.switchCompanion('seal')
    await store.addHabit({ name: '喝水', icon: 'smile-o', color: '#1989fa' })

    const exported = await store.exportSnapshot()
    expect(exported).not.toBeNull()
    const payload = JSON.parse(exported!.content) as {
      schemaVersion: number
      data: { companions: Companion[]; events: AppEvent[] }
    }
    expect(payload.schemaVersion).toBe(4)
    expect(payload.data.companions.map((companion) => companion.roleId)).toEqual(['mochi', 'seal'])
    expect(payload.data.events.some((event) => event.kind === 'petSwitch')).toBe(true)

    const monthly = store.getMonthlyCompanion('2026-12')
    expect(monthly?.roleId).toBe('seal')

    // 换一台设备：先写入另一份数据，再导入上面那份
    await db.delete()
    await db.open()
    const other = freshStore()
    await other.init()
    await other.addHabit({ name: '跑步', icon: 'fire-o', color: '#ee0a24' })

    const prepared = await other.prepareImportText(exported!.content)
    expect(prepared.ok).toBe(true)
    if (!prepared.ok) return
    expect(prepared.plan.preview.companionCount).toBe(2)

    const verified = await other.applyImport(prepared.plan)
    expect(verified.ok).toBe(true)
    expect(other.activeRole).toBe('seal')
    expect(other.petName).toBe('布丁')
    expect(other.companions).toHaveLength(2)
    expect(other.getMonthlyCompanion('2026-12')?.roleId).toBe('seal')
  })

  it('旧版备份（无 companions 字段）导入后补成单伙伴 + 主宠', async () => {
    const store = freshStore()
    await store.init()
    await store.switchCompanion('seal')
    const exported = await store.exportSnapshot()
    const legacy = JSON.parse(exported!.content) as {
      schemaVersion: number
      checksum: string
      data: Record<string, unknown>
    }
    legacy.schemaVersion = 3
    delete legacy.data.companions
    const settings = legacy.data.settings as Record<string, unknown>
    delete settings.activeRoleId
    legacy.data.events = (legacy.data.events as AppEvent[]).filter(
      (event) => event.kind !== 'petSwitch',
    )
    // 改完内容要重算校验和，模拟一份真实的 v3 备份
    legacy.checksum = await computeChecksum(
      legacy.data,
      detectChecksumAlgorithm(legacy.checksum as string),
    )

    await db.delete()
    await db.open()
    const fresh = freshStore()
    await fresh.init()
    const prepared = await fresh.prepareImportText(JSON.stringify(legacy))
    expect(prepared.ok).toBe(true)
    if (!prepared.ok) return
    expect(prepared.plan.preview.schemaVersion).toBe(3)

    await fresh.applyImport(prepared.plan)
    expect(fresh.activeRole).toBe('mochi')
    expect(fresh.companions[0]?.id).toBe(fresh.pet?.id)
    // 导入后补齐初始伙伴，但不会凭空空降未解锁角色
    expect(fresh.companions.map((companion) => companion.roleId)).toEqual(['mochi', 'seal'])
  })
})
