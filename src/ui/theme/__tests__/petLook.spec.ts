import { describe, expect, it } from 'vitest'

import {
  PET_BOTTOM,
  PET_MOUTH_HALF_WIDTH,
  PET_MOOD_LOOKS,
  petBlobPath,
  petDecorationAnchors,
  petEarAngle,
  petPoseCss,
  petTailPuffs,
  resolvePetStage,
} from '@/ui/theme/petLook'
import { PET_COLORS, PET_CRAFT, PET_MOOD_PALETTES, petAuraColor } from '@/ui/theme/tokens'

const stages = [0, 1, 2, 3].map((index) => resolvePetStage(index))

describe('A 方向四阶段几何', () => {
  it('本体体积单调增长，剪影不会读成变小', () => {
    expect(stages.map((stage) => stage.boxWidth)).toEqual([54, 58, 62, 66])
    expect(stages.map((stage) => stage.boxHeight)).toEqual([50, 58, 66, 74])
    const totalHeights = stages.map((stage) => stage.totalHeight)
    const expectedHeights = [53.5, 63.1, 81.1, 92.15]
    expectedHeights.forEach((expected, index) => {
      expect(totalHeights[index]).toBeCloseTo(expected, 2)
    })
    for (let index = 1; index < stages.length; index += 1) {
      expect(stages[index]!.boxWidth).toBeGreaterThan(stages[index - 1]!.boxWidth)
      expect(stages[index]!.boxHeight).toBeGreaterThan(stages[index - 1]!.boxHeight)
    }
  })

  it('同一只生物长大：豆点耳 → 圆角猫耳，尾巴 0 → 3 颗绒球', () => {
    expect(stages.map((stage) => stage.ear)).toEqual(['nub', 'nub', 'cat', 'cat'])
    expect(stages.map((stage) => stage.earSize)).toEqual([6, 8, 16, 19])
    expect(stages.map((stage) => stage.tailPuffs)).toEqual([0, 1, 2, 3])
    expect(stages.map((stage) => stage.arms)).toEqual([false, true, true, true])
    expect(stages.map((stage) => stage.name)).toEqual(['奶团', '糯米团', '长耳糯米', '灵猫糯米'])
  })

  it('五官比例按阶段收敛：眼距约为眼径 1.8–1.9 倍，嘴宽恒定', () => {
    for (const stage of stages) {
      const ratio = stage.eyeGap / (stage.eyeRx * 2)
      expect(ratio).toBeGreaterThan(1.75)
      expect(ratio).toBeLessThan(1.95)
      // 单眼占本体宽 21.5%–23%
      expect(stage.eyeRx / stage.rx).toBeGreaterThan(0.21)
      expect(stage.eyeRx / stage.rx).toBeLessThan(0.235)
      expect(stage.mouthY).toBeCloseTo(stage.eyeY + stage.eyeRy * 1.35, 5)
      expect(stage.cheekY).toBeCloseTo(stage.eyeY + stage.eyeRy * 1.05, 5)
    }
    expect(PET_MOUTH_HALF_WIDTH).toBe(3.6)
  })

  it('所有阶段的脚都踩在地面线，本体居中', () => {
    for (const stage of stages) {
      expect(stage.cy + stage.ry).toBe(PET_BOTTOM)
    }
  })

  it('越界阶段序号被夹取到 0..3', () => {
    expect(resolvePetStage(-3).index).toBe(0)
    expect(resolvePetStage(99).index).toBe(3)
    expect(resolvePetStage(Number.NaN).index).toBe(0)
  })
})

describe('四心情差异', () => {
  it('眼型三态：happy/normal 睁眼、down 半闭、sad 上弯闭眼', () => {
    expect(PET_MOOD_LOOKS.happy.eye).toBe('open')
    expect(PET_MOOD_LOOKS.normal.eye).toBe('open')
    expect(PET_MOOD_LOOKS.down.eye).toBe('half')
    expect(PET_MOOD_LOOKS.sad.eye).toBe('closed')
  })

  it('心情不只靠颜色：耳角、尾角、体态、腮红逐级变化', () => {
    const order = ['happy', 'normal', 'down', 'sad'] as const
    const deltas = order.map((mood) => PET_MOOD_LOOKS[mood].earDelta)
    const tails = order.map((mood) => PET_MOOD_LOOKS[mood].tailRotate)
    const blushes = order.map((mood) => PET_CRAFT.face[mood].cheekOpacity)

    expect(deltas).toEqual([-6, 0, 12, 20])
    expect(tails).toEqual([-10, 0, 12, 22])
    // 腮红按 S1 §5.2 心情表：.60 / .44 / .22 / .10
    expect(blushes).toEqual([0.6, 0.44, 0.22, 0.1])
    expect(PET_MOOD_LOOKS.down.scale).toBeLessThan(1)
    expect(PET_MOOD_LOOKS.sad.scale).toBeLessThan(PET_MOOD_LOOKS.down.scale)
    expect(PET_MOOD_LOOKS.sad.tilt).toBe(-2)
    expect(PET_MOOD_LOOKS.sad.dy).toBe(3)
  })

  it('耳角按阶段基数叠加：猫耳 ±16，豆点耳 ±8，旋转轴在耳基座', () => {
    const cat = resolvePetStage(2)
    const nub = resolvePetStage(0)

    expect(petEarAngle(cat, PET_MOOD_LOOKS.normal, 'left')).toBe(-16)
    expect(petEarAngle(cat, PET_MOOD_LOOKS.normal, 'right')).toBe(16)
    expect(petEarAngle(cat, PET_MOOD_LOOKS.happy, 'left')).toBe(-10)
    expect(petEarAngle(cat, PET_MOOD_LOOKS.sad, 'left')).toBe(-36)
    expect(petEarAngle(nub, PET_MOOD_LOOKS.normal, 'left')).toBe(-8)
    expect(petEarAngle(nub, PET_MOOD_LOOKS.sad, 'right')).toBe(28)
  })

  it('体态变换只用 transform，且以地面线为轴', () => {
    expect(petPoseCss(PET_MOOD_LOOKS.happy)).toContain('translate(0px, 0px)')
    expect(petPoseCss(PET_MOOD_LOOKS.sad)).toContain('translate(0px, 3px)')
    expect(petPoseCss(PET_MOOD_LOOKS.sad)).toContain('rotate(-2deg)')
    expect(petPoseCss(PET_MOOD_LOOKS.sad)).toContain('scale(0.96)')
  })

  it('心情降饱和只走调色板档位，不再使用 CSS filter', () => {
    expect(JSON.stringify(PET_MOOD_PALETTES)).not.toContain('grayscale')
    expect(JSON.stringify(PET_MOOD_PALETTES)).not.toContain('saturate')
    // 越蔫的档位，心情层淡入权重越高（颜色越接近低饱和档）
    expect(PET_MOOD_PALETTES.normal.tone).toBe(0)
    expect(PET_MOOD_PALETTES.down.tone).toBeGreaterThan(0.5)
    expect(PET_MOOD_PALETTES.sad.tone).toBeGreaterThan(PET_MOOD_PALETTES.down.tone)
    // 开心档比 sad 更亮更暖
    expect(PET_MOOD_PALETTES.happy.bodyBottom).not.toBe(PET_MOOD_PALETTES.sad.bodyBottom)
  })

  it('禁止惩罚性符号：配色里没有泪滴蓝，sad 也不画额外图形', () => {
    expect(Object.values(PET_COLORS)).not.toContain('#7CC7F7')
    expect(PET_MOOD_LOOKS.sad.eye).toBe('closed')
  })
})

describe('装饰锚点与尾巴', () => {
  it('围巾 / 草帽 / 挂饰锚点按新几何重测', () => {
    expect(stages.map((stage) => petDecorationAnchors(stage).scarfY)).toEqual([90, 87, 85, 83])
    expect(stages.map((stage) => petDecorationAnchors(stage).scarfHalfWidth)).toEqual([
      28, 30, 31, 33,
    ])
    expect(stages.map((stage) => petDecorationAnchors(stage).hatY)).toEqual([60, 52, 44, 36])
    expect(stages.map((stage) => petDecorationAnchors(stage).hatBrim)).toEqual([17, 18, 19, 20])
    expect(stages.map((stage) => petDecorationAnchors(stage).charmY)).toEqual([101, 98, 96, 94])
  })

  it('围巾中心始终在嘴下方，不遮嘴', () => {
    for (const stage of stages) {
      expect(petDecorationAnchors(stage).scarfY).toBeGreaterThan(stage.mouthY + 2)
    }
  })

  it('草帽檐不低过本体顶部，且不会压住整只耳朵', () => {
    for (const stage of stages) {
      const anchors = petDecorationAnchors(stage)
      expect(anchors.hatY).toBeGreaterThanOrEqual(stage.cy - stage.ry)
      expect(anchors.hatY - 5).toBeGreaterThan(stage.earBaseY - stage.earSize * 0.3)
    }
  })

  it('绒球尾巴按阶段叠圆，不用等宽描边', () => {
    expect(petTailPuffs(stages[0]!)).toEqual([])
    expect(petTailPuffs(stages[1]!).map((puff) => puff.r)).toEqual([5])
    expect(petTailPuffs(stages[2]!).map((puff) => puff.r)).toEqual([6.5, 4.6])
    expect(petTailPuffs(stages[3]!).map((puff) => puff.r)).toEqual([8, 6.8, 5.6])
  })
})

describe('路径与光晕 token', () => {
  it('本体路径是四段贝塞尔的闭合 blob，无直线段', () => {
    const path = petBlobPath(stages[0]!)
    expect(path.startsWith('M ')).toBe(true)
    expect(path.endsWith('Z')).toBe(true)
    expect(path.match(/C /g)).toHaveLength(4)
    expect(path).not.toContain('L ')
  })

  it('四阶段光晕按绿 → 蓝 → 橙 → 紫阶梯，越界回落', () => {
    expect(petAuraColor(0)).toContain('7, 193, 96')
    expect(petAuraColor(1)).toContain('25, 137, 250')
    expect(petAuraColor(2)).toContain('255, 151, 106')
    expect(petAuraColor(3)).toContain('114, 50, 221')
    expect(petAuraColor(9)).toBe(petAuraColor(3))
  })
})
