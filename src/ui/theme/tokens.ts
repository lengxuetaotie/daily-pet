/**
 * 宠物形象视觉 token：配色、心情滤镜、装饰色。
 * 只服务绘制层，不参与任何业务数值；调色只改这里。
 */

import type { Mood } from '@/domain/types'

export const PET_COLORS = {
  /** 身体渐变：顶部奶白 → 中部米白 → 底部暖米 */
  bodyTop: '#FFFDF7',
  bodyMid: '#FFF3E0',
  bodyBottom: '#F7E3C7',
  /** 耳 / 手臂 */
  ear: '#FFF0DA',
  /** 内耳 */
  innerEar: '#FFC7BB',
  /** 眼睛 / 嘴 / 描线，暖褐而非近黑 */
  ink: '#4A3A33',
  blush: '#FFA99C',
  /** 底部内阴影 */
  shadow: '#E3C39C',
  /** 脚 */
  foot: '#F0D5B0',
  highlight: '#FFFFFF',
  star: '#FFE3A6',
} as const

/** 心情只降饱和与明度：sad 的 grayscale 必须为 0，避免读成「受伤」 */
export const PET_MOOD_FILTERS: Record<Mood, string> = {
  happy: 'saturate(1)',
  normal: 'saturate(0.94)',
  down: 'saturate(0.62) brightness(0.99)',
  sad: 'saturate(0.38) brightness(0.98)',
}

export const PET_DECOR_COLORS = {
  scarf: '#FF8F5A',
  scarfKnot: '#F2703A',
  strawHat: '#F4CF86',
  strawHatBrim: '#E9BD6A',
  strawHatBand: '#D08A2F',
  charm: '#F2C14E',
  charmLine: '#D08A2F',
} as const

/** 四阶段光晕阶梯：绿 → 蓝 → 橙 → 紫，只改色不改亮度 */
export const PET_AURA_COLORS = [
  'rgba(7, 193, 96, 0.22)',
  'rgba(25, 137, 250, 0.22)',
  'rgba(255, 151, 106, 0.28)',
  'rgba(114, 50, 221, 0.24)',
] as const

export function petAuraColor(stageIndex: number): string {
  const index = Math.min(Math.max(Math.trunc(stageIndex), 0), PET_AURA_COLORS.length - 1)
  return PET_AURA_COLORS[index] ?? PET_AURA_COLORS[0]
}
