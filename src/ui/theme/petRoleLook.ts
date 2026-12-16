/**
 * 多角色绘制层的共享几何：把三份参数化规格里「只写公式、不写逐阶段数字」的部分固化成纯函数。
 *
 * 复用边界（docs/视觉规范.md §11 / S1）：
 * - 材质栈仍由 PetSurface.vue 渲染，S1 的 20 层公式一个字不改；
 * - 本文件只提供「帧」到路径的转换：超椭圆径向轮廓、叶片、螺线、装饰锚点夹取；
 * - 全部纯函数、无框架依赖，单测直接断言数值。
 */

import type { Mood } from '@/domain/types'
import {
  PET_CENTER_X,
  PET_MOOD_LOOKS,
  petShadows,
  type PetMoodLook,
  type PetStageLook,
} from '@/ui/theme/petLook'
import { PET_CRAFT } from '@/ui/theme/tokens'

export const ROLE_CANVAS = 120
export const ROLE_BOTTOM = 104

/** 角色帧：头 / 躯干 / 本体的主几何，一切派生坐标都由它推出 */
export interface PetRoleFrame {
  index: number
  name: string
  rx: number
  ry: number
  cy: number
  eyeRx: number
  eyeRy: number
  eyeGap: number
  eyeY: number
  mouthY: number
  cheekY: number
  /** 腮红中心相对眼心的水平偏移 */
  cheekOffset: number
}

/**
 * 角色帧 → PetStageLook。
 * PetEye / petMaterialGeometry / petScallop 只依赖 rx / ry / cy / eyeXxx / index，
 * 这里补上耳朵尾巴等占位字段，保证三个新角色共用同一套眼睛与材质实现。
 */
export function toStageLook(frame: PetRoleFrame): PetStageLook {
  const earBaseY = frame.cy - frame.ry * 0.9
  return {
    name: frame.name,
    rx: frame.rx,
    ry: frame.ry,
    eyeRx: frame.eyeRx,
    eyeRy: frame.eyeRy,
    eyeGap: frame.eyeGap,
    ear: 'nub',
    earSize: 0,
    tailPuffs: 0,
    arms: false,
    index: frame.index,
    cy: frame.cy,
    eyeY: frame.eyeY,
    mouthY: frame.mouthY,
    cheekY: frame.cheekY,
    cheekOffset: frame.cheekOffset,
    earBaseY,
    earX: frame.rx * 0.55,
    tailX: PET_CENTER_X + frame.rx * 0.8,
    tailY: frame.cy + frame.ry * 0.42,
    boxWidth: frame.rx * 2,
    boxHeight: frame.ry * 2,
    totalHeight: ROLE_BOTTOM - (earBaseY - frame.rx * 0.3),
  }
}

export function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/**
 * 三层接触阴影：沿用 PET_CRAFT.shadow 的比例，
 * 把「接触层 rx = contactScale × 角色宽」反推成 petShadows 需要的帧宽。
 */
export function roleShadows(frame: PetRoleFrame, widthPx: number, contactScale = 1.02) {
  const stage = toStageLook({
    ...frame,
    rx: (frame.rx * contactScale) / PET_CRAFT.shadow.contact.rx,
  })
  return petShadows(stage, widthPx)
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export interface RadialPathOptions {
  /** 超椭圆指数：< 1 更饱满，读作「肉」；0.6 读作胶囊 */
  e: number
  /** 下半身放大、上半身收窄的比例（梨形 / 蛋形） */
  taper: number
  /** 半径偏移：外绒 / 中绒 / 扇贝层用 */
  offset?: number
  /** 扇贝振幅倍数：本体 0.30，扇贝层 1.2，外绒 1.35，中绒 0.95 */
  ampScale?: number
  /** 采样点数，默认按阶段扇贝凸起数 ×2 */
  count?: number
  /** 圆心 y 偏移（外绒下移） */
  cyOffset?: number
}

/**
 * 参数化径向轮廓（C1/C2/C3 共用）：
 * point(θ,o) = (60 + (rx+o)·sgn(cosθ)·|cosθ|^e·(1+taper·sinθ) + o·cosθ,
 *               cy + (ry+o)·sgn(sinθ)·|sinθ|^e + o·sinθ)
 * 扇贝振幅由 PET_CRAFT.fuzz.scallop 的 n / amp 决定，不新增参数。
 */
export function radialBodyPath(frame: PetRoleFrame, options: RadialPathOptions): string {
  const { e, taper } = options
  const offset = options.offset ?? 0
  const scallop = PET_CRAFT.fuzz.scallop[clampIndex(frame.index)] ?? PET_CRAFT.fuzz.scallop[0]
  const count = options.count ?? Math.min(Math.max(scallop.n * 2, 24), 48)
  const amp = (scallop.amp * (options.ampScale ?? 0.3)) / 10
  const phase = (frame.index * Math.PI) / 6
  const cy = frame.cy + (options.cyOffset ?? 0)
  const rx = frame.rx + offset
  const ry = frame.ry + offset

  const point = (angle: number): [number, number] => {
    const wobble = 1 + amp * Math.sin(scallop.n * angle + phase)
    const cs = Math.sign(Math.cos(angle)) * Math.abs(Math.cos(angle)) ** e
    const sn = Math.sign(Math.sin(angle)) * Math.abs(Math.sin(angle)) ** e
    return [
      PET_CENTER_X + rx * wobble * cs * (1 + taper * Math.sin(angle)) + offset * Math.cos(angle),
      cy + ry * wobble * sn + offset * Math.sin(angle),
    ]
  }

  const points: [number, number][] = []
  for (let index = 0; index < count; index += 1) {
    points.push(point((index / count) * Math.PI * 2))
  }

  // 二次贝塞尔穿过相邻点中点：闭合、无尖角、1 个 primitive
  const mid = (a: [number, number], b: [number, number]): [number, number] => [
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
  ]
  const start = mid(points[count - 1]!, points[0]!)
  const segments: string[] = [`M ${round2(start[0])} ${round2(start[1])}`]
  for (let index = 0; index < count; index += 1) {
    const control = points[index]!
    const next = points[(index + 1) % count]!
    const end = mid(control, next)
    segments.push(
      `Q ${round2(control[0])} ${round2(control[1])} ${round2(end[0])} ${round2(end[1])}`,
    )
  }
  return `${segments.join(' ')} Z`
}

export function clampIndex(index: number): number {
  if (!Number.isFinite(index)) return 0
  return Math.min(Math.max(Math.trunc(index), 0), 3)
}

/** 叶片：向上生长，靠 translate + rotate 落位（C1 尾鳍 / C2 羽冠翅尾 / C3 尾尖额角共用） */
export function leafPath(length: number, width: number): string {
  return [
    'M 0 0',
    `C ${round2(-1.75 * width)} ${round2(-0.28 * length)} ${round2(-0.95 * width)} ${round2(-0.8 * length)} 0 ${round2(-length)}`,
    `C ${round2(0.95 * width)} ${round2(-0.8 * length)} ${round2(1.75 * width)} ${round2(-0.28 * length)} 0 0`,
    'Z',
  ].join(' ')
}

/** 等角螺线：28 段折线 1 个 primitive，盘圈的唯一「盘」证据 */
export function spiralPath(input: {
  cx: number
  cy: number
  r0: number
  r1: number
  turns: number
  squash: number
  steps?: number
}): string {
  const steps = input.steps ?? 28
  const points: string[] = []
  for (let index = 0; index <= steps; index += 1) {
    const t = index / steps
    const radius = input.r0 + (input.r1 - input.r0) * t
    const angle = Math.PI * 2 * input.turns * t - Math.PI / 2
    points.push(
      `${round2(input.cx + radius * Math.cos(angle))} ${round2(input.cy + radius * Math.sin(angle) * input.squash)}`,
    )
  }
  return `M ${points.join(' L ')}`
}

export interface DecorAnchors {
  scarfY: number
  scarfHalfWidth: number
  hatY: number
  hatBrim: number
  brimRy: number
  hatCrown: number
  charmX: number
  charmY: number
}

export interface DecorAnchorInput {
  headTop: number
  eyeTop: number
  rx: number
  scarfY: number
  scarfHalfWidth: number
  hatBrim: number
  brimRy: number
  hatCrown: number
  hatOffset: number
  charmOffset: number
  charmX: number
}

/**
 * 装饰锚点夹取规则（评审逐条检查）：
 * - 帽檐下缘 ≤ 眼上缘（不压眼）；
 * - 帽顶 = hatY − hatCrown ≥ 0（不出画布，C3 阶段 4 帽身压到 14）；
 * - 挂饰星心 charmY ≤ 100（不落到地面）。
 */
export function decorAnchors(input: DecorAnchorInput): DecorAnchors {
  const maxHatY = input.eyeTop - input.brimRy - 1.5
  const hatY = clamp(input.headTop + input.hatOffset, input.hatCrown, maxHatY)
  return {
    scarfY: round2(input.scarfY),
    scarfHalfWidth: round2(input.scarfHalfWidth),
    hatY: round2(hatY),
    hatBrim: round2(input.hatBrim),
    brimRy: input.brimRy,
    hatCrown: input.hatCrown,
    charmX: input.charmX,
    charmY: round2(Math.min(input.scarfY + input.charmOffset, 100)),
  }
}

/** 心情的器官映射：耳/冠/鳍/头倾全部由 earDelta / tailRotate / corner 驱动，不新增表情维度 */
export function roleMoodLook(mood: Mood): PetMoodLook {
  return PET_MOOD_LOOKS[mood]
}

export function roleCheekDy(mood: Mood): number {
  return PET_CRAFT.face[mood].cheekDy
}
