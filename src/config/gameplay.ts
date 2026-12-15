import { ECONOMY, type FeedingConfig } from '@/domain/economy'

export interface GameplayConfig {
  feeding: FeedingConfig
}

/**
 * 玩法运行时配置。
 * 喂养消耗改为「积分在商城兑换食物」后，食物价格与库存由商城模块维护，
 * 因此 foodCost 先留空，待商城定价接入时写入，domain 层不写死价格。
 */
export const gameplayConfig: GameplayConfig = {
  feeding: {
    dailyLimit: ECONOMY.feedDailyLimit,
    foodCost: null,
  },
}
