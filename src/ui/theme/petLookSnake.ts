/**
 * C3「盘豆蛇」：纵向细长型（docs/C3-盘豆蛇-参数化规格.md）。
 * 纵向是唯一辨识，盘圈是「盘」的唯一证据；无四肢，情绪只有两个轴：
 * 头部倾角（earDelta × 0.45）与盘圈收紧（1 − earDelta × 0.0025）。
 */

import type { Mood } from '@/domain/types'
import {
  clampIndex,
  decorAnchors,
  leafPath,
  radialBodyPath,
  roleMoodLook,
  round2,
  spiralPath,
  toStageLook,
  type DecorAnchors,
  type PetRoleFrame,
} from '@/ui/theme/petRoleLook'

interface SnakeSource {
  name: string
  torsoRx: number
  torsoRy: number
  headRx: number
  headRy: number
  eyeRx: number
  coilR: number
  coils: number
  bands: number
}

const SNAKE_SOURCE: readonly SnakeSource[] = [
  { name: '盘豆', torsoRx: 12, torsoRy: 14, headRx: 16, headRy: 14, eyeRx: 5.4, coilR: 15, coils: 1, bands: 0 },
  { name: '竹节豆', torsoRx: 13.5, torsoRy: 18, headRx: 18, headRy: 15.5, eyeRx: 6, coilR: 17, coils: 1, bands: 1 },
  { name: '长身豆', torsoRx: 15, torsoRy: 21, headRx: 20, headRy: 17, eyeRx: 6.6, coilR: 19, coils: 2, bands: 2 },
  { name: '灵豆', torsoRx: 16.5, torsoRy: 24, headRx: 22, headRy: 18.5, eyeRx: 7.2, coilR: 21, coils: 2, bands: 3 },
]

export interface SnakeFrame extends PetRoleFrame {
  /** 头主帧 */
  headRx: number
  headRy: number
  headCy: number
  headTop: number
  /** 躯干 */
  torsoRx: number
  torsoRy: number
  torsoCy: number
  torsoBottom: number
  /** 盘圈 */
  coilR: number
  coilCy: number
  coilTop: number
  coils: number
  bands: number
  neckY: number
}

export function resolveSnakeFrame(stageIndex: number): SnakeFrame {
  const index = clampIndex(stageIndex)
  const source = SNAKE_SOURCE[index]!
  const coilCy = 104 - 0.3 * source.coilR
  const coilTop = coilCy - 0.55 * source.coilR
  const torsoBottom = coilTop + 3
  const torsoCy = torsoBottom - source.torsoRy
  const headRy = source.headRy
  const headCy = torsoCy - source.torsoRy - 0.42 * headRy
  const eyeRy = 1.32 * source.eyeRx
  const eyeY = headCy + 0.02 * headRy
  return {
    index,
    name: source.name,
    rx: source.headRx,
    ry: round2(headRy),
    cy: round2(headCy),
    eyeRx: source.eyeRx,
    eyeRy: round2(eyeRy),
    eyeGap: round2(2.7 * source.eyeRx),
    eyeY: round2(eyeY),
    mouthY: round2(eyeY + 1.02 * eyeRy),
    cheekY: round2(eyeY + 0.85 * eyeRy),
    cheekOffset: round2(0.62 * source.eyeRx),
    headRx: source.headRx,
    headRy: round2(headRy),
    headCy: round2(headCy),
    headTop: round2(headCy - headRy),
    torsoRx: source.torsoRx,
    torsoRy: source.torsoRy,
    torsoCy: round2(torsoCy),
    torsoBottom: round2(torsoBottom),
    coilR: source.coilR,
    coilCy: round2(coilCy),
    coilTop: round2(coilTop),
    coils: source.coils,
    bands: source.bands,
    neckY: round2(headCy + 0.95 * headRy),
  }
}

export interface SnakeCoilFace {
  cx: number
  cy: number
  rx: number
  ry: number
}

export interface SnakeParts {
  coilFaces: SnakeCoilFace[]
  spiral: string
  spiralWidth: number
  tailTip: { d: string; x: number; y: number; angle: number }
  belly: string
  bands: { d: string }[]
  bandOpacity: number
  tongue: string | null
  horn: { d: string; x: number; y: number; angle: number } | null
  headTilt: number
  coilScale: number
}

export function snakeParts(frame: SnakeFrame, mood: Mood, widthPx: number): SnakeParts {
  const look = roleMoodLook(mood)
  const bandOpacity = mood === 'happy' || mood === 'normal' ? 0.55 : mood === 'down' ? 0.4 : 0.3
  const coilFaces: SnakeCoilFace[] = []
  for (let k = 0; k < frame.coils; k += 1) {
    const radius = frame.coilR - 4.4 * k
    coilFaces.push({
      cx: 60,
      cy: round2(frame.coilCy - 3.4 * k),
      rx: round2(radius),
      ry: round2(0.52 * radius),
    })
  }

  const bands: { d: string }[] = []
  if (widthPx >= 56) {
    const half = 0.86 * frame.torsoRx
    for (let k = 0; k < frame.bands; k += 1) {
      const y = round2(frame.torsoCy - 0.42 * frame.torsoRy + k * 0.44 * frame.torsoRy)
      bands.push({
        d: `M ${round2(60 - half)} ${y} Q 60 ${round2(y + 2.2)} ${round2(60 + half)} ${y}`,
      })
    }
  }

  const bellyTop = round2(frame.neckY + 3)
  const bellyBottom = round2(frame.torsoCy + 0.3 * frame.torsoRy)
  const bellyHalfTop = round2(0.42 * frame.torsoRx)
  const bellyHalfBottom = round2(0.5 * frame.torsoRx)
  const belly = [
    `M ${round2(60 - bellyHalfTop)} ${bellyTop}`,
    `L ${round2(60 + bellyHalfTop)} ${bellyTop}`,
    `L ${round2(60 + bellyHalfBottom)} ${bellyBottom}`,
    `Q 60 ${round2(bellyBottom + 2.5)} ${round2(60 - bellyHalfBottom)} ${bellyBottom} Z`,
  ].join(' ')

  const tongue =
    mood === 'happy' || mood === 'normal'
      ? [
          `M 60 ${round2(frame.mouthY + 0.8)} L 60 ${round2(frame.mouthY + 2.0)}`,
          `M 60 ${round2(frame.mouthY + 2.0)} l -1.4 0.8`,
          `M 60 ${round2(frame.mouthY + 2.0)} l 1.4 0.8`,
        ].join(' ')
      : null

  const horn =
    frame.index === 3
      ? {
          d: leafPath(7, 1.8),
          x: 60,
          y: round2(frame.headTop + 1),
          angle: round2(look.earDelta * 0.8),
        }
      : null

  return {
    coilFaces,
    spiral: spiralPath({
      cx: 60,
      cy: frame.coilCy,
      r0: 0.28 * frame.coilR,
      r1: 0.86 * frame.coilR,
      turns: 1.3 + 0.08 * frame.index,
      squash: 0.46,
      steps: 28,
    }),
    spiralWidth: round2(0.26 * frame.coilR),
    tailTip: {
      d: leafPath(7, 2.2),
      x: round2(60 + 0.9 * frame.coilR),
      y: round2(frame.coilCy + 0.16 * frame.coilR),
      angle: 118,
    },
    belly,
    bands,
    bandOpacity,
    tongue,
    horn,
    headTilt: round2(look.earDelta * 0.45),
    coilScale: round2(1 - look.earDelta * 0.0025),
  }
}

export interface SnakePaths {
  head: string
  headScallop: string
  headOuterFuzz: string
  headMiddleFuzz: string
  torso: string
  torsoOuterFuzz: string
}

/** 头 e 1.00 / taper +0.05；躯干 e 0.60 / taper +0.16（胶囊、竹节） */
export function snakePaths(frame: SnakeFrame): SnakePaths {
  const head = { e: 1, taper: 0.05 }
  const torso = { e: 0.6, taper: 0.16 }
  const torsoFrame: PetRoleFrame = {
    ...frame,
    rx: frame.torsoRx,
    ry: frame.torsoRy,
    cy: frame.torsoCy,
  }
  return {
    head: radialBodyPath(frame, { ...head, ampScale: 0.3 }),
    headScallop: radialBodyPath(frame, { ...head, offset: 0.6, ampScale: 1.2 }),
    headOuterFuzz: radialBodyPath(frame, { ...head, offset: 2.4, ampScale: 1.35, cyOffset: 1.2 }),
    headMiddleFuzz: radialBodyPath(frame, { ...head, offset: 1.2, ampScale: 0.95, cyOffset: 0.6 }),
    torso: radialBodyPath(torsoFrame, { ...torso, ampScale: 0.7 }),
    torsoOuterFuzz: radialBodyPath(torsoFrame, { ...torso, offset: 1.8, ampScale: 1.1 }),
  }
}

/** 装饰锚点：帽檐 4.4、帽身压到 14（纵向角色头窄且靠上，否则冲出画布） */
export function snakeDecorAnchors(frame: SnakeFrame): DecorAnchors {
  return decorAnchors({
    headTop: frame.headTop,
    eyeTop: frame.eyeY - frame.eyeRy,
    rx: frame.headRx,
    scarfY: frame.neckY,
    scarfHalfWidth: frame.torsoRx * 0.9 + 3,
    hatBrim: frame.headRx * 0.8,
    brimRy: 4.4,
    hatCrown: 14,
    hatOffset: 1.5,
    charmOffset: 11,
    charmX: 60,
  })
}

export function snakeMaterialFrame(frame: SnakeFrame) {
  return toStageLook(frame)
}

export function snakeTorsoMaterialFrame(frame: SnakeFrame) {
  return toStageLook({
    ...frame,
    rx: frame.torsoRx,
    ry: frame.torsoRy,
    cy: frame.torsoCy,
  })
}
