/**
 * C2「豆豆雀」：头身分离型（docs/C2-豆豆雀-参数化规格.md）。
 * 两个剪影一套材质：材质只挂头（主帧），身体只吃渐变 + AO + 边缘光 + 胸羽。
 * 头身比单调变大，身体长得比头快，这是「幼鸟长成成鸟」的唯一证据。
 */

import type { Mood } from '@/domain/types'
import {
  clampIndex,
  decorAnchors,
  leafPath,
  radialBodyPath,
  roleMoodLook,
  round2,
  toStageLook,
  type DecorAnchors,
  type PetRoleFrame,
} from '@/ui/theme/petRoleLook'
import { PET_CRAFT } from '@/ui/theme/tokens'

interface BirdSource {
  name: string
  headRx: number
  bodyRx: number
  bodyRy: number
  eyeRx: number
  crest: number
  tail: number
}

const BIRD_SOURCE: readonly BirdSource[] = [
  { name: '豆豆崽', headRx: 17, bodyRx: 15, bodyRy: 15, eyeRx: 6.2, crest: 1, tail: 1 },
  { name: '学飞雀', headRx: 18.5, bodyRx: 17, bodyRy: 17.5, eyeRx: 6.9, crest: 2, tail: 2 },
  { name: '圆胸雀', headRx: 20, bodyRx: 19, bodyRy: 20, eyeRx: 7.6, crest: 3, tail: 3 },
  { name: '翎雀', headRx: 21.5, bodyRx: 21, bodyRy: 22.5, eyeRx: 8.3, crest: 3, tail: 3 },
]

export interface BirdFrame extends PetRoleFrame {
  /** 头部主帧 */
  headRx: number
  headRy: number
  headCy: number
  headTop: number
  /** 身体几何 */
  bodyRx: number
  bodyRy: number
  bodyCy: number
  bodyBottom: number
  neckY: number
  beakY: number
  beakHalf: number
  beakLen: number
  crest: number
  tail: number
}

export function resolveBirdFrame(stageIndex: number): BirdFrame {
  const index = clampIndex(stageIndex)
  const source = BIRD_SOURCE[index]!
  const headRx = source.headRx
  const headRy = 0.96 * headRx
  const bodyBottom = 104 - 2
  const bodyCy = bodyBottom - source.bodyRy
  const headCy = bodyCy - 0.8 * source.bodyRy - 0.58 * headRy
  const eyeRy = 1.32 * source.eyeRx
  const eyeY = headCy - 0.05 * headRy
  return {
    index,
    // 主帧 = 头
    name: source.name,
    rx: headRx,
    ry: round2(headRy),
    cy: round2(headCy),
    eyeRx: source.eyeRx,
    eyeRy: round2(eyeRy),
    eyeGap: round2(2.6 * source.eyeRx),
    eyeY: round2(eyeY),
    mouthY: round2(eyeY + 0.42 * headRy),
    cheekY: round2(eyeY + 0.95 * eyeRy),
    cheekOffset: round2(0.62 * source.eyeRx),
    headRx,
    headRy: round2(headRy),
    headCy: round2(headCy),
    headTop: round2(headCy - headRy),
    bodyRx: source.bodyRx,
    bodyRy: source.bodyRy,
    bodyCy: round2(bodyCy),
    bodyBottom,
    neckY: round2(headCy + 0.95 * headRy),
    beakY: round2(eyeY + 0.42 * headRy),
    beakHalf: round2(3.6 + 0.3 * index),
    beakLen: round2(5.2 + 0.6 * index),
    crest: source.crest,
    tail: source.tail,
  }
}

export interface BirdCrestLeaf {
  d: string
  x: number
  y: number
  angle: number
}

export interface BirdTailLeaf {
  d: string
  x: number
  y: number
  angle: number
}

export interface BirdParts {
  crestLeaves: BirdCrestLeaf[]
  tailLeaves: BirdTailLeaf[]
  wings: { d: string; x: number; y: number; angle: number }[]
  beak: string
  beakSeam: string
  chest: { cx: number; cy: number; rx: number; ry: number }
  bodyAo: { cx: number; cy: number; rx: number; ry: number }
  legs: string[]
}

/** 宽度档：48px 羽冠/尾羽各减到 1 片，60px 保留 2 片 */
export function birdLeafCount(frame: BirdFrame, widthPx: number): { crest: number; tail: number } {
  if (widthPx < 56) return { crest: 1, tail: 1 }
  if (widthPx < 88) return { crest: Math.min(frame.crest, 2), tail: Math.min(frame.tail, 2) }
  return { crest: frame.crest, tail: frame.tail }
}

export function birdParts(frame: BirdFrame, mood: Mood, widthPx: number): BirdParts {
  const look = roleMoodLook(mood)
  const corner = PET_CRAFT.face[mood].corner
  const counts = birdLeafCount(frame, widthPx)

  const crestAngle = 30 + 1.5 * look.earDelta
  const slotsFor = (count: number): number[] =>
    count <= 1 ? [0] : count === 2 ? [-0.7, 0.7] : [-1, 0, 1]
  const crestLeaves = slotsFor(counts.crest).map((slot) => ({
    d: leafPath(8 + 1.2 * frame.index + (slot === 0 && counts.crest > 1 ? 1.6 : 0), 2.8),
    x: round2(60 + slot * 3.2),
    y: round2(frame.headTop + 1.5),
    angle: round2(slot * crestAngle),
  }))

  const tailLeaves = Array.from({ length: counts.tail }, (_, k) => ({
    d: leafPath(12 - 1.2 * k, 3.2 - 0.3 * k),
    x: round2(60 + 0.86 * frame.bodyRx),
    y: round2(frame.bodyCy + 0.42 * frame.bodyRy),
    angle: round2(30 + 16 * k + 0.9 * look.tailRotate),
  }))

  const wingLength = 0.78 * frame.bodyRy
  const wingWidth = 0.36 * frame.bodyRx
  const wingAngle = 16 + 0.9 * look.earDelta
  const wings = [-1, 1].map((side) => ({
    d: leafPath(wingLength, wingWidth),
    x: round2(60 + side * 0.82 * frame.bodyRx),
    y: round2(frame.bodyCy - 0.08 * frame.bodyRy),
    angle: round2(side * wingAngle),
  }))

  const beakHalf = frame.beakHalf
  const beakY = frame.beakY
  const beakLen = frame.beakLen
  const beak = [
    `M ${round2(60 - beakHalf)} ${round2(beakY)}`,
    `L ${round2(60 + beakHalf)} ${round2(beakY)}`,
    `Q 60 ${round2(beakY + beakLen * 0.55)} 60 ${round2(beakY + beakLen)}`,
    `Q 60 ${round2(beakY + beakLen * 0.55)} ${round2(60 - beakHalf)} ${round2(beakY)} Z`,
  ].join(' ')

  const seamWidth = beakHalf * 0.82 * (mood === 'sad' ? 0.86 : mood === 'down' ? 0.95 : 1)
  const seamY = beakY + 0.7 * corner
  const beakSeam = `M ${round2(60 - seamWidth)} ${round2(seamY)} Q 60 ${round2(seamY + 1.2)} ${round2(60 + seamWidth)} ${round2(seamY)}`

  const legOffset = 0.42 * frame.bodyRx
  const legs = [-1, 1].map((side) => {
    const x = round2(60 + side * legOffset)
    const top = round2(frame.bodyBottom - 1)
    const foot = 103
    return [
      `M ${x} ${top} L ${x} ${foot}`,
      `M ${x} ${foot} l ${round2(-2.6)} 1.4`,
      `M ${x} ${foot} l 2.6 1.4`,
      `M ${x} ${foot} l 0 1.8`,
    ].join(' ')
  })

  return {
    crestLeaves,
    tailLeaves,
    wings,
    beak,
    beakSeam,
    chest: {
      cx: 60,
      cy: round2(frame.bodyCy - 0.22 * frame.bodyRy),
      rx: round2(0.54 * frame.bodyRx),
      ry: round2(0.5 * frame.bodyRy),
    },
    bodyAo: {
      cx: 60,
      cy: round2(frame.bodyCy + 0.62 * frame.bodyRy),
      rx: round2(0.92 * frame.bodyRx),
      ry: round2(0.55 * frame.bodyRy),
    },
    legs,
  }
}

export interface BirdPaths {
  head: string
  headScallop: string
  headOuterFuzz: string
  headMiddleFuzz: string
  body: string
}

/** 头：近圆形（e 1.00、taper +0.04）；身：蛋形（e 0.85、taper +0.06），身不叠绒毛 */
export function birdPaths(frame: BirdFrame): BirdPaths {
  const head = { e: 1, taper: 0.04 }
  const body = { e: 0.85, taper: 0.06 }
  return {
    head: radialBodyPath(frame, { ...head, ampScale: 0.3 }),
    headScallop: radialBodyPath(frame, { ...head, offset: 0.6, ampScale: 1.2 }),
    headOuterFuzz: radialBodyPath(frame, { ...head, offset: 2.4, ampScale: 1.35, cyOffset: 1.2 }),
    headMiddleFuzz: radialBodyPath(frame, { ...head, offset: 1.2, ampScale: 0.95, cyOffset: 0.6 }),
    body: radialBodyPath(
      {
        ...frame,
        rx: frame.bodyRx,
        ry: frame.bodyRy,
        cy: frame.bodyCy,
      },
      { ...body, ampScale: 0.3 },
    ),
  }
}

/** 装饰锚点：围巾压在头身接缝上，帽檐 5，帽身 20，羽冠从帽顶穿出 */
export function birdDecorAnchors(frame: BirdFrame): DecorAnchors {
  return decorAnchors({
    headTop: frame.headTop,
    eyeTop: frame.eyeY - frame.eyeRy,
    rx: frame.headRx,
    scarfY: frame.neckY,
    scarfHalfWidth: Math.min(frame.headRx, frame.bodyRx) * 0.95,
    hatBrim: frame.headRx * 0.78,
    brimRy: 5,
    hatCrown: 20,
    hatOffset: 6,
    charmOffset: 11,
    charmX: 60,
  })
}

/** 材质帧 = 头（主帧） */
export function birdMaterialFrame(frame: BirdFrame) {
  return toStageLook(frame)
}

/** 身体 AO 用同一套径向暖褐，帧换成身体 */
export function birdBodyMaterialFrame(frame: BirdFrame) {
  return toStageLook({
    ...frame,
    rx: frame.bodyRx,
    ry: frame.bodyRy,
    cy: frame.bodyCy,
  })
}
