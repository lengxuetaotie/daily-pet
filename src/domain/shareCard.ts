/**
 * 分享图白名单 DTO（产品文档第 9 章）。
 *
 * 安全边界靠类型而不是代码评审：
 * - 渲染组件只接受 ShareCardData，字段里不存在 habitName / notes / dates / rates；
 * - 组装时逐字段显式拷贝，禁止 spread 页面 state；
 * - 宠物名默认不填，只有用户显式开启才出现。
 */

import type { AchievementRarity } from './achievements'
import type { FullMonthlyReview } from './monthlyReview'

export interface ShareCardBadge {
  id: string
  name: string
  rarity: AchievementRarity
}

/** 允许出现在分享图上的全部字段（白名单唯一来源） */
export interface ShareCardData {
  /** 产品名 */
  product: string
  /** 产品 slogan */
  slogan: string
  /** YYYY-MM */
  month: string
  /** 2026 年 12 月 */
  monthLabel: string
  days: number
  longestStreak: number
  feedCount: number
  /** 宠物阶段形态 0..3 */
  stageIndex: number
  badges: ShareCardBadge[]
  /** 产品默认的一句吐槽 */
  tagline: string
  /** 默认 undefined；用户显式开启才填 */
  petName?: string
}

/** 运行时断言用：字段集合必须与 DTO 完全一致 */
export const SHARE_CARD_FIELDS = [
  'product',
  'slogan',
  'month',
  'monthLabel',
  'days',
  'longestStreak',
  'feedCount',
  'stageIndex',
  'badges',
  'tagline',
  'petName',
] as const

export interface ShareCardInput {
  review: FullMonthlyReview
  badges: readonly ShareCardBadge[]
  tagline: string
  product: string
  slogan: string
  /** 默认 false：宠物名不出现在分享图上 */
  includePetName?: boolean
  petName?: string
}

/**
 * 月报 → 分享图 DTO。只接受完整月报（轻量卡没有可分享的数字）。
 * 这里逐字段构造，任何新增敏感字段都不会被动带出去。
 */
export function toShareCardData(input: ShareCardInput): ShareCardData {
  const data: ShareCardData = {
    product: input.product,
    slogan: input.slogan,
    month: input.review.monthKey,
    monthLabel: input.review.label,
    days: input.review.checkinDays,
    longestStreak: input.review.longestStreak,
    feedCount: input.review.feedCount,
    stageIndex: input.review.stageEnd,
    badges: input.badges.map((badge) => ({
      id: badge.id,
      name: badge.name,
      rarity: badge.rarity,
    })),
    tagline: input.tagline,
  }

  if (input.includePetName && input.petName) data.petName = input.petName
  return data
}
