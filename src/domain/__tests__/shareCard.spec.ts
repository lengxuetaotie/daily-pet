import { describe, expect, it } from 'vitest'

import { buildMonthlyReview, type FullMonthlyReview } from '@/domain/monthlyReview'
import {
  SHARE_CARD_FIELDS,
  toShareCardData,
  type ShareCardBadge,
  type ShareCardData,
} from '@/domain/shareCard'
import type { Habit } from '@/domain/types'

import { makeCheckin, makeHabit, makeMakeup } from './fixtures'

const habit: Habit = {
  ...makeHabit('habit-1'),
  name: '戒烟',
  createdAt: '2026-10-01T08:00:00+08:00',
}

function makeReview(): FullMonthlyReview {
  const events = [
    ...['01', '02', '03', '04', '05'].map((day, index) =>
      makeCheckin(`c-${index}`, `2026-11-${day}`, 'habit-1', { intimacy: 15 }),
    ),
    makeMakeup('m-1', '2026-11-06', 40),
    makeMakeup('m-2', '2026-11-07', 0, 'card'),
  ]
  const review = buildMonthlyReview({ monthKey: '2026-11', events, habits: [habit] })
  if (review.kind !== 'full') throw new Error('测试数据应当生成完整月报')
  return review
}

const badges: ShareCardBadge[] = [
  { id: 'S01', name: '第一天，先活下来', rarity: 'common' },
  { id: 'S02', name: '七天不痒', rarity: 'rare' },
]

describe('ShareCardData 白名单', () => {
  it('字段集合与白名单完全一致，默认不包含宠物名', () => {
    const data = toShareCardData({
      review: makeReview(),
      badges,
      tagline: '它没跑。',
      product: '日日喂',
      slogan: '每天一小口',
    })

    expect(Object.keys(data).sort()).toEqual(
      SHARE_CARD_FIELDS.filter((field) => field !== 'petName').sort(),
    )
    expect(data.petName).toBeUndefined()
    expect(data.days).toBe(7)
    expect(data.longestStreak).toBe(5)
  })

  it('运行时序列化找不到习惯名称、具体日期、补签与完成率字段', () => {
    const text = JSON.stringify(
      toShareCardData({
        review: makeReview(),
        badges,
        tagline: '它没跑。',
        product: '日日喂',
        slogan: '每天一小口',
      }),
    )

    expect(text).not.toContain('戒烟')
    expect(text).not.toContain('2026-11-01')
    expect(text).not.toContain('habitId')
    expect(text).not.toContain('makeup')
    expect(text).not.toContain('expectedDays')
    expect(text).not.toContain('breaks')
    expect(text).not.toContain('rate')
  })

  it('徽章只保留 id / name / rarity，页面其余字段不会被 spread 带出', () => {
    const noisyBadge = {
      ...badges[0],
      habitId: 'habit-1',
      unlockedAt: '2026-11-01T09:00:00+08:00',
    } as ShareCardBadge

    const data = toShareCardData({
      review: makeReview(),
      badges: [noisyBadge],
      tagline: '它没跑。',
      product: '日日喂',
      slogan: '每天一小口',
    })

    expect(Object.keys(data.badges[0] ?? {}).sort()).toEqual(['id', 'name', 'rarity'])
  })

  it('只有显式开启才写入宠物名', () => {
    const hidden = toShareCardData({
      review: makeReview(),
      badges,
      tagline: '它没跑。',
      product: '日日喂',
      slogan: '每天一小口',
      includePetName: false,
      petName: '张伟',
    })
    expect(hidden.petName).toBeUndefined()

    const shown = toShareCardData({
      review: makeReview(),
      badges,
      tagline: '它没跑。',
      product: '日日喂',
      slogan: '每天一小口',
      includePetName: true,
      petName: '糯米',
    })
    expect(shown.petName).toBe('糯米')
  })

  it('类型层拒绝敏感字段：habitName 不在 ShareCardData 上', () => {
    const data = toShareCardData({
      review: makeReview(),
      badges,
      tagline: '它没跑。',
      product: '日日喂',
      slogan: '每天一小口',
    })

    // @ts-expect-error 分享图 DTO 不存在 habitName 字段
    const leaked: ShareCardData = { ...data, habitName: '戒烟' }
    expect(leaked).toBeDefined()
  })
})
