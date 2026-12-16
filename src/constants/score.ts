import type { AllHabitsStatus } from '@/domain/allHabits'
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
  allHabits: '当天完成全部每日类习惯（周目标不计入）',
  streak7: '结算时自然连续 ≥ 7 天',
}

/** 全勤口径的明细解释：差哪条习惯、还差几次；达成时说明按什么算的 */
export function describeAllHabits(status: AllHabitsStatus): string {
  if (status.satisfied) {
    return status.noDailyHabits
      ? '今天没有每日类习惯，全勤不设门槛（当天有打卡即发放）。'
      : `每日类习惯 ${status.completed} / ${status.required} 已全部完成。`
  }
  const gaps = status.gaps.map((gap) => `「${gap.name}」${gap.remaining} 次`).join('、')
  return `还差${gaps}，完成后即可拿到今日全勤。`
}

/** 周目标习惯的今日状态：明确它不进全勤分母，但把本周进度说清楚 */
export function describeWeeklyHabits(status: AllHabitsStatus): string {
  if (status.weekly.length === 0) return ''
  const parts = status.weekly.map((item) =>
    item.satisfied
      ? `${item.name} 本周 ${item.weekCurrent} / ${item.weekTarget} 已达标`
      : `${item.name} 本周 ${item.weekCurrent} / ${item.weekTarget}，还差 ${item.remaining} 次`,
  )
  return `周目标习惯不计入今日全勤：${parts.join('、')}。`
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
  { name: '奶团', summary: '奶白色的糯米团子，一对豆点小耳，还没有尾巴。' },
  { name: '糯米团', summary: '身体更圆，豆点耳长高了一截，身后多了第一颗绒球尾巴。' },
  { name: '长耳糯米', summary: '豆点耳长成圆角猫耳，尾巴变成两颗绒球。' },
  { name: '灵猫糯米', summary: '大猫耳配三颗绒球尾，身边有柔光和星屑。' },
] as const
