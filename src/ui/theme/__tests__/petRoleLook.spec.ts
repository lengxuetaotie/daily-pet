import { describe, expect, it } from 'vitest'

import { petMaterialLayers, petMaterialPixelStats } from '@/ui/theme/petMaterial'
import { PET_MATERIAL, PET_MOOD_LOOKS } from '@/ui/theme/petLook'
import { resolveBirdFrame, birdDecorAnchors, birdParts, birdPaths } from '@/ui/theme/petLookBird'
import { resolveSealFrame, sealDecorAnchors, sealParts, sealPaths } from '@/ui/theme/petLookSeal'
import {
  resolveSnakeFrame,
  snakeDecorAnchors,
  snakeParts,
  snakePaths,
} from '@/ui/theme/petLookSnake'
import { toStageLook } from '@/ui/theme/petRoleLook'
import type { Mood } from '@/domain/types'

const MOODS: Mood[] = ['happy', 'normal', 'down', 'sad']
const STAGES = [0, 1, 2, 3]

/** 三只角色的主帧，供材质与几何断言复用 */
function seals() {
  return STAGES.map((index) => resolveSealFrame(index))
}
function birds() {
  return STAGES.map((index) => resolveBirdFrame(index))
}
function snakes() {
  return STAGES.map((index) => resolveSnakeFrame(index))
}

describe('C1 糯米海豹几何', () => {
  it('四阶段体积、鳍长、尾鳍长、吻斑宽度单调增长', () => {
    const frames = seals()
    for (let index = 1; index < frames.length; index += 1) {
      const prev = frames[index - 1]!
      const current = frames[index]!
      expect(current.rx).toBeGreaterThan(prev.rx)
      expect(current.ry).toBeGreaterThan(prev.ry)
      expect(current.flipper).toBeGreaterThan(prev.flipper)
      expect(current.fluke).toBeGreaterThan(prev.fluke)
      expect(current.muzzle).toBeGreaterThan(prev.muzzle)
      expect(current.eyeGap).toBeGreaterThan(prev.eyeGap)
    }
  })

  it('本体贴地、眼睛与腮红都在身体内', () => {
    for (const frame of seals()) {
      expect(frame.cy + frame.ry).toBeCloseTo(104, 5)
      expect(frame.eyeY - frame.eyeRy).toBeGreaterThan(frame.cy - frame.ry)
      expect(frame.cheekY).toBeLessThan(frame.cy + frame.ry)
      expect(frame.mouthY).toBeLessThan(frame.cy + frame.ry)
    }
  })

  it('四心情的鳍角、尾鳍角、胡须透明度各不相同', () => {
    const frame = resolveSealFrame(2)
    const angles = MOODS.map((mood) => sealParts(frame, mood).flippers[0]!.angle)
    const flukes = MOODS.map((mood) => sealParts(frame, mood).fluke.angle)
    const whiskers = MOODS.map((mood) => sealParts(frame, mood).whiskerOpacity)
    expect(new Set(angles).size).toBe(4)
    expect(new Set(flukes).size).toBe(4)
    // 胡须点按规格只有三档：happy / normal 同档、down、sad
    expect(new Set(whiskers).size).toBe(3)
    expect(whiskers[3]).toBeLessThan(whiskers[2]!)
    // happy 鳍尖上抬（角度绝对值最小），sad 最塌
    expect(Math.abs(angles[0]!)).toBeLessThan(Math.abs(angles[3]!))
    expect(PET_MOOD_LOOKS.sad.earDelta).toBeGreaterThan(PET_MOOD_LOOKS.happy.earDelta)
  })

  it('轮廓路径非空，且 48px 仍保留本体 / 尾鳍', () => {
    const paths = sealPaths(resolveSealFrame(3))
    expect(paths.body.length).toBeGreaterThan(40)
    expect(paths.scallop).not.toBe(paths.body)
    expect(paths.outerFuzz).not.toBe(paths.middleFuzz)
    const parts = sealParts(resolveSealFrame(0), 'normal')
    expect(parts.flippers).toHaveLength(2)
    expect(parts.whiskers).toHaveLength(6)
  })
})

describe('C2 豆豆雀几何', () => {
  it('头身比与身体同步长大，头身不重叠成一体', () => {
    const frames = birds()
    for (let index = 1; index < frames.length; index += 1) {
      expect(frames[index]!.headRx).toBeGreaterThan(frames[index - 1]!.headRx)
      expect(frames[index]!.bodyRy).toBeGreaterThan(frames[index - 1]!.bodyRy)
      expect(frames[index]!.bodyRx).toBeGreaterThan(frames[index - 1]!.bodyRx)
    }
    for (const frame of frames) {
      expect(frame.bodyCy - frame.bodyRy).toBeLessThan(frame.neckY)
      expect(frame.headTop).toBeGreaterThan(0)
      expect(frame.bodyBottom).toBe(102)
    }
  })

  it('羽冠与尾羽按阶段增加，48px 各减到 1 片', () => {
    const stages = birds()
    expect(stages.map((frame) => frame.crest)).toEqual([1, 2, 3, 3])
    expect(stages.map((frame) => frame.tail)).toEqual([1, 2, 3, 3])
    expect(birdParts(stages[3]!, 'normal', 48).crestLeaves).toHaveLength(1)
    expect(birdParts(stages[3]!, 'normal', 48).tailLeaves).toHaveLength(1)
    expect(birdParts(stages[3]!, 'normal', 140).crestLeaves).toHaveLength(3)
  })

  it('四心情改羽冠 / 翅 / 尾羽角度与喙缝', () => {
    const frame = resolveBirdFrame(2)
    const crest = MOODS.map((mood) => birdParts(frame, mood, 140).crestLeaves[0]!.angle)
    const wings = MOODS.map((mood) => birdParts(frame, mood, 140).wings[1]!.angle)
    const tails = MOODS.map((mood) => birdParts(frame, mood, 140).tailLeaves[0]!.angle)
    expect(new Set(crest).size).toBe(4)
    expect(new Set(wings).size).toBe(4)
    expect(new Set(tails).size).toBe(4)
    expect(new Set(MOODS.map((mood) => birdParts(frame, mood, 140).beakSeam)).size).toBe(4)
    expect(birdPaths(frame).body).not.toBe(birdPaths(frame).head)
  })
})

describe('C3 盘豆蛇几何', () => {
  it('躯干与盘圈随阶段长大，头始终在躯干上方', () => {
    const frames = snakes()
    for (let index = 1; index < frames.length; index += 1) {
      expect(frames[index]!.torsoRy).toBeGreaterThan(frames[index - 1]!.torsoRy)
      expect(frames[index]!.headRx).toBeGreaterThan(frames[index - 1]!.headRx)
      expect(frames[index]!.coilR).toBeGreaterThan(frames[index - 1]!.coilR)
    }
    for (const frame of frames) {
      expect(frame.headCy).toBeLessThan(frame.torsoCy)
      expect(frame.torsoCy + frame.torsoRy).toBeCloseTo(frame.coilTop + 3, 5)
      // 盘圈允许压到地面线以下一点（视觉上「盘在地上」），但不能出画布
      expect(frame.coilCy + 0.55 * frame.coilR).toBeLessThanOrEqual(120)
      expect(frame.headTop).toBeGreaterThan(0)
    }
  })

  it('盘圈与鳞带按阶段增加，48px 关闭鳞带', () => {
    const frames = snakes()
    expect(frames.map((frame) => frame.coils)).toEqual([1, 1, 2, 2])
    expect(frames.map((frame) => frame.bands)).toEqual([0, 1, 2, 3])
    expect(snakeParts(frames[3]!, 'normal', 48).bands).toHaveLength(0)
    expect(snakeParts(frames[3]!, 'normal', 140).bands).toHaveLength(3)
  })

  it('情绪只有头倾与盘圈收紧两个轴，舌尖只在前两档', () => {
    const frame = resolveSnakeFrame(3)
    const tilts = MOODS.map((mood) => snakeParts(frame, mood, 140).headTilt)
    const scales = MOODS.map((mood) => snakeParts(frame, mood, 140).coilScale)
    expect(new Set(tilts).size).toBe(4)
    expect(new Set(scales).size).toBe(4)
    expect(snakeParts(frame, 'happy', 140).tongue).not.toBeNull()
    expect(snakeParts(frame, 'normal', 140).tongue).not.toBeNull()
    expect(snakeParts(frame, 'down', 140).tongue).toBeNull()
    expect(snakeParts(frame, 'sad', 140).tongue).toBeNull()
    expect(snakeParts(frame, 'normal', 140).horn).not.toBeNull()
    expect(snakeParts(resolveSnakeFrame(2), 'normal', 140).horn).toBeNull()
    expect(snakePaths(frame).torso).not.toBe(snakePaths(frame).head)
  })
})

describe('装饰锚点夹取（三只角色 × 四阶段）', () => {
  const cases = [
    ...seals().map((frame) => ({ name: 'seal', frame, anchors: sealDecorAnchors(frame) })),
    ...birds().map((frame) => ({ name: 'bird', frame, anchors: birdDecorAnchors(frame) })),
    ...snakes().map((frame) => ({ name: 'snake', frame, anchors: snakeDecorAnchors(frame) })),
  ]

  it('帽檐下缘 ≤ 眼上缘、帽顶 ≥ 0、挂饰不落地', () => {
    for (const item of cases) {
      const eyeTop = item.frame.eyeY - item.frame.eyeRy
      expect(item.anchors.hatY + item.anchors.brimRy).toBeLessThanOrEqual(eyeTop + 0.01)
      expect(item.anchors.hatY - item.anchors.hatCrown).toBeGreaterThanOrEqual(0)
      expect(item.anchors.charmY).toBeLessThanOrEqual(100)
      expect(item.anchors.scarfY).toBeLessThan(100)
    }
  })

  it('C3 阶段 4 的帽身压到 14，帽顶仍在画布内', () => {
    const frame = resolveSnakeFrame(3)
    const anchors = snakeDecorAnchors(frame)
    expect(anchors.hatCrown).toBe(14)
    expect(anchors.hatY - anchors.hatCrown).toBeGreaterThanOrEqual(0)
  })
})

describe('材质不变量与过曝红线（三只角色）', () => {
  it('PET_MATERIAL 九系数齐全，回退顺序可读', () => {
    expect(Object.keys(PET_MATERIAL).sort()).toEqual(
      [
        'burrScale',
        'coreGlow',
        'fuzz',
        'glaze',
        'glints',
        'grainScale',
        'level',
        'reflection',
        'sss',
      ].sort(),
    )
    expect(PET_MATERIAL.level).toBe(2)
  })

  it('面高光 + 柔光带合计 ≤ .28，60/48px 关闭点高光', () => {
    const large = petMaterialLayers(140, 'happy')
    expect(large.topHighlight).toBeCloseTo(0.2, 5)
    expect(large.sheen).toBeCloseTo(0.06, 5)
    expect(large.topHighlight + large.sheen).toBeLessThanOrEqual(0.28)
    expect(large.glints).toBeGreaterThan(0)
    expect(petMaterialLayers(60, 'happy').glints).toBe(0)
    expect(petMaterialLayers(48, 'happy').glints).toBe(0)
    // 48px 只留 AO / SSS / 釉面 / 外绒与阴影
    expect(petMaterialLayers(48, 'happy').outerFuzz).toBeCloseTo(0.45, 5)
    expect(petMaterialLayers(48, 'happy').grain).toBeLessThan(petMaterialLayers(140, 'happy').grain)
  })

  it('三个角色四阶段 × 四心情：L≥253 <1.5%，且次亮面积不高于团子基线', () => {
    // 说明：本函数是纯几何近似（固定 4px 窗），比浏览器实测更保守；
    // 权威口径以 `scripts/material-audit.mjs` 的实渲染统计为准（<8%）。
    const frames = [
      ...seals().map((frame) => ({ role: 'seal', index: frame.index, stage: toStageLook(frame) })),
      ...birds().map((frame) => ({ role: 'bird', index: frame.index, stage: toStageLook(frame) })),
      ...snakes().map((frame) => ({ role: 'snake', index: frame.index, stage: toStageLook(frame) })),
    ]
    // 团子基线只算一次（16 组），角色 48 组：网格合成较重，给这条用例单独放宽超时
    const baselines = new Map<string, number>()
    for (const stageIndex of STAGES) {
      for (const mood of MOODS) {
        baselines.set(
          `${stageIndex}-${mood}`,
          petMaterialPixelStats(stageIndex, mood, PET_MATERIAL).whiteNearRatio,
        )
      }
    }
    for (const item of frames) {
      for (const mood of MOODS) {
        const stats = petMaterialPixelStats(item.index, mood, PET_MATERIAL, item.stage)
        expect(
          stats.brightRatio,
          `${item.role} stage ${item.index} ${mood} bright`,
        ).toBeLessThan(0.015)
        expect(stats.whiteBrightRatio).toBe(0)
        expect(
          stats.whiteNearRatio,
          `${item.role} stage ${item.index} ${mood} min-channel`,
        ).toBeLessThanOrEqual((baselines.get(`${item.index}-${mood}`) ?? 0) + 0.01)
      }
    }
  }, 30_000)
})

describe('48px 灰阶剪影两两可辨', () => {
  it('三只角色的剪影结构特征互不相同', () => {
    const seal = resolveSealFrame(0)
    const bird = resolveBirdFrame(0)
    const snake = resolveSnakeFrame(0)

    const sealParts0 = sealParts(seal, 'normal')
    const birdParts0 = birdParts(bird, 'normal', 48)
    const snakeParts0 = snakeParts(snake, 'normal', 48)

    // 海豹：横向水滴 + 两侧鳍 + 右下尾鳍
    expect(seal.rx / seal.ry).toBeGreaterThan(1.05)
    expect(sealParts0.flippers).toHaveLength(2)
    expect(sealParts0.fluke.x).toBeGreaterThan(60 + seal.rx * 0.5)

    // 豆豆雀：头身两团 + 地面腿爪 + 喙
    expect(bird.headCy).toBeLessThan(bird.bodyCy)
    expect(bird.bodyBottom - bird.neckY).toBeGreaterThan(10)
    expect(birdParts0.legs).toHaveLength(2)
    expect(birdParts0.beak).toContain('Q')

    // 盘豆蛇：纵向高瘦 + 盘圈 + 尾尖
    expect((104 - snake.headTop) / (snake.coilR * 2)).toBeGreaterThan(1.4)
    expect(snakeParts0.coilFaces.length).toBeGreaterThan(0)
    expect(snakeParts0.spiral).toContain('L')
  })
})
