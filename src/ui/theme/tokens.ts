/**
 * 宠物形象视觉 token：配色、心情调色板、工艺参数。
 * 只服务绘制层，不参与任何业务数值；调色只改这里。
 * 工艺参数见 docs/视觉规范.md §10 与 S0 交付件，命名与文档一一对应。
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

export interface PetMoodPalette {
  bodyTop: string
  bodyMid: string
  bodyBottom: string
  ear: string
  innerEar: string
  blush: string
  ink: string
  /** 心情色调层的淡入权重：0 = 只画基础层，1 = 完全走该档调色板 */
  tone: number
}

/**
 * 心情降饱和走「调色板档位 + 双层淡入」：基础层始终是 normal 档，
 * 心情层按 tone 淡入，不再使用任何 CSS filter / grayscale。
 */
export const PET_MOOD_PALETTES: Record<Mood, PetMoodPalette> = {
  happy: {
    bodyTop: '#FFFDF7',
    bodyMid: '#FFF6E7',
    bodyBottom: '#F8E6CC',
    ear: '#FFF3E0',
    innerEar: '#FFC7BB',
    blush: '#FFA99C',
    ink: '#4A3A33',
    tone: 0.35,
  },
  normal: {
    bodyTop: '#FFFDF7',
    bodyMid: '#FFF3E0',
    bodyBottom: '#F7E3C7',
    ear: '#FFF0DA',
    innerEar: '#FFC7BB',
    blush: '#FFA99C',
    ink: '#4A3A33',
    tone: 0,
  },
  down: {
    bodyTop: '#FBF7F0',
    bodyMid: '#F4EDE0',
    bodyBottom: '#E7DAC6',
    ear: '#F6EDDD',
    innerEar: '#E4B7AE',
    blush: '#D9A49B',
    ink: '#4A3A33',
    tone: 0.72,
  },
  sad: {
    bodyTop: '#F9F6F1',
    bodyMid: '#F0E9DC',
    bodyBottom: '#E0D3BF',
    ear: '#F2E9DA',
    innerEar: '#D4A9A0',
    blush: '#C79C93',
    ink: '#4A3A33',
    tone: 0.9,
  },
}

/** 心情色调层淡入时长：与体态切换同步 */
export const PET_MOOD_FADE_MS = 600

/**
 * S1 材质层配色（docs/视觉规范.md §11，参数见 S1-纯SVG材质规格.md）。
 * 身体 6 档渐变替代 S0 单段渐变；相邻 stop 明度差控制在 4–7（0–255）。
 */
export const PET_MATERIAL_COLORS = {
  /** 本体渐变：顶部受光 → 地面反光带；身体、倒影共用 */
  bodyStops: [
    [0, '#FFFDF8'],
    [0.22, '#FFFCF3'],
    [0.48, '#FFF4E3'],
    [0.72, '#F9E6CB'],
    [0.88, '#F0D3AE'],
    [1, '#D9B78E'],
  ] as ReadonlyArray<readonly [number, string]>,
  /** AO 用暖褐，不用灰黑：避免暗部发脏 */
  ao: '#DFBE95',
  /** 仿次表面散射暖带：色相 20°–28° 的橙 */
  sss: '#FFB98A',
  /** 右下暖色反光 */
  warmReflect: '#FFB98A',
  /** 边缘绒毛两层（外绒 / 中绒） */
  fuzz: '#FFF8EA',
} as const

export const PET_DECOR_COLORS = {
  scarf: '#FF8F5A',
  scarfKnot: '#F2703A',
  strawHat: '#F4CF86',
  strawHatBrim: '#E9BD6A',
  strawHatBand: '#D08A2F',
  charm: '#F2C14E',
  charmLine: '#D08A2F',
  /** 成就限定装饰：复用暖米 / 围裙 / 金紫光环三组既有色 */
  mat: '#F7E3C7',
  matEdge: '#E3C39C',
  matThread: '#D08A2F',
  apron: '#FFF0DA',
  apronStrap: '#D08A2F',
  apronPocket: '#FFE3A6',
  ring: '#F2C14E',
  ringInner: '#7232DD',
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

/**
 * S0 工艺参数（唯一来源）：组件只把这里转成 style / keyframes，模板不写死数字。
 * 单位：坐标 = viewBox 120×120；时长 = ms；角度 = 度。
 */
export const PET_CRAFT = {
  motion: {
    breath: {
      period: 3600,
      inhale: 1620,
      hold: 180,
      scaleY: 0.022,
      scaleX: -0.011,
      translateY: -1.0,
      zeta: 0.55,
    },
    blink: { period: 4800, jitter: 600, close: 90, hold: 40, open: 120, doubleChance: 0.12 },
    tailSway: { period: 2600, deg: [3.5, 5, 6], zeta: 0.4 },
    earIdle: { period: 5200, deg: 1.2, delay: 120, zeta: 0.32 },
    squash: {
      body: { x: 0.06, y: -0.06, duration: 600, zeta: 0.55, origin: [60, 104] },
      face: { x: 0.025, y: -0.022, delay: 60, duration: 360, zeta: 0.5 },
      cheek: { scale: 1.08, opacity: 0.08, delay: 70, duration: 300, zeta: 0.3 },
      ear: { deg: 6, scaleY: 0.92, delay: 90, duration: 420, zeta: 0.32 },
      tail: { deg: 8, delay: 140, duration: 520, zeta: 0.4, pomDelay: 40 },
      highlight: { scale: 0.96, delay: 50, duration: 260, zeta: 0.4 },
      shadow: { rxScale: 0.97, opacity: 0.02, delay: 0, zeta: 1.0 },
    },
    chew: { duration: 480, x: 0.05, y: -0.05, zeta: 0.62 },
    satisfied: { duration: 900, lift: -0.06, scale: 1.05, zeta: 0.45 },
  },
  fuzz: {
    scallop: [
      { n: 14, amp: 1.2 },
      { n: 18, amp: 1.4 },
      { n: 22, amp: 1.6 },
      { n: 24, amp: 1.8 },
    ],
    /** 阶段 3–4 的烘焙毛刺：用确定性路径抖动实现，保持 T0（不进动画层、无第二个 turbulence） */
    displacement: {
      baseFrequency: 0.85,
      octaves: 2,
      seed: [0, 0, 13, 17],
      scale: [0, 0, 2.0, 2.4],
      /** S1：外绒 + 中绒已提供毛感，毛刺从 .32 降到 .22 */
      opacity: 0.22,
      /** 回退到 S0 时的基准值（level 0 生效） */
      s0Opacity: 0.32,
    },
    rim: {
      angle: 135,
      width: 1.8,
      stops: [
        [0, 0.85],
        [0.35, 0.25],
        [0.6, 0],
      ],
    },
  },
  grain: {
    tile: 64,
    baseFrequency: 0.8,
    octaves: 2,
    seed: 5,
    /** S1：整体提亮后噪点会显脏，基准 .07 → .05（60px 档 .035） */
    opacity: 0.05,
    /** 回退到 S0 时的基准值（level 0 生效） */
    s0Opacity: 0.07,
    blend: 'soft-light',
    specks: { count: [16, 17, 18, 20], r: [0.5, 0.9], opacity: [0.1, 0.13], whiteRatio: 0.6 },
    faceExclusion: { x1: 36, x2: 84, y1: 56, y2: 92 },
  },
  eye: {
    ratio: 1.32,
    limbal: { width: 0.8, color: 'rgba(31,25,20,0.55)' },
    iris: '#4A3A33',
    irisLower: '#6B5347',
    pupil: '#2B211D',
    gaze: { maxX: 0.6, maxY: 0.45, deadZone: 1.2, smoothing: 120, returnMs: 600, minSize: 88 },
    blink: { close: 90, hold: 40, open: 120 },
  },
  shadow: {
    color: '#2F2A24',
    contact: { rx: 0.78, ry: 4.2, opacity: 0.16 },
    ring: { rx: 0.95, ry: 6.2, opacity: 0.08 },
    ambient: { rx: 1.1, ry: 8.0, opacity: 0.05, minSize: 88 },
    breath: { rxFactor: 0.5, opacityGain: 0.02 },
  },
  face: {
    happy: {
      lid: 0,
      brow: 0,
      corner: 0.8,
      mouthW: 7.2,
      cheekDy: 0,
      cheekOpacity: 0.6,
      breath: 1.0,
      blinkPeriod: 4800,
      mouthDy: 0,
      lowerLid: 0.3,
    },
    normal: {
      lid: 0,
      brow: 0,
      corner: 0,
      mouthW: 7.2,
      cheekDy: 0.2,
      cheekOpacity: 0.44,
      breath: 1.0,
      blinkPeriod: 4800,
      mouthDy: 0,
      lowerLid: 0.18,
    },
    down: {
      lid: 0.25,
      brow: 0.12,
      corner: -0.6,
      mouthW: 6.6,
      cheekDy: 0.8,
      cheekOpacity: 0.22,
      breath: 0.6,
      blinkPeriod: 7000,
      mouthDy: 0,
      lowerLid: 0.1,
    },
    sad: {
      lid: 0,
      brow: 0.2,
      corner: -1.4,
      mouthW: 6.2,
      cheekDy: 1.2,
      cheekOpacity: 0.1,
      breath: 0.4,
      blinkPeriod: 0,
      mouthDy: 0.4,
      lowerLid: 0.06,
    },
  },
} as const
