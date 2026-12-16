import { describe, expect, it } from 'vitest'

import {
  buildCompanionProfiles,
  deriveCompanionStats,
  markActiveCompanion,
  planCompanionSwitch,
  resolveActiveRole,
  resolveMonthlyCompanion,
  roleOnDate,
} from '@/domain/companions'
import { projectAppState } from '@/domain/projection'
import type { AppEvent, Companion } from '@/domain/types'

import { makeCheckin, makeFeed, makeHabit, makeMakeup } from './fixtures'

const habits = [makeHabit('h1', 0)]

function makeCompanions(): Companion[] {
  return [
    { id: 'pet-1', roleId: 'mochi', name: '糯米', metAt: '2026-11-01T08:00:00+08:00', active: false },
    { id: 'pet-2', roleId: 'seal', name: '布丁', metAt: '2026-11-15T08:00:00+08:00', active: true },
  ]
}

function makeSwitch(
  id: string,
  date: string,
  from: 'mochi' | 'seal' | 'bird' | 'snake',
  to: 'mochi' | 'seal' | 'bird' | 'snake',
): AppEvent {
  return {
    id,
    kind: 'petSwitch',
    date,
    from,
    to,
    createdAt: `${date}T10:00:00+08:00`,
  }
}

describe('伙伴档案', () => {
  it('当天在场者按最后一条切换留痕判定', () => {
    const switches = [
      { date: '2026-12-02', to: 'seal' as const, createdAt: '2026-12-02T10:00:00+08:00' },
      { date: '2026-12-05', to: 'mochi' as const, createdAt: '2026-12-05T10:00:00+08:00' },
    ]
    expect(roleOnDate('2026-12-01', switches, 'mochi')).toBe('mochi')
    expect(roleOnDate('2026-12-02', switches, 'mochi')).toBe('seal')
    expect(roleOnDate('2026-12-04', switches, 'mochi')).toBe('seal')
    expect(roleOnDate('2026-12-05', switches, 'mochi')).toBe('mochi')
  })

  it('用事件流重放每只伙伴的陪伴天数、喂养次数与最高阶段', () => {
    const events: AppEvent[] = [
      makeCheckin('c1', '2026-12-01', 'h1'),
      makeCheckin('c2', '2026-12-02', 'h1'),
      makeCheckin('c3', '2026-12-03', 'h1'),
      makeSwitch('s1', '2026-12-03', 'mochi', 'seal'),
      makeCheckin('c4', '2026-12-04', 'h1'),
      makeFeed('f1', '2026-12-04'),
      makeMakeup('m1', '2026-11-20'),
    ]

    const stats = deriveCompanionStats({ events, companions: makeCompanions() })
    // 补签不计入陪伴天数：只有真实打卡算
    expect(stats.get('mochi')).toMatchObject({ togetherDays: 2, feedCount: 0 })
    // 换班当天的打卡算给「换班后」在场的那只
    expect(stats.get('seal')).toMatchObject({ togetherDays: 2, feedCount: 1 })
    expect(stats.get('bird')?.togetherDays).toBe(0)
  })

  it('切换不改任何成长数值：投影忽略 petSwitch 事件', () => {
    const base: AppEvent[] = [
      makeCheckin('c1', '2026-12-01', 'h1'),
      makeCheckin('c2', '2026-12-02', 'h1'),
      makeFeed('f1', '2026-12-03'),
    ]
    const before = projectAppState({ events: base, habits, today: '2026-12-03' })
    const after = projectAppState({
      events: [...base, makeSwitch('s1', '2026-12-03', 'mochi', 'seal')],
      habits,
      today: '2026-12-03',
    })

    expect(after.totalCheckinDays).toBe(before.totalCheckinDays)
    expect(after.intimacy).toBe(before.intimacy)
    expect(after.balance).toBe(before.balance)
    expect(after.stars).toBe(before.stars)
    expect(after.reachedStageCount).toBe(before.reachedStageCount)
    expect(after.stageIndex).toBe(before.stageIndex)
    expect(after.currentStreak).toBe(before.currentStreak)
  })

  it('切换校验：同一只、未解锁、已解锁三种结果', () => {
    const companions = makeCompanions()
    expect(
      planCompanionSwitch({
        companions,
        activeRoleId: 'seal',
        targetRoleId: 'seal',
        totalCheckinDays: 10,
      }).reason,
    ).toBe('same')

    const locked = planCompanionSwitch({
      companions,
      activeRoleId: 'seal',
      targetRoleId: 'bird',
      totalCheckinDays: 29,
    })
    expect(locked.ok).toBe(false)
    expect(locked.reason).toBe('locked')

    const withBird: Companion[] = [
      ...companions,
      { id: 'pet-3', roleId: 'bird', name: '啾啾', metAt: '2026-12-01T08:00:00+08:00', active: false },
    ]
    const ok = planCompanionSwitch({
      companions: withBird,
      activeRoleId: 'seal',
      targetRoleId: 'bird',
      totalCheckinDays: 30,
    })
    expect(ok).toMatchObject({ ok: true, from: 'seal', to: 'bird', companionId: 'pet-3' })
  })

  it('在场者标记唯一，其余全部置否', () => {
    const marked = markActiveCompanion(makeCompanions(), 'mochi')
    expect(marked.filter((item) => item.active).map((item) => item.roleId)).toEqual(['mochi'])
    expect(resolveActiveRole(marked, [], 'mochi')).toBe('mochi')
    expect(resolveActiveRole(marked, [makeSwitch('s1', '2026-12-02', 'mochi', 'seal')], 'mochi')).toBe(
      'seal',
    )
  })

  it('伙伴页同时列出未解锁角色，未解锁不显示在场上', () => {
    const profiles = buildCompanionProfiles({
      companions: makeCompanions(),
      events: [makeCheckin('c1', '2026-12-01', 'h1')],
      totalCheckinDays: 12,
      activeRoleId: 'seal',
      reachedStageCount: 1,
    })

    expect(profiles.map((profile) => profile.roleId)).toEqual(['mochi', 'seal', 'bird', 'snake'])
    expect(profiles.find((profile) => profile.roleId === 'bird')?.unlocked).toBe(false)
    expect(profiles.find((profile) => profile.roleId === 'seal')?.current).toBe(true)
    expect(profiles.filter((profile) => profile.current)).toHaveLength(1)
    expect(profiles.find((profile) => profile.roleId === 'bird')?.line).toBe('在边上待着，不吵。')
  })

  it('没有切换留痕时以在场标记 / 设置为准，不退回列表第一只', () => {
    const companions: Companion[] = [
      { id: 'pet-1', roleId: 'mochi', name: '糯米', metAt: '2026-11-01T08:00:00+08:00', active: false },
      { id: 'pet-2', roleId: 'seal', name: '布丁', metAt: '2026-11-02T08:00:00+08:00', active: false },
      { id: 'pet-3', roleId: 'bird', name: '啾啾', metAt: '2026-11-03T08:00:00+08:00', active: true },
    ]
    expect(resolveActiveRole(companions, [], 'mochi')).toBe('bird')
    // 导入时同伴都没打在场标记：用设置里的主动选择
    const flagged = companions.map((companion) => ({ ...companion, active: false }))
    expect(resolveActiveRole(flagged, [], 'seal')).toBe('seal')
  })

  it('当月在场最久的伙伴与该月天数一起返回', () => {
    const companions: Companion[] = [
      ...makeCompanions(),
      {
        id: 'pet-3',
        roleId: 'bird',
        name: '啾啾',
        metAt: '2026-12-10T08:00:00+08:00',
        active: false,
      },
    ]
    const events: AppEvent[] = [
      makeSwitch('s1', '2026-12-11', 'seal', 'bird'),
      makeSwitch('s2', '2026-12-16', 'bird', 'seal'),
    ]

    const monthly = resolveMonthlyCompanion({
      monthKey: '2026-12',
      events,
      companions,
      today: '2026-12-16',
    })
    // 12-01..10 糯米 10 天，12-11..15 啾啾 5 天，12-16 布丁 1 天
    expect(monthly?.roleId).toBe('mochi')
    expect(monthly?.days).toBe(10)

    const tie = resolveMonthlyCompanion({
      monthKey: '2026-12',
      events: [makeSwitch('s1', '2026-12-09', 'mochi', 'seal')],
      companions: makeCompanions(),
      today: '2026-12-16',
    })
    // 糯米 8 天、布丁 8 天 → 月末在场者布丁
    expect(tie?.roleId).toBe('seal')
    expect(tie?.days).toBe(8)
  })
})
