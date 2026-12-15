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

/** 四阶段形态文案：只描述外观，不参与阶段与数值规则 */
export const STAGE_FORMS = [
  { name: '幼崽团子', summary: '圆滚滚的蛋形小家伙，刚认识你。' },
  { name: '小猫团子', summary: '耳朵立起来，尾巴会跟着打卡摇一摇。' },
  { name: '大猫团子', summary: '身形舒展，胸前多了一圈软软的白毛。' },
  { name: '灵猫团子', summary: '王冠耳与星之光环，长久陪伴的形态。' },
] as const
