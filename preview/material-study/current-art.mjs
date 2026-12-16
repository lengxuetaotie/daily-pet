/**
 * origin/main（0.6.2）A 方向「麻薯团子」宠物形象的纯 JS 移植。
 *
 * 来源（逐行对齐，只做模板展开，不重新设计）：
 *   src/ui/components/PetStageArt.vue
 *   src/ui/components/PetEye.vue
 *   src/ui/theme/petLook.ts
 *   src/ui/theme/petGrain.ts
 *   src/ui/theme/tokens.ts
 *
 * 约定：
 * - 无 Vue / 无构建工具，纯字符串拼接；
 * - v-if / v-for / computed 已展开；装饰一律不画（等价 decoration = null）；
 * - 纯动画（呼吸、眨眼、粒子、咀嚼/满足、入场）丢弃，只保留静态终态；
 *   原本靠 CSS 表达的心情姿态（位移 / 倾斜 / 缩放 / 耳角 / 尾角）改成内联 transform；
 * - 渐变、裁剪、滤镜、pattern id 全部带 idPrefix 前缀，同页多次调用不冲突。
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
      opacity: 0.32,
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
    opacity: 0.07,
    blend: 'soft-light',
    specks: { count: [16, 17, 18, 20], r: [0.5, 0.9], opacity: [0.1, 0.16], whiteRatio: 0.6 },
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
      cheekOpacity: 0.55,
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
      cheekOpacity: 0.42,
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
      cheekOpacity: 0.2,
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
      cheekOpacity: 0.08,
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
 * PetStageArt.vue / PetEye.vue 的片段渲染
 * ------------------------------------------------------------------ */

function starPath(cx, cy, size) {
  const k = size * 0.34
  return [
    `M ${cx} ${cy - size}`,
    `Q ${cx + k} ${cy - k} ${cx + size} ${cy}`,
    `Q ${cx + k} ${cy + k} ${cx} ${cy + size}`,
    `Q ${cx - k} ${cy + k} ${cx - size} ${cy}`,
    `Q ${cx - k} ${cy - k} ${cx} ${cy - size} Z`,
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
 * @param {string} idPrefix 渐变 / 裁剪 / 滤镜 / pattern id 前缀，同页多次调用必须唯一
 * @param {number} sizePx 头像盒子尺寸档位（>=88 才启用烘焙毛刺与 ambient 阴影，与原组件一致）
 */
export function renderCurrent(stageIndex, mood, idPrefix = 'pet-a', sizePx = 140) {
  const resolvedMood = PET_MOOD_ORDER.includes(mood) ? mood : 'normal'
  const stage = resolvePetStage(stageIndex)
  const moodLook = PET_MOOD_LOOKS[resolvedMood]
  const palette = PET_MOOD_PALETTES[resolvedMood]
  const face = PET_CRAFT.face[resolvedMood]

  const large = sizePx >= PET_CRAFT_LARGE_PX
  const grainOpacity = large ? PET_CRAFT.grain.opacity : PET_CRAFT.grain.opacity * 0.7
  const showFuzz = petFuzzVisible(stageIndex, sizePx)
  const fuzzPath = showFuzz ? petEdgeFuzzPath(stage) : null

  const ids = {
    bodyBase: `${idPrefix}-body-base`,
    bodyTone: `${idPrefix}-body-tone`,
    shade: `${idPrefix}-shade`,
    highlight: `${idPrefix}-hi`,
    blush: `${idPrefix}-blush`,
    rim: `${idPrefix}-rim`,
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
    `<linearGradient id="${ids.bodyBase}" x1="0.2" y1="0" x2="0.25" y2="1">`,
    `<stop offset="0" stop-color="${PET_MOOD_PALETTES.normal.bodyTop}"/>`,
    `<stop offset="0.58" stop-color="${PET_MOOD_PALETTES.normal.bodyMid}"/>`,
    `<stop offset="1" stop-color="${PET_MOOD_PALETTES.normal.bodyBottom}"/>`,
    `</linearGradient>`,
    `<linearGradient id="${ids.bodyTone}" x1="0.2" y1="0" x2="0.25" y2="1">`,
    `<stop offset="0" stop-color="${palette.bodyTop}"/>`,
    `<stop offset="0.58" stop-color="${palette.bodyMid}"/>`,
    `<stop offset="1" stop-color="${palette.bodyBottom}"/>`,
    `</linearGradient>`,
    `<radialGradient id="${ids.shade}" cx="0.5" cy="0.5" r="0.5">`,
    `<stop offset="0" stop-color="${PET_COLORS.shadow}" stop-opacity="0.55"/>`,
    `<stop offset="1" stop-color="${PET_COLORS.shadow}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<radialGradient id="${ids.highlight}" cx="0.5" cy="0.5" r="0.5">`,
    `<stop offset="0" stop-color="${PET_COLORS.highlight}" stop-opacity="0.95"/>`,
    `<stop offset="1" stop-color="${PET_COLORS.highlight}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<radialGradient id="${ids.blush}" cx="0.5" cy="0.5" r="0.5">`,
    `<stop offset="0" stop-color="${palette.blush}" stop-opacity="0.95"/>`,
    `<stop offset="1" stop-color="${palette.blush}" stop-opacity="0"/>`,
    `</radialGradient>`,
    `<linearGradient id="${ids.rim}" x1="0" y1="0" x2="1" y2="1">${rimStops}</linearGradient>`,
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

  const highlightCx = r(60 - stage.rx * 0.3)
  const highlightCy = r(stage.cy - stage.ry * 0.6)

  const body = [
    `<g class="pet-art__body">`,
    fuzzPath
      ? `<path class="pet-art__fuzz" d="${fuzzPath}" fill="${PET_COLORS.bodyBottom}" opacity="${PET_CRAFT.fuzz.displacement.opacity}"/>`
      : '',
    `<path class="pet-art__scallop" d="${scallopPath}" fill="${PET_COLORS.bodyBottom}" opacity="0.92"/>`,
    `<path class="pet-art__blob" d="${bodyPath}" fill="url(#${ids.bodyBase})"/>`,
    `<path class="pet-art__tone" d="${bodyPath}" fill="url(#${ids.bodyTone})" opacity="${palette.tone}"/>`,
    `<path class="pet-art__grain" d="${bodyPath}" fill="url(#${ids.grainPattern})" opacity="${r(grainOpacity)}" style="mix-blend-mode:soft-light"/>`,
    `<g class="pet-art__specks" clip-path="url(#${ids.bodyClip})">${speckCircles}</g>`,
    `<path class="pet-art__rim" d="${bodyPath}" fill="none" stroke="url(#${ids.rim})" stroke-width="${PET_CRAFT.fuzz.rim.width}"/>`,
    `<ellipse cx="60" cy="${r(stage.cy + stage.ry * 0.6)}" rx="${r(stage.rx * 0.82)}" ry="${r(stage.ry * 0.5)}" fill="url(#${ids.shade})"/>`,
    `<ellipse cx="${highlightCx}" cy="${highlightCy}" rx="${r(stage.rx * 0.42)}" ry="${r(stage.ry * 0.26)}" fill="url(#${ids.highlight})" transform="rotate(-18 ${highlightCx} ${highlightCy})"/>`,
    `<ellipse cx="${r(60 - stage.rx * 0.38)}" cy="104" rx="7" ry="3.8" fill="${PET_COLORS.foot}"/>`,
    `<ellipse cx="${r(60 + stage.rx * 0.38)}" cy="104" rx="7" ry="3.8" fill="${PET_COLORS.foot}"/>`,
    armEllipses,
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
