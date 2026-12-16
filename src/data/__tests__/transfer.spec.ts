import { describe, expect, it } from 'vitest'

import { prepareImport } from '@/data/transfer/importPlan'
import {
  buildEnvelope,
  canonicalStringify,
  computeChecksum,
  detectChecksumAlgorithm,
  snapshotFileName,
  type SnapshotData,
} from '@/data/transfer/serialize'
import type { AppEvent, Habit, Settings } from '@/domain/types'
import { SCHEMA_VERSION } from '@/domain/settings'

const settings: Settings = {
  reminderEnabled: true,
  reminderTime: '21:30',
  petName: '糯米',
  theme: 'system',
  schemaVersion: 1,
}

const habits: Habit[] = [
  {
    id: 'habit-1',
    name: '早睡',
    icon: 'clock-o',
    color: '#07c160',
    order: 0,
    createdAt: '2026-12-01T08:00:00+08:00',
    archivedAt: null,
  },
]

function checkin(id: string, date: string): AppEvent {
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

function makeData(
  events: AppEvent[] = [checkin('e1', '2026-12-14'), checkin('e2', '2026-12-15')],
): SnapshotData {
  return {
    pet: { id: 'pet-1', name: '糯米', createdAt: '2026-12-01T08:00:00+08:00' },
    companions: [
      {
        id: 'pet-1',
        roleId: 'mochi',
        name: '糯米',
        metAt: '2026-12-01T08:00:00+08:00',
        active: true,
      },
    ],
    habits,
    events,
    settings,
    meta: { maxStageReached: 0 },
  }
}

async function makeRaw(data: SnapshotData = makeData()): Promise<string> {
  const envelope = await buildEnvelope({
    ...data,
    deviceId: 'device-1',
    exportedAt: '2026-12-15T10:00:00+08:00',
  })
  return JSON.stringify(envelope)
}

describe('导出文件', () => {
  it('规范化 JSON 与校验和对键顺序稳定', async () => {
    expect(canonicalStringify({ b: 1, a: { d: 2, c: 3 } })).toBe('{"a":{"c":3,"d":2},"b":1}')
    expect(await computeChecksum({ a: 1, b: 2 })).toBe(await computeChecksum({ b: 2, a: 1 }))
    expect(await computeChecksum({ a: 1 })).toMatch(/^sha256:[0-9a-f]{64}$/)
  })

  it('无 crypto.subtle 时降级 FNV 校验和，导入端按前缀自校验', async () => {
    const checksum = await computeChecksum({ a: 1 }, 'fnv1a')
    expect(checksum).toMatch(/^fnv1a:[0-9a-f]{16}$/)
    expect(detectChecksumAlgorithm(checksum)).toBe('fnv1a')
    expect(await computeChecksum({ a: 1 }, detectChecksumAlgorithm(checksum))).toBe(checksum)

    const envelope = JSON.parse(await makeRaw())
    envelope.checksum = await computeChecksum(envelope.data, 'fnv1a')

    const result = await prepareImport(JSON.stringify(envelope), '2026-12-15')
    expect(result.ok).toBe(true)
  })

  it('文件名包含本地日期与时间', () => {
    expect(snapshotFileName('2026-12-15T10:10:00+08:00')).toMatch(
      /^pet-checkin-20261215-\d{4}\.json$/,
    )
  })
})

describe('prepareImport', () => {
  it('合法文件生成可确认的导入计划与预览', async () => {
    const result = await prepareImport(await makeRaw(), '2026-12-15')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.plan.preview).toMatchObject({
      petName: '糯米',
      habitCount: 1,
      eventCount: 2,
      checkinDays: 2,
      intimacy: 30,
      schemaVersion: SCHEMA_VERSION,
    })
    expect(result.plan.warnings).toEqual([])
  })

  it('拒绝非法 JSON', async () => {
    const result = await prepareImport('not-json', '2026-12-15')

    expect(result).toEqual({ ok: false, errors: ['文件不是合法的 JSON'] })
  })

  it('拒绝被篡改的数据（校验和不匹配）', async () => {
    const envelope = JSON.parse(await makeRaw())
    envelope.data.events[0].intimacy = 999

    const result = await prepareImport(JSON.stringify(envelope), '2026-12-15')

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors).toContain('校验和不匹配，文件可能被修改或损坏')
  })

  it('拒绝引用不存在习惯的事件', async () => {
    const raw = await makeRaw(
      makeData([{ ...checkin('e1', '2026-12-15'), habitId: 'missing' } as AppEvent]),
    )

    const result = await prepareImport(raw, '2026-12-15')

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.some((error) => error.includes('不存在的习惯'))).toBe(true)
  })

  it('未知事件类型被忽略并给出提示', async () => {
    const unknown = {
      ...checkin('e3', '2026-12-15'),
      id: 'e3',
      kind: 'futureKind',
    } as unknown as AppEvent
    const raw = await makeRaw(makeData([checkin('e1', '2026-12-15'), unknown]))

    const result = await prepareImport(raw, '2026-12-15')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.plan.data.events).toHaveLength(1)
    expect(result.plan.warnings[0]).toContain('未知类型事件')
  })

  it('拒绝启用习惯超过 3 个的文件', async () => {
    const tooMany: Habit[] = [0, 1, 2, 3].map((order) => ({
      ...habits[0]!,
      id: `habit-${order}`,
      order,
    }))
    const raw = await makeRaw({ ...makeData([]), habits: tooMany, events: [] })

    const result = await prepareImport(raw, '2026-12-15')

    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.errors.some((error) => error.includes('上限 3 个'))).toBe(true)
  })

  it('接受食物赠送 / 兑换、喂养与装饰事件', async () => {
    const events: AppEvent[] = [
      {
        id: 'g1',
        kind: 'foodGrant',
        date: '2026-12-15',
        foodId: 'basic',
        quantity: 2,
        source: 'onboarding',
        createdAt: '2026-12-15T08:00:00+08:00',
      },
      {
        id: 'p1',
        kind: 'foodPurchase',
        date: '2026-12-15',
        foodId: 'snack',
        quantity: 2,
        unitCost: 6,
        totalCost: 12,
        createdAt: '2026-12-15T09:00:00+08:00',
      },
      {
        id: 'f1',
        kind: 'feed',
        date: '2026-12-15',
        foodId: 'basic',
        intimacy: 10,
        balance: 0,
        createdAt: '2026-12-15T10:00:00+08:00',
      },
      {
        id: 'd1',
        kind: 'decorationPurchase',
        date: '2026-12-15',
        decorationId: 'scarf',
        costStars: 8,
        createdAt: '2026-12-15T11:00:00+08:00',
      },
    ]

    const result = await prepareImport(await makeRaw(makeData(events)), '2026-12-15')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.plan.data.events).toHaveLength(4)
  })

  it('拒绝超过每日限购或库存上限的食物事件', async () => {
    const overLimit = await makeRaw(
      makeData([
        {
          id: 'p1',
          kind: 'foodPurchase',
          date: '2026-12-15',
          foodId: 'snack',
          quantity: 3,
          unitCost: 6,
          totalCost: 18,
          createdAt: '2026-12-15T09:00:00+08:00',
        },
      ]),
    )
    const limitResult = await prepareImport(overLimit, '2026-12-15')
    expect(limitResult.ok).toBe(false)
    if (!limitResult.ok) {
      expect(limitResult.errors.some((error) => error.includes('每日限购'))).toBe(true)
    }

    const overflow = await makeRaw(
      makeData([
        {
          id: 'g1',
          kind: 'foodGrant',
          date: '2026-12-15',
          foodId: 'basic',
          quantity: 13,
          source: 'milestone',
          createdAt: '2026-12-15T08:00:00+08:00',
        },
      ]),
    )
    const overflowResult = await prepareImport(overflow, '2026-12-15')
    expect(overflowResult.ok).toBe(false)
    if (!overflowResult.ok) {
      expect(overflowResult.errors.some((error) => error.includes('库存超过上限'))).toBe(true)
    }
  })

  it('接受补签卡发放与卡片补签，拒绝无卡补签与超月度上限', async () => {
    const accepted = await makeRaw(
      makeData([
        checkin('c1', '2026-12-14'),
        {
          id: 'g1',
          kind: 'makeupCardGrant',
          date: '2026-12-01',
          quantity: 1,
          source: 'milestone',
          createdAt: '2026-12-01T08:00:00+08:00',
        },
        {
          id: 'm1',
          kind: 'makeup',
          date: '2026-12-12',
          habitId: 'habit-1',
          cost: 0,
          payment: 'card',
          createdAt: '2026-12-15T09:00:00+08:00',
        },
      ]),
    )
    expect((await prepareImport(accepted, '2026-12-15')).ok).toBe(true)

    const withoutCard = await makeRaw(
      makeData([
        {
          id: 'm1',
          kind: 'makeup',
          date: '2026-12-12',
          habitId: 'habit-1',
          cost: 0,
          payment: 'card',
          createdAt: '2026-12-15T09:00:00+08:00',
        },
      ]),
    )
    const noCardResult = await prepareImport(withoutCard, '2026-12-15')
    expect(noCardResult.ok).toBe(false)
    if (!noCardResult.ok) {
      expect(noCardResult.errors.some((error) => error.includes('不存在的补签卡'))).toBe(true)
    }

    const overLimit = await makeRaw(
      makeData(
        [12, 13, 14].map((day) => ({
          id: `m${day}`,
          kind: 'makeup' as const,
          date: `2026-12-${day}`,
          habitId: 'habit-1',
          cost: 40,
          payment: 'points' as const,
          createdAt: `2026-12-15T09:0${day}:00+08:00`,
        })),
      ),
    )
    const overLimitResult = await prepareImport(overLimit, '2026-12-15')
    expect(overLimitResult.ok).toBe(false)
    if (!overLimitResult.ok) {
      expect(overLimitResult.errors.some((error) => error.includes('补签次数超过上限'))).toBe(true)
    }
  })

  it('装饰佩戴必须已拥有，摘下与合法佩戴可导入', async () => {
    const base = makeData([
      {
        id: 'd1',
        kind: 'decorationPurchase',
        date: '2026-12-15',
        decorationId: 'scarf',
        costStars: 8,
        createdAt: '2026-12-15T09:00:00+08:00',
      },
      {
        id: 'e1',
        kind: 'decorationEquip',
        date: '2026-12-15',
        decorationId: 'scarf',
        createdAt: '2026-12-15T09:10:00+08:00',
      },
      {
        id: 'e2',
        kind: 'decorationEquip',
        date: '2026-12-15',
        decorationId: null,
        createdAt: '2026-12-15T09:20:00+08:00',
      },
    ])
    expect((await prepareImport(await makeRaw(base), '2026-12-15')).ok).toBe(true)

    const notOwned = await makeRaw({
      ...base,
      events: [
        {
          id: 'e1',
          kind: 'decorationEquip',
          date: '2026-12-15',
          decorationId: 'scarf',
          createdAt: '2026-12-15T09:10:00+08:00',
        },
      ],
    })
    const result = await prepareImport(notOwned, '2026-12-15')
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.some((error) => error.includes('未拥有的装饰'))).toBe(true)
    }
  })

  it('识别 v2 的习惯类型 / 目标与计数进度事件', async () => {
    const typedHabits: Habit[] = [
      { ...habits[0]!, id: 'habit-count', type: 'count', target: 3 },
      { ...habits[0]!, id: 'habit-week', order: 1, type: 'weekly', target: 2 },
    ]
    const events: AppEvent[] = [
      {
        id: 'p1',
        kind: 'habitProgress',
        date: '2026-12-15',
        habitId: 'habit-count',
        delta: 1,
        createdAt: '2026-12-15T08:10:00+08:00',
      },
      {
        id: 'p2',
        kind: 'habitProgress',
        date: '2026-12-15',
        habitId: 'habit-count',
        delta: 1,
        createdAt: '2026-12-15T08:20:00+08:00',
      },
      {
        id: 'c1',
        kind: 'checkin',
        date: '2026-12-15',
        habitId: 'habit-count',
        intimacy: 0,
        balance: 0,
        createdAt: '2026-12-15T09:10:00+08:00',
        source: 'manual',
      },
      {
        id: 'c2',
        kind: 'checkin',
        date: '2026-12-15',
        habitId: 'habit-week',
        intimacy: 15,
        balance: 15,
        createdAt: '2026-12-15T09:20:00+08:00',
        source: 'manual',
      },
    ]

    const result = await prepareImport(
      await makeRaw({ ...makeData(events), habits: typedHabits }),
      '2026-12-15',
    )

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.plan.data.events).toHaveLength(4)
    expect(result.plan.preview.schemaVersion).toBe(SCHEMA_VERSION)
  })

  it('拒绝目标次数越界或缺失的新类型习惯', async () => {
    const invalidTargets: Habit[] = [
      { ...habits[0]!, type: 'count', target: 21 },
      { ...habits[0]!, type: 'weekly', target: 0 },
      { ...habits[0]!, type: 'count' },
    ]

    for (const habit of invalidTargets) {
      const result = await prepareImport(
        await makeRaw({ ...makeData([]), habits: [habit] }),
        '2026-12-15',
      )
      expect(result.ok).toBe(false)
      if (result.ok) continue
      expect(result.errors.some((error) => error.includes('target') || error.includes('目标次数'))).toBe(
        true,
      )
    }
  })

  it('拒绝引用不存在习惯或 delta 非法的进度事件', async () => {
    const missingHabit = await makeRaw(
      makeData([
        {
          id: 'p1',
          kind: 'habitProgress',
          date: '2026-12-15',
          habitId: 'missing',
          delta: 1,
          createdAt: '2026-12-15T08:10:00+08:00',
        },
      ]),
    )
    const missingResult = await prepareImport(missingHabit, '2026-12-15')
    expect(missingResult.ok).toBe(false)
    if (!missingResult.ok) {
      expect(missingResult.errors.some((error) => error.includes('不存在的习惯'))).toBe(true)
    }

    const badDelta = await makeRaw(
      makeData([
        {
          id: 'p2',
          kind: 'habitProgress',
          date: '2026-12-15',
          habitId: 'habit-1',
          delta: 0,
          createdAt: '2026-12-15T08:10:00+08:00',
        },
      ]),
    )
    const deltaResult = await prepareImport(badDelta, '2026-12-15')
    expect(deltaResult.ok).toBe(false)
    if (!deltaResult.ok) {
      expect(deltaResult.errors.some((error) => error.includes('delta'))).toBe(true)
    }
  })

  it('v1 旧备份（习惯没有 type / target）仍可导入并重放', async () => {
    const envelope = JSON.parse(await makeRaw())
    envelope.schemaVersion = 1
    envelope.data.habits = [
      {
        id: 'habit-1',
        name: '早睡',
        icon: 'clock-o',
        color: '#07c160',
        order: 0,
        createdAt: '2026-12-01T08:00:00+08:00',
        archivedAt: null,
      },
    ]
    envelope.checksum = await computeChecksum(envelope.data)

    const result = await prepareImport(JSON.stringify(envelope), '2026-12-15')

    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.plan.preview.schemaVersion).toBe(1)
    expect(result.plan.preview.intimacy).toBe(30)
  })

  it('接受引导完成事件，拒绝非布尔 skipped', async () => {
    const accepted = await makeRaw(
      makeData([
        {
          id: 'o1',
          kind: 'onboardingComplete',
          date: '2026-12-15',
          skipped: false,
          createdAt: '2026-12-15T08:00:00+08:00',
        },
      ]),
    )
    expect((await prepareImport(accepted, '2026-12-15')).ok).toBe(true)

    const invalid = await makeRaw(
      makeData([
        {
          id: 'o2',
          kind: 'onboardingComplete',
          date: '2026-12-15',
          skipped: 'yes',
          createdAt: '2026-12-15T08:00:00+08:00',
        } as unknown as AppEvent,
      ]),
    )
    const result = await prepareImport(invalid, '2026-12-15')
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.errors.some((error) => error.includes('skipped'))).toBe(true)
    }
  })
})
