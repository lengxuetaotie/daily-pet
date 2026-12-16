import type { DecorationDefinition } from '@/domain/commerce'

import { DECORATIONS } from './commerce'

/** 成就限定装饰的绘制工艺：先用现有 SVG 工艺占位，后续可替换素材 */
export type AchievementDecorationArt = 'mat' | 'apron' | 'ring'

export interface AchievementDecorationDefinition extends DecorationDefinition {
  /** 只由成就解锁，商店买不到 */
  achievementId: string
  art: AchievementDecorationArt
  /** 传说的专属入场动作 id；普通史诗为空 */
  entranceId?: string
}

/**
 * 成就限定装饰：6 条史诗 + 2 条传说，共用 3 套美术工艺
 * （史诗 2 套：小垫子 / 围裙；传说 1 套：光环 + 入场动作）。
 * 全部 costStars = 0 且不进入商店列表，只由图鉴成就派生。
 */
export const ACHIEVEMENT_DECORATIONS: readonly AchievementDecorationDefinition[] = [
  {
    id: 'ach-doormat',
    name: '门口的小垫子',
    icon: 'medal-o',
    costStars: 0,
    description: '它开始认你的脚步声，门口多了一块属于你的垫子。',
    achievementId: 'S04',
    art: 'mat',
  },
  {
    id: 'ach-flower',
    name: '满分小红花',
    icon: 'flower-o',
    costStars: 0,
    description: '一个不落的全勤日，攒成一朵小红花。',
    achievementId: 'S10',
    art: 'mat',
  },
  {
    id: 'ach-wardrobe-plate',
    name: '衣帽间铭牌',
    icon: 'medal-o',
    costStars: 0,
    description: '装饰收集齐全后，门口挂上的小铭牌。',
    achievementId: 'C05',
    art: 'mat',
  },
  {
    id: 'ach-menu-stand',
    name: '菜单立牌',
    icon: 'records-o',
    costStars: 0,
    description: '三份特别料理之后，它有了自己的菜单。',
    achievementId: 'C08',
    art: 'mat',
  },
  {
    id: 'ach-apron',
    name: '饲养员围裙',
    icon: 'friends-o',
    costStars: 0,
    description: '喂到第 200 次，它给你留了一条围裙。',
    achievementId: 'I03',
    art: 'apron',
  },
  {
    id: 'ach-director-chair',
    name: '导演椅',
    icon: 'medal-o',
    costStars: 0,
    description: '形态与装饰都到位，它给你搬来一把椅子。',
    achievementId: 'C06',
    art: 'apron',
  },
  {
    id: 'ach-hundred-day',
    name: '百日记号',
    icon: 'diamond-o',
    costStars: 0,
    description: '一百天，它没跑。这条记号只属于你们。',
    achievementId: 'S05',
    art: 'ring',
    entranceId: 'legendary-arrival',
  },
  {
    id: 'ach-bond-ring',
    name: '羁绊之环',
    icon: 'gem-o',
    costStars: 0,
    description: '走到第 4 阶段，光环终于合拢成一个圆。',
    achievementId: 'C03',
    art: 'ring',
    entranceId: 'legendary-arrival',
  },
]

export const ACHIEVEMENT_DECORATION_IDS: readonly string[] = ACHIEVEMENT_DECORATIONS.map(
  (decoration) => decoration.id,
)

export const ALL_DECORATION_IDS: readonly string[] = [
  ...DECORATIONS.map((decoration) => decoration.id),
  ...ACHIEVEMENT_DECORATION_IDS,
]

export function findAchievementDecoration(
  decorationId: string | null | undefined,
): AchievementDecorationDefinition | null {
  if (!decorationId) return null
  return ACHIEVEMENT_DECORATIONS.find((decoration) => decoration.id === decorationId) ?? null
}

/** 商店装饰与成就装饰的统一查询 */
export function findAnyDecoration(
  decorationId: string | null | undefined,
): DecorationDefinition | null {
  if (!decorationId) return null
  return (
    DECORATIONS.find((decoration) => decoration.id === decorationId) ??
    ACHIEVEMENT_DECORATIONS.find((decoration) => decoration.id === decorationId) ??
    null
  )
}

export type DecorationArt = 'scarf' | 'straw-hat' | 'star-charm' | AchievementDecorationArt

export function decorationArt(decorationId: string | null | undefined): DecorationArt | null {
  if (!decorationId) return null
  if (decorationId === 'scarf' || decorationId === 'straw-hat' || decorationId === 'star-charm') {
    return decorationId
  }
  return findAchievementDecoration(decorationId)?.art ?? null
}

export function decorationHasEntrance(decorationId: string | null | undefined): boolean {
  return findAchievementDecoration(decorationId)?.entranceId !== undefined
}
