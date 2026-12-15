import type { ScoreItemKey } from '@/domain/economy'
import type { Mood } from '@/domain/types'

import { MOOD_COPY } from './copy'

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

/** 心情标签与文案统一来自 copy.ts，避免两处维护 */
export const MOOD_LABELS: Record<Mood, string> = {
  happy: MOOD_COPY.happy.label,
  normal: MOOD_COPY.normal.label,
  down: MOOD_COPY.down.label,
  sad: MOOD_COPY.sad.label,
}

export const STAGE_LABELS = ['初识', '熟悉', '亲密', '羁绊'] as const

/** 四阶段形态文案：只描述外观，不参与阶段与数值规则 */
export const STAGE_FORMS = [
  { name: '幼崽糯米', summary: '圆滚滚的蛋形小家伙，刚认识你。' },
  { name: '小猫糯米', summary: '耳朵立起来，尾巴会跟着打卡摇一摇。' },
  { name: '大猫糯米', summary: '身形舒展，胸前多了一圈软软的白毛。' },
  { name: '灵猫糯米', summary: '王冠耳与星之光环，长久陪伴的形态。' },
] as const
