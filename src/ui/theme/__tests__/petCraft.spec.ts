import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  PET_CRAFT_LARGE_PX,
  PET_MOOD_ORDER,
  petBrowPath,
  petCheek,
  petEdgeFuzzPath,
  petEyeGeometry,
  petFaceDiff,
  petFaceDims,
  petFuzzVisible,
  petGazeLimits,
  petGrainSpecks,
  petLidPath,
  petMoodDiffGuard,
  petScallop,
  petScallopPath,
  petShadows,
  resolvePetStage,
} from '@/ui/theme/petLook'
import { PET_CRAFT } from '@/ui/theme/tokens'

const stages = [0, 1, 2, 3].map((index) => resolvePetStage(index))

function source(relative: string): string {
  return readFileSync(new URL(relative, import.meta.url), 'utf8')
}

const sfcFiles = {
  'PetStageArt.vue': source('../../components/PetStageArt.vue'),
  'PetAvatar.vue': source('../../components/PetAvatar.vue'),
  'PetEye.vue': source('../../components/PetEye.vue'),
}

describe('S0 参数不变量', () => {
  it('四档循环周期互不同频，且最小公倍数足够大', () => {
    const periods = [
      PET_CRAFT.motion.breath.period,
      PET_CRAFT.motion.blink.period,
      PET_CRAFT.motion.tailSway.period,
      PET_CRAFT.motion.earIdle.period,
    ]
    expect(periods).toEqual([3600, 4800, 2600, 5200])
    expect(new Set(periods).size).toBe(4)
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b))
    const lcm = periods.reduce((acc, value) => (acc * value) / gcd(acc, value), 1)
    expect(lcm).toBeGreaterThanOrEqual(15600)
    expect(PET_CRAFT.motion.earIdle.delay).toBe(120)
  })

  it('分层 squash 的延迟与轴心按规范落位', () => {
    const { squash } = PET_CRAFT.motion
    expect([
      squash.face.delay,
      squash.highlight.delay,
      squash.cheek.delay,
      squash.ear.delay,
    ]).toEqual([60, 50, 70, 90])
    expect(squash.tail.delay).toBe(140)
    expect(squash.shadow.delay).toBe(0)
    expect(squash.body.origin).toEqual([60, 104])
    expect(squash.body.duration).toBe(600)
    expect(PET_CRAFT.motion.chew.duration).toBe(480)
    expect(PET_CRAFT.motion.satisfied.duration).toBe(900)
  })

  it('扇贝边按阶段递增，振幅不超过 1.8', () => {
    expect(stages.map((stage) => petScallop(stage).n)).toEqual([14, 18, 22, 24])
    expect(stages.map((stage) => petScallop(stage).amp)).toEqual([1.2, 1.4, 1.6, 1.8])
    expect(stages.map((stage) => petScallop(stage).phase)).toEqual([0, 12, 24, 36])
  })

  it('烘焙毛刺只在阶段 3–4，且只用确定性路径抖动', () => {
    expect(petEdgeFuzzPath(stages[0]!)).toBeNull()
    expect(petEdgeFuzzPath(stages[1]!)).toBeNull()
    expect(petEdgeFuzzPath(stages[2]!)).toContain('Q ')
    expect(petEdgeFuzzPath(stages[3]!)).toContain('Q ')
    expect(PET_CRAFT.fuzz.displacement.seed).toEqual([0, 0, 13, 17])
    expect(PET_CRAFT.fuzz.displacement.scale).toEqual([0, 0, 2.0, 2.4])
  })

  it('60px 档关闭毛刺、环境阴影与视线跟随', () => {
    expect(PET_CRAFT_LARGE_PX).toBe(88)
    expect(petFuzzVisible(3, 60)).toBe(false)
    expect(petFuzzVisible(3, 88)).toBe(true)
    expect(petFuzzVisible(0, 140)).toBe(false)
    expect(petGazeLimits(60)).toEqual({ x: 0, y: 0 })
    expect(petGazeLimits(88)).toEqual({ x: 0.45, y: 0.34 })
    expect(petGazeLimits(140)).toEqual({
      x: PET_CRAFT.eye.gaze.maxX,
      y: PET_CRAFT.eye.gaze.maxY,
    })
    expect(petShadows(stages[3]!, 60).map((layer) => layer.layer)).toEqual(['contact', 'ring'])
    expect(petShadows(stages[3]!, 88).map((layer) => layer.layer)).toEqual([
      'contact',
      'ring',
      'ambient',
    ])
  })

  it('噪点贴图参数固定：单 turbulence、seed 5、64×64、soft-light', () => {
    expect(PET_CRAFT.grain.tile).toBe(64)
    expect(PET_CRAFT.grain.seed).toBe(5)
    expect(PET_CRAFT.grain.baseFrequency).toBe(0.8)
    expect(PET_CRAFT.grain.octaves).toBe(2)
    // S1：.07 → .05，60px 档 .035；level 0 回退到 .07
    expect(PET_CRAFT.grain.opacity).toBe(0.05)
    expect(PET_CRAFT.grain.s0Opacity).toBe(0.07)
    expect(PET_CRAFT.grain.blend).toBe('soft-light')
    expect(PET_CRAFT.grain.specks.count).toEqual([16, 17, 18, 20])
  })
})

describe('T0–T3：动画层无 filter', () => {
  it('SFC 里所有 filter 声明都必须是 none，且不出现 saturate / grayscale / blur', () => {
    for (const [name, code] of Object.entries(sfcFiles)) {
      const template = code.split('<style')[0]!
      const styles = code.split('<style')[1] ?? ''
      // 模板里不允许任何内联 filter（动画层 filter 必须为 none）
      expect(template, name).not.toMatch(/:style="[^"]*filter/i)
      expect(template.toLowerCase(), name).not.toContain('filter:')
      // 样式里出现的 filter 只允许 none
      for (const match of styles.matchAll(/filter\s*:\s*([^;}]+)/gi)) {
        expect(match[1]!.trim(), `${name} filter`).toBe('none')
      }
      expect(code.toLowerCase(), name).not.toContain('grayscale')
      expect(code.toLowerCase(), name).not.toContain('saturate')
      expect(code.toLowerCase(), name).not.toContain('brightness(')
    }
  })

  it('全文档只有噪点 pattern 一处 feTurbulence，静态 primitive ≤3', () => {
    const sfc = sfcFiles['PetStageArt.vue']
    const template = sfc.slice(sfc.indexOf('<template>'), sfc.indexOf('</template>'))
    expect(template.match(/<feTurbulence/g)).toHaveLength(1)
    // 唯一引用滤镜的地方是 pattern 内部的静态 rect
    expect(template.match(/:filter="/g)).toHaveLength(1)
    for (const primitive of [
      'feTurbulence',
      'feDisplacementMap',
      'feGaussianBlur',
      'feDropShadow',
    ]) {
      const count = template.match(new RegExp(primitive, 'g'))?.length ?? 0
      expect(count, primitive).toBeLessThanOrEqual(3)
    }
  })
})

describe('噪点与随机确定性', () => {
  it('同 stage + mood 两次生成逐字节一致', () => {
    for (const stage of stages) {
      expect(petGrainSpecks(stage, 'normal')).toEqual(petGrainSpecks(stage, 'normal'))
      expect(petScallopPath(stage)).toBe(petScallopPath(stage))
      expect(petEdgeFuzzPath(stage)).toBe(petEdgeFuzzPath(stage))
    }
  })

  it('不同阶段不会得到同一条扇贝边', () => {
    const paths = stages.map((stage) => petScallopPath(stage))
    expect(new Set(paths).size).toBe(4)
  })

  it('颗粒规避五官区，半径与透明度落在区间内', () => {
    const { faceExclusion, specks } = PET_CRAFT.grain
    for (const stage of stages) {
      const list = petGrainSpecks(stage, 'normal')
      expect(list.length).toBeGreaterThan(0)
      expect(list.length).toBeLessThanOrEqual(specks.count[stage.index]!)
      for (const speck of list) {
        const inFace =
          speck.cx > faceExclusion.x1 &&
          speck.cx < faceExclusion.x2 &&
          speck.cy > faceExclusion.y1 &&
          speck.cy < faceExclusion.y2
        expect(inFace).toBe(false)
        expect(speck.r).toBeGreaterThanOrEqual(specks.r[0])
        expect(speck.r).toBeLessThanOrEqual(specks.r[1])
        expect(speck.opacity).toBeGreaterThanOrEqual(specks.opacity[0])
        expect(speck.opacity).toBeLessThanOrEqual(specks.opacity[1])
      }
    }
  })
})

describe('眼睛升级与表情微差', () => {
  it('眼睛三层结构：虹膜比例、瞳孔、双高光、下缘月牙、limbal 环', () => {
    for (const stage of stages) {
      const eye = petEyeGeometry(stage, 'normal', 'left')
      expect(eye.ry / eye.rx).toBeGreaterThanOrEqual(1.28)
      expect(eye.ry / eye.rx).toBeLessThanOrEqual(1.33)
      expect(eye.pupil.r).toBeCloseTo(eye.rx * 0.4, 2)
      expect(eye.highlights).toHaveLength(2)
      expect(eye.limbal.startsWith('M ')).toBe(true)
      expect(eye.limbal).toContain(' A ')
      // 月牙完全落在虹膜内：半宽 ≤ 内切宽度，纵坐标不越界
      const crescent = eye.lowerCrescent
      const dy = (crescent.cy - eye.cy) / eye.ry
      const halfWidth = crescent.rx / eye.rx / Math.sqrt(1 - dy ** 2)
      expect(halfWidth).toBeLessThanOrEqual(1)
      expect(crescent.cy + crescent.ry).toBeLessThan(eye.cy + eye.ry)
    }
  })

  it('视线位移只作用于瞳孔与高光的位移量，60px 无位移', () => {
    expect(petGazeLimits(60).x).toBe(0)
    expect(petGazeLimits(60).y).toBe(0)
    expect(PET_CRAFT.eye.gaze.deadZone).toBe(1.2)
    expect(PET_CRAFT.eye.gaze.minSize).toBe(88)
  })

  it('灰度 60px 下四心情两两至少 3 个微差维度不同', () => {
    for (let i = 0; i < PET_MOOD_ORDER.length; i += 1) {
      for (let j = i + 1; j < PET_MOOD_ORDER.length; j += 1) {
        const a = PET_MOOD_ORDER[i]!
        const b = PET_MOOD_ORDER[j]!
        const diff = petFaceDiff(a, b)
        expect(diff.length, `${a} vs ${b}`).toBeGreaterThanOrEqual(3)
        expect(petFaceDims(a)).toHaveLength(8)
      }
    }
  })

  it('心情微差不靠颜色：眉/眼睑/嘴角只在对应心情出现', () => {
    expect(petBrowPath(stages[3]!, 'happy')).toBeNull()
    expect(petBrowPath(stages[3]!, 'down')).not.toBeNull()
    expect(petBrowPath(stages[3]!, 'sad')).not.toBeNull()
    expect(petLidPath(stages[3]!, 'down')).not.toBeNull()
    expect(petLidPath(stages[3]!, 'sad')).toBeNull()
    expect(petCheek(stages[3]!, 'sad', 'left').opacity).toBeLessThan(
      petCheek(stages[3]!, 'happy', 'left').opacity,
    )
    expect(petCheek(stages[3]!, 'sad', 'left').cy).toBeGreaterThan(
      petCheek(stages[3]!, 'happy', 'left').cy,
    )
  })

  it('心情微差守卫：任意两档至少 3 维不同（供组件与视觉走查共用）', () => {
    expect(petMoodDiffGuard()).toBe(true)
  })
})

describe('阴影三层与接地', () => {
  it('三层阴影按规范半径与透明度叠加，接触层贴地', () => {
    const stage = stages[3]!
    const [contact, ring, ambient] = petShadows(stage, 140)
    expect(contact!.cy).toBe(106.5)
    expect(contact!.rx).toBeCloseTo(stage.rx * PET_CRAFT.shadow.contact.rx, 5)
    expect(contact!.opacity).toBe(PET_CRAFT.shadow.contact.opacity)
    expect(ring!.opacity).toBe(PET_CRAFT.shadow.ring.opacity)
    expect(ambient!.opacity).toBe(PET_CRAFT.shadow.ambient.opacity)
    // 阴影不悬空：接触核心上沿离地面不超过 1 单位
    expect(contact!.cy - contact!.ry).toBeLessThan(104)
    expect(PET_CRAFT.shadow.breath.rxFactor).toBe(0.5)
    expect(PET_CRAFT.shadow.breath.opacityGain).toBe(0.02)
  })

  it('阴影不参与身体挤压缩放：rx 变化只有 3%', () => {
    expect(PET_CRAFT.motion.squash.shadow.rxScale).toBe(0.97)
    expect(PET_CRAFT.motion.squash.shadow.delay).toBe(0)
  })
})
