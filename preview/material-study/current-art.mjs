/**
 * origin/main（0.7.0 / 4193974）A 方向「麻薯团子」宠物形象的纯 JS 移植。
 *
 * 来源（逐行对齐，只做模板展开，不重新设计）：
 *   src/ui/components/PetStageArt.vue
 *   src/ui/components/PetEye.vue
 *   src/ui/theme/petLook.ts
 *   src/ui/theme/petMaterial.ts（0.7.0 新增：S1 材质层）
 *   src/ui/theme/petGrain.ts
 *   src/ui/theme/tokens.ts
 *
 * 约定：
 * - 无 Vue / 无构建工具，纯字符串拼接；
 * - v-if / v-for / computed 已展开；装饰一律不画（等价 decoration = null）；
 * - 纯动画（呼吸、眨眼、视线跟随、摆尾 / 耳待机、咀嚼、满足、入场）丢弃，只保留静态终态；
 *   原本靠 CSS 表达的心情姿态（位移 / 倾斜 / 缩放 / 耳角 / 尾角）改成内联 transform；
 * - PET_MATERIAL 固定为 level = 2（完整 S1），因此 level 0 的 S0 回退分支（shade / 旧噪点基准）不移植；
 * - 渐变、裁剪、滤镜、pattern、mask id 全部带 idPrefix 前缀，同页多次调用不冲突。
 */

const r = (n) => Math.round(n * 100) / 100

/* ------------------------------------------------------------------ *
 * theme/tokens.ts
 * ------------------------------------------------------------------ */

const PET_COLORS = {
  bodyTop: '#FFFDF7',
  bodyMid: '#FFF3E0',
  bodyBottom: '#F7E3C7',
  ear: '#FFF0DA',
  innerEar: '#FFC7BB',
  ink: '#4A3A33',
  blush: '#FFA99C',
  shadow: '#E3C39C',
  foot: '#F0D5B0',
  highlight: '#FFFFFF',
  star: '#FFE3A6',
}

const PET_MOOD_PALETTES = {
  happy: {
    bodyTop: '#FFFDF7',
    bodyMid: '#FFF6E7',
    bodyBottom: '#F8E6CC',
    ear: '#FFF3E0',
    innerEar: '#FFC7BB',
    blush: '#FFA99C',
    ink: '#4A3A33',
    tone: 0.35,
  },
  normal: {
    bodyTop: '#FFFDF7',
    bodyMid: '#FFF3E0',
    bodyBottom: '#F7E3C7',
    ear: '#FFF0DA',
    innerEar: '#FFC7BB',
    blush: '#FFA99C',
    ink: '#4A3A33',
    tone: 0,
  },
  down: {
    bodyTop: '#FBF7F0',
    bodyMid: '#F4EDE0',
    bodyBottom: '#E7DAC6',
    ear: '#F6EDDD',
    innerEar: '#E4B7AE',
    blush: '#D9A49B',
    ink: '#4A3A33',
    tone: 0.72,
  },
  sad: {
    bodyTop: '#F9F6F1',
    bodyMid: '#F0E9DC',
    bodyBottom: '#E0D3BF',
    ear: '#F2E9DA',
    innerEar: '#D4A9A0',
    blush: '#C79C93',
    ink: '#4A3A33',
    tone: 0.9,
  },
}

/** S1 材质层配色：身体 6 档渐变替代 S0 单段渐变，相邻 stop 明度差 4–7 */
const PET_MATERIAL_COLORS = {
  bodyStops: [
    [0, '#FFFDF8'],
    [0.22, '#FFFCF3'],
    [0.48, '#FFF4E3'],
    [0.72, '#F9E6CB'],
    [0.88, '#F0D3AE'],
    [1, '#D9B78E'],
  ],
  /** AO 用暖褐，不用灰黑：避免暗部发脏 */
  ao: '#DFBE95',
  /** 仿次表面散射暖带：色相 20°–28° 的橙 */
  sss: '#FFB98A',
  /** 右下暖色反光 */
  warmReflect: '#FFB98A',
  /** 边缘绒毛两层（外绒 / 中绒） */
  fuzz: '#FFF8EA',
}

const PET_CRAFT = {
  fuzz: {
    scallop: [
      { n: 14, amp: 1.2 },
      { n: 18, amp: 1.4 },
      { n: 22, amp: 1.6 },
      { n: 24, amp: 1.8 },
    ],
    displacement: {
      baseFrequency: 0.85,
      octaves: 2,
      seed: [0, 0, 13, 17],
      scale: [0, 0, 2.0, 2.4],
      /** S1：外绒 + 中绒已提供毛感，毛刺从 .32 降到 .22 */
      opacity: 0.22,
    },
    rim: {
      angle: 135,
      width: 1.8,
      stops: [
        [0, 0.85],
        [0.35, 0.25],
        [0.6, 0],
      ],
    },
  },
  grain: {
    tile: 64,
    baseFrequency: 0.8,
    octaves: 2,
    seed: 5,
    /** S1：整体提亮后噪点会显脏，基准 .07 → .05（60px 档 .035） */
    opacity: 0.05,
    blend: 'soft-light',
    specks: { count: [16, 17, 18, 20], r: [0.5, 0.9], opacity: [0.1, 0.13], whiteRatio: 0.6 },
    faceExclusion: { x1: 36, x2: 84, y1: 56, y2: 92 },
  },
  eye: {
    limbal: { width: 0.8, color: 'rgba(31,25,20,0.55)' },
    iris: '#4A3A33',
    irisLower: '#6B5347',
    pupil: '#2B211D',
    gaze: { maxX: 0.6, maxY: 0.45, deadZone: 1.2, minSize: 88 },
  },
  shadow: {
    color: '#2F2A24',
    contact: { rx: 0.78, ry: 4.2, opacity: 0.16 },
    ring: { rx: 0.95, ry: 6.2, opacity: 0.08 },
    ambient: { rx: 1.1, ry: 8.0, opacity: 0.05, minSize: 88 },
  },
  face: {
    happy: {
      lid: 0,
      brow: 0,
      corner: 0.8,
      mouthW: 7.2,
      cheekDy: 0,
      cheekOpacity: 0.6,
      blinkPeriod: 4800,
      mouthDy: 0,
      lowerLid: 0.3,
    },
    normal: {
      lid: 0,
      brow: 0,
      corner: 0,
      mouthW: 7.2,
      cheekDy: 0.2,
      cheekOpacity: 0.44,
      blinkPeriod: 4800,
      mouthDy: 0,
      lowerLid: 0.18,
    },
    down: {
      lid: 0.25,
      brow: 0.12,
      corner: -0.6,
      mouthW: 6.6,
      cheekDy: 0.8,
      cheekOpacity: 0.22,
      blinkPeriod: 7000,
      mouthDy: 0,
      lowerLid: 0.1,
    },
    sad: {
      lid: 0,
      brow: 0.2,
      corner: -1.4,
      mouthW: 6.2,
      cheekDy: 1.2,
      cheekOpacity: 0.1,
      blinkPeriod: 0,
      mouthDy: 0.4,
      lowerLid: 0.06,
    },
  },
}

/* ------------------------------------------------------------------ *
 * theme/petLook.ts
 * ------------------------------------------------------------------ */

const PET_CANVAS = 120
const PET_MOUTH_STROKE = 2.2

const PET_MOOD_ORDER = ['happy', 'normal', 'down', 'sad']
const MOOD_CODE = { happy: 1, normal: 2, down: 3, sad: 4 }

const PET_STAGE_SOURCE = [
  { name: '奶团', rx: 27, ry: 25, eyeRx: 5.8, eyeRy: 7.6, eyeGap: 22, ear: 'nub', earSize: 6, tailPuffs: 0, arms: false },
  { name: '糯米团', rx: 29, ry: 29, eyeRx: 6.4, eyeRy: 8.4, eyeGap: 24, ear: 'nub', earSize: 8, tailPuffs: 1, arms: true },
  { name: '长耳糯米', rx: 31, ry: 33, eyeRx: 7, eyeRy: 9.2, eyeGap: 26, ear: 'cat', earSize: 16, tailPuffs: 2, arms: true },
  { name: '灵猫糯米', rx: 33, ry: 37, eyeRx: 7.6, eyeRy: 10, eyeGap: 28, ear: 'cat', earSize: 19, tailPuffs: 3, arms: true },
]

const PET_MOOD_LOOKS = {
  happy: { eye: 'open', mouth: 'smile', earDelta: -6, tailRotate: -10, dy: 0, scale: 1, tilt: 0 },
  normal: { eye: 'open', mouth: 'line', earDelta: 0, tailRotate: 0, dy: 0, scale: 1, tilt: 0 },
  down: { eye: 'half', mouth: 'soft', earDelta: 12, tailRotate: 12, dy: 2, scale: 0.98, tilt: -1 },
  sad: { eye: 'closed', mouth: 'down', earDelta: 20, tailRotate: 22, dy: 3, scale: 0.96, tilt: -2 },
}

function clampStageIndex(stageIndex) {
  if (!Number.isFinite(stageIndex)) return 0
  return Math.min(Math.max(Math.trunc(stageIndex), 0), PET_STAGE_SOURCE.length - 1)
}

function resolvePetStage(stageIndex) {
  const index = clampStageIndex(stageIndex)
  const source = PET_STAGE_SOURCE[index]
  const cy = 104 - source.ry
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
    tailX: 60 + source.rx * 0.8,
    tailY: cy + source.ry * 0.42,
    boxWidth: source.rx * 2,
    boxHeight: source.ry * 2,
    totalHeight: 104 - (earBaseY - earHeight),
  }
}

function petEarAngle(stage, moodLook, side) {
  const base = stage.ear === 'cat' ? 16 : 8
  return side === 'left' ? -(base + moodLook.earDelta) : base + moodLook.earDelta
}

function petBlobPath(stage, top = 0.94, bottom = 1.05) {
  const { rx, ry, cy } = stage
  const cx = 60
  const ty = cy - ry
  const by = cy + ry
  return [
    `M ${r(cx - rx * 0.96)} ${r(cy + ry * 0.05)}`,
    `C ${r(cx - rx * 1.02)} ${r(cy - ry * 0.55)} ${r(cx - rx * 0.6 * top)} ${r(ty)} ${cx} ${r(ty)}`,
    `C ${r(cx + rx * 0.6 * top)} ${r(ty)} ${r(cx + rx * 1.02)} ${r(cy - ry * 0.55)} ${r(cx + rx * 0.96)} ${r(cy + ry * 0.05)}`,
    `C ${r(cx + rx * 0.98 * bottom)} ${r(cy + ry * 0.72)} ${r(cx + rx * 0.55 * bottom)} ${r(by)} ${cx} ${r(by)}`,
    `C ${r(cx - rx * 0.55 * bottom)} ${r(by)} ${r(cx - rx * 0.98 * bottom)} ${r(cy + ry * 0.72)} ${r(cx - rx * 0.96)} ${r(cy + ry * 0.05)} Z`,
  ].join(' ')
}

function petCatEarPath(cx, baseY, width, height) {
  return [
    `M ${r(cx - width / 2)} ${r(baseY)}`,
    `C ${r(cx - width * 0.56)} ${r(baseY - height * 0.52)} ${r(cx - width * 0.3)} ${r(baseY - height * 0.94)} ${r(cx)} ${r(baseY - height)}`,
    `C ${r(cx + width * 0.3)} ${r(baseY - height * 0.94)} ${r(cx + width * 0.56)} ${r(baseY - height * 0.52)} ${r(cx + width / 2)} ${r(baseY)}`,
    `Q ${r(cx)} ${r(baseY + height * 0.08)} ${r(cx - width / 2)} ${r(baseY)} Z`,
  ].join(' ')
}

function petTailPuffs(stage) {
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

function seeded(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function petCraftSeed(stageIndex, mood) {
  return clampStageIndex(stageIndex) * 1000 + MOOD_CODE[mood]
}

const SCALLOP_PHASE = [0, 12, 24, 36]

function petScallop(stage) {
  const spec = PET_CRAFT.fuzz.scallop[stage.index] ?? PET_CRAFT.fuzz.scallop[0]
  return { n: spec.n, amp: spec.amp, phase: SCALLOP_PHASE[stage.index] ?? 0 }
}

function ellipsePoint(angle, rx, ry, offset) {
  return [60 + (rx + offset) * Math.cos(angle), 0 + (ry + offset) * Math.sin(angle)]
}

function petScallopPath(stage, cy = stage.cy) {
  const { n, amp, phase } = petScallop(stage)
  const step = (Math.PI * 2) / n
  const base = (phase * Math.PI) / 180
  const rx = stage.rx * 0.99
  const ry = stage.ry * 0.99
  const point = (angle, offset) => {
    const [x, y] = ellipsePoint(angle, rx, ry, offset)
    return `${r(x)} ${r(cy + y)}`
  }
  const segments = []
  for (let index = 0; index < n; index += 1) {
    const from = base + index * step
    const mid = from + step / 2
    if (index === 0) segments.push(`M ${point(from, -amp * 0.55)}`)
    segments.push(`Q ${point(mid, amp * 0.85)} ${point(base + (index + 1) * step, -amp * 0.55)}`)
  }
  return `${segments.join(' ')} Z`
}

function petEdgeFuzzPath(stage) {
  if (stage.index < 2) return null
  const scale = PET_CRAFT.fuzz.displacement.scale[stage.index] ?? 0
  if (scale <= 0) return null
  const rng = seeded(stage.index * 1000 + (PET_CRAFT.fuzz.displacement.seed[stage.index] ?? 0))
  const n = petScallop(stage).n + 2
  const step = (Math.PI * 2) / n
  const rx = stage.rx * 0.995
  const ry = stage.ry * 0.995
  const point = (angle, offset) => {
    const [x, y] = ellipsePoint(angle, rx, ry, offset)
    return `${r(x)} ${r(stage.cy + y)}`
  }
  const segments = []
  for (let index = 0; index < n; index += 1) {
    const from = index * step
    const mid = from + step / 2
    const wobble = 0.7 + rng() * 0.6
    if (index === 0) segments.push(`M ${point(from, -scale * 0.15)}`)
    segments.push(`Q ${point(mid, scale * wobble)} ${point(from + step, -scale * 0.15)}`)
  }
  return `${segments.join(' ')} Z`
}

const PET_CRAFT_LARGE_PX = PET_CRAFT.eye.gaze.minSize

function petFuzzVisible(stageIndex, widthPx) {
  return clampStageIndex(stageIndex) >= 2 && widthPx >= PET_CRAFT_LARGE_PX
}

function petAmbientShadowVisible(widthPx) {
  return widthPx >= PET_CRAFT.shadow.ambient.minSize
}

function petGrainSpecks(stage, mood = 'normal') {
  const { specks, faceExclusion } = PET_CRAFT.grain
  const total = specks.count[stage.index] ?? specks.count[0]
  const rng = seeded(petCraftSeed(stage.index, mood))
  const topQuota = Math.round(total * 0.39)
  const cheekQuota = Math.round(total * 0.28)
  const bands = [
    [stage.cy - stage.ry * 0.78, stage.cy - stage.ry * 0.3, topQuota],
    [stage.cy - stage.ry * 0.28, stage.cy + stage.ry * 0.18, cheekQuota],
    [stage.cy - stage.ry * 0.28, stage.cy + stage.ry * 0.82, total - topQuota - cheekQuota],
  ]
  const result = []
  for (const [fromY, toY, quota] of bands) {
    let placed = 0
    let attempts = 0
    while (placed < quota && attempts < quota * 12) {
      attempts += 1
      const x = 60 + (rng() * 2 - 1) * stage.rx * 0.9
      const y = fromY + rng() * (toY - fromY)
      const edge = ((x - 60) / stage.rx) ** 2 + ((y - stage.cy) / stage.ry) ** 2
      if (edge > 0.86) continue
      if (x > faceExclusion.x1 && x < faceExclusion.x2 && y > faceExclusion.y1 && y < faceExclusion.y2)
        continue
      const radius = specks.r[0] + rng() * (specks.r[1] - specks.r[0])
      const opacity = specks.opacity[0] + rng() * (specks.opacity[1] - specks.opacity[0])
      result.push({
        cx: r(x),
        cy: r(y),
        r: r(radius),
        fill: rng() < specks.whiteRatio ? PET_COLORS.highlight : PET_COLORS.shadow,
        opacity: r(opacity),
      })
      placed += 1
    }
  }
  return result
}

function petMouthPath(stage, mood) {
  const face = PET_CRAFT.face[mood]
  const half = face.mouthW / 2
  const y = stage.mouthY + face.mouthDy
  const shape = PET_MOOD_LOOKS[mood].mouth
  const left = r(60 - half)
  const right = r(60 + half)
  if (shape === 'line') return `M ${left} ${r(y)} L ${right} ${r(y)}`
  if (shape === 'smile') {
    return `M ${left} ${r(y - face.corner)} Q 60 ${r(y + half * 0.85)} ${right} ${r(y - face.corner)}`
  }
  if (shape === 'soft') {
    return `M ${left} ${r(y - face.corner)} Q 60 ${r(y + 1)} ${right} ${r(y - face.corner)}`
  }
  return `M ${left} ${r(y - face.corner)} Q 60 ${r(y - 1.6)} ${right} ${r(y - face.corner)}`
}

function petBrowPath(stage, mood) {
  const face = PET_CRAFT.face[mood]
  if (face.brow <= 0) return null
  const eyeLeftX = 60 - stage.eyeGap / 2
  const eyeRightX = 60 + stage.eyeGap / 2
  const width = stage.eyeRx * 1.4
  const y = stage.eyeY - stage.eyeRy - 1.2
  const tilt = mood === 'sad' ? 3 : 0
  const left = [
    `M ${r(eyeLeftX - width / 2)} ${r(y + tilt)}`,
    `Q ${r(eyeLeftX)} ${r(y - 1.2)} ${r(eyeLeftX + width / 2)} ${r(y - tilt)}`,
  ].join(' ')
  const right = [
    `M ${r(eyeRightX - width / 2)} ${r(y - tilt)}`,
    `Q ${r(eyeRightX)} ${r(y - 1.2)} ${r(eyeRightX + width / 2)} ${r(y + tilt)}`,
  ].join(' ')
  return { d: `${left} ${right}`, opacity: face.brow }
}

function petLidPath(stage, mood) {
  const face = PET_CRAFT.face[mood]
  if (face.lid <= 0) return null
  const eyeLeftX = 60 - stage.eyeGap / 2
  const eyeRightX = 60 + stage.eyeGap / 2
  const y = stage.eyeY - stage.eyeRy * 0.35
  const half = stage.eyeRx * 0.95
  return {
    d: `M ${r(eyeLeftX - half)} ${r(y)} L ${r(eyeLeftX + half)} ${r(y)} M ${r(eyeRightX - half)} ${r(y)} L ${r(eyeRightX + half)} ${r(y)}`,
    opacity: face.lid,
  }
}

function petCheek(stage, mood, side) {
  const eyeX = 60 + (side === 'left' ? -stage.eyeGap / 2 : stage.eyeGap / 2)
  const face = PET_CRAFT.face[mood]
  return {
    cx: r(eyeX + (side === 'left' ? -stage.cheekOffset : stage.cheekOffset)),
    cy: r(stage.cheekY + face.cheekDy),
    rx: 8,
    ry: 4.4,
    opacity: face.cheekOpacity,
  }
}

function stressArc(cx, cy, rx, ry) {
  const at = (deg) => {
    const rad = (deg * Math.PI) / 180
    return `${r(cx + rx * Math.cos(rad))} ${r(cy - ry * Math.sin(rad))}`
  }
  const radius = r(rx - PET_CRAFT.eye.limbal.width / 2)
  return `M ${at(25)} A ${radius} ${r(ry - PET_CRAFT.eye.limbal.width / 2)} 0 0 0 ${at(155)}`
}

function petEyeGeometry(stage, mood, side) {
  const cx = 60 + (side === 'left' ? -stage.eyeGap / 2 : stage.eyeGap / 2)
  const cy = stage.eyeY
  const rx = stage.eyeRx
  const ry = stage.eyeRy
  return {
    cx: r(cx),
    cy: r(cy),
    rx,
    ry,
    pupil: {
      cx: r(cx),
      cy: r(cy + ry * 0.04),
      r: r(rx * 0.4),
    },
    highlights: [
      { cx: r(cx - rx * 0.34), cy: r(cy - ry * 0.42), r: r(rx * 0.46), opacity: 0.95 },
      { cx: r(cx + rx * 0.38), cy: r(cy + ry * 0.46), r: r(rx * 0.17), opacity: 0.65 },
    ],
    lowerCrescent: {
      cx: r(cx),
      cy: r(cy + ry * 0.5),
      rx: r(rx * 0.55),
      ry: r(ry * 0.16),
      opacity: 0.22,
    },
    lowerLid: {
      cx: r(cx),
      cy: r(cy + ry * 0.86),
      rx: r(rx * 0.92),
      ry: r(ry * 0.18),
      opacity: PET_CRAFT.face[mood].lowerLid,
    },
    limbal: stressArc(cx, cy, rx, ry),
  }
}

function petShadows(stage, widthPx) {
  const { shadow } = PET_CRAFT
  const layers = [
    {
      cx: 60,
      cy: 106.5,
      rx: stage.rx * shadow.contact.rx,
      ry: shadow.contact.ry,
      opacity: shadow.contact.opacity,
      layer: 'contact',
    },
    {
      cx: 60,
      cy: 107,
      rx: stage.rx * shadow.ring.rx,
      ry: shadow.ring.ry,
      opacity: shadow.ring.opacity,
      layer: 'ring',
    },
  ]
  if (petAmbientShadowVisible(widthPx)) {
    layers.push({
      cx: 60,
      cy: 107.5,
      rx: stage.rx * shadow.ambient.rx,
      ry: shadow.ambient.ry,
      opacity: shadow.ambient.opacity,
      layer: 'ambient',
    })
  }
  return layers.map((layer) => ({ ...layer, rx: r(layer.rx) }))
}

/* ------------------------------------------------------------------ *
 * theme/petMaterial.ts（0.7.0 新增：S1 材质层）
 * 全部静态图元 / 渐变，不新增 filter，不进动画组；几何一律由 rx / ry / cy 推导。
 * ------------------------------------------------------------------ */

/** 尺寸档位：与验收表一一对应（140 / 88 / 60 / 48） */
function petMaterialTier(widthPx) {
  if (widthPx >= 140) return 'lg'
  if (widthPx >= 88) return 'md'
  if (widthPx >= 56) return 'sm'
  return 'xs'
}

/** 心情对材质只做「亮面衰减」，不降材质本身 */
const PET_MATERIAL_MOOD = {
  happy: { glaze: 1, glints: 1, reflection: 1, sss: 1 },
  normal: { glaze: 1, glints: 1, reflection: 1, sss: 1 },
  down: { glaze: 0.85, glints: 0.7, reflection: 0.8, sss: 0.9 },
  sad: { glaze: 0.6, glints: 0.45, reflection: 0.7, sss: 0.8 },
}

/**
 * petMaterialLayers(widthPx, mood) 在 PET_MATERIAL = { level: 2, 其余系数 1 } 下的展开结果。
 * 每层 opacity = 基准 × 系数，level 0 全部归零的分支不移植。
 */
function petMaterialLayers(widthPx, mood) {
  const tier = petMaterialTier(widthPx)
  const moodFactor = PET_MATERIAL_MOOD[mood]
  const glintsAllowed = tier === 'lg' || tier === 'md'
  return {
    tier,
    ao: 1,
    sss: 0.5 * moodFactor.sss,
    core: 0.12,
    sheen: 0.06,
    topHighlight: 0.2,
    glaze: moodFactor.glaze,
    warm: 0.2 * moodFactor.glaze,
    outerFuzz: tier === 'xs' ? 0.45 : 0.55,
    middleFuzz: tier === 'xs' ? 0 : 0.72,
    reflection: tier === 'xs' ? 0 : (tier === 'sm' ? 0.18 : 0.22) * moodFactor.reflection,
    glints: glintsAllowed ? moodFactor.glints : 0,
    grain: PET_CRAFT.grain.opacity * (tier === 'sm' || tier === 'xs' ? 0.7 : 1),
    burr: PET_CRAFT.fuzz.displacement.opacity,
  }
}

/** 与本体同 N / 同相位的第二、第三层扇贝：只改半径、振幅与圆心偏移 */
function petScallopRingPath(stage, radiusOffset, ampScale, cyOffset) {
  const { n, amp, phase } = petScallop(stage)
  const step = (Math.PI * 2) / n
  const base = (phase * Math.PI) / 180
  const rx = stage.rx + radiusOffset
  const ry = stage.ry + radiusOffset
  const cy = stage.cy + cyOffset
  const point = (angle, offset) =>
    `${r(60 + (rx + offset) * Math.cos(angle))} ${r(cy + (ry + offset) * Math.sin(angle))}`
  const segments = []
  for (let index = 0; index < n; index += 1) {
    const from = base + index * step
    const mid = from + step / 2
    if (index === 0) segments.push(`M ${point(from, -amp * ampScale * 0.55)}`)
    segments.push(
      `Q ${point(mid, amp * ampScale * 0.85)} ${point(base + (index + 1) * step, -amp * ampScale * 0.55)}`,
    )
  }
  return `${segments.join(' ')} Z`
}

function petMaterialGeometry(stage) {
  const { rx, ry, cy } = stage
  const cx = 60
  const glazeStart = { x: cx - 0.86 * rx, y: cy - 0.18 * ry }
  const glazeCtrl = { x: cx - 0.66 * rx, y: cy - 0.62 * ry }
  const glazeEnd = { x: cx - 0.2 * rx, y: cy - 0.74 * ry }
  const warmStart = { x: cx + 0.62 * rx, y: cy + 0.42 * ry }
  const warmCtrl = { x: cx + 0.9 * rx, y: cy + 0.08 * ry }
  const warmEnd = { x: cx + 0.82 * rx, y: cy - 0.34 * ry }
  return {
    ao: { cx, cy: cy + 0.62 * ry, rx: 0.92 * rx, ry: 0.55 * ry },
    sss: { cx, cy: cy + 0.74 * ry, rx: 0.9 * rx, ry: 0.46 * ry },
    core: { cx, cy: cy + 0.18 * ry, rx: 0.62 * rx, ry: 0.36 * ry },
    sheen: { cx: cx - 0.05 * rx, cy: cy - 0.82 * ry, rx: 0.62 * rx, ry: 0.16 * ry },
    topHighlight: {
      cx: cx - 0.3 * rx,
      cy: cy - 0.6 * ry,
      rx: 0.46 * rx,
      ry: 0.3 * ry,
      rotate: -18,
    },
    glaze: {
      d: `M ${r(glazeStart.x)} ${r(glazeStart.y)} Q ${r(glazeCtrl.x)} ${r(glazeCtrl.y)} ${r(glazeEnd.x)} ${r(glazeEnd.y)}`,
      from: glazeStart,
      to: glazeEnd,
      width: 3.6,
    },
    warm: {
      d: `M ${r(warmStart.x)} ${r(warmStart.y)} Q ${r(warmCtrl.x)} ${r(warmCtrl.y)} ${r(warmEnd.x)} ${r(warmEnd.y)}`,
      from: warmStart,
      to: warmEnd,
    },
    // 外绒 / 中绒：与本体同 N 同相位，半径 +2.4 / +1.2，圆心分别下移 1.2 / 0.6
    outerFuzz: petScallopRingPath(stage, 2.4, 1.15, 1.2),
    middleFuzz: petScallopRingPath(stage, 1.2, 0.8, 0.6),
    reflection: { transform: 'translate(0,208) scale(1,-1)', maskY: 104, maskHeight: 14 },
    glints: [
      { d: starPath(cx - 0.55 * rx, cy - 0.5 * ry, 2.6), opacity: 0.95 },
      { d: starPath(cx + 0.45 * rx, cy - 0.3 * ry, 1.8), opacity: 0.8 },
    ],
  }
}

/* ------------------------------------------------------------------ *
 * PetStageArt.vue / PetEye.vue 的片段渲染
 * ------------------------------------------------------------------ */

/** 四角星（圆角）：与阶段 4 星饰、S1 点高光共用同一套画法 */
function starPath(cx, cy, size) {
  const k = size * 0.34
  return [
    `M ${r(cx)} ${r(cy - size)}`,
    `Q ${r(cx + k)} ${r(cy - k)} ${r(cx + size)} ${r(cy)}`,
    `Q ${r(cx + k)} ${r(cy + k)} ${r(cx)} ${r(cy + size)}`,
    `Q ${r(cx - k)} ${r(cy + k)} ${r(cx - size)} ${r(cy)}`,
    `Q ${r(cx - k)} ${r(cy - k)} ${r(cx)} ${r(cy - size)} Z`,
  ].join(' ')
}

function eyeShapeFor(mood) {
  if (mood === 'sad') return 'closed'
  if (mood === 'down') return 'half'
  return 'open'
}

/** PetEye.vue：单只眼睛 */
function renderEye(stage, mood, side, gradientId) {
  const eye = petEyeGeometry(stage, mood, side)
  const shape = eyeShapeFor(mood)
  const lowerLid = `<ellipse class="pet-eye__lower-lid" cx="${eye.lowerLid.cx}" cy="${eye.lowerLid.cy}" rx="${eye.lowerLid.rx}" ry="${eye.lowerLid.ry}" fill="${PET_COLORS.highlight}" opacity="${eye.lowerLid.opacity}"/>`

  if (shape === 'open') {
    const highlights = eye.highlights
      .map(
        (hi) =>
          `<circle class="pet-eye__hi" cx="${hi.cx}" cy="${hi.cy}" r="${hi.r}" fill="${PET_COLORS.highlight}" opacity="${hi.opacity}"/>`,
      )
      .join('')
    return [
      `<g class="pet-eye pet-eye--open">`,
      `<g class="pet-eye__lid-blink">`,
      `<ellipse cx="${eye.cx}" cy="${eye.cy}" rx="${eye.rx}" ry="${eye.ry}" fill="${PET_CRAFT.eye.iris}"/>`,
      `<ellipse cx="${eye.cx}" cy="${eye.cy}" rx="${eye.rx}" ry="${eye.ry}" fill="url(#${gradientId})"/>`,
      `<path d="${eye.limbal}" fill="none" stroke="${PET_CRAFT.eye.limbal.color}" stroke-width="${PET_CRAFT.eye.limbal.width}" stroke-linecap="round"/>`,
      `<g class="pet-eye__gaze">`,
      `<circle cx="${eye.pupil.cx}" cy="${eye.pupil.cy}" r="${eye.pupil.r}" fill="${PET_CRAFT.eye.pupil}"/>`,
      highlights,
      `<ellipse cx="${eye.lowerCrescent.cx}" cy="${eye.lowerCrescent.cy}" rx="${eye.lowerCrescent.rx}" ry="${eye.lowerCrescent.ry}" fill="${PET_COLORS.highlight}" opacity="${eye.lowerCrescent.opacity}"/>`,
      `</g>`,
      `</g>`,
      lowerLid,
      `</g>`,
    ].join('')
  }

  if (shape === 'half') {
    const halfCy = r(eye.cy + eye.ry * 0.18)
    const halfRy = r(eye.ry * 0.56)
    return [
      `<g class="pet-eye pet-eye--half">`,
      `<g class="pet-eye__lid-blink">`,
      `<ellipse cx="${eye.cx}" cy="${halfCy}" rx="${eye.rx}" ry="${halfRy}" fill="${PET_CRAFT.eye.iris}"/>`,
      `<circle cx="${r(eye.cx - eye.rx * 0.28)}" cy="${r(eye.cy + eye.ry * 0.14)}" r="${r(eye.rx * 0.3)}" fill="${PET_COLORS.highlight}" opacity="0.55"/>`,
      `</g>`,
      lowerLid,
      `</g>`,
    ].join('')
  }

  const half = eye.rx * 1.15
  const closed = `M ${r(eye.cx - half)} ${r(eye.cy + 0.6)} Q ${r(eye.cx)} ${r(eye.cy - eye.ry * 0.4)} ${r(eye.cx + half)} ${r(eye.cy + 0.6)}`
  return `<g class="pet-eye pet-eye--closed"><path d="${closed}" fill="none" stroke="${PET_COLORS.ink}" stroke-width="2.4" stroke-linecap="round"/></g>`
}

/**
 * 渲染一只麻薯团子，返回完整 <svg> 字符串。
 *
 * @param {number} stageIndex 0..3
 * @param {'happy'|'normal'|'down'|'sad'} mood
 * @param {string} idPrefix 渐变 / 裁剪 / 滤镜 / pattern / mask id 前缀，同页多次调用必须唯一
 * @param {number} sizePx 头像盒子尺寸档位（lg 140 / md 88 / sm 60 / xs 48，与原组件档位一致）
 */
export function renderCurrent(stageIndex, mood, idPrefix = 'pet-a', sizePx = 140) {
  const resolvedMood = PET_MOOD_ORDER.includes(mood) ? mood : 'normal'
  const stage = resolvePetStage(stageIndex)
  const moodLook = PET_MOOD_LOOKS[resolvedMood]
  const palette = PET_MOOD_PALETTES[resolvedMood]
  const face = PET_CRAFT.face[resolvedMood]

  const material = petMaterialLayers(sizePx, resolvedMood)
  const materialGeo = petMaterialGeometry(stage)
  const showFuzz = petFuzzVisible(stageIndex, sizePx)
  const fuzzPath = showFuzz ? petEdgeFuzzPath(stage) : null

  const ids = {
    bodyBase: `${idPrefix}-body-base`,
    bodyTone: `${idPrefix}-body-tone`,
    highlight: `${idPrefix}-hi`,
    blush: `${idPrefix}-blush`,
    rim: `${idPrefix}-rim`,
    ao: `${idPrefix}-ao`,
    sss: `${idPrefix}-sss`,
    core: `${idPrefix}-core`,
    glaze: `${idPrefix}-glaze`,
    reflFade: `${idPrefix}-refl-fade`,
    reflMask: `${idPrefix}-refl-mask`,
    bodyClip: `${idPrefix}-clip`,
    grainFilter: `${idPrefix}-grain-filter`,
    grainPattern: `${idPrefix}-grain-pattern`,
    eyeLeft: `${idPrefix}-eye-left-lower`,
    eyeRight: `${idPrefix}-eye-right-lower`,
  }

  const bodyPath = petBlobPath(stage)
  const scallopPath = petScallopPath(stage)
  const tailPuffs = petTailPuffs(stage)
  const shadows = petShadows(stage, sizePx)
  const specks = petGrainSpecks(stage, resolvedMood)
  const brow = petBrowPath(stage, resolvedMood)
  const lid = petLidPath(stage, resolvedMood)
  const mouthPath = petMouthPath(stage, resolvedMood)
  const leftCheek = petCheek(stage, resolvedMood, 'left')
  const rightCheek = petCheek(stage, resolvedMood, 'right')

  const leftEarX = 60 - stage.earX
  const rightEarX = 60 + stage.earX
  const leftEarAngle = petEarAngle(stage, moodLook, 'left')
  const rightEarAngle = petEarAngle(stage, moodLook, 'right')
  const leftArmX = 60 - stage.rx + 1.5
  const rightArmX = 60 + stage.rx - 1.5
  const armY = stage.cy + stage.ry * 0.3
  const catEarHeight = stage.earSize * 1.15

  /* ---------------- defs ---------------- */
  const rimStops = PET_CRAFT.fuzz.rim.stops
    .map(([offset, opacity]) => `<stop offset="${offset}" stop-color="${PET_COLORS.highlight}" stop-opacity="${opacity}"/>`)
    .join('')

  const eyeDefs =
    eyeShapeFor(resolvedMood) === 'open'
      ? [ids.eyeLeft, ids.eyeRight]
          .map(
            (id) =>
              `<linearGradient id="${id}" x1="0" y1="0.45" x2="0" y2="1"><stop offset="0" stop-color="${PET_CRAFT.eye.irisLower}" stop-opacity="0"/><stop offset="1" stop-color="${PET_CRAFT.eye.irisLower}" stop-opacity="0.9"/></linearGradient>`,
          )
          .join('')
      : ''

  const defs = [
    `<defs>`,
    `<linearGradient id="${ids.bodyBase}" x1="0.18" y1="0" x2="0.26" y2="1">`,
    PET_MATERIAL_COLORS.bodyStops.map(
      ([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`,
    ).join(''),
    `</linearGradient>`,
    `<linearGradient id="${ids.bodyTone}" x1="0.2" y1="0" x2="0.25" y2="1">`,
    `<stop offset="0" stop-color="${palette.bodyTop}"/>`,
    `<stop offset="0.58" stop-color="${palette.bodyMid}"/>`,
    `<stop offset="1" stop-color="${palette.bodyBottom}"/>`,
    `</linearGradient>`,
    `<radialGradient id="${ids.highlight}" cx="0.5" cy="0.5" r="0.5">`,
    `<stop offset="0" stop-color="${PET_COLORS.highlight}" stop-opacity="0.95"/>`,
    `<stop offset="1" stop-color="${PET_COLORS.highlight}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<radialGradient id="${ids.blush}" cx="0.5" cy="0.5" r="0.5">`,
    `<stop offset="0" stop-color="${palette.blush}" stop-opacity="0.95"/>`,
    `<stop offset="1" stop-color="${palette.blush}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<linearGradient id="${ids.rim}" x1="0" y1="0" x2="1" y2="1">${rimStops}</linearGradient>`,
    `<radialGradient id="${ids.ao}" cx="0.5" cy="0.42" r="0.58">`,
    `<stop offset="0" stop-color="${PET_MATERIAL_COLORS.ao}" stop-opacity="0.5"/>`,
    `<stop offset="0.62" stop-color="${PET_MATERIAL_COLORS.ao}" stop-opacity="0.16"/>`,
    `<stop offset="1" stop-color="${PET_MATERIAL_COLORS.ao}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<radialGradient id="${ids.sss}" cx="0.5" cy="0.5" r="0.5">`,
    `<stop offset="0" stop-color="${PET_MATERIAL_COLORS.sss}" stop-opacity="0.55"/>`,
    `<stop offset="1" stop-color="${PET_MATERIAL_COLORS.sss}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<radialGradient id="${ids.core}" cx="0.5" cy="0.5" r="0.5">`,
    `<stop offset="0" stop-color="#FFFFFF" stop-opacity="0.9"/>`,
    `<stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<linearGradient id="${ids.glaze}" gradientUnits="userSpaceOnUse" x1="${materialGeo.glaze.from.x}" y1="${materialGeo.glaze.from.y}" x2="${materialGeo.glaze.to.x}" y2="${materialGeo.glaze.to.y}">`,
    `<stop offset="0" stop-color="#FFFFFF" stop-opacity="0.72"/>`,
    `<stop offset="0.55" stop-color="#FFFFFF" stop-opacity="0.18"/>`,
    `<stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>`,
    `</linearGradient>`,
    `<linearGradient id="${ids.reflFade}" x1="0" y1="0" x2="0" y2="1">`,
    `<stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55"/>`,
    `<stop offset="0.45" stop-color="#FFFFFF" stop-opacity="0.12"/>`,
    `<stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>`,
    `</linearGradient>`,
    `<mask id="${ids.reflMask}" maskUnits="userSpaceOnUse" x="0" y="${materialGeo.reflection.maskY}" width="120" height="${materialGeo.reflection.maskHeight}">`,
    `<rect x="0" y="${materialGeo.reflection.maskY}" width="120" height="${materialGeo.reflection.maskHeight}" fill="url(#${ids.reflFade})"/>`,
    `</mask>`,
    `<clipPath id="${ids.bodyClip}"><path d="${bodyPath}"/></clipPath>`,
    eyeDefs,
    `<filter id="${ids.grainFilter}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">`,
    `<feTurbulence type="fractalNoise" baseFrequency="${PET_CRAFT.grain.baseFrequency}" numOctaves="${PET_CRAFT.grain.octaves}" seed="${PET_CRAFT.grain.seed}" stitchTiles="stitch"/>`,
    `</filter>`,
    `<pattern id="${ids.grainPattern}" width="${PET_CRAFT.grain.tile}" height="${PET_CRAFT.grain.tile}" patternUnits="userSpaceOnUse">`,
    `<rect width="${PET_CRAFT.grain.tile}" height="${PET_CRAFT.grain.tile}" filter="url(#${ids.grainFilter})"/>`,
    `</pattern>`,
    `</defs>`,
  ].join('')

  /* ---------------- 接地阴影 ---------------- */
  const shadowGroup = `<g class="pet-art__shadow">${shadows
    .map(
      (shadow) =>
        `<ellipse class="pet-art__shadow-${shadow.layer}" cx="${shadow.cx}" cy="${shadow.cy}" rx="${shadow.rx}" ry="${shadow.ry}" fill="${PET_CRAFT.shadow.color}" opacity="${shadow.opacity}"/>`,
    )
    .join('')}</g>`

  /* ---------------- S1 地面倒影：镜像 bodyD + mask 渐隐，只随地面线固定 ---------------- */
  const reflection =
    material.reflection > 0
      ? [
          `<g class="pet-art__reflection" mask="url(#${ids.reflMask})" opacity="${r(material.reflection)}">`,
          `<g transform="${materialGeo.reflection.transform}">`,
          `<path d="${bodyPath}" fill="url(#${ids.bodyBase})"/>`,
          `</g>`,
          `</g>`,
        ].join('')
      : ''

  /* ---------------- 阶段 4 星屑 ---------------- */
  let aura = ''
  if (stage.index === 3) {
    const stars = [
      { cx: 38, cy: stage.cy - 26, r: 4.2, fill: PET_COLORS.highlight, opacity: 0.95 },
      { cx: 82, cy: stage.cy - 20, r: 3.4, fill: PET_COLORS.highlight, opacity: 0.85 },
      { cx: 60, cy: stage.cy - 36, r: 3, fill: PET_COLORS.star, opacity: 0.9 },
    ]
      .map((item) => ({ ...item, d: starPath(item.cx, item.cy, item.r) }))
      .map((star) => `<path d="${star.d}" fill="${star.fill}" opacity="${star.opacity}"/>`)
      .join('')
    aura = [
      `<g class="pet-art__aura">`,
      `<circle cx="60" cy="${r(stage.cy)}" r="${r(stage.rx + 15)}" fill="url(#${ids.highlight})" opacity="0.5"/>`,
      stars,
      `</g>`,
    ].join('')
  }

  /* ---------------- 尾巴 ---------------- */
  const tail =
    tailPuffs.length > 0
      ? [
          `<g class="pet-art__tail" transform="rotate(${moodLook.tailRotate} ${r(stage.tailX)} ${r(stage.tailY)})">`,
          tailPuffs
            .map((puff) => `<circle cx="${r(puff.cx)}" cy="${r(puff.cy)}" r="${puff.r}" fill="${PET_COLORS.ear}"/>`)
            .join(''),
          `</g>`,
        ].join('')
      : ''

  /* ---------------- 耳朵 ---------------- */
  const renderEar = (side, earX, angle) => {
    const inner = stage.ear === 'nub'
      ? `<ellipse cx="${r(earX)}" cy="${r(stage.earBaseY)}" rx="${r(stage.earSize * 0.55)}" ry="${stage.earSize}" fill="${PET_COLORS.ear}"/>`
      : [
          `<path d="${petCatEarPath(earX, stage.earBaseY, stage.earSize, catEarHeight)}" fill="${PET_COLORS.ear}"/>`,
          `<path d="${petCatEarPath(earX, stage.earBaseY - 2, stage.earSize * 0.5, catEarHeight * 0.6)}" fill="${PET_COLORS.innerEar}" opacity="0.9"/>`,
        ].join('')
    return `<g transform="rotate(${angle} ${r(earX)} ${r(stage.earBaseY)})" data-side="${side}">${inner}</g>`
  }
  const ears = `<g class="pet-art__ears">${renderEar('left', leftEarX, leftEarAngle)}${renderEar('right', rightEarX, rightEarAngle)}</g>`

  /* ---------------- 身体 ---------------- */
  const speckCircles = specks
    .map(
      (speck) =>
        `<circle cx="${speck.cx}" cy="${speck.cy}" r="${speck.r}" fill="${speck.fill}" opacity="${speck.opacity}"/>`,
    )
    .join('')

  const armEllipses = stage.arms
    ? `<ellipse cx="${r(leftArmX)}" cy="${r(armY)}" rx="4.6" ry="8" fill="${PET_COLORS.ear}" transform="rotate(-16 ${r(leftArmX)} ${r(armY)})"/>` +
      `<ellipse cx="${r(rightArmX)}" cy="${r(armY)}" rx="4.6" ry="8" fill="${PET_COLORS.ear}" transform="rotate(16 ${r(rightArmX)} ${r(armY)})"/>`
    : ''

  // 9–15 材质层：全部裁在 bodyD 内，不得溢出轮廓；顺序固定
  const materialLayers = [
    material.ao > 0
      ? `<ellipse class="pet-art__ao" cx="${r(materialGeo.ao.cx)}" cy="${r(materialGeo.ao.cy)}" rx="${r(materialGeo.ao.rx)}" ry="${r(materialGeo.ao.ry)}" fill="url(#${ids.ao})" opacity="${material.ao}"/>`
      : '',
    material.sss > 0
      ? `<ellipse class="pet-art__sss" cx="${r(materialGeo.sss.cx)}" cy="${r(materialGeo.sss.cy)}" rx="${r(materialGeo.sss.rx)}" ry="${r(materialGeo.sss.ry)}" fill="url(#${ids.sss})" opacity="${r(material.sss)}"/>`
      : '',
    material.core > 0
      ? `<ellipse class="pet-art__core" cx="${r(materialGeo.core.cx)}" cy="${r(materialGeo.core.cy)}" rx="${r(materialGeo.core.rx)}" ry="${r(materialGeo.core.ry)}" fill="url(#${ids.core})" opacity="${material.core}"/>`
      : '',
    // 12 顶部面高光（S0）：0.46rx × 0.30ry，绕中心 −18°
    material.topHighlight > 0
      ? `<ellipse class="pet-art__top-hi" cx="${r(materialGeo.topHighlight.cx)}" cy="${r(materialGeo.topHighlight.cy)}" rx="${r(materialGeo.topHighlight.rx)}" ry="${r(materialGeo.topHighlight.ry)}" fill="url(#${ids.highlight})" opacity="${material.topHighlight}" transform="rotate(${materialGeo.topHighlight.rotate} ${r(materialGeo.topHighlight.cx)} ${r(materialGeo.topHighlight.cy)})"/>`
      : '',
    // 13 顶部柔光带：上缘被 bodyD 裁成帽檐
    material.sheen > 0
      ? `<ellipse class="pet-art__sheen" cx="${r(materialGeo.sheen.cx)}" cy="${r(materialGeo.sheen.cy)}" rx="${r(materialGeo.sheen.rx)}" ry="${r(materialGeo.sheen.ry)}" fill="${PET_COLORS.highlight}" opacity="${material.sheen}"/>`
      : '',
    // 14 釉面弧（线高光）：管「面」，与边缘光（管「边」）相距 ≥3 单位
    material.glaze > 0
      ? `<path class="pet-art__glaze" d="${materialGeo.glaze.d}" fill="none" stroke="url(#${ids.glaze})" stroke-width="${materialGeo.glaze.width}" stroke-linecap="round" opacity="${r(material.glaze)}"/>`
      : '',
    // 15 暖色反光：只画右下次亮面，不闭合
    material.warm > 0
      ? `<path class="pet-art__warm" d="${materialGeo.warm.d}" fill="none" stroke="${PET_MATERIAL_COLORS.warmReflect}" stroke-width="1.2" stroke-linecap="round" opacity="${r(material.warm)}"/>`
      : '',
  ].join('')

  // 17 点高光：仅 ≥88px，身体之后、脸之前
  const glints =
    material.glints > 0
      ? [
          `<g class="pet-art__glints">`,
          materialGeo.glints
            .map(
              (glint) =>
                `<path d="${glint.d}" fill="${PET_COLORS.highlight}" opacity="${r(glint.opacity * material.glints)}"/>`,
            )
            .join(''),
          `</g>`,
        ].join('')
      : ''

  const body = [
    `<g class="pet-art__body">`,
    // 4/5 外绒 + 中绒：与本体同 N 同相位，必须在身体之前
    material.outerFuzz > 0
      ? `<path class="pet-art__fuzz-outer" d="${materialGeo.outerFuzz}" fill="${PET_MATERIAL_COLORS.fuzz}" opacity="${material.outerFuzz}"/>`
      : '',
    material.middleFuzz > 0
      ? `<path class="pet-art__fuzz-middle" d="${materialGeo.middleFuzz}" fill="${PET_MATERIAL_COLORS.fuzz}" opacity="${material.middleFuzz}"/>`
      : '',
    // 烘焙毛刺：仅阶段 3–4、仅 ≥88px
    fuzzPath ? `<path class="pet-art__fuzz" d="${fuzzPath}" fill="${PET_COLORS.bodyBottom}" opacity="${material.burr}"/>` : '',
    `<path class="pet-art__scallop" d="${scallopPath}" fill="${PET_COLORS.bodyBottom}" opacity="0.92"/>`,
    `<path class="pet-art__blob" d="${bodyPath}" fill="url(#${ids.bodyBase})"/>`,
    `<path class="pet-art__tone" d="${bodyPath}" fill="url(#${ids.bodyTone})" opacity="${palette.tone}"/>`,
    `<path class="pet-art__grain" d="${bodyPath}" fill="url(#${ids.grainPattern})" opacity="${r(material.grain)}" style="mix-blend-mode:soft-light"/>`,
    `<g class="pet-art__specks" clip-path="url(#${ids.bodyClip})">${speckCircles}</g>`,
    `<g class="pet-art__material" clip-path="url(#${ids.bodyClip})">${materialLayers}</g>`,
    `<path class="pet-art__rim" d="${bodyPath}" fill="none" stroke="url(#${ids.rim})" stroke-width="${PET_CRAFT.fuzz.rim.width}"/>`,
    `<ellipse cx="${r(60 - stage.rx * 0.38)}" cy="104" rx="7" ry="3.8" fill="${PET_COLORS.foot}"/>`,
    `<ellipse cx="${r(60 + stage.rx * 0.38)}" cy="104" rx="7" ry="3.8" fill="${PET_COLORS.foot}"/>`,
    armEllipses,
    glints,
    `</g>`,
  ].join('')

  /* ---------------- 脸 ---------------- */
  const cheekEllipses = [leftCheek, rightCheek]
    .map(
      (cheek) =>
        `<ellipse class="pet-art__cheek" cx="${cheek.cx}" cy="${cheek.cy}" rx="${cheek.rx}" ry="${cheek.ry}" fill="url(#${ids.blush})" opacity="${cheek.opacity}"/>`,
    )
    .join('')

  const faceGroup = [
    `<g class="pet-art__face">`,
    cheekEllipses,
    renderEye(stage, resolvedMood, 'left', ids.eyeLeft),
    renderEye(stage, resolvedMood, 'right', ids.eyeRight),
    lid
      ? `<path d="${lid.d}" fill="none" stroke="${PET_COLORS.ink}" stroke-width="0.9" stroke-linecap="round" opacity="${lid.opacity}"/>`
      : '',
    brow
      ? `<path d="${brow.d}" fill="none" stroke="${PET_COLORS.ink}" stroke-width="1.6" stroke-linecap="round" opacity="${brow.opacity}"/>`
      : '',
    `<path d="${mouthPath}" fill="none" stroke="${PET_COLORS.ink}" stroke-width="${PET_MOUTH_STROKE}" stroke-linecap="round"/>`,
    `</g>`,
  ].join('')

  /* ---------------- 心情姿态（原 CSS transform → 内联） ---------------- */
  // petPoseCss: translate(0, dy) rotate(tilt) scale(sc)，轴心 = 地面线中点 (60, 104)
  const poseTransform = `translate(60 ${r(104 + moodLook.dy)}) rotate(${moodLook.tilt}) scale(${moodLook.scale}) translate(-60 -104)`

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" class="pet-art pet-art--mood-${resolvedMood}" viewBox="0 0 ${PET_CANVAS} ${PET_CANVAS}" role="presentation" aria-hidden="true">`,
    defs,
    shadowGroup,
    reflection,
    `<g class="pet-art__lift">`,
    `<g class="pet-art__pose" transform="${poseTransform}">`,
    aura,
    tail,
    ears,
    body,
    faceGroup,
    `</g>`,
    `</g>`,
    `</svg>`,
  ].join('')
}

export const MOODS = PET_MOOD_ORDER
export const STAGE_COUNT = PET_STAGE_SOURCE.length

export default renderCurrent
