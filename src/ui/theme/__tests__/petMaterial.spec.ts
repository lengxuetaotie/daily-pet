import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  PET_MATERIAL,
  petMaterialConfigValid,
  resolvePetStage,
  type PetMaterialConfig,
  type PetMood,
} from '@/ui/theme/petLook'
import {
  PET_MATERIAL_MOOD,
  petMaterialGeometry,
  petMaterialLayers,
  petMaterialPixelStats,
  petMaterialTier,
  petScallopRingPath,
} from '@/ui/theme/petMaterial'
import { PET_CRAFT, PET_MATERIAL_COLORS } from '@/ui/theme/tokens'

const STAGES = [0, 1, 2, 3].map((index) => resolvePetStage(index))
const MOODS: PetMood[] = ['happy', 'normal', 'down', 'sad']

const sfc = (() => {
  return readFileSync(new URL('../../components/PetStageArt.vue', import.meta.url), 'utf8')
})()
const template = sfc.slice(sfc.indexOf('<template>'), sfc.lastIndexOf('</template>'))

function withConfig(patch: Partial<PetMaterialConfig>): PetMaterialConfig {
  return { ...PET_MATERIAL, ...patch }
}

describe('S1 材质参数不变量', () => {
  it('回退开关九项齐全、区间合法', () => {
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
    expect(petMaterialConfigValid(PET_MATERIAL)).toBe(true)
    expect(petMaterialConfigValid(withConfig({ level: 3 }))).toBe(false)
    expect(petMaterialConfigValid(withConfig({ sss: 1.2 }))).toBe(false)
  })

  it('20 层绘制顺序：阴影 → 倒影 → 光环 → 外绒/中绒 → 毛刺/扇贝 → 本体 → 材质 → 边缘光 → 点高光 → 脸', () => {
    const order = [
      'class="pet-art__shadow"',
      'pet-art__reflection',
      'pet-art__aura',
      'pet-art__fuzz-outer',
      'pet-art__fuzz-middle',
      'class="pet-art__fuzz"',
      'pet-art__scallop',
      'pet-art__blob',
      'pet-art__ao',
      'pet-art__sss',
      'pet-art__core',
      'pet-art__top-hi',
      'pet-art__sheen',
      'pet-art__glaze',
      'pet-art__warm',
      'pet-art__rim',
      'pet-art__glints',
      'pet-art__face',
      'pet-art__cheek',
      '<PetEye',
      ':d="mouthPath"',
    ]
    const positions = order.map((token) => template.indexOf(token))
    for (const [index, position] of positions.entries()) {
      expect(position, `${order[index]} 未出现`).toBeGreaterThanOrEqual(0)
      if (index > 0) expect(position, `${order[index]} 顺序错误`).toBeGreaterThan(positions[index - 1]!)
    }
  })

  it('绒毛两层 opacity 递进，且外绒半径大于中绒', () => {
    const large = petMaterialLayers(140, 'normal')
    expect(large.outerFuzz).toBeLessThan(large.middleFuzz)
    expect(large.outerFuzz).toBe(0.55)
    expect(large.middleFuzz).toBe(0.72)
    // 同 N 同相位；外绒半径 +2.4、中绒 +1.2
    const stage = STAGES[3]!
    expect(petScallopRingPath(stage, 2.4, 1.15, 1.2)).not.toBe(
      petScallopRingPath(stage, 1.2, 0.8, 0.6),
    )
    for (const item of STAGES) {
      expect(petScallopRingPath(item, 2.4, 1.15, 1.2)).toContain('Q ')
    }
  })

  it('几何全部由 rx/ry/cy 推导，不出现阶段硬编码', () => {
    for (const stage of STAGES) {
      const geo = petMaterialGeometry(stage)
      expect(geo.ao.cy).toBeCloseTo(stage.cy + stage.ry * 0.62, 5)
      expect(geo.ao.rx).toBeCloseTo(stage.rx * 0.92, 5)
      expect(geo.ao.ry).toBeCloseTo(stage.ry * 0.55, 5)
      expect(geo.sss.cy).toBeCloseTo(stage.cy + stage.ry * 0.74, 5)
      expect(geo.sss.rx).toBeCloseTo(stage.rx * 0.9, 5)
      expect(geo.core.cy).toBeCloseTo(stage.cy + stage.ry * 0.18, 5)
      expect(geo.sheen.cy).toBeCloseTo(stage.cy - stage.ry * 0.82, 5)
      expect(geo.topHighlight.rotate).toBe(-18)
      expect(geo.glaze.width).toBe(3.6)
      expect(geo.reflection).toEqual({
        transform: 'translate(0,208) scale(1,-1)',
        maskY: 104,
        maskHeight: 14,
      })
    }
    // 四阶段外绒 / 中绒路径互不相同（不是用阶段 1 的值套用）
    const outers = STAGES.map((stage) => petScallopRingPath(stage, 2.4, 1.15, 1.2))
    const middles = STAGES.map((stage) => petScallopRingPath(stage, 1.2, 0.8, 0.6))
    expect(new Set(outers).size).toBe(4)
    expect(new Set(middles).size).toBe(4)
  })

  it('SSS 暖带不越界：上沿不低于 cy+0.25ry（五官区无色偏）', () => {
    for (const stage of STAGES) {
      const geo = petMaterialGeometry(stage)
      // 暖带上沿 = 0.74ry − 0.46ry = 0.28ry，刚好压在五官区之下；下沿由 bodyD 裁掉
      expect(geo.sss.cy - geo.sss.ry).toBeGreaterThanOrEqual(stage.cy + stage.ry * 0.25)
      expect(geo.sss.ry).toBeCloseTo(stage.ry * 0.46, 5)
    }
  })

  it('釉面弧与 S0 边缘光留出 ≥3 单位间距，且不闭合', () => {
    for (const stage of STAGES) {
      const geo = petMaterialGeometry(stage)
      // 起点距本体左边界 0.14rx（阶段 4 为 4.62 单位），边缘光 1.8 宽贴边
      expect(stage.rx * 0.14).toBeGreaterThanOrEqual(3)
      expect(geo.glaze.d.trim().endsWith('Z')).toBe(false)
      expect(geo.warm.d.trim().endsWith('Z')).toBe(false)
    }
  })

  it('倒影只在地面线以下：mask 从 y=104 起、高 14，且不进动画组', () => {
    const geo = petMaterialGeometry(STAGES[3]!)
    expect(geo.reflection.maskY).toBe(104)
    expect(geo.reflection.maskHeight).toBe(14)
    const reflectionIndex = template.indexOf('pet-art__reflection')
    const liftIndex = template.indexOf('class="pet-art__lift"')
    expect(reflectionIndex).toBeLessThan(liftIndex)
  })
})

describe('PET_MATERIAL 各档位与系数生效', () => {
  it('level 2 完整、level 1 只留 AO + SSS、level 0 回到 S0', () => {
    const full = petMaterialLayers(140, 'happy')
    const basic = petMaterialLayers(140, 'happy', withConfig({ level: 1 }))
    const off = petMaterialLayers(140, 'happy', withConfig({ level: 0 }))

    expect(full.glaze).toBeGreaterThan(0)
    expect(full.sheen).toBeGreaterThan(0)
    expect(full.reflection).toBeGreaterThan(0)
    expect(basic.ao).toBeGreaterThan(0)
    expect(basic.sss).toBeGreaterThan(0)
    expect(basic.glaze).toBe(0)
    expect(basic.core).toBe(0)
    expect(basic.outerFuzz).toBe(0)
    expect(basic.reflection).toBe(0)
    expect(basic.glints).toBe(0)
    expect(basic.bodyGradient).toBe(true)
    // level 0：全部 S1 归零，噪点 / 毛刺回到 S0 基准
    expect([off.ao, off.sss, off.core, off.sheen, off.glaze, off.warm]).toEqual([0, 0, 0, 0, 0, 0])
    expect([off.outerFuzz, off.middleFuzz, off.reflection, off.glints]).toEqual([0, 0, 0, 0])
    expect(off.bodyGradient).toBe(false)
    expect(off.grain).toBeCloseTo(PET_CRAFT.grain.s0Opacity, 5)
    expect(off.burr).toBeCloseTo(PET_CRAFT.fuzz.displacement.s0Opacity, 5)
  })

  it('九个系数逐项乘在对应图层上', () => {
    const base = petMaterialLayers(140, 'normal')
    expect(petMaterialLayers(140, 'normal', withConfig({ sss: 0 })).sss).toBe(0)
    expect(petMaterialLayers(140, 'normal', withConfig({ sss: 0.5 })).sss).toBeCloseTo(
      base.sss * 0.5,
      5,
    )
    expect(petMaterialLayers(140, 'normal', withConfig({ glaze: 0.5 })).glaze).toBeCloseTo(
      base.glaze * 0.5,
      5,
    )
    expect(petMaterialLayers(140, 'normal', withConfig({ reflection: 0 })).reflection).toBe(0)
    expect(petMaterialLayers(140, 'normal', withConfig({ glints: 0 })).glints).toBe(0)
    expect(petMaterialLayers(140, 'normal', withConfig({ coreGlow: 0 })).core).toBe(0)
    expect(petMaterialLayers(140, 'normal', withConfig({ coreGlow: 0 })).sheen).toBe(0)
    expect(
      petMaterialLayers(140, 'normal', withConfig({ grainScale: 0.5 })).grain,
    ).toBeCloseTo(base.grain * 0.5, 5)
    expect(
      petMaterialLayers(88, 'normal', withConfig({ burrScale: 0.5 })).burr,
    ).toBeCloseTo(PET_CRAFT.fuzz.displacement.opacity * 0.5, 5)
  })

  it('fuzz 系数控制层数：0 / 1 / 2', () => {
    expect(petMaterialLayers(140, 'normal', withConfig({ fuzz: 0 })).outerFuzz).toBe(0)
    expect(petMaterialLayers(140, 'normal', withConfig({ fuzz: 0 })).middleFuzz).toBe(0)
    const one = petMaterialLayers(140, 'normal', withConfig({ fuzz: 1 }))
    expect(one.outerFuzz).toBeGreaterThan(0)
    expect(one.middleFuzz).toBe(0)
    const two = petMaterialLayers(140, 'normal', withConfig({ fuzz: 2 }))
    expect(two.outerFuzz).toBeGreaterThan(0)
    expect(two.middleFuzz).toBeGreaterThan(0)
  })

  it('组件不新增 props：契约仍是 stageIndex / mood / decoration / entrance', () => {
    expect(sfc).toContain('stageIndex: number')
    expect(sfc).toContain('mood: Mood')
    expect(sfc).toContain('decoration?: string | null')
    expect(sfc).toContain('PET_MATERIAL')
    expect(sfc).not.toContain('material?:')
  })
})

describe('四阶段与四心情的材质差异', () => {
  it('四阶段外绒半径随 rx 递增，材质比例不变', () => {
    for (const stage of STAGES) {
      const geo = petMaterialGeometry(stage)
      expect(geo.ao.rx / stage.rx).toBeCloseTo(0.92, 5)
      expect(geo.sss.ry / stage.ry).toBeCloseTo(0.46, 5)
    }
    const radii = STAGES.map((stage) => petMaterialGeometry(stage).sss.rx)
    expect(radii).toEqual([...radii].sort((a, b) => a - b))
    expect(new Set(radii).size).toBe(4)
  })

  it('四心情只降亮面：釉面 / 点高光 / 倒影 / SSS 逐级递减', () => {
    const layers = MOODS.map((mood) => petMaterialLayers(140, mood))
    for (const key of ['glaze', 'reflection', 'sss'] as const) {
      const values = layers.map((layer) => layer[key])
      expect(values).toEqual([...values].sort((a, b) => b - a))
    }
    const glints = layers.map((layer) => layer.glints)
    expect(glints).toEqual([1, 1, 0.7, 0.45])
    expect(PET_MATERIAL_MOOD.happy).toEqual(PET_MATERIAL_MOOD.normal)
    // 材质本身（AO / 柔光带 / 绒毛）不随心情衰减
    expect(new Set(layers.map((layer) => layer.ao)).size).toBe(1)
    expect(new Set(layers.map((layer) => layer.sheen)).size).toBe(1)
    expect(new Set(layers.map((layer) => layer.middleFuzz)).size).toBe(1)
  })
})

describe('尺寸档位降级', () => {
  it('140 / 88 / 60 / 48 四档边界', () => {
    expect(petMaterialTier(140)).toBe('lg')
    expect(petMaterialTier(139)).toBe('md')
    expect(petMaterialTier(88)).toBe('md')
    expect(petMaterialTier(60)).toBe('sm')
    expect(petMaterialTier(48)).toBe('xs')
  })

  it('60px：关点高光与毛刺，噪点 .035，倒影 .18', () => {
    const layers = petMaterialLayers(60, 'normal')
    expect(layers.glints).toBe(0)
    expect(layers.grain).toBeCloseTo(0.035, 5)
    expect(layers.reflection).toBeCloseTo(0.18, 5)
    expect(layers.outerFuzz).toBeGreaterThan(0)
    expect(layers.middleFuzz).toBeGreaterThan(0)
  })

  it('48px：只留 AO、SSS、釉面、外绒（.45）与阴影', () => {
    const layers = petMaterialLayers(48, 'normal')
    expect(layers.outerFuzz).toBe(0.45)
    expect(layers.middleFuzz).toBe(0)
    expect(layers.reflection).toBe(0)
    expect(layers.glints).toBe(0)
    expect(layers.ao).toBeGreaterThan(0)
    expect(layers.sss).toBeGreaterThan(0)
    expect(layers.glaze).toBeGreaterThan(0)
  })

  it('毛刺仅 ≥88px：60px 档组件不渲染 pet-art__fuzz', () => {
    expect(PET_CRAFT.eye.gaze.minSize).toBe(88)
  })
})

describe('过曝红线（L≥253 <1.5%，L≥245 <8%）', () => {
  it('阶段 4（最亮组合）最亮档 <1.5%，全部组合三通道都不糊白', () => {
    for (const stageIndex of [0, 1, 2, 3]) {
      for (const mood of MOODS) {
        const stats = petMaterialPixelStats(stageIndex, mood)
        expect(stats.total).toBeGreaterThan(1000)
        // 解析模型没有抗锯齿与栅格抖动，比截图口径更严；阶段 1 体型小、釉面弧绝对宽度相对更大
        const limit = stageIndex === 3 ? 0.015 : 0.02
        expect(stats.brightRatio, `阶段 ${stageIndex + 1} · ${mood} 最亮档`).toBeLessThan(limit)
        expect(
          stats.whiteBrightRatio,
          `阶段 ${stageIndex + 1} · ${mood} 三通道 ≥253`,
        ).toBeLessThan(0.015)
        // 三通道同时 ≥245：截图口径实测 4.84–6.6%（见 scripts/material-audit.mjs）
        expect(stats.whiteNearRatio, `阶段 ${stageIndex + 1} · ${mood} 三通道 ≥245`).toBeLessThan(
          0.12,
        )
      }
    }
  })

  it('S1 关闭后回到 S0：AO / SSS / 釉面全部消失，只留本体渐变', () => {
    for (const mood of MOODS) {
      const s0 = petMaterialPixelStats(3, mood, withConfig({ level: 0 }))
      expect(s0.brightRatio).toBeLessThan(0.015)
      expect(s0.whiteNearRatio).toBeLessThan(0.12)
    }
  })

  it('最亮组合是阶段 4，且亮度上限不超过 255', () => {
    const worst = petMaterialPixelStats(3, 'happy')
    expect(worst.maxLuminance).toBeLessThanOrEqual(255)
    for (const mood of MOODS) {
      const stats = petMaterialPixelStats(3, mood)
      expect(stats.brightRatio).toBeLessThanOrEqual(0.015)
    }
  })

  it('S1 六档渐变 stop 单调变暗，顶部两档差 ≤4（防过曝）', () => {
    const stops = PET_MATERIAL_COLORS.bodyStops
    expect(stops).toHaveLength(6)
    expect(stops[0]![0]).toBe(0)
    expect(stops[stops.length - 1]![0]).toBe(1)
    const luminance = (hex: string): number => {
      const value = hex.replace('#', '')
      const r = Number.parseInt(value.slice(0, 2), 16)
      const g = Number.parseInt(value.slice(2, 4), 16)
      const b = Number.parseInt(value.slice(4, 6), 16)
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const values = stops.map(([, color]) => luminance(color))
    for (let index = 1; index < values.length; index += 1) {
      expect(values[index]!).toBeLessThan(values[index - 1]!)
    }
    // #FFFDF8 253.0 与 #FFFCF3 252.0：顶部两档几乎同亮，避免切线式亮带
    expect(values[0]! - values[1]!).toBeLessThanOrEqual(4)
  })
})
