import { describe, expect, it } from 'vitest'

import {
  ACHIEVEMENT_DECORATIONS,
  ACHIEVEMENT_DECORATION_IDS,
  ALL_DECORATION_IDS,
} from '@/config/achievements'
import { DECORATIONS } from '@/config/commerce'
import {
  ACHIEVEMENT_DEFINITIONS,
  achievementDecorationIds,
  deriveAchievements,
  summarizeAchievements,
} from '@/domain/achievements'
import { addDays } from '@/domain/calendar'
import type { AppEvent } from '@/domain/types'

import {
  makeCheckin,
  makeDecorationEquip,
  makeDecorationPurchase,
  makeFeed,
  makeGrant,
  makeHabit,
  makeInteraction,
  makeMakeup,
} from './fixtures'

const CONTEXT = {
  habits: [makeHabit('h1', 0)],
  foodIds: ['basic', 'snack', 'special', 'feast'] as const,
  decorationIds: ['scarf', 'straw-hat', 'star-charm'] as const,
  inventoryLimit: 12,
}

function checkinRun(start: string, days: number, intimacy = 35): AppEvent[] {
  return Array.from({ length: days }, (_, index) =>
    makeCheckin(`c-${index}`, addDays(start, index), 'h1', { intimacy }),
  )
}

/** 构造一份能让 28 条全部点亮的完整历史，用于验证「全部可达」 */
function allUnlockedEvents(): AppEvent[] {
  const events: AppEvent[] = []
  events.push(...checkinRun('2026-01-01', 100))
  // 断 2 天后回归：满足 S06；不影响此前的 100 天连续
  events.push(makeCheckin('c-return', '2026-04-13', 'h1', { intimacy: 35 }))
  // 补签后该月继续打卡 >= 15 天（1 月 3 日之后有 29 天真实打卡）
  events.push(makeMakeup('m-1', '2026-01-02', 40))

  // 先囤满 12 份触发冰箱成就，再逐份「补货 + 喂养」，库存始终不超过上限
  const foods = ['basic', 'snack', 'special', 'feast']
  for (let index = 0; index < 12; index += 1) {
    events.push(
      makeGrant(`g-init-${index}`, '2026-05-01', {
        foodId: foods[index % foods.length] ?? 'basic',
        quantity: 1,
        source: 'milestone',
      }),
    )
  }
  for (let index = 0; index < 200; index += 1) {
    events.push(
      makeGrant(`g-${index}`, '2026-05-01', {
        foodId: foods[index % foods.length] ?? 'basic',
        quantity: 1,
        source: 'milestone',
      }),
    )
    events.push(makeFeed(`f-${index}`, '2026-05-01', 10, foods[index % foods.length] ?? 'basic'))
  }

  events.push(makeDecorationPurchase('d-1', '2026-05-02', { decorationId: 'scarf' }))
  events.push(makeDecorationPurchase('d-2', '2026-05-02', { decorationId: 'straw-hat' }))
  events.push(makeDecorationPurchase('d-3', '2026-05-02', { decorationId: 'star-charm' }))
  events.push(makeDecorationEquip('e-1', '2026-05-02', 'scarf'))

  for (let index = 0; index < 3; index += 1) {
    events.push(makeInteraction(`i-rename-${index}`, '2026-05-03', 'rename'))
  }
  for (let index = 0; index < 30; index += 1) {
    events.push(makeInteraction(`i-stroke-${index}`, '2026-05-03', 'stroke'))
  }
  for (let index = 0; index < 20; index += 1) {
    events.push(makeInteraction(`i-restock-${index}`, '2026-05-03', 'restock'))
  }

  return events
}

describe('deriveAchievements', () => {
  it('28 条成就 id 唯一，分类与稀有度数量稳定，每条都有奖励与条件', () => {
    const views = deriveAchievements([], CONTEXT)

    expect(views).toHaveLength(28)
    expect(ACHIEVEMENT_DEFINITIONS).toHaveLength(28)
    expect(new Set(views.map((view) => view.id)).size).toBe(28)
    expect(views.filter((view) => view.category === 'streak')).toHaveLength(9)
    expect(views.filter((view) => view.category === 'interaction')).toHaveLength(10)
    expect(views.filter((view) => view.category === 'collection')).toHaveLength(9)
    expect(views.filter((view) => view.rarity === 'common')).toHaveLength(11)
    expect(views.filter((view) => view.rarity === 'rare')).toHaveLength(9)
    expect(views.filter((view) => view.rarity === 'epic')).toHaveLength(6)
    expect(views.filter((view) => view.rarity === 'legendary')).toHaveLength(2)

    for (const view of views) {
      expect(view.condition.length).toBeGreaterThan(0)
      expect(view.rewardLabel.length).toBeGreaterThan(0)
      expect(view.progress.current).toBeLessThanOrEqual(view.progress.target)
    }
  })

  it('连续成就在刚好达标时解锁，超出后进度封顶且不重复', () => {
    const sixDays = deriveAchievements(checkinRun('2026-01-01', 6), CONTEXT)
    expect(sixDays.find((view) => view.id === 'S02')).toMatchObject({
      unlocked: false,
      progress: { current: 6, target: 7 },
      evidence: [],
    })

    const sevenDays = checkinRun('2026-01-01', 7)
    const seven = deriveAchievements(sevenDays, CONTEXT)
    expect(seven.find((view) => view.id === 'S02')).toMatchObject({
      unlocked: true,
      unlockedAt: '2026-01-07T09:00:00+08:00',
      progress: { current: 7, target: 7 },
    })
    expect(seven.find((view) => view.id === 'S02')?.evidence).toHaveLength(7)

    const eightDays = deriveAchievements(checkinRun('2026-01-01', 8), CONTEXT)
    expect(eightDays.find((view) => view.id === 'S02')).toMatchObject({
      unlocked: true,
      progress: { current: 7, target: 7 },
    })
    expect(eightDays.find((view) => view.id === 'S03')?.progress).toEqual({
      current: 8,
      target: 14,
    })
  })

  it('跨天判定：断签后 7 天内回归解锁，隔天连打不算断签', () => {
    const noGap = deriveAchievements(
      [makeCheckin('c1', '2026-01-01'), makeCheckin('c2', '2026-01-02')],
      CONTEXT,
    )
    expect(noGap.find((view) => view.id === 'S06')?.unlocked).toBe(false)

    const gap = deriveAchievements(
      [makeCheckin('c1', '2026-01-01'), makeCheckin('c2', '2026-01-04')],
      CONTEXT,
    )
    expect(gap.find((view) => view.id === 'S06')).toMatchObject({
      unlocked: true,
      progress: { current: 1, target: 1 },
    })
    expect(gap.find((view) => view.id === 'S06')?.evidence).toEqual(['c1', 'c2'])
  })

  it('周末成就按周六 + 周日连续 4 周判定', () => {
    const events: AppEvent[] = []
    // 2026-01-03 是周六；连续 4 个周末
    for (let week = 0; week < 4; week += 1) {
      const saturday = addDays('2026-01-03', week * 7)
      events.push(makeCheckin(`sat-${week}`, saturday))
      events.push(makeCheckin(`sun-${week}`, addDays(saturday, 1)))
    }
    const four = deriveAchievements(events, CONTEXT)
    expect(four.find((view) => view.id === 'S11')?.unlocked).toBe(true)

    events.pop()
    const threeAndHalf = deriveAchievements(events, CONTEXT)
    expect(threeAndHalf.find((view) => view.id === 'S11')?.unlocked).toBe(false)
  })

  it('重复事件重放幂等：不重复解锁、不重复产出装饰', () => {
    const events = checkinRun('2026-01-01', 20)
    const first = deriveAchievements(events, CONTEXT)
    const second = deriveAchievements([...events, ...events], CONTEXT)

    expect(first.map((view) => view.id)).toHaveLength(28)
    expect(second.map((view) => view.id)).toHaveLength(28)
    expect(achievementDecorationIds(second)).toEqual(achievementDecorationIds(first))
    expect(second.find((view) => view.id === 'S01')?.unlockedAt).toBe(
      first.find((view) => view.id === 'S01')?.unlockedAt,
    )
  })

  it('evidence 指向真正满足条件的事件，未解锁时为空', () => {
    const firstCheckin = makeCheckin('first', '2026-01-01')
    const views = deriveAchievements([firstCheckin], CONTEXT)

    expect(views.find((view) => view.id === 'S01')?.evidence).toEqual(['first'])
    expect(views.find((view) => view.id === 'I01')?.unlocked).toBe(false)
    expect(views.find((view) => view.id === 'I01')?.evidence).toEqual([])

    const grants = Array.from({ length: 12 }, (_, index) =>
      makeGrant(`g-${String(index).padStart(2, '0')}`, '2026-01-01', { quantity: 1 }),
    )
    const fridge = deriveAchievements(grants, CONTEXT).find((view) => view.id === 'I05')
    expect(fridge?.unlocked).toBe(true)
    expect(fridge?.evidence).toEqual(['g-11'])

    const equip = deriveAchievements(
      [
        makeDecorationPurchase('p1', '2026-01-01'),
        makeDecorationEquip('e1', '2026-01-02', 'scarf'),
      ],
      CONTEXT,
    ).find((view) => view.id === 'C04')
    expect(equip?.evidence).toEqual(['e1'])
  })

  it('普通档只发勋章，派生过程不写任何资源事件', () => {
    const events = allUnlockedEvents()
    const snapshot = JSON.stringify(events)
    const views = deriveAchievements(events, CONTEXT)

    expect(JSON.stringify(events)).toBe(snapshot)
    for (const view of views.filter((item) => item.rarity === 'common')) {
      expect(view.reward.kind).toBe('badge')
      expect(view.rewardLabel).toBe('勋章')
    }
    for (const view of views) {
      expect(['badge', 'title', 'decoration', 'decorationEntrance']).toContain(view.reward.kind)
    }
    // 没有任何成就发放产生的星星事件
    expect(events.filter((event) => event.kind === 'star')).toHaveLength(0)
  })

  it('图鉴计数与筛选口径一致', () => {
    const views = deriveAchievements(allUnlockedEvents(), CONTEXT)
    const summary = summarizeAchievements(views)

    expect(summary.total).toBe(28)
    expect(summary.unlocked).toBe(28)
    expect(summary.unlocked).toBe(views.filter((view) => view.unlocked).length)
    expect(summary.byCategory.streak.unlocked).toBe(9)
    expect(summary.byCategory.interaction.unlocked).toBe(10)
    expect(summary.byCategory.collection.unlocked).toBe(9)
    expect(summary.byRarity.legendary.unlocked).toBe(2)
  })

  it('28 条全部可达：完整历史点亮全部成就', () => {
    const views = deriveAchievements(allUnlockedEvents(), CONTEXT)
    const locked = views.filter((view) => !view.unlocked).map((view) => view.id)

    expect(locked).toEqual([])
    expect(views.every((view) => view.evidence.length > 0)).toBe(true)
    expect(views.every((view) => view.progress.current === view.progress.target)).toBe(true)
  })

  it('成就限定装饰只来自已解锁成就，且传说带入场动作', () => {
    const views = deriveAchievements(allUnlockedEvents(), CONTEXT)
    const decorations = achievementDecorationIds(views)

    expect(decorations).toHaveLength(8)
    expect(new Set(decorations).size).toBe(8)
    const legendary = views.filter((view) => view.rarity === 'legendary')
    expect(
      legendary.every(
        (view) => view.reward.kind === 'decorationEntrance' && view.reward.entranceId.length > 0,
      ),
    ).toBe(true)
  })

  it('奖励装饰都有配置、都是非卖品，且不与商店装饰冲突', () => {
    const rewardDecorationIds = ACHIEVEMENT_DEFINITIONS.flatMap((definition) => {
      const reward = definition.reward
      return reward.kind === 'decoration' || reward.kind === 'decorationEntrance'
        ? [reward.decorationId]
        : []
    })

    expect(new Set(rewardDecorationIds).size).toBe(8)
    expect(rewardDecorationIds.every((id) => ACHIEVEMENT_DECORATION_IDS.includes(id))).toBe(true)
    expect(ACHIEVEMENT_DECORATIONS.every((decoration) => decoration.costStars === 0)).toBe(true)
    expect(
      rewardDecorationIds.some((id) => DECORATIONS.some((decoration) => decoration.id === id)),
    ).toBe(false)
    expect(ALL_DECORATION_IDS).toHaveLength(DECORATIONS.length + ACHIEVEMENT_DECORATIONS.length)
  })
})
