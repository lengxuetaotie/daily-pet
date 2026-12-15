import type {
  DecorationDefinition,
  FeastGrantConfig,
  FoodDefinition,
  StarRewardTable,
} from '@/domain/commerce'

/**
 * 商城数值配置。
 * 产品已定稿：基础干粮 10 分 / +10、小零食 6 分 / +5（每日 2 份）、
 * 特餐 18 分 / +20（每日 1 份，Lv.2 解锁）；特别料理不售卖，只由里程碑与进化赠送。
 *
 * 星星产出与装饰定价尚未定稿，下列默认值集中在 STAR_REWARDS / DECORATIONS，
 * 后续调价只改这里，不改事件结构与投影逻辑。
 */
export const INVENTORY_LIMIT = 12

/** 首次引导赠送：2 份基础干粮 */
export const ONBOARDING_GRANT = { foodId: 'basic', quantity: 2 } as const

/** 默认值：每升一阶 5 星，连续 7 天 2 星，连续 30 天 5 星，累计 100 天 10 星 */
export const STAR_REWARDS: StarRewardTable = {
  stageUp: 5,
  streak7: 2,
  streak30: 5,
  days100: 10,
}

export const FOODS: readonly FoodDefinition[] = [
  {
    id: 'basic',
    name: '基础干粮',
    icon: 'bag-o',
    points: 10,
    intimacy: 10,
    dailyLimit: null,
    unlockStageCount: 0,
    purchasable: true,
    description: '日常口粮，不限购，积分性价比最高',
  },
  {
    id: 'snack',
    name: '小零食',
    icon: 'gift-o',
    points: 6,
    intimacy: 5,
    dailyLimit: 2,
    unlockStageCount: 0,
    purchasable: true,
    description: '便宜的小加餐，每日限购 2 份',
  },
  {
    id: 'special',
    name: '特餐',
    icon: 'gold-coin-o',
    points: 18,
    intimacy: 20,
    dailyLimit: 1,
    unlockStageCount: 2,
    purchasable: true,
    description: 'Lv.2 解锁，每日限购 1 份',
  },
  {
    id: 'feast',
    name: '特别料理',
    icon: 'flower-o',
    points: 0,
    intimacy: 30,
    dailyLimit: null,
    unlockStageCount: 0,
    purchasable: false,
    description: '不售卖，由里程碑与阶段进化赠送',
  },
]

/** 默认定价：小围巾 8 星、草帽 12 星、星星挂饰 20 星 */
export const DECORATIONS: readonly DecorationDefinition[] = [
  {
    id: 'scarf',
    name: '小围巾',
    icon: 'friends-o',
    costStars: 8,
    description: '给团子围上一条软软的围巾',
  },
  {
    id: 'straw-hat',
    name: '草帽',
    icon: 'flower-o',
    costStars: 12,
    description: '出门晒太阳时戴的草帽',
  },
  {
    id: 'star-charm',
    name: '星星挂饰',
    icon: 'star-o',
    costStars: 20,
    description: '一闪一闪的小挂饰',
  },
]

export function findFood(foodId: string | null | undefined): FoodDefinition | null {
  if (!foodId) return null
  return FOODS.find((food) => food.id === foodId) ?? null
}

export function findDecoration(decorationId: string): DecorationDefinition | null {
  return DECORATIONS.find((decoration) => decoration.id === decorationId) ?? null
}

export const DECORATION_IDS: readonly string[] = DECORATIONS.map((decoration) => decoration.id)

/**
 * 特别料理（feast）不售卖，只由两类行为赠送：
 * - 进化：每解锁一个阶段赠 1 份；
 * - 里程碑：累计打卡 7 / 30 / 100 天各赠 1 份。
 */
export const FEAST_GRANTS: FeastGrantConfig = {
  milestoneDays: [7, 30, 100],
  perEvolution: 1,
  perMilestone: 1,
}

export const PURCHASABLE_FOODS: readonly FoodDefinition[] = FOODS.filter((food) => food.purchasable)
