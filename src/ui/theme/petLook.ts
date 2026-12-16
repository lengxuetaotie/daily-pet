/**
 * A 方向「麻薯团子」几何参数与派生计算。
 * 纯函数、无框架依赖：组件只负责把这里算出的数值画成 SVG，单测直接断言参数。
 * 单位统一为 viewBox 单位（画布 0 0 120 120，地面线 y=104）。
 */

export const PET_CANVAS = 120
export const PET_CENTER_X = 60
/** 地面线：所有阶段的脚都踩在这条线上 */
export const PET_BOTTOM = 104
/** 嘴宽恒定：half-width 3.6，stroke 2.2 圆头 */
export const PET_MOUTH_HALF_WIDTH = 3.6

export type PetEarKind = 'nub' | 'cat'
export type PetEyeShape = 'open' | 'half' | 'closed'
export type PetMouthShape = 'smile' | 'line' | 'soft' | 'down'

interface PetStageSource {
  name: string
  rx: number
  ry: number
  eyeRx: number
  eyeRy: number
  eyeGap: number
  ear: PetEarKind
  earSize: number
  tailPuffs: number
  arms: boolean
}

/** 四阶段本体参数：体积单调增长，耳型由豆点耳长成圆角猫耳 */
const PET_STAGE_SOURCE: readonly PetStageSource[] = [
  {
    name: '奶团',
    rx: 27,
    ry: 25,
    eyeRx: 5.8,
    eyeRy: 7.6,
    eyeGap: 22,
    ear: 'nub',
    earSize: 6,
    tailPuffs: 0,
    arms: false,
  },
  {
    name: '糯米团',
    rx: 29,
    ry: 29,
    eyeRx: 6.4,
    eyeRy: 8.4,
    eyeGap: 24,
    ear: 'nub',
    earSize: 8,
    tailPuffs: 1,
    arms: true,
  },
  {
    name: '长耳糯米',
    rx: 31,
    ry: 33,
    eyeRx: 7,
    eyeRy: 9.2,
    eyeGap: 26,
    ear: 'cat',
    earSize: 16,
    tailPuffs: 2,
    arms: true,
  },
  {
    name: '灵猫糯米',
    rx: 33,
    ry: 37,
    eyeRx: 7.6,
    eyeRy: 10,
    eyeGap: 28,
    ear: 'cat',
    earSize: 19,
    tailPuffs: 3,
    arms: true,
  },
]

export interface PetStageLook extends PetStageSource {
  index: number
  /** 本体圆心 y：地面线 − ry */
  cy: number
  eyeY: number
  mouthY: number
  cheekY: number
  /** 腮红中心相对眼心的水平偏移 */
  cheekOffset: number
  earBaseY: number
  /** 耳基座相对中线的水平偏移 */
  earX: number
  tailX: number
  tailY: number
  /** 本体盒宽高（不含耳尾） */
  boxWidth: number
  boxHeight: number
  /** 含耳总高：耳尖到地面 */
  totalHeight: number
}

/** 夹取阶段序号，越界回落到 0..3 */
export function clampStageIndex(stageIndex: number): number {
  if (!Number.isFinite(stageIndex)) return 0
  return Math.min(Math.max(Math.trunc(stageIndex), 0), PET_STAGE_SOURCE.length - 1)
}

export function resolvePetStage(stageIndex: number): PetStageLook {
  const index = clampStageIndex(stageIndex)
  const source = PET_STAGE_SOURCE[index]!
  const cy = PET_BOTTOM - source.ry
  const eyeY = cy - source.ry * 0.1
  const earBaseY = cy - source.ry * 0.9
  const earHeight = source.ear === 'cat' ? source.earSize * 1.15 : source.earSize
  return {
    ...source,
    index,
    cy,
    eyeY,
    mouthY: eyeY + source.eyeRy * 1.35,
    cheekY: eyeY + source.eyeRy * 1.05,
    cheekOffset: source.eyeRx * 0.7,
    earBaseY,
    earX: source.rx * 0.55,
    tailX: PET_CENTER_X + source.rx * 0.8,
    tailY: cy + source.ry * 0.42,
    boxWidth: source.rx * 2,
    boxHeight: source.ry * 2,
    totalHeight: PET_BOTTOM - (earBaseY - earHeight),
  }
}

export interface PetMoodLook {
  eye: PetEyeShape
  mouth: PetMouthShape
  /** 耳角增量：正数向下耷，负数向上抬 */
  earDelta: number
  /** 尾巴旋转角：负角上翘，正角下垂 */
  tailRotate: number
  /** 整体位移 / 缩放 / 倾斜 */
  dy: number
  scale: number
  tilt: number
  /** 腮红透明度 */
  blush: number
  /** 只降饱和与明度，不用 grayscale */
  filter: string
}

export const PET_MOOD_LOOKS: Record<'happy' | 'normal' | 'down' | 'sad', PetMoodLook> = {
  happy: {
    eye: 'open',
    mouth: 'smile',
    earDelta: -6,
    tailRotate: -10,
    dy: 0,
    scale: 1,
    tilt: 0,
    blush: 0.55,
    filter: 'saturate(1)',
  },
  normal: {
    eye: 'open',
    mouth: 'line',
    earDelta: 0,
    tailRotate: 0,
    dy: 0,
    scale: 1,
    tilt: 0,
    blush: 0.42,
    filter: 'saturate(0.94)',
  },
  down: {
    eye: 'half',
    mouth: 'soft',
    earDelta: 12,
    tailRotate: 12,
    dy: 2,
    scale: 0.98,
    tilt: -1,
    blush: 0.2,
    filter: 'saturate(0.62) brightness(0.99)',
  },
  sad: {
    eye: 'closed',
    mouth: 'down',
    earDelta: 20,
    tailRotate: 22,
    dy: 3,
    scale: 0.96,
    tilt: -2,
    blush: 0.08,
    filter: 'saturate(0.38) brightness(0.98)',
  },
}

/** 耳旋转轴 = 耳基座点；豆点耳基数 ±8，猫耳基数 ±16 */
export function petEarAngle(
  stage: PetStageLook,
  mood: PetMoodLook,
  side: 'left' | 'right',
): number {
  const base = stage.ear === 'cat' ? 16 : 8
  return side === 'left' ? -(base + mood.earDelta) : base + mood.earDelta
}

/** 整体体态：位移 → 以地面线为轴倾斜 → 以地面线为轴缩放 */
export function petPoseTransform(mood: PetMoodLook): string {
  return [
    `translate(0 ${mood.dy})`,
    `rotate(${mood.tilt} ${PET_CENTER_X} ${PET_BOTTOM})`,
    `translate(${PET_CENTER_X} ${PET_BOTTOM}) scale(${mood.scale}) translate(${-PET_CENTER_X} ${-PET_BOTTOM})`,
  ].join(' ')
}

export interface PetDecorationAnchors {
  /** 围巾中心 Y */
  scarfY: number
  scarfHalfWidth: number
  /** 草帽檐 Y */
  hatY: number
  hatBrim: number
  charmY: number
}

/** 装饰锚点按新几何重测：不遮嘴、不压整只耳朵、不悬空 */
export function petDecorationAnchors(stage: PetStageLook): PetDecorationAnchors {
  const scarfY = Math.round(stage.cy + stage.ry * 0.42)
  return {
    scarfY,
    scarfHalfWidth: Math.round(stage.rx * 0.95 + 2),
    hatY: stage.cy - stage.ry + 6,
    hatBrim: Math.round(stage.rx * 0.62),
    charmY: scarfY + 11,
  }
}

function fixed(value: number): number {
  return Math.round(value * 100) / 100
}

/** 对称 blob：顶部收、底部放，四段三次贝塞尔，无直线无尖角 */
export function petBlobPath(stage: PetStageLook, top = 0.94, bottom = 1.05): string {
  const { rx, ry, cy } = stage
  const cx = PET_CENTER_X
  const ty = cy - ry
  const by = cy + ry
  return [
    `M ${fixed(cx - rx * 0.96)} ${fixed(cy + ry * 0.05)}`,
    `C ${fixed(cx - rx * 1.02)} ${fixed(cy - ry * 0.55)} ${fixed(cx - rx * 0.6 * top)} ${fixed(ty)} ${cx} ${fixed(ty)}`,
    `C ${fixed(cx + rx * 0.6 * top)} ${fixed(ty)} ${fixed(cx + rx * 1.02)} ${fixed(cy - ry * 0.55)} ${fixed(cx + rx * 0.96)} ${fixed(cy + ry * 0.05)}`,
    `C ${fixed(cx + rx * 0.98 * bottom)} ${fixed(cy + ry * 0.72)} ${fixed(cx + rx * 0.55 * bottom)} ${fixed(by)} ${cx} ${fixed(by)}`,
    `C ${fixed(cx - rx * 0.55 * bottom)} ${fixed(by)} ${fixed(cx - rx * 0.98 * bottom)} ${fixed(cy + ry * 0.72)} ${fixed(cx - rx * 0.96)} ${fixed(cy + ry * 0.05)} Z`,
  ].join(' ')
}

/** 圆角猫耳：底边从 (cx±w/2) 起，顶部一圆角收口 */
export function petCatEarPath(cx: number, baseY: number, width: number, height: number): string {
  return [
    `M ${fixed(cx - width / 2)} ${fixed(baseY)}`,
    `C ${fixed(cx - width * 0.56)} ${fixed(baseY - height * 0.52)} ${fixed(cx - width * 0.3)} ${fixed(baseY - height * 0.94)} ${fixed(cx)} ${fixed(baseY - height)}`,
    `C ${fixed(cx + width * 0.3)} ${fixed(baseY - height * 0.94)} ${fixed(cx + width * 0.56)} ${fixed(baseY - height * 0.52)} ${fixed(cx + width / 2)} ${fixed(baseY)}`,
    `Q ${fixed(cx)} ${fixed(baseY + height * 0.08)} ${fixed(cx - width / 2)} ${fixed(baseY)} Z`,
  ].join(' ')
}

/** 绒球尾巴：每阶段球数与偏移固定，避免用等宽描边 */
export function petTailPuffs(stage: PetStageLook): { cx: number; cy: number; r: number }[] {
  const { tailX, tailY, tailPuffs } = stage
  if (tailPuffs === 1) return [{ cx: tailX, cy: tailY, r: 5 }]
  if (tailPuffs === 2) {
    return [
      { cx: tailX, cy: tailY, r: 6.5 },
      { cx: tailX + 4.5, cy: tailY - 5, r: 4.6 },
    ]
  }
  if (tailPuffs === 3) {
    return [
      { cx: tailX - 1, cy: tailY + 2, r: 8 },
      { cx: tailX + 6.5, cy: tailY - 5, r: 6.8 },
      { cx: tailX + 2, cy: tailY - 10.5, r: 5.6 },
    ]
  }
  return []
}
