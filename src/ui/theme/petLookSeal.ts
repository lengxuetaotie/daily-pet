/**
 * C1「糯米海豹」：圆润一体型（docs/C1-糯米海豹-参数化规格.md）。
 * 没有耳朵，靠横向水滴剪影、吻部亮斑、两侧鳍肢 + 右下尾鳍辨识。
 * 只写公式，不写逐阶段坐标：所有派生值都由 rx / ry / cy 推出。
 */

import type { Mood } from '@/domain/types'
import {
  clampIndex,
  decorAnchors,
  leafPath,
  radialBodyPath,
  roleCheekDy,
  roleMoodLook,
  round2,
  toStageLook,
  type DecorAnchors,
  type PetRoleFrame,
} from '@/ui/theme/petRoleLook'

interface SealSource {
  name: string
  rx: number
  ry: number
  eyeRx: number
  eyeGap: number
  /** 鳍长 */
  flipper: number
  /** 尾鳍长 */
  fluke: number
}

const SEAL_SOURCE: readonly SealSource[] = [
  { name: '奶盖豹', rx: 24, ry: 21, eyeRx: 6.0, eyeGap: 21, flipper: 6.2, fluke: 8 },
  { name: '糯米豹', rx: 27, ry: 24, eyeRx: 6.6, eyeGap: 23, flipper: 8.4, fluke: 10.5 },
  { name: '圆鳍豹', rx: 30, ry: 27, eyeRx: 7.2, eyeGap: 25, flipper: 10.2, fluke: 13 },
  { name: '灵豹', rx: 33, ry: 30, eyeRx: 7.8, eyeGap: 27, flipper: 12, fluke: 15.5 },
]

export interface SealFrame extends PetRoleFrame {
  /** 吻部亮斑宽度倍数：1.00 → 1.18 逐阶变宽 */
  muzzle: number
  /** 鳍长 / 尾鳍长：成长四轴之二，每阶单调增 */
  flipper: number
  fluke: number
  headTop: number
}

export function resolveSealFrame(stageIndex: number): SealFrame {
  const index = clampIndex(stageIndex)
  const source = SEAL_SOURCE[index]!
  const rx = source.rx
  const ry = source.ry
  const cy = 104 - ry
  const eyeRy = 1.32 * source.eyeRx
  const eyeY = cy - 0.34 * ry
  return {
    index,
    name: source.name,
    rx,
    ry,
    cy,
    eyeRx: source.eyeRx,
    eyeRy: round2(eyeRy),
    eyeGap: source.eyeGap,
    eyeY: round2(eyeY),
    mouthY: round2(eyeY + 1.3 * eyeRy),
    cheekY: round2(eyeY + 1.02 * eyeRy),
    cheekOffset: round2(0.85 * source.eyeRx),
    muzzle: 1 + 0.06 * index,
    flipper: source.flipper,
    fluke: source.fluke,
    headTop: cy - ry,
  }
}

/** 鳍肢：椭圆 6 × flipper，角度随 earDelta 向外摊开（down/sad 读作「泄气」） */
export interface SealFlipper {
  cx: number
  cy: number
  rx: number
  ry: number
  angle: number
}

export interface SealParts {
  flippers: SealFlipper[]
  fluke: { d: string; x: number; y: number; angle: number }
  flukeInner: { d: string; x: number; y: number; angle: number }
  muzzle: { cx: number; cy: number; rx: number; ry: number }
  nose: string
  belly: { cx: number; cy: number; rx: number; ry: number } | null
  whiskers: { cx: number; cy: number }[]
  whiskerOpacity: number
}

export function sealParts(frame: SealFrame, mood: Mood): SealParts {
  const look = roleMoodLook(mood)
  const { rx, ry, cy } = frame
  const flipperAngle = 26 + look.earDelta * 1.1
  const flukeAngle = 118 + look.tailRotate * 0.9
  const flipperY = cy + 0.48 * ry
  const whiskerDy = 0.4 * roleCheekDy(mood)
  const whiskers: { cx: number; cy: number }[] = []
  for (const side of [-1, 1]) {
    for (let k = 0; k < 3; k += 1) {
      whiskers.push({
        cx: round2(60 + side * (1.05 * frame.eyeRx + 1.2 + 2.4 * k)),
        cy: round2(frame.mouthY - 2.6 + 1.5 * k + whiskerDy),
      })
    }
  }
  const noseY = frame.mouthY - 0.62 * frame.eyeRy
  return {
    flippers: [-1, 1].map((side) => ({
      cx: round2(60 + side * 0.9 * rx),
      cy: round2(flipperY),
      rx: 3,
      ry: round2(frame.flipper / 2),
      angle: round2(side * flipperAngle),
    })),
    fluke: {
      d: leafPath(frame.fluke, 4.2),
      x: round2(60 + 0.55 * rx),
      y: round2(cy + 0.72 * ry),
      angle: round2(flukeAngle),
    },
    flukeInner: {
      d: leafPath(frame.fluke * 0.62, 2.4),
      x: round2(60 + 0.55 * rx),
      y: round2(cy + 0.72 * ry - 1.5),
      angle: round2(flukeAngle),
    },
    muzzle: {
      cx: 60,
      cy: round2(frame.mouthY + 0.4),
      rx: round2(1.15 * frame.eyeRx * frame.muzzle),
      ry: round2(0.42 * frame.eyeRy),
    },
    nose: [
      `M ${round2(60 - 2.4)} ${round2(noseY)}`,
      `Q 60 ${round2(noseY - 2)} ${round2(60 + 2.4)} ${round2(noseY)}`,
      `Q 60 ${round2(noseY + 0.9)} ${round2(60 - 2.4)} ${round2(noseY)} Z`,
    ].join(' '),
    belly:
      frame.index >= 1
        ? {
            cx: 60,
            cy: round2(cy + 0.55 * ry),
            rx: round2(0.58 * rx),
            ry: round2(0.34 * ry),
          }
        : null,
    whiskers,
    whiskerOpacity: mood === 'happy' || mood === 'normal' ? 0.3 : mood === 'down' ? 0.2 : 0.12,
  }
}

export interface SealPaths {
  body: string
  scallop: string
  outerFuzz: string
  middleFuzz: string
}

/** 梨形径向轮廓：e 0.86、taper +0.10，外绒/中绒跟随梨形而不是椭圆环 */
export function sealPaths(frame: SealFrame): SealPaths {
  const base = { e: 0.86, taper: 0.1 }
  return {
    body: radialBodyPath(frame, { ...base, ampScale: 0.3 }),
    scallop: radialBodyPath(frame, { ...base, offset: 0.6, ampScale: 1.2 }),
    outerFuzz: radialBodyPath(frame, { ...base, offset: 2.4, ampScale: 1.35, cyOffset: 1.2 }),
    middleFuzz: radialBodyPath(frame, { ...base, offset: 1.2, ampScale: 0.95, cyOffset: 0.6 }),
  }
}

/** 装饰锚点：低重心体型，帽檐比团子小一档（brimRy 4），围巾在吻部下方 5.2 */
export function sealDecorAnchors(frame: SealFrame): DecorAnchors {
  return decorAnchors({
    headTop: frame.headTop,
    eyeTop: frame.eyeY - frame.eyeRy,
    rx: frame.rx,
    scarfY: frame.mouthY + 5.2,
    scarfHalfWidth: frame.rx * 0.9 + 2.5,
    hatBrim: frame.rx * 0.66,
    brimRy: 4,
    hatCrown: 20,
    hatOffset: 2,
    charmOffset: 6.5,
    charmX: 66,
  })
}

/** 材质帧：S1 二十层直接用本体帧推导，公式不改 */
export function sealMaterialFrame(frame: SealFrame) {
  return toStageLook(frame)
}
