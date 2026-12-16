/**
 * A 方向「麻薯团子」几何参数与派生计算。
 * 纯函数、无框架依赖：组件只负责把这里算出的数值画成 SVG，单测直接断言参数。
 * 单位统一为 viewBox 单位（画布 0 0 120 120，地面线 y=104）。
 */

import { PET_CRAFT, PET_COLORS } from '@/ui/theme/tokens'

export const PET_CANVAS = 120
export const PET_CENTER_X = 60
/** 地面线：所有阶段的脚都踩在这条线上 */
export const PET_BOTTOM = 104
/** 嘴宽恒定：half-width 3.6，stroke 2.2 圆头（心情微差会按 PET_CRAFT.face.mouthW 覆盖） */
export const PET_MOUTH_HALF_WIDTH = 3.6
export const PET_MOUTH_STROKE = 2.2

export type PetEarKind = 'nub' | 'cat'
export type PetEyeShape = 'open' | 'half' | 'closed'
export type PetMouthShape = 'smile' | 'line' | 'soft' | 'down'
export type PetMood = 'happy' | 'normal' | 'down' | 'sad'

/** 心情顺序：由亮到蔫，灰阶两两可辨的断言按这个顺序取对 */
export const PET_MOOD_ORDER: readonly PetMood[] = ['happy', 'normal', 'down', 'sad']

const MOOD_CODE: Record<PetMood, number> = { happy: 1, normal: 2, down: 3, sad: 4 }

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
}

export const PET_MOOD_LOOKS: Record<PetMood, PetMoodLook> = {
  happy: { eye: 'open', mouth: 'smile', earDelta: -6, tailRotate: -10, dy: 0, scale: 1, tilt: 0 },
  normal: { eye: 'open', mouth: 'line', earDelta: 0, tailRotate: 0, dy: 0, scale: 1, tilt: 0 },
  down: { eye: 'half', mouth: 'soft', earDelta: 12, tailRotate: 12, dy: 2, scale: 0.98, tilt: -1 },
  sad: { eye: 'closed', mouth: 'down', earDelta: 20, tailRotate: 22, dy: 3, scale: 0.96, tilt: -2 },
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

/**
 * 体态：位移 → 以地面线为轴倾斜 → 以地面线为轴缩放。
 * 用 CSS transform（px 单位）表达，心情切换才能走 600ms transition。
 */
export function petPoseCss(mood: PetMoodLook): string {
  return [`translate(0px, ${mood.dy}px)`, `rotate(${mood.tilt}deg)`, `scale(${mood.scale})`].join(
    ' ',
  )
}

/** 体态变换轴心：地面线中点，与 PET_CRAFT.motion.squash.body.origin 一致 */
export const PET_POSE_ORIGIN = `${PET_CENTER_X}px ${PET_BOTTOM}px`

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

/* ------------------------------------------------------------------ *
 * S0 工艺参数派生：确定性抖动、扇贝边、噪点、眼睛、表情微差
 * 所有随机都走固定 seed（stage × 1000 + moodCode），同参数两次渲染一致。
 * ------------------------------------------------------------------ */

/** mulberry32：小、快、确定的伪随机，种子固定即结果固定 */
function seeded(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function petCraftSeed(stageIndex: number, mood: PetMood): number {
  return clampStageIndex(stageIndex) * 1000 + MOOD_CODE[mood]
}

export interface PetScallopSpec {
  n: number
  amp: number
  phase: number
}

const SCALLOP_PHASE = [0, 12, 24, 36] as const

/** 扇贝边（基础绒感）：凸起数 / 振幅 / 相位按阶段取 PET_CRAFT */
export function petScallop(stage: PetStageLook): PetScallopSpec {
  const spec = PET_CRAFT.fuzz.scallop[stage.index] ?? PET_CRAFT.fuzz.scallop[0]
  return { n: spec.n, amp: spec.amp, phase: SCALLOP_PHASE[stage.index] ?? 0 }
}

function ellipsePoint(angle: number, rx: number, ry: number, offset: number): [number, number] {
  return [PET_CENTER_X + (rx + offset) * Math.cos(angle), 0 + (ry + offset) * Math.sin(angle)]
}

/**
 * 扇贝边路径：顶点内收 amp×0.55、控制点外扩 amp×0.85，
 * 每个凸起一段 Q，轮廓无尖角，零运行时成本。
 */
export function petScallopPath(stage: PetStageLook, cy = stage.cy): string {
  const { n, amp, phase } = petScallop(stage)
  const step = (Math.PI * 2) / n
  const base = (phase * Math.PI) / 180
  const rx = stage.rx * 0.99
  const ry = stage.ry * 0.99
  const point = (angle: number, offset: number): string => {
    const [x, y] = ellipsePoint(angle, rx, ry, offset)
    return `${fixed(x)} ${fixed(cy + y)}`
  }
  const segments: string[] = []
  for (let index = 0; index < n; index += 1) {
    const from = base + index * step
    const mid = from + step / 2
    if (index === 0) segments.push(`M ${point(from, -amp * 0.55)}`)
    segments.push(`Q ${point(mid, amp * 0.85)} ${point(base + (index + 1) * step, -amp * 0.55)}`)
  }
  return `${segments.join(' ')} Z`
}

/**
 * 烘焙毛刺（阶段 3–4）：用确定性路径抖动代替 feDisplacementMap，
 * 保持在 T0 层（不新增第二个 turbulence、不进动画组），60px 档由调用方整体关闭。
 */
export function petEdgeFuzzPath(stage: PetStageLook): string | null {
  if (stage.index < 2) return null
  const scale = PET_CRAFT.fuzz.displacement.scale[stage.index] ?? 0
  if (scale <= 0) return null
  const rng = seeded(stage.index * 1000 + (PET_CRAFT.fuzz.displacement.seed[stage.index] ?? 0))
  const n = petScallop(stage).n + 2
  const step = (Math.PI * 2) / n
  const rx = stage.rx * 0.995
  const ry = stage.ry * 0.995
  const point = (angle: number, offset: number): string => {
    const [x, y] = ellipsePoint(angle, rx, ry, offset)
    return `${fixed(x)} ${fixed(stage.cy + y)}`
  }
  const segments: string[] = []
  for (let index = 0; index < n; index += 1) {
    const from = index * step
    const mid = from + step / 2
    const wobble = 0.7 + rng() * 0.6
    if (index === 0) segments.push(`M ${point(from, -scale * 0.15)}`)
    segments.push(`Q ${point(mid, scale * wobble)} ${point(from + step, -scale * 0.15)}`)
  }
  return `${segments.join(' ')} Z`
}

/** ≥88px 才启用烘焙毛刺与视线跟随；60px 档回归纯 T0 */
export const PET_CRAFT_LARGE_PX = PET_CRAFT.eye.gaze.minSize

export function petFuzzVisible(stageIndex: number, widthPx: number): boolean {
  return clampStageIndex(stageIndex) >= 2 && widthPx >= PET_CRAFT_LARGE_PX
}

export function petAmbientShadowVisible(widthPx: number): boolean {
  return widthPx >= PET_CRAFT.shadow.ambient.minSize
}

export interface PetSpeck {
  cx: number
  cy: number
  r: number
  fill: string
  opacity: number
}

/**
 * 糯米颗粒：16–20 个 / 只，固定 seed，避开五官区（PET_CRAFT.grain.faceExclusion）。
 * 只在挂载期算一次，运行期不再重算。
 */
export function petGrainSpecks(stage: PetStageLook, mood: PetMood = 'normal'): PetSpeck[] {
  const { specks, faceExclusion } = PET_CRAFT.grain
  const total = specks.count[stage.index] ?? specks.count[0]
  const rng = seeded(petCraftSeed(stage.index, mood))
  const topQuota = Math.round(total * 0.39)
  const cheekQuota = Math.round(total * 0.28)
  const bands: Array<[number, number, number]> = [
    [stage.cy - stage.ry * 0.78, stage.cy - stage.ry * 0.3, topQuota],
    [stage.cy - stage.ry * 0.28, stage.cy + stage.ry * 0.18, cheekQuota],
    [stage.cy - stage.ry * 0.28, stage.cy + stage.ry * 0.82, total - topQuota - cheekQuota],
  ]
  const result: PetSpeck[] = []
  for (const [fromY, toY, quota] of bands) {
    let placed = 0
    let attempts = 0
    while (placed < quota && attempts < quota * 12) {
      attempts += 1
      const x = PET_CENTER_X + (rng() * 2 - 1) * stage.rx * 0.9
      const y = fromY + rng() * (toY - fromY)
      const edge = ((x - PET_CENTER_X) / stage.rx) ** 2 + ((y - stage.cy) / stage.ry) ** 2
      if (edge > 0.86) continue
      if (
        x > faceExclusion.x1 &&
        x < faceExclusion.x2 &&
        y > faceExclusion.y1 &&
        y < faceExclusion.y2
      )
        continue
      const r = specks.r[0] + rng() * (specks.r[1] - specks.r[0])
      const opacity = specks.opacity[0] + rng() * (specks.opacity[1] - specks.opacity[0])
      result.push({
        cx: fixed(x),
        cy: fixed(y),
        r: fixed(r),
        fill: rng() < specks.whiteRatio ? PET_COLORS.highlight : PET_COLORS.shadow,
        opacity: fixed(opacity),
      })
      placed += 1
    }
  }
  return result
}

/** 表情微差 8 维：灰度下任意两种心情至少 3 维不同（60px 也不依赖颜色） */
export function petFaceDims(mood: PetMood): number[] {
  const face = PET_CRAFT.face[mood]
  return [
    face.lid,
    face.brow,
    face.corner,
    face.mouthW,
    face.cheekDy,
    face.cheekOpacity,
    face.breath,
    face.blinkPeriod,
  ]
}

/** 灰度 60px 可辨性：返回两种心情不同的微差维度名 */
export function petFaceDiff(a: PetMood, b: PetMood): string[] {
  const keys = [
    'lid',
    'brow',
    'corner',
    'mouthW',
    'cheekDy',
    'cheekOpacity',
    'breath',
    'blinkPeriod',
  ] as const
  return keys.filter((key) => PET_CRAFT.face[a][key] !== PET_CRAFT.face[b][key])
}

/** 灰度可辨性守卫：任意两档至少 3 维不同 */
export function petMoodDiffGuard(): boolean {
  for (let i = 0; i < PET_MOOD_ORDER.length; i += 1) {
    for (let j = i + 1; j < PET_MOOD_ORDER.length; j += 1) {
      if (petFaceDiff(PET_MOOD_ORDER[i]!, PET_MOOD_ORDER[j]!).length < 3) return false
    }
  }
  return true
}

export function petMouthPath(stage: PetStageLook, mood: PetMood): string {
  const face = PET_CRAFT.face[mood]
  const half = face.mouthW / 2
  const y = stage.mouthY + face.mouthDy
  const shape = PET_MOOD_LOOKS[mood].mouth
  const left = fixed(PET_CENTER_X - half)
  const right = fixed(PET_CENTER_X + half)
  if (shape === 'line') return `M ${left} ${fixed(y)} L ${right} ${fixed(y)}`
  if (shape === 'smile') {
    return `M ${left} ${fixed(y - face.corner)} Q ${PET_CENTER_X} ${fixed(y + half * 0.85)} ${right} ${fixed(y - face.corner)}`
  }
  if (shape === 'soft') {
    return `M ${left} ${fixed(y - face.corner)} Q ${PET_CENTER_X} ${fixed(y + 1)} ${right} ${fixed(y - face.corner)}`
  }
  return `M ${left} ${fixed(y - face.corner)} Q ${PET_CENTER_X} ${fixed(y - 1.6)} ${right} ${fixed(y - face.corner)}`
}

/** 眉心弧：down 平静、sad 向内倾 3°；不画成黑眉毛 */
export function petBrowPath(
  stage: PetStageLook,
  mood: PetMood,
): { d: string; opacity: number } | null {
  const face = PET_CRAFT.face[mood]
  if (face.brow <= 0) return null
  const eyeLeftX = PET_CENTER_X - stage.eyeGap / 2
  const eyeRightX = PET_CENTER_X + stage.eyeGap / 2
  const width = stage.eyeRx * 1.4
  const y = stage.eyeY - stage.eyeRy - 1.2
  const tilt = mood === 'sad' ? 3 : 0
  const left = [
    `M ${fixed(eyeLeftX - width / 2)} ${fixed(y + tilt)}`,
    `Q ${fixed(eyeLeftX)} ${fixed(y - 1.2)} ${fixed(eyeLeftX + width / 2)} ${fixed(y - tilt)}`,
  ].join(' ')
  const right = [
    `M ${fixed(eyeRightX - width / 2)} ${fixed(y - tilt)}`,
    `Q ${fixed(eyeRightX)} ${fixed(y - 1.2)} ${fixed(eyeRightX + width / 2)} ${fixed(y + tilt)}`,
  ].join(' ')
  return { d: `${left} ${right}`, opacity: face.brow }
}

/** 上眼睑线：只有 down 有，宽 0.9、ink @ .25 */
export function petLidPath(
  stage: PetStageLook,
  mood: PetMood,
): { d: string; opacity: number } | null {
  const face = PET_CRAFT.face[mood]
  if (face.lid <= 0) return null
  const eyeLeftX = PET_CENTER_X - stage.eyeGap / 2
  const eyeRightX = PET_CENTER_X + stage.eyeGap / 2
  const y = stage.eyeY - stage.eyeRy * 0.35
  const half = stage.eyeRx * 0.95
  return {
    d: `M ${fixed(eyeLeftX - half)} ${fixed(y)} L ${fixed(eyeLeftX + half)} ${fixed(y)} M ${fixed(eyeRightX - half)} ${fixed(y)} L ${fixed(eyeRightX + half)} ${fixed(y)}`,
    opacity: face.lid,
  }
}

export interface PetCheek {
  cx: number
  cy: number
  rx: number
  ry: number
  opacity: number
}

export function petCheek(stage: PetStageLook, mood: PetMood, side: 'left' | 'right'): PetCheek {
  const eyeX = PET_CENTER_X + (side === 'left' ? -stage.eyeGap / 2 : stage.eyeGap / 2)
  const face = PET_CRAFT.face[mood]
  return {
    cx: fixed(eyeX + (side === 'left' ? -stage.cheekOffset : stage.cheekOffset)),
    cy: fixed(stage.cheekY + face.cheekDy),
    rx: 8,
    ry: 4.4,
    opacity: face.cheekOpacity,
  }
}

export interface PetEyeGeometry {
  cx: number
  cy: number
  rx: number
  ry: number
  pupil: { cx: number; cy: number; r: number }
  highlights: { cx: number; cy: number; r: number; opacity: number }[]
  /** 下缘反光月牙：宽 1.1rx、高 .16ry，几何上完全落在虹膜内，无需 clip */
  lowerCrescent: { cx: number; cy: number; rx: number; ry: number; opacity: number }
  /** 下眼睑 / 卧蚕 */
  lowerLid: { cx: number; cy: number; rx: number; ry: number; opacity: number }
  /** limbal 环：只画上 2/3 弧 */
  limbal: string
}

export function petEyeGeometry(
  stage: PetStageLook,
  mood: PetMood,
  side: 'left' | 'right',
): PetEyeGeometry {
  const cx = PET_CENTER_X + (side === 'left' ? -stage.eyeGap / 2 : stage.eyeGap / 2)
  const cy = stage.eyeY
  const rx = stage.eyeRx
  const ry = stage.eyeRy
  const limb = stressArc(cx, cy, rx, ry)
  return {
    cx: fixed(cx),
    cy: fixed(cy),
    rx,
    ry,
    pupil: {
      cx: fixed(cx),
      cy: fixed(cy + ry * 0.04),
      r: fixed(rx * 0.4),
    },
    highlights: [
      {
        cx: fixed(cx - rx * 0.34),
        cy: fixed(cy - ry * 0.42),
        r: fixed(rx * 0.46),
        opacity: 0.95,
      },
      {
        cx: fixed(cx + rx * 0.38),
        cy: fixed(cy + ry * 0.46),
        r: fixed(rx * 0.17),
        opacity: 0.65,
      },
    ],
    lowerCrescent: {
      cx: fixed(cx),
      cy: fixed(cy + ry * 0.5),
      rx: fixed(rx * 0.55),
      ry: fixed(ry * 0.16),
      opacity: 0.22,
    },
    lowerLid: {
      cx: fixed(cx),
      cy: fixed(cy + ry * 0.86),
      rx: fixed(rx * 0.92),
      ry: fixed(ry * 0.18),
      opacity: PET_CRAFT.face[mood].lowerLid,
    },
    limbal: limb,
  }
}

/** 上 2/3 弧：从右上 25° 画到左上 155°，sweep 0 走顶部 */
function stressArc(cx: number, cy: number, rx: number, ry: number): string {
  const at = (deg: number): string => {
    const rad = (deg * Math.PI) / 180
    return `${fixed(cx + rx * Math.cos(rad))} ${fixed(cy - ry * Math.sin(rad))}`
  }
  const r = fixed(rx - PET_CRAFT.eye.limbal.width / 2)
  return `M ${at(25)} A ${r} ${fixed(ry - PET_CRAFT.eye.limbal.width / 2)} 0 0 0 ${at(155)}`
}

/** 视线位移上限：lg ±0.6/±0.45，md ±0.45/±0.34，60px 不跟随 */
export function petGazeLimits(widthPx: number): { x: number; y: number } {
  if (widthPx < PET_CRAFT_LARGE_PX) return { x: 0, y: 0 }
  if (widthPx >= 140) return { x: PET_CRAFT.eye.gaze.maxX, y: PET_CRAFT.eye.gaze.maxY }
  return { x: 0.45, y: 0.34 }
}

/** 阴影三层：ambient 仅 ≥88px 启用 */
export function petShadows(
  stage: PetStageLook,
  widthPx: number,
): { cx: number; cy: number; rx: number; ry: number; opacity: number; layer: string }[] {
  const { shadow } = PET_CRAFT
  const layers: {
    cx: number
    cy: number
    rx: number
    ry: number
    opacity: number
    layer: string
  }[] = [
    {
      cx: PET_CENTER_X,
      cy: 106.5,
      rx: stage.rx * shadow.contact.rx,
      ry: shadow.contact.ry,
      opacity: shadow.contact.opacity,
      layer: 'contact',
    },
    {
      cx: PET_CENTER_X,
      cy: 107,
      rx: stage.rx * shadow.ring.rx,
      ry: shadow.ring.ry,
      opacity: shadow.ring.opacity,
      layer: 'ring',
    },
  ]
  if (petAmbientShadowVisible(widthPx)) {
    layers.push({
      cx: PET_CENTER_X,
      cy: 107.5,
      rx: stage.rx * shadow.ambient.rx,
      ry: shadow.ambient.ry,
      opacity: shadow.ambient.opacity,
      layer: 'ambient',
    })
  }
  return layers
}

/* ------------------------------------------------------------------ *
 * S1 材质回退开关（docs/视觉规范.md §11.5 / S1 规格 §9）
 * 九个系数全部乘在对应图层的 opacity 上；模块常量，不进 props，
 * stageIndex / mood / decoration 契约不变。
 * ------------------------------------------------------------------ */

export interface PetMaterialConfig {
  /** 0 = 关闭全部 S1（回到 S0），1 = 只留 AO + SSS + 阴影，2 = 完整 */
  level: number
  /** 乘在底部 SSS 暖带图层 opacity 上 */
  sss: number
  /** 乘在釉面弧与暖色反光上 */
  glaze: number
  /** 0 / 1 / 2 层外绒 + 中绒 */
  fuzz: number
  /** 0 / 1：地面倒影开关 */
  reflection: number
  /** 0 / 1：点高光开关（仍受 ≥88px 档限制） */
  glints: number
  /** 内部核心光与顶部柔光带 */
  coreGlow: number
  /** 乘在 S0 噪点透明度上（基准 .05，60px 档 .035） */
  grainScale: number
  /** 乘在 S0 毛刺透明度上（基准 .22） */
  burrScale: number
}

export const PET_MATERIAL: PetMaterialConfig = {
  level: 2,
  sss: 1,
  glaze: 1,
  fuzz: 2,
  reflection: 1,
  glints: 1,
  coreGlow: 1,
  grainScale: 1,
  burrScale: 1,
}

/** 系数合法区间：level / fuzz 为 0–2 的整数档，其余为 0–1 的乘数 */
export function petMaterialConfigValid(cfg: PetMaterialConfig): boolean {
  const levels = [cfg.level, cfg.fuzz]
  if (levels.some((value) => !Number.isInteger(value) || value < 0 || value > 2)) return false
  return [cfg.sss, cfg.glaze, cfg.reflection, cfg.glints, cfg.coreGlow, cfg.grainScale, cfg.burrScale].every(
    (value) => Number.isFinite(value) && value >= 0 && value <= 1,
  )
}
