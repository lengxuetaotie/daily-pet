import type { MakeupConfig } from '@/domain/makeup'

/**
 * V1.1 补签配置（可调参，不改事件结构）。
 *
 * 默认获取方式：累计真实打卡每满 7 天赠送 1 张补签卡；
 * 积分补签作为备选：40 分 / 次，每个自然月最多补 2 天（与卡片共用额度）。
 */
export const MAKEUP_CONFIG: MakeupConfig = {
  monthlyLimit: 2,
  pointsCost: 40,
  maxBackfillDays: 30,
  cardMilestoneDays: 7,
  cardsPerMilestone: 1,
}
