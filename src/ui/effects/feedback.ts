/**
 * 动效的纯数据层：只决定「飘几行字、几个食物粒子、延迟多少」，
 * 不碰 DOM，便于单测与「减少动态效果」降级。
 */

export interface ScoreFxItem {
  key: string
  label: string
  points: number
  applied: boolean
}

export interface ScoreFxLine {
  key: string
  text: string
  delay: number
}

/**
 * 得分飘字：基础分先出现，全勤 / 连续加成依次递进。
 * delta 为 0 时不飘字，避免"打卡成功但没有分"的误解。
 */
export function buildScoreFx(input: {
  items: readonly ScoreFxItem[]
  delta: number
  reduced: boolean
}): ScoreFxLine[] {
  if (input.reduced || input.delta <= 0) return []

  return input.items
    .filter((item) => item.applied && item.points > 0)
    .slice(0, 3)
    .map((item, index) => ({
      key: item.key,
      text: index === 0 ? `+${item.points}` : `+${item.points} ${item.label}`,
      delay: index * 140,
    }))
}

export interface FeedFxParticle {
  key: string
  delay: number
}

/** 连喂时最多同时飞 3 个食物粒子，按 110ms 递进，避免一次刷太多节点 */
export function buildFeedFx(input: { fed: number; reduced: boolean }): FeedFxParticle[] {
  if (input.reduced || input.fed <= 0) return []
  return Array.from({ length: Math.min(3, input.fed) }, (_, index) => ({
    key: `food-${index}`,
    delay: index * 110,
  }))
}
