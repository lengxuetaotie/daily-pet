/**
 * S1 材质层（docs/视觉规范.md §11，参数来源 S1-纯SVG材质规格.md）。
 *
 * 职责：把规格里的「按 rx/ry/cy 公式推导」固化成纯函数，组件只负责把结果画成 SVG。
 * 约束：全部静态图元与渐变，不新增 filter / feTurbulence / 位图；任何 S1 层都不进动画组。
 * 四阶段不单独调参，只有外绒半径、毛刺与阶段 4 光环随阶段变化。
 */

import type { Mood } from '@/domain/types'
import {
  PET_CENTER_X,
  PET_MATERIAL,
  petScallop,
  resolvePetStage,
  type PetMaterialConfig,
  type PetMood,
  type PetStageLook,
} from '@/ui/theme/petLook'
import { PET_CRAFT, PET_MATERIAL_COLORS, PET_MOOD_PALETTES } from '@/ui/theme/tokens'

export type PetMaterialTier = 'xs' | 'sm' | 'md' | 'lg'

/** 尺寸档位：与验收表一一对应（140 / 88 / 60 / 48） */
export function petMaterialTier(widthPx: number): PetMaterialTier {
  if (widthPx >= 140) return 'lg'
  if (widthPx >= 88) return 'md'
  if (widthPx >= 56) return 'sm'
  return 'xs'
}

/** 心情对材质只做「亮面衰减」，不降材质本身（规格 §5.2） */
export const PET_MATERIAL_MOOD: Record<
  Mood,
  { glaze: number; glints: number; reflection: number; sss: number }
> = {
  happy: { glaze: 1, glints: 1, reflection: 1, sss: 1 },
  normal: { glaze: 1, glints: 1, reflection: 1, sss: 1 },
  down: { glaze: 0.85, glints: 0.7, reflection: 0.8, sss: 0.9 },
  sad: { glaze: 0.6, glints: 0.45, reflection: 0.7, sss: 0.8 },
}

export interface PetMaterialLayers {
  tier: PetMaterialTier
  /** 1 = 用 S1 六档渐变；0 = 回退 S0 单段渐变 */
  bodyGradient: boolean
  ao: number
  sss: number
  core: number
  sheen: number
  topHighlight: number
  glaze: number
  warm: number
  outerFuzz: number
  middleFuzz: number
  reflection: number
  glints: number
  grain: number
  burr: number
}

/**
 * 把九个系数 + 尺寸档 + 心情折算成每层的实际 opacity。
 * 所有 S1 层都以「基准 opacity × 系数」表达；level 0 时全部归零并回到 S0 基准。
 */
export function petMaterialLayers(
  widthPx: number,
  mood: PetMood,
  cfg: PetMaterialConfig = PET_MATERIAL,
): PetMaterialLayers {
  const tier = petMaterialTier(widthPx)
  const moodFactor = PET_MATERIAL_MOOD[mood]
  const full = cfg.level >= 2
  const core = cfg.level >= 1
  const glintsAllowed = tier === 'lg' || tier === 'md'
  return {
    tier,
    bodyGradient: core,
    ao: core ? 1 : 0,
    sss: core ? 0.5 * cfg.sss * moodFactor.sss : 0,
    core: full ? 0.12 * cfg.coreGlow : 0,
    sheen: full ? 0.06 * cfg.coreGlow : 0,
    topHighlight: full ? 0.2 : 0,
    glaze: full ? cfg.glaze * moodFactor.glaze : 0,
    warm: full ? 0.2 * cfg.glaze * moodFactor.glaze : 0,
    outerFuzz: full && cfg.fuzz >= 1 ? (tier === 'xs' ? 0.45 : 0.55) : 0,
    middleFuzz: full && cfg.fuzz >= 2 && tier !== 'xs' ? 0.72 : 0,
    reflection:
      full && cfg.reflection > 0 && tier !== 'xs'
        ? (tier === 'sm' ? 0.18 : 0.22) * moodFactor.reflection * cfg.reflection
        : 0,
    glints: full && cfg.glints > 0 && glintsAllowed ? moodFactor.glints : 0,
    grain:
      (cfg.level === 0 ? PET_CRAFT.grain.s0Opacity : PET_CRAFT.grain.opacity) *
      cfg.grainScale *
      (tier === 'sm' || tier === 'xs' ? 0.7 : 1),
    burr:
      (cfg.level === 0
        ? PET_CRAFT.fuzz.displacement.s0Opacity
        : PET_CRAFT.fuzz.displacement.opacity) * cfg.burrScale,
  }
}

/* ------------------------------------------------------------------ *
 * 几何：全部由 rx / ry / cy 推导，不写死阶段坐标
 * ------------------------------------------------------------------ */

export interface PetMaterialEllipse {
  cx: number
  cy: number
  rx: number
  ry: number
}

export interface PetMaterialCurve {
  d: string
  /** userSpaceOnUse 渐变起止点，保证线高光沿路径方向衰减 */
  from: { x: number; y: number }
  to: { x: number; y: number }
}

export interface PetMaterialGeometry {
  ao: PetMaterialEllipse
  sss: PetMaterialEllipse
  core: PetMaterialEllipse
  sheen: PetMaterialEllipse
  /** S0 顶部面高光：0.46rx × 0.30ry，绕中心 −18° */
  topHighlight: PetMaterialEllipse & { rotate: number }
  glaze: PetMaterialCurve & { width: number }
  warm: PetMaterialCurve
  outerFuzz: string
  middleFuzz: string
  reflection: { transform: string; maskY: number; maskHeight: number }
  glints: { d: string; opacity: number }[]
}

function fx(value: number): number {
  return Math.round(value * 100) / 100
}

/** 与本体同 N / 同相位的第二、第三层扇贝：只改半径、振幅与圆心偏移 */
export function petScallopRingPath(
  stage: PetStageLook,
  radiusOffset: number,
  ampScale: number,
  cyOffset: number,
): string {
  const { n, amp, phase } = petScallop(stage)
  const step = (Math.PI * 2) / n
  const base = (phase * Math.PI) / 180
  const rx = stage.rx + radiusOffset
  const ry = stage.ry + radiusOffset
  const cy = stage.cy + cyOffset
  const point = (angle: number, offset: number): string =>
    `${fx(PET_CENTER_X + (rx + offset) * Math.cos(angle))} ${fx(cy + (ry + offset) * Math.sin(angle))}`
  const segments: string[] = []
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

/** 四角星（圆角）：与阶段 4 星饰共用同一套画法 */
export function petStarPath(cx: number, cy: number, size: number): string {
  const k = size * 0.34
  return [
    `M ${fx(cx)} ${fx(cy - size)}`,
    `Q ${fx(cx + k)} ${fx(cy - k)} ${fx(cx + size)} ${fx(cy)}`,
    `Q ${fx(cx + k)} ${fx(cy + k)} ${fx(cx)} ${fx(cy + size)}`,
    `Q ${fx(cx - k)} ${fx(cy + k)} ${fx(cx - size)} ${fx(cy)}`,
    `Q ${fx(cx - k)} ${fx(cy - k)} ${fx(cx)} ${fx(cy - size)} Z`,
  ].join(' ')
}

/**
 * S1 的线高光 / 点高光尺寸是按 33 单位的本体调的。
 * 小一号的角色（C1 阶段 1 只有 24）要按 rx 等比收敛，否则同样的绝对宽度会占更大面积、
 * 把过曝红线顶穿；这是「相对面积不变」的最小修正，不新增参数。
 */
export function petMaterialScale(frame: { rx: number }): number {
  return Math.min(1, Math.max(0.7, frame.rx / 33))
}

export function petMaterialGeometry(stage: PetStageLook, scale = 1): PetMaterialGeometry {
  const { rx, ry, cy } = stage
  const cx = PET_CENTER_X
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
      d: `M ${fx(glazeStart.x)} ${fx(glazeStart.y)} Q ${fx(glazeCtrl.x)} ${fx(glazeCtrl.y)} ${fx(glazeEnd.x)} ${fx(glazeEnd.y)}`,
      from: glazeStart,
      to: glazeEnd,
      width: 3.6 * scale,
    },
    warm: {
      d: `M ${fx(warmStart.x)} ${fx(warmStart.y)} Q ${fx(warmCtrl.x)} ${fx(warmCtrl.y)} ${fx(warmEnd.x)} ${fx(warmEnd.y)}`,
      from: warmStart,
      to: warmEnd,
    },
    // 外绒 / 中绒：与本体同 N 同相位，半径 +2.4 / +1.2，圆心分别下移 1.2 / 0.6
    outerFuzz: petScallopRingPath(stage, 2.4, 1.15, 1.2),
    middleFuzz: petScallopRingPath(stage, 1.2, 0.8, 0.6),
    reflection: { transform: 'translate(0,208) scale(1,-1)', maskY: 104, maskHeight: 14 },
    glints: [
      { d: petStarPath(cx - 0.55 * rx, cy - 0.5 * ry, 2.6 * scale), opacity: 0.95 },
      { d: petStarPath(cx + 0.45 * rx, cy - 0.3 * ry, 1.8 * scale), opacity: 0.8 },
    ],
  }
}

/* ------------------------------------------------------------------ *
 * 过曝红线：按同一套几何 / 透明度在 140px 档合成像素并统计明度
 * 口径与验收一致：身体 mask 内 L≥253 < 1.5%，L≥245 < 8%
 * ------------------------------------------------------------------ */

type Rgb = [number, number, number]

function hexRgb(hex: string): Rgb {
  const value = hex.replace('#', '')
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ]
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

/** source-over：alpha 为图层自身透明度（0–1） */
function over(base: Rgb, layer: Rgb, alpha: number): Rgb {
  if (alpha <= 0) return base
  const a = Math.min(alpha, 1)
  return mix(base, layer, a)
}

/** 明度（0–255）：与像素统计脚本同一口径 */
export function petLuminance(rgb: Rgb): number {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
}

function sampleStops(stops: ReadonlyArray<readonly [number, string]>, t: number): Rgb {
  const clamped = Math.min(Math.max(t, 0), 1)
  for (let index = 0; index < stops.length - 1; index += 1) {
    const [from, fromColor] = stops[index]!
    const [to, toColor] = stops[index + 1]!
    if (clamped <= to) {
      const span = to - from
      const local = span === 0 ? 0 : (clamped - from) / span
      return mix(hexRgb(fromColor), hexRgb(toColor), local)
    }
  }
  return hexRgb(stops[stops.length - 1]![1])
}

function ellipseDistance(ellipse: PetMaterialEllipse, x: number, y: number): number {
  const dx = (x - ellipse.cx) / ellipse.rx
  const dy = (y - ellipse.cy) / ellipse.ry
  return Math.sqrt(dx * dx + dy * dy)
}

/** 旋转椭圆的归一化距离（用于 S0 顶部面高光） */
function rotatedEllipseDistance(
  ellipse: PetMaterialEllipse & { rotate: number },
  x: number,
  y: number,
): number {
  const rad = (ellipse.rotate * Math.PI) / 180
  const dx = x - ellipse.cx
  const dy = y - ellipse.cy
  const u = dx * Math.cos(rad) + dy * Math.sin(rad)
  const v = -dx * Math.sin(rad) + dy * Math.cos(rad)
  return Math.sqrt((u / ellipse.rx) ** 2 + (v / ellipse.ry) ** 2)
}

/** 采样二次贝塞尔，用于线高光的最近距离判定 */
function sampleCurve(from: { x: number; y: number }, to: { x: number; y: number }, count = 40) {
  const ctrl = { x: from.x + (to.x - from.x) * 0.5, y: Math.min(from.y, to.y) - 6 }
  const points: { x: number; y: number; t: number }[] = []
  for (let index = 0; index <= count; index += 1) {
    const t = index / count
    const mt = 1 - t
    points.push({
      x: mt * mt * from.x + 2 * mt * t * ctrl.x + t * t * to.x,
      y: mt * mt * from.y + 2 * mt * t * ctrl.y + t * t * to.y,
      t,
    })
  }
  return points
}

function alphaCurve(t: number): number {
  if (t <= 0.55) return 0.72 + (0.18 - 0.72) * (t / 0.55)
  return 0.18 * (1 - (t - 0.55) / 0.45)
}

/** 描边覆盖率：半宽内满覆盖，边缘 0.4 单位内线性衰减 */
function strokeCoverage(distance: number, halfWidth: number): number {
  if (distance <= halfWidth - 0.4) return 1
  if (distance >= halfWidth) return 0
  return (halfWidth - distance) / 0.4
}

export interface PetMaterialPixelStats {
  stageIndex: number
  mood: PetMood
  total: number
  /** 加权亮度 L ≥ 253 的像素数 / 占比（S1 §7.1 #2 口径） */
  bright: number
  brightRatio: number
  /** 加权亮度 L ≥ 245 的像素数 / 占比 */
  near: number
  nearRatio: number
  /** 三通道同时 ≥253 的占比：真正「糊成白」的过曝面积 */
  whiteBrightRatio: number
  /** 三通道同时 ≥245 的占比：严格过曝口径 */
  whiteNearRatio: number
  maxLuminance: number
}

/**
 * 用与组件同一套几何和透明度合成身体区域像素，统计明暗分布。
 * 采样步长 0.5 单位（140px 档 1 单位 ≈ 1.17px），足以判定面积占比。
 * `frame` 供多角色复用：传入角色的主帧即可，几何公式本身不改。
 */
export function petMaterialPixelStats(
  stageIndex: number,
  mood: PetMood,
  cfg: PetMaterialConfig = PET_MATERIAL,
  frame?: PetStageLook,
): PetMaterialPixelStats {
  const stage = frame ?? resolvePetStage(stageIndex)
  // 验收口径固定在最亮的大档，避免小档位漏检
  const layers = petMaterialLayers(140, mood, cfg)
  // 角色帧比团子小的时候，线高光 / 点高光按同一比例收敛（相对面积不变）
  const scale = frame ? petMaterialScale(stage) : 1
  const geo = petMaterialGeometry(stage, scale)
  const palette = PET_MOOD_PALETTES[mood]
  const stops = layers.bodyGradient
    ? PET_MATERIAL_COLORS.bodyStops
    : ([
        [0, PET_MOOD_PALETTES.normal.bodyTop],
        [0.58, PET_MOOD_PALETTES.normal.bodyMid],
        [1, PET_MOOD_PALETTES.normal.bodyBottom],
      ] as ReadonlyArray<readonly [number, string]>)
  const toneStops: ReadonlyArray<readonly [number, string]> = [
    [0, palette.bodyTop],
    [0.58, palette.bodyMid],
    [1, palette.bodyBottom],
  ]
  const aoColor = hexRgb(PET_MATERIAL_COLORS.ao)
  const sssColor = hexRgb(PET_MATERIAL_COLORS.sss)
  const warmColor = hexRgb(PET_MATERIAL_COLORS.warmReflect)
  const white: Rgb = [255, 255, 255]
  const glazeCurve = sampleCurve(geo.glaze.from, geo.glaze.to)
  const warmCurve = sampleCurve(geo.warm.from, geo.warm.to)
  // 六档渐变方向：x1 .18 y1 0 → x2 .26 y2 1（objectBoundingBox，按本体包围盒展开）
  const gradient = {
    x0: PET_CENTER_X - stage.rx + stage.rx * 0.36,
    y0: stage.cy - stage.ry,
    dx: stage.rx * 0.16,
    dy: stage.ry * 2,
  }
  const gradientLength = gradient.dx * gradient.dx + gradient.dy * gradient.dy
  const glintSpots = geo.glints.map((glint, index) => ({
    cx: index === 0 ? PET_CENTER_X - 0.55 * stage.rx : PET_CENTER_X + 0.45 * stage.rx,
    cy: index === 0 ? stage.cy - 0.5 * stage.ry : stage.cy - 0.3 * stage.ry,
    r: (index === 0 ? 2.6 : 1.8) * scale,
    opacity: glint.opacity,
  }))

  // 第一步：在 0.5 单位网格上合成每个像素的颜色（只算身体 mask 内）
  const step = 0.5
  const cols = Math.floor((stage.rx * 2) / step) + 1
  const rows = Math.floor((stage.ry * 2) / step) + 1
  const buffer = new Float32Array(cols * rows * 3)
  const inside = new Uint8Array(cols * rows)

  const sampleColor = (x: number, y: number): Rgb => {
    // 1. 本体六档渐变：沿 (x1 .18, y1 0) → (x2 .26, y2 1) 的方向取 t
    const t = Math.min(
      Math.max(
        ((x - gradient.x0) * gradient.dx + (y - gradient.y0) * gradient.dy) / gradientLength,
        0,
      ),
      1,
    )
    let color = sampleStops(stops, t)
    // 2. 心情色调层
    if (palette.tone > 0) color = over(color, sampleStops(toneStops, t), palette.tone)
    // 3. AO：暖褐径向 .50 → .16@62% → 0
    const aoD = ellipseDistance(geo.ao, x, y)
    if (layers.ao > 0 && aoD < 1) {
      const alpha =
        (aoD <= 0.62 ? 0.5 + (0.16 - 0.5) * (aoD / 0.62) : 0.16 * (1 - (aoD - 0.62) / 0.38)) *
        layers.ao
      color = over(color, aoColor, alpha)
    }
    // 4. SSS 暖带
    const sssD = ellipseDistance(geo.sss, x, y)
    if (layers.sss > 0 && sssD < 1) color = over(color, sssColor, 0.55 * (1 - sssD) * layers.sss)
    // 5. 内部核心光
    const coreD = ellipseDistance(geo.core, x, y)
    if (layers.core > 0 && coreD < 1) color = over(color, white, 0.9 * (1 - coreD) * layers.core)
    // 6. S0 顶部面高光
    if (layers.topHighlight > 0) {
      const hiD = rotatedEllipseDistance(geo.topHighlight, x, y)
      if (hiD < 1) color = over(color, white, 0.95 * (1 - hiD) * layers.topHighlight)
    }
    // 7. 顶部柔光带
    if (layers.sheen > 0 && ellipseDistance(geo.sheen, x, y) < 1) {
      color = over(color, white, layers.sheen)
    }
    // 8. 釉面弧
    if (layers.glaze > 0) {
      let nearest = Number.POSITIVE_INFINITY
      let nearestT = 0
      for (const point of glazeCurve) {
        const d = Math.hypot(x - point.x, y - point.y)
        if (d < nearest) {
          nearest = d
          nearestT = point.t
        }
      }
      const coverage = strokeCoverage(nearest, geo.glaze.width / 2)
      if (coverage > 0) {
        color = over(color, white, alphaCurve(nearestT) * coverage * layers.glaze)
      }
    }
    // 9. 右下暖色反光
    if (layers.warm > 0) {
      let nearest = Number.POSITIVE_INFINITY
      for (const point of warmCurve) nearest = Math.min(nearest, Math.hypot(x - point.x, y - point.y))
      const coverage = strokeCoverage(nearest, 0.6)
      if (coverage > 0) color = over(color, warmColor, coverage * layers.warm)
    }
    // 10. 点高光
    if (layers.glints > 0) {
      for (const spot of glintSpots) {
        if (Math.hypot(x - spot.cx, y - spot.cy) <= spot.r * 0.7) {
          color = over(color, white, spot.opacity * layers.glints)
        }
      }
    }
    return color
  }

  for (let iy = 0; iy < rows; iy += 1) {
    const y = stage.cy - stage.ry + iy * step
    for (let ix = 0; ix < cols; ix += 1) {
      const x = PET_CENTER_X - stage.rx + ix * step
      const nx = (x - PET_CENTER_X) / (stage.rx * 0.97)
      const ny = (y - stage.cy) / stage.ry
      if (nx * nx + ny * ny > 1) continue
      const cell = iy * cols + ix
      inside[cell] = 1
      const color = sampleColor(x, y)
      const index = cell * 3
      buffer[index] = color[0]
      buffer[index + 1] = color[1]
      buffer[index + 2] = color[2]
    }
  }

  // 第二步：按 4px 窗（140px 档 ≈ 3.4 单位 ≈ 7 个采样）平均后再判明度
  const radius = 3
  let total = 0
  let bright = 0
  let near = 0
  let whiteBright = 0
  let whiteNear = 0
  let maxLuminance = 0
  for (let iy = radius; iy < rows - radius; iy += 1) {
    for (let ix = radius; ix < cols - radius; ix += 1) {
      let valid = true
      let r = 0
      let g = 0
      let b = 0
      for (let dy = -radius; dy <= radius && valid; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          const cell = (iy + dy) * cols + (ix + dx)
          if (!inside[cell]) {
            valid = false
            break
          }
          const index = cell * 3
          r += buffer[index]!
          g += buffer[index + 1]!
          b += buffer[index + 2]!
        }
      }
      if (!valid) continue
      const count = (radius * 2 + 1) ** 2
      r /= count
      g /= count
      b /= count
      total += 1
      const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
      const minChannel = Math.min(r, g, b)
      if (luminance > maxLuminance) maxLuminance = luminance
      if (luminance >= 253) bright += 1
      if (luminance >= 245) near += 1
      if (minChannel >= 253) whiteBright += 1
      if (minChannel >= 245) whiteNear += 1
    }
  }

  return {
    stageIndex: Math.min(Math.max(Math.trunc(stageIndex), 0), 3),
    mood,
    total,
    bright,
    brightRatio: total === 0 ? 0 : bright / total,
    near,
    nearRatio: total === 0 ? 0 : near / total,
    whiteBrightRatio: total === 0 ? 0 : whiteBright / total,
    whiteNearRatio: total === 0 ? 0 : whiteNear / total,
    maxLuminance,
  }
}
