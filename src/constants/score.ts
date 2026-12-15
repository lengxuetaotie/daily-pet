import type { ScoreItemKey } from '@/domain/economy'
import type { Mood } from '@/domain/types'

export const SCORE_ITEM_LABELS: Record<ScoreItemKey, string> = {
  base: '完成打卡',
  allHabits: '今日全勤',
  streak7: '连续 7 天',
}

export const SCORE_ITEM_HINTS: Record<ScoreItemKey, string> = {
  base: '当天完成至少 1 个习惯',
  allHabits: '当天完成全部启用习惯',
  streak7: '结算时自然连续 ≥ 7 天',
}

export const MOOD_LABELS: Record<Mood, string> = {
  happy: '心情很好',
  normal: '状态平稳',
  down: '有点低落',
  sad: '很想你',
}

export const MOOD_HINTS: Record<Mood, string> = {
  happy: '昨天和今天都有打卡，团子很有精神。',
  normal: '保持现在的节奏就好，团子在等你。',
  down: '几天没打卡了，团子有点想你，外观也黯淡了一些。',
  sad: '好久不见，团子的外观变得暗淡，但亲密度不会因此减少。',
}

export const STAGE_LABELS = ['初识', '熟悉', '亲密', '羁绊'] as const
