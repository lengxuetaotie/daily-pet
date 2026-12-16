/**
 * 日日喂 · 宠物形象候选生成器（C1 糯米海豹 / C2 豆豆雀 / C3 盘豆蛇）
 *
 * 输出：index.html —— 3 候选 × 4 阶段 × 4 心情 + 现行麻薯团子对照 + 60/48px 小尺寸条
 * 运行：node build.mjs
 *
 * 纪律：
 * - 坐标一律 viewBox 单位（0 0 120 120，地面线 y=104，中线 x=60）；
 * - 材质层严格按 S1-纯SVG材质规格.md 的公式，由 rx/ry/cy 推导，四阶段不单独调参；
 * - 不新增 filter、不使用位图；噪点 pattern 在预览里不烘焙（与 A/B/C 轮口径一致，页面有注明）；
 * - 只画外观，不涉及阶段门槛、心情判定与任何数值。
 */

import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const r = (n) => Math.round(n * 100) / 100
const CX = 60
const GROUND = 104

/* ------------------------------------------------------------------ *
 * 0. 常量：心情 / 材质 / 配色（与 src/ui/theme/tokens.ts 对齐）
 * ------------------------------------------------------------------ */

const MOODS = ['happy', 'normal', 'down', 'sad']
const MOOD_ZH = { happy: '心情很好', normal: '状态平稳', down: '有点低落', sad: '很想你' }

/** PET_MOOD_LOOKS + PET_CRAFT.face 的合并视图 */
const MOOD = {
  happy: { dy: 0, sc: 1, tilt: 0, earDelta: -6, tail: -10, eye: 'open', mouth: 'smile', corner: 0.8, mouthW: 7.2, cheekDy: 0, cheekOp: 0.6, lid: 0, brow: 0, lowerLid: 0.3 },
  normal: { dy: 0, sc: 1, tilt: 0, earDelta: 0, tail: 0, eye: 'open', mouth: 'line', corner: 0, mouthW: 7.2, cheekDy: 0.2, cheekOp: 0.44, lid: 0, brow: 0, lowerLid: 0.18 },
  down: { dy: 2, sc: 0.98, tilt: -1, earDelta: 12, tail: 12, eye: 'half', mouth: 'soft', corner: -0.6, mouthW: 6.6, cheekDy: 0.8, cheekOp: 0.22, lid: 0.25, brow: 0.12, lowerLid: 0.1 },
  sad: { dy: 3, sc: 0.96, tilt: -2, earDelta: 20, tail: 22, eye: 'closed', mouth: 'down', corner: -1.4, mouthW: 6.2, cheekDy: 1.2, cheekOp: 0.1, lid: 0, brow: 0.2, lowerLid: 0.06 },
}

/** S1 §5.2：心情只衰减「亮面」，不降材质本身 */
const MAT_MOOD = {
  happy: { glaze: 1, glints: 1, refl: 1, sss: 1 },
  normal: { glaze: 1, glints: 1, refl: 1, sss: 1 },
  down: { glaze: 0.85, glints: 0.7, refl: 0.8, sss: 0.9 },
  sad: { glaze: 0.6, glints: 0.45, refl: 0.7, sss: 0.8 },
}

/** S1 §6 尺寸档位 */
const TIER = {
  lg: { outer: 0.55, middle: 0.72, refl: 0.22, glints: true },
  sm: { outer: 0.55, middle: 0.72, refl: 0.18, glints: false },
  xs: { outer: 0.45, middle: 0, refl: 0, glints: false },
}

const C = {
  body: [
    [0, '#FFFDF8'],
    [0.22, '#FFFCF3'],
    [0.48, '#FFF4E3'],
    [0.72, '#F9E6CB'],
    [0.88, '#F0D3AE'],
    [1, '#D9B78E'],
  ],
  ao: '#DFBE95',
  sss: '#FFB98A',
  warmReflect: '#FFB98A',
  fuzz: '#FFF8EA',
  ear: '#FFF0DA',
  innerEar: '#FFC7BB',
  ink: '#4A3A33',
  blush: '#FFA99C',
  shadow: '#2F2A24',
  foot: '#F0D5B0',
  highlight: '#FFFFFF',
  star: '#FFE3A6',
  /* 新角色专属（全部落在既有暖色家族内，不引入新色相） */
  belly: '#FFFDF8',
  muzzle: '#FFF8EC',
  darkPatch: '#F3DCBB',
  beak: '#F6A45C',
  beakDeep: '#DF8A44',
  crest: '#FFEFD3',
  scale: '#EBCFA6',
  ventral: '#FFF6E4',
  tongue: '#E8756B',
  horn: '#F2C14E',
  hornDeep: '#D08A2F',
}

const PAL = {
  happy: { top: '#FFFDF7', mid: '#FFF6E7', bottom: '#F8E6CC', tone: 0.35 },
  normal: { top: '#FFFDF7', mid: '#FFF3E0', bottom: '#F7E3C7', tone: 0 },
  down: { top: '#FBF7F0', mid: '#F4EDE0', bottom: '#E7DAC6', tone: 0.72 },
  sad: { top: '#F9F6F1', mid: '#F0E9DC', bottom: '#E0D3BF', tone: 0.9 },
}

/** 扇贝边 / 毛刺：与 PET_CRAFT.fuzz.scallop 一致 */
const SCAL = [
  { n: 14, amp: 1.2, phase: 0 },
  { n: 18, amp: 1.4, phase: 12 },
  { n: 22, amp: 1.6, phase: 24 },
  { n: 24, amp: 1.8, phase: 36 },
]

/* ------------------------------------------------------------------ *
 * 1. 通用零件
 * ------------------------------------------------------------------ */

/** 参数化轮廓：超椭圆指数 e 控制「鼓」，taper 控制上窄下宽，amp 生成扇贝边 */
function ringPath({ rx, ry, cy, cx = CX, e = 1, taper = 0, n = 18, amp = 1.2, phase = 0, off = 0, cyOff = 0, ampScale = 1 }) {
  const step = (Math.PI * 2) / n
  const base = (phase * Math.PI) / 180
  const a = amp * ampScale
  const pt = (t, o) => {
    const c = Math.cos(t)
    const s = Math.sin(t)
    const w = 1 + taper * s
    const x = cx + (rx + off) * Math.sign(c) * Math.pow(Math.abs(c), e) * w + o * c
    const y = cy + cyOff + (ry + off) * Math.sign(s) * Math.pow(Math.abs(s), e) + o * s
    return `${r(x)} ${r(y)}`
  }
  let d = ''
  for (let i = 0; i < n; i += 1) {
    const a0 = base + i * step
    const am = a0 + step / 2
    const a1 = a0 + step
    if (i === 0) d += `M ${pt(a0, -a * 0.55)} `
    d += `Q ${pt(am, a * 0.85)} ${pt(a1, -a * 0.55)} `
  }
  return `${d}Z`
}

/** 麻薯团子的 blob（与 petLook.petBlobPath 同式，保证 A 列是现行实现） */
function blobPath(cy, rx, ry, top = 0.94, bottom = 1.05) {
  const ty = cy - ry
  const by = cy + ry
  return [
    `M ${r(CX - rx * 0.96)} ${r(cy + ry * 0.05)}`,
    `C ${r(CX - rx * 1.02)} ${r(cy - ry * 0.55)} ${r(CX - rx * 0.6 * top)} ${r(ty)} ${CX} ${r(ty)}`,
    `C ${r(CX + rx * 0.6 * top)} ${r(ty)} ${r(CX + rx * 1.02)} ${r(cy - ry * 0.55)} ${r(CX + rx * 0.96)} ${r(cy + ry * 0.05)}`,
    `C ${r(CX + rx * 0.98 * bottom)} ${r(cy + ry * 0.72)} ${r(CX + rx * 0.55 * bottom)} ${r(by)} ${CX} ${r(by)}`,
    `C ${r(CX - rx * 0.55 * bottom)} ${r(by)} ${r(CX - rx * 0.98 * bottom)} ${r(cy + ry * 0.72)} ${r(CX - rx * 0.96)} ${r(cy + ry * 0.05)} Z`,
  ].join(' ')
}

function catEarPath(cx, baseY, width, height) {
  return [
    `M ${r(cx - width / 2)} ${r(baseY)}`,
    `C ${r(cx - width * 0.56)} ${r(baseY - height * 0.52)} ${r(cx - width * 0.3)} ${r(baseY - height * 0.94)} ${r(cx)} ${r(baseY - height)}`,
    `C ${r(cx + width * 0.3)} ${r(baseY - height * 0.94)} ${r(cx + width * 0.56)} ${r(baseY - height * 0.52)} ${r(cx + width / 2)} ${r(baseY)}`,
    `Q ${r(cx)} ${r(baseY + height * 0.08)} ${r(cx - width / 2)} ${r(baseY)} Z`,
  ].join(' ')
}

/** 叶片 / 羽毛 / 鳞片通用图元：以原点向上长，落位靠 translate + rotate */
function leafPath(len, w) {
  return [
    `M 0 0`,
    `C ${r(-w * 1.75)} ${r(-len * 0.28)} ${r(-w * 0.95)} ${r(-len * 0.8)} 0 ${r(-len)}`,
    `C ${r(w * 0.95)} ${r(-len * 0.8)} ${r(w * 1.75)} ${r(-len * 0.28)} 0 0 Z`,
  ].join(' ')
}

/** 盘绕：等角螺线折线，squash 做俯视透视；用「粗描边」画盘圈，比实心盘更像绕起来的身子 */
function spiralPath({ cx, cy, r0, r1, turns = 1.35, squash = 0.46, steps = 28 }) {
  let d = ''
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps
    const ang = -Math.PI / 2 + t * Math.PI * 2 * turns
    const rr = r0 + (r1 - r0) * t
    d += `${i === 0 ? 'M' : 'L'} ${r(cx + Math.cos(ang) * rr)} ${r(cy + Math.sin(ang) * rr * squash)} `
  }
  return d.trim()
}

function star(cx, cy, size, color, opacity = 1) {  const k = size * 0.34
  return `<path d="M ${r(cx)} ${r(cy - size)} Q ${r(cx + k)} ${r(cy - k)} ${r(cx + size)} ${r(cy)} Q ${r(cx + k)} ${r(cy + k)} ${r(cx)} ${r(cy + size)} Q ${r(cx - k)} ${r(cy + k)} ${r(cx - size)} ${r(cy)} Q ${r(cx - k)} ${r(cy - k)} ${r(cx)} ${r(cy - size)} Z" fill="${color}" opacity="${opacity}"/>`
}

/** 嘴：与 petLook.petMouthPath 同式（happy=smile / normal=line / down=soft / sad=down） */
function mouthSvg(kind, x, y, half, corner, color = C.ink, width = 2.2) {
  const l = r(x - half)
  const rt = r(x + half)
  if (kind === 'line') return `<path d="M ${l} ${r(y)} L ${rt} ${r(y)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`
  if (kind === 'smile') return `<path d="M ${l} ${r(y - corner)} Q ${r(x)} ${r(y + half * 0.85)} ${rt} ${r(y - corner)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`
  if (kind === 'soft') return `<path d="M ${l} ${r(y - corner)} Q ${r(x)} ${r(y + 1)} ${rt} ${r(y - corner)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`
  return `<path d="M ${l} ${r(y - corner)} Q ${r(x)} ${r(y - 1.6)} ${rt} ${r(y - corner)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`
}

/** 眼睛：与 PetEye.vue 同结构（虹膜 / 下半渐变 / limbal / 瞳孔 / 双高光 / 下缘月牙 / 卧蚕） */
function eyeSvg({ uid, frame, mood, side }) {
  const m = MOOD[mood]
  const cx = CX + (side === 'left' ? -frame.eyeGap / 2 : frame.eyeGap / 2)
  const cy = frame.eyeY
  const rx = frame.eyeRx
  const ry = frame.eyeRy
  if (m.eye === 'closed') {
    const half = rx * 1.15
    return `<path d="M ${r(cx - half)} ${r(cy + 0.6)} Q ${r(cx)} ${r(cy - ry * 0.4)} ${r(cx + half)} ${r(cy + 0.6)}" fill="none" stroke="${C.ink}" stroke-width="2.4" stroke-linecap="round"/>`
  }
  const lowerLid = `<ellipse cx="${r(cx)}" cy="${r(cy + ry * 0.86)}" rx="${r(rx * 0.92)}" ry="${r(ry * 0.18)}" fill="${C.highlight}" opacity="${m.lowerLid}"/>`
  if (m.eye === 'half') {
    return `<ellipse cx="${r(cx)}" cy="${r(cy + ry * 0.18)}" rx="${r(rx)}" ry="${r(ry * 0.56)}" fill="#4A3A33"/><circle cx="${r(cx - rx * 0.28)}" cy="${r(cy + ry * 0.14)}" r="${r(rx * 0.3)}" fill="${C.highlight}" opacity=".55"/>${lowerLid}`
  }
  const limbal = (() => {
    const at = (deg) => {
      const rad = (deg * Math.PI) / 180
      return `${r(cx + rx * Math.cos(rad))} ${r(cy - ry * Math.sin(rad))}`
    }
    const rr = r(rx - 0.4)
    return `<path d="M ${at(25)} A ${rr} ${r(ry - 0.4)} 0 0 0 ${at(155)}" fill="none" stroke="rgba(31,25,20,0.55)" stroke-width="0.8" stroke-linecap="round"/>`
  })()
  return [
    `<ellipse cx="${r(cx)}" cy="${r(cy)}" rx="${r(rx)}" ry="${r(ry)}" fill="${C.ink}"/>`,
    `<ellipse cx="${r(cx)}" cy="${r(cy)}" rx="${r(rx)}" ry="${r(ry)}" fill="url(#${uid}-iris)"/>`,
    limbal,
    `<circle cx="${r(cx)}" cy="${r(cy + ry * 0.04)}" r="${r(rx * 0.4)}" fill="#2B211D"/>`,
    `<circle cx="${r(cx - rx * 0.34)}" cy="${r(cy - ry * 0.42)}" r="${r(rx * 0.46)}" fill="${C.highlight}" opacity=".95"/>`,
    `<circle cx="${r(cx + rx * 0.38)}" cy="${r(cy + ry * 0.46)}" r="${r(rx * 0.17)}" fill="${C.highlight}" opacity=".65"/>`,
    `<ellipse cx="${r(cx)}" cy="${r(cy + ry * 0.5)}" rx="${r(rx * 0.55)}" ry="${r(ry * 0.16)}" fill="${C.highlight}" opacity=".22"/>`,
    lowerLid,
  ].join('')
}

function eyeDefs(uid) {
  return `<linearGradient id="${uid}-iris" x1="0" y1="0.45" x2="0" y2="1"><stop offset="0" stop-color="#6B5347" stop-opacity="0"/><stop offset="1" stop-color="#6B5347" stop-opacity="0.9"/></linearGradient>`
}

/** 心情微差：卧蚕 / 上眼睑线 / 眉心弧 / 腮红（与 PET_CRAFT.face 同参数） */
function faceSvg({ uid, frame, mood, mouthMode = 'arc', mouthScale = 1, clipId = null, cheekRx = 8 }) {
  const m = MOOD[mood]
  const cheeks = [-1, 1]
    .map((s) => {
      const cx = CX + (s * frame.eyeGap) / 2 + s * frame.cheekOffset
      return `<ellipse cx="${r(cx)}" cy="${r(frame.cheekY + m.cheekDy)}" rx="${r(cheekRx)}" ry="${r(cheekRx * 0.55)}" fill="url(#${uid}-blush)" opacity="${m.cheekOp}"/>`
    })
    .join('')
  const cheekGroup = clipId ? `<g clip-path="url(#${clipId})">${cheeks}</g>` : cheeks
  const eyes = `${eyeSvg({ uid, frame, mood, side: 'left' })}${eyeSvg({ uid, frame, mood, side: 'right' })}`
  let extras = ''
  if (m.lid > 0) {
    const half = frame.eyeRx * 0.95
    const y = frame.eyeY - frame.eyeRy * 0.35
    const cxL = CX - frame.eyeGap / 2
    const cxR = CX + frame.eyeGap / 2
    extras += `<path d="M ${r(cxL - half)} ${r(y)} L ${r(cxL + half)} ${r(y)} M ${r(cxR - half)} ${r(y)} L ${r(cxR + half)} ${r(y)}" fill="none" stroke="${C.ink}" stroke-width="0.9" stroke-linecap="round" opacity="${m.lid}"/>`
  }
  if (m.brow > 0) {
    const w = frame.eyeRx * 1.4
    const y = frame.eyeY - frame.eyeRy - 1.2
    const tilt = mood === 'sad' ? 3 : 0
    const cxL = CX - frame.eyeGap / 2
    const cxR = CX + frame.eyeGap / 2
    extras += `<path d="M ${r(cxL - w / 2)} ${r(y + tilt)} Q ${r(cxL)} ${r(y - 1.2)} ${r(cxL + w / 2)} ${r(y - tilt)} M ${r(cxR - w / 2)} ${r(y - tilt)} Q ${r(cxR)} ${r(y - 1.2)} ${r(cxR + w / 2)} ${r(y + tilt)}" fill="none" stroke="${C.ink}" stroke-width="1.6" stroke-linecap="round" opacity="${m.brow}"/>`
  }
  const mouth =
    mouthMode === 'arc'
      ? mouthSvg(m.mouth, CX, frame.mouthY, (m.mouthW * mouthScale) / 2, m.corner)
      : ''
  return `${cheekGroup}${eyes}${extras}${mouth}`
}

/* ------------------------------------------------------------------ *
 * 2. S1 材质栈（全部由 rx/ry/cy 推导，公式与 petMaterial.ts 一致）
 * ------------------------------------------------------------------ */

function matLayers(tier, mood) {
  const t = TIER[tier]
  const mm = MAT_MOOD[mood]
  return {
    ao: 1,
    sss: 0.5 * mm.sss,
    core: 0.12,
    sheen: 0.06,
    topHi: 0.2,
    glaze: mm.glaze,
    warm: 0.2 * mm.glaze,
    outer: t.outer,
    middle: t.middle,
    refl: t.refl,
    glints: t.glints ? mm.glints : 0,
  }
}

function matGeo({ rx, ry, cy }) {
  return {
    ao: { cx: CX, cy: cy + 0.62 * ry, rx: 0.92 * rx, ry: 0.55 * ry },
    sss: { cx: CX, cy: cy + 0.74 * ry, rx: 0.9 * rx, ry: 0.46 * ry },
    core: { cx: CX, cy: cy + 0.18 * ry, rx: 0.62 * rx, ry: 0.36 * ry },
    sheen: { cx: CX - 0.05 * rx, cy: cy - 0.82 * ry, rx: 0.62 * rx, ry: 0.16 * ry },
    top: { cx: CX - 0.3 * rx, cy: cy - 0.6 * ry, rx: 0.46 * rx, ry: 0.3 * ry },
    glaze: {
      d: `M ${r(CX - 0.86 * rx)} ${r(cy - 0.18 * ry)} Q ${r(CX - 0.66 * rx)} ${r(cy - 0.62 * ry)} ${r(CX - 0.2 * rx)} ${r(cy - 0.74 * ry)}`,
      x1: CX - 0.86 * rx, y1: cy - 0.18 * ry, x2: CX - 0.2 * rx, y2: cy - 0.74 * ry,
    },
    warm: {
      d: `M ${r(CX + 0.62 * rx)} ${r(cy + 0.42 * ry)} Q ${r(CX + 0.9 * rx)} ${r(cy + 0.08 * ry)} ${r(CX + 0.82 * rx)} ${r(cy - 0.34 * ry)}`,
    },
    glints: [
      { d: starPath(CX - 0.55 * rx, cy - 0.5 * ry, 2.6), op: 0.95 },
      { d: starPath(CX + 0.45 * rx, cy - 0.3 * ry, 1.8), op: 0.8 },
    ],
  }
}

function starPath(cx, cy, size) {
  const k = size * 0.34
  return `M ${r(cx)} ${r(cy - size)} Q ${r(cx + k)} ${r(cy - k)} ${r(cx + size)} ${r(cy)} Q ${r(cx + k)} ${r(cy + k)} ${r(cx)} ${r(cy + size)} Q ${r(cx - k)} ${r(cy + k)} ${r(cx - size)} ${r(cy)} Q ${r(cx - k)} ${r(cy - k)} ${r(cx)} ${r(cy - size)} Z`
}

function matDefs(uid, frame, mood) {
  const p = PAL[mood]
  const g = matGeo(frame)
  return `<defs>
    <linearGradient id="${uid}-body" x1="0.18" y1="0" x2="0.26" y2="1">${C.body.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>
    <linearGradient id="${uid}-tone" x1="0.2" y1="0" x2="0.25" y2="1"><stop offset="0" stop-color="${p.top}"/><stop offset="0.58" stop-color="${p.mid}"/><stop offset="1" stop-color="${p.bottom}"/></linearGradient>
    <radialGradient id="${uid}-ao" cx="0.5" cy="0.42" r="0.58"><stop offset="0" stop-color="${C.ao}" stop-opacity="0.5"/><stop offset="0.62" stop-color="${C.ao}" stop-opacity="0.16"/><stop offset="1" stop-color="${C.ao}" stop-opacity="0"/></radialGradient>
    <radialGradient id="${uid}-sss" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.sss}" stop-opacity="0.55"/><stop offset="1" stop-color="${C.sss}" stop-opacity="0"/></radialGradient>
    <radialGradient id="${uid}-core" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.9"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
    <radialGradient id="${uid}-hi" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.95"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></radialGradient>
    <radialGradient id="${uid}-blush" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${C.blush}" stop-opacity="0.95"/><stop offset="1" stop-color="${C.blush}" stop-opacity="0"/></radialGradient>
    <linearGradient id="${uid}-glaze" gradientUnits="userSpaceOnUse" x1="${r(g.glaze.x1)}" y1="${r(g.glaze.y1)}" x2="${r(g.glaze.x2)}" y2="${r(g.glaze.y2)}"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.72"/><stop offset="0.55" stop-color="#FFFFFF" stop-opacity="0.18"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
    <linearGradient id="${uid}-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.85"/><stop offset="0.35" stop-color="#FFFFFF" stop-opacity="0.25"/><stop offset="0.6" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
    <linearGradient id="${uid}-reflFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55"/><stop offset="0.45" stop-color="#FFFFFF" stop-opacity="0.12"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
    <mask id="${uid}-reflMask" maskUnits="userSpaceOnUse" x="0" y="104" width="120" height="14"><rect x="0" y="104" width="120" height="14" fill="url(#${uid}-reflFade)"/></mask>
    ${eyeDefs(uid)}
  </defs>`
}

/** 9–15 层：全部裁在 clip 内（可传多条路径组成联合裁剪） */
function matGroup({ uid, frame, mood, tier, extraInside = '', clipId = `${uid}-clip` }) {
  const L = matLayers(tier, mood)
  const g = matGeo(frame)
  return `<g clip-path="url(#${clipId})">
    <ellipse cx="${r(g.ao.cx)}" cy="${r(g.ao.cy)}" rx="${r(g.ao.rx)}" ry="${r(g.ao.ry)}" fill="url(#${uid}-ao)" opacity="${L.ao}"/>
    <ellipse cx="${r(g.sss.cx)}" cy="${r(g.sss.cy)}" rx="${r(g.sss.rx)}" ry="${r(g.sss.ry)}" fill="url(#${uid}-sss)" opacity="${L.sss}"/>
    <ellipse cx="${r(g.core.cx)}" cy="${r(g.core.cy)}" rx="${r(g.core.rx)}" ry="${r(g.core.ry)}" fill="url(#${uid}-core)" opacity="${L.core}"/>
    <ellipse cx="${r(g.top.cx)}" cy="${r(g.top.cy)}" rx="${r(g.top.rx)}" ry="${r(g.top.ry)}" fill="url(#${uid}-hi)" opacity="${L.topHi}" transform="rotate(-18 ${r(g.top.cx)} ${r(g.top.cy)})"/>
    <ellipse cx="${r(g.sheen.cx)}" cy="${r(g.sheen.cy)}" rx="${r(g.sheen.rx)}" ry="${r(g.sheen.ry)}" fill="${C.highlight}" opacity="${L.sheen}"/>
    <path d="${g.glaze.d}" fill="none" stroke="url(#${uid}-glaze)" stroke-width="3.6" stroke-linecap="round" opacity="${L.glaze}"/>
    <path d="${g.warm.d}" fill="none" stroke="${C.warmReflect}" stroke-width="1.2" stroke-linecap="round" opacity="${L.warm}"/>
    ${extraInside}
  </g>`
}

/** 接触阴影 ×3：不随挤压缩放，参数取 S0 §6.1 */
function shadowSvg(rx, tier) {
  const layers = [
    { cy: 106.5, rx: rx * 0.78, ry: 4.2, op: 0.16 },
    { cy: 107, rx: rx * 0.95, ry: 6.2, op: 0.08 },
  ]
  if (tier !== 'sm' && tier !== 'xs') layers.push({ cy: 107.5, rx: rx * 1.1, ry: 8, op: 0.05 })
  return layers
    .map((l) => `<ellipse cx="${CX}" cy="${l.cy}" rx="${r(l.rx)}" ry="${l.ry}" fill="${C.shadow}" opacity="${l.op}"/>`)
    .join('')
}

function reflectionSvg({ uid, path, tier, mood }) {
  const L = matLayers(tier, mood)
  if (L.refl <= 0) return ''
  return `<g mask="url(#${uid}-reflMask)" opacity="${r(L.refl)}"><g transform="translate(0,208) scale(1,-1)"><path d="${path}" fill="url(#${uid}-body)"/></g></g>`
}

/**
 * 阶段 4 光环 + 星饰。半径必须夹在画布内：
 * 团子这类「头即身」的角色用 r = rx+15；头身分离 / 纵向角色用 r = 主体半宽+15、
 * 圆心取主副两坨的中点，避免上缘被 viewBox 裁掉（S1 §5.1「光环不得溢出」）。
 */
function auraSvg({ cx = CX, cy, rad, hiId, mood }) {
  const op = { happy: 0.5, normal: 0.5, down: 0.28, sad: 0.18 }[mood]
  const stars = [star(38, cy - 26, 4.2, C.highlight, 0.95), star(82, cy - 20, 3.4, C.highlight, 0.85), star(60, cy - 36, 3, C.star, 0.9)].join('')
  return `<circle cx="${r(cx)}" cy="${r(cy)}" r="${r(rad)}" fill="url(#${hiId})" opacity="${op}"/>${stars}`
}

/** 草帽檐口夹取：既不压眼睛，也不让帽顶冲出画布 */
function hatYFor({ headTop, eyeTop, brimRy, crown, lift = 6 }) {
  return r(Math.max(crown + 1.5, Math.min(headTop + lift, eyeTop - brimRy - 1.5)))
}

/** 糯米颗粒：16–20 个，固定 seed，避开五官区 */
function seeded(seed) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function specksSvg({ frame, si, mood, clipId }) {
  const total = [16, 17, 18, 20][si]
  const rng = seeded(si * 1000 + MOODS.indexOf(mood) + 1)
  const ex = {
    x1: CX - frame.eyeGap / 2 - frame.eyeRx * 1.8,
    x2: CX + frame.eyeGap / 2 + frame.eyeRx * 1.8,
    y1: frame.eyeY - frame.eyeRy * 1.5,
    y2: frame.mouthY + 3.5,
  }
  const bands = [
    [frame.cy - frame.ry * 0.78, frame.cy - frame.ry * 0.3, Math.round(total * 0.39)],
    [frame.cy - frame.ry * 0.28, frame.cy + frame.ry * 0.18, Math.round(total * 0.28)],
    [frame.cy - frame.ry * 0.28, frame.cy + frame.ry * 0.82, total - Math.round(total * 0.39) - Math.round(total * 0.28)],
  ]
  const out = []
  for (const [y0, y1, quota] of bands) {
    let placed = 0
    let tries = 0
    while (placed < quota && tries < quota * 14) {
      tries += 1
      const x = CX + (rng() * 2 - 1) * frame.rx * 0.9
      const y = y0 + rng() * (y1 - y0)
      const edge = ((x - CX) / frame.rx) ** 2 + ((y - frame.cy) / frame.ry) ** 2
      if (edge > 0.86) continue
      if (x > ex.x1 && x < ex.x2 && y > ex.y1 && y < ex.y2) continue
      const rad = 0.5 + rng() * 0.4
      const op = 0.1 + rng() * 0.03
      out.push(`<circle cx="${r(x)}" cy="${r(y)}" r="${r(rad)}" fill="${rng() < 0.6 ? C.highlight : C.shadow}" opacity="${r(op)}"/>`)
      placed += 1
    }
  }
  return `<g clip-path="url(#${clipId})">${out.join('')}</g>`
}

/* ------------------------------------------------------------------ *
 * 3. A · 麻薯团子（现行实现，作为并排基线）
 * ------------------------------------------------------------------ */

const A_ST = [
  { rx: 27, ry: 25, eyeRx: 5.8, eyeGap: 22, ear: 'nub', es: 6, tail: 0, arms: false },
  { rx: 29, ry: 29, eyeRx: 6.4, eyeGap: 24, ear: 'nub', es: 8, tail: 1, arms: true },
  { rx: 31, ry: 33, eyeRx: 7, eyeGap: 26, ear: 'cat', es: 16, tail: 2, arms: true },
  { rx: 33, ry: 37, eyeRx: 7.6, eyeGap: 28, ear: 'cat', es: 19, tail: 3, arms: true },
]
const A_FORMS = ['奶团', '糯米团', '长耳糯米', '灵猫糯米']

/** 装饰锚点（与 petLook.petDecorationAnchors 同式） */
function aAnchors(si) {
  const st = A_ST[si]
  const cy = GROUND - st.ry
  const scarfY = Math.round(cy + st.ry * 0.42)
  return { scarfY, scarfHalfWidth: Math.round(st.rx * 0.95 + 2), hatY: cy - st.ry + 6, hatBrim: Math.round(st.rx * 0.62), charmY: scarfY + 11, brimRy: 5, hatCrown: 20 }
}

function renderA(si, mood, tier = 'lg', deco = null) {
  const st = A_ST[si]
  const m = MOOD[mood]
  const sc = SCAL[si]
  const uid = `a${si}${mood}${tier}`
  const cy = GROUND - st.ry
  const eyeRy = st.eyeRx * 1.32
  const frame = {
    rx: st.rx, ry: st.ry, cy,
    eyeY: cy - st.ry * 0.1, eyeRx: st.eyeRx, eyeRy, eyeGap: st.eyeGap,
    mouthY: cy - st.ry * 0.1 + eyeRy * 1.35,
    cheekY: cy - st.ry * 0.1 + eyeRy * 1.05,
    cheekOffset: st.eyeRx * 0.7,
    hiId: `${uid}-hi`,
  }
  const L = matLayers(tier, mood)
  const body = blobPath(cy, st.rx, st.ry)
  const scallop = ringPath({ rx: st.rx, ry: st.ry, cy, n: sc.n, amp: sc.amp, phase: sc.phase })
  const outer = ringPath({ rx: st.rx, ry: st.ry, cy, n: sc.n, amp: sc.amp, phase: sc.phase, off: 2.4, cyOff: 1.2, ampScale: 1.15 })
  const middle = ringPath({ rx: st.rx, ry: st.ry, cy, n: sc.n, amp: sc.amp, phase: sc.phase, off: 1.2, cyOff: 0.6, ampScale: 0.8 })

  const earBaseY = cy - st.ry * 0.9
  const earX = st.rx * 0.55
  const earHeight = st.ear === 'cat' ? st.es * 1.15 : st.es
  let ears = ''
  for (const side of [-1, 1]) {
    const ex = CX + side * earX
    const ang = side * (st.ear === 'cat' ? 16 : 8) + m.earDelta * (side > 0 ? 1 : -1)
    const inner = st.ear === 'nub'
      ? `<ellipse cx="${r(ex)}" cy="${r(earBaseY)}" rx="${r(st.es * 0.55)}" ry="${r(st.es)}" fill="${C.ear}"/>`
      : `<path d="${catEarPath(ex, earBaseY, st.es, earHeight)}" fill="${C.ear}"/><path d="${catEarPath(ex, earBaseY - 2, st.es * 0.5, earHeight * 0.6)}" fill="${C.innerEar}" opacity=".9"/>`
    ears += `<g transform="rotate(${r(ang)} ${r(ex)} ${r(earBaseY)})"><g class="sway" style="transform-origin:${r(ex)}px ${r(earBaseY)}px;--sway-deg:1.2deg;--sway-period:5200ms;--sway-delay:120ms">${inner}</g></g>`
  }

  let tail = ''
  if (st.tail > 0) {
    const tx = CX + st.rx * 0.8
    const ty = cy + st.ry * 0.42
    const puffs = st.tail === 1
      ? [[tx, ty, 5]]
      : st.tail === 2
        ? [[tx, ty, 6.5], [tx + 4.5, ty - 5, 4.6]]
        : [[tx - 1, ty + 2, 8], [tx + 6.5, ty - 5, 6.8], [tx + 2, ty - 10.5, 5.6]]
    tail = `<g transform="rotate(${m.tail} ${r(tx)} ${r(ty)})">${puffs.map(([x, y, rad]) => `<circle cx="${r(x)}" cy="${r(y)}" r="${rad}" fill="${C.ear}"/>`).join('')}</g>`
  }

  const arms = st.arms
    ? [-1, 1]
        .map((s) => {
          const ax = CX + s * (st.rx - 1.5)
          return `<ellipse cx="${r(ax)}" cy="${r(cy + st.ry * 0.3)}" rx="4.6" ry="8" fill="${C.ear}" transform="rotate(${s * 16} ${r(ax)} ${r(cy + st.ry * 0.3)})"/>`
        })
        .join('')
    : ''
  const feet = [-1, 1]
    .map((s) => `<ellipse cx="${r(CX + s * st.rx * 0.38)}" cy="104" rx="7" ry="3.8" fill="${C.foot}"/>`)
    .join('')

  const aura = si === 3 ? auraSvg({ cx: CX, cy, rad: st.rx + 15, hiId: `${uid}-hi`, mood }) : ''
  const glints = L.glints > 0
    ? matGeo(frame).glints.map((g) => `<path d="${g.d}" fill="${C.highlight}" opacity="${r(g.op * L.glints)}"/>`).join('')
    : ''

  const inner = `${shadowSvg(st.rx, tier)}${reflectionSvg({ uid, path: body, tier, mood })}${aura}${tail}${ears}
    ${L.outer > 0 ? `<path d="${outer}" fill="${C.fuzz}" opacity="${L.outer}"/>` : ''}
    ${L.middle > 0 ? `<path d="${middle}" fill="${C.fuzz}" opacity="${L.middle}"/>` : ''}
    <path d="${scallop}" fill="#F7E3C7" opacity=".92"/>
    <path d="${body}" fill="url(#${uid}-body)"/>
    <path d="${body}" fill="url(#${uid}-tone)" opacity="${PAL[mood].tone}"/>
    ${specksSvg({ frame, si, mood, clipId: `${uid}-clip` })}
    ${matGroup({ uid, frame, mood, tier })}
    <path d="${body}" fill="none" stroke="url(#${uid}-rim)" stroke-width="1.8"/>
    ${feet}${arms}${glints}
    ${faceSvg({ uid, frame, mood, clipId: `${uid}-clip` })}
    ${decoSvg(deco, aAnchors(si))}
  `
  const clip = `<clipPath id="${uid}-clip"><path d="${body}"/></clipPath>`
  return `<svg viewBox="0 0 120 120" role="img" aria-label="麻薯团子 阶段${si + 1} ${mood}">${matDefs(uid, frame, mood)}<defs>${clip}</defs><g class="pose" transform="translate(0 ${m.dy}) rotate(${m.tilt} 60 104) translate(60 104) scale(${m.sc}) translate(-60 -104)">${inner}</g></svg>`
}

/* ------------------------------------------------------------------ *
 * 4. 装饰（围巾 / 草帽 / 星挂饰）：锚点全部由角色提供
 * ------------------------------------------------------------------ */

function decoSvg(kind, anchor) {
  if (!kind || !anchor) return ''
  const { scarfY, scarfHalfWidth, hatY, hatBrim, charmY, charmX = CX, hatCrown = 20, brimRy = 5 } = anchor
  if (kind === 'scarf') {
    return `<g class="deco">
      <path d="M ${r(CX - scarfHalfWidth)} ${r(scarfY)} Q ${CX} ${r(scarfY + 8)} ${r(CX + scarfHalfWidth)} ${r(scarfY)}" stroke="#FF8F5A" stroke-width="7" stroke-linecap="round" fill="none"/>
      <circle cx="${r(CX + scarfHalfWidth - 2)}" cy="${r(scarfY + 4)}" r="4" fill="#F2703A"/>
      <path d="M ${r(CX + scarfHalfWidth - 2)} ${r(scarfY + 6)} l 6 12 l -9 -3 z" fill="#FF8F5A"/>
    </g>`
  }
  if (kind === 'straw-hat') {
    return `<g class="deco">
      <ellipse cx="${CX}" cy="${r(hatY)}" rx="${r(hatBrim + 4)}" ry="${brimRy}" fill="#E9BD6A"/>
      <path d="M ${r(CX - hatBrim)} ${r(hatY)} Q ${CX} ${r(hatY - hatCrown)} ${r(CX + hatBrim)} ${r(hatY)} Z" fill="#F4CF86"/>
      <path d="M ${r(CX - hatBrim + 2)} ${r(hatY - 3)} Q ${CX} ${r(hatY + 2)} ${r(CX + hatBrim - 2)} ${r(hatY - 3)}" stroke="#D08A2F" stroke-width="3" fill="none"/>
    </g>`
  }
  if (kind === 'star-charm') {
    return `<g class="deco">
      <path d="M ${CX} ${r(scarfY + 4)} L ${r(charmX)} ${r(charmY - 4)}" stroke="#D08A2F" stroke-width="1.6"/>
      <path d="M ${r(charmX)} ${r(charmY - 5)} l 2.2 4.6 5 .7 -3.6 3.5 .9 5 -4.5 -2.4 -4.5 2.4 .9 -5 -3.6 -3.5 5 -.7z" fill="#F2C14E"/>
    </g>`
  }
  return ''
}

/* ------------------------------------------------------------------ *
 * 5. C1 · 糯米海豹（圆润一体型）
 * ------------------------------------------------------------------ */

const C1_ST = [
  { rx: 24, ry: 21, eyeRx: 6.0, eyeGap: 21, flip: 6.2, fluke: 8, muzzle: 1.0, whisker: false, belly: false },
  { rx: 27, ry: 24, eyeRx: 6.6, eyeGap: 23, flip: 8.4, fluke: 10.5, muzzle: 1.06, whisker: true, belly: true },
  { rx: 30, ry: 27, eyeRx: 7.2, eyeGap: 25, flip: 10.2, fluke: 13, muzzle: 1.12, whisker: true, belly: true },
  { rx: 33, ry: 30, eyeRx: 7.8, eyeGap: 27, flip: 12, fluke: 15.5, muzzle: 1.18, whisker: true, belly: true },
]
const C1_FORMS = ['奶盖豹', '糯米豹', '圆鳍豹', '灵豹']

function c1Frame(si) {
  const st = C1_ST[si]
  const cy = GROUND - st.ry
  const eyeRy = st.eyeRx * 1.32
  const eyeY = cy - 0.34 * st.ry
  const mouthY = eyeY + eyeRy * 1.3
  return {
    st, rx: st.rx, ry: st.ry, cy, eyeY, eyeRx: st.eyeRx, eyeRy, eyeGap: st.eyeGap,
    mouthY, cheekY: eyeY + eyeRy * 1.02, cheekOffset: st.eyeRx * 0.85,
  }
}

/** 海豹装饰锚点：围巾落在吻部下方，挂饰右侧偏 6 避让肚皮中线 */
function c1Anchors(si) {
  const f = c1Frame(si)
  const scarfY = f.mouthY + 5.2
  const headTop = f.cy - f.ry
  const eyeTop = f.eyeY - f.eyeRy
  return {
    scarfY: r(scarfY),
    scarfHalfWidth: r(f.rx * 0.9 + 2.5),
    hatY: hatYFor({ headTop, eyeTop, brimRy: 4, crown: 20, lift: 2 }),
    hatBrim: r(f.rx * 0.66),
    charmY: r(scarfY + 6.5),
    charmX: 66,
    brimRy: 4,
    hatCrown: 20,
  }
}

function renderC1(si, mood, tier = 'lg', deco = null) {
  const f = c1Frame(si)
  const st = f.st
  const m = MOOD[mood]
  const sc = SCAL[si]
  const uid = `c1${si}${mood}${tier}`
  const L = matLayers(tier, mood)
  const shape = { e: 0.86, taper: 0.1, n: sc.n, amp: sc.amp, phase: sc.phase }
  const body = ringPath({ ...shape, rx: st.rx, ry: st.ry, cy: f.cy, ampScale: 0.3 })
  const scallop = ringPath({ ...shape, rx: st.rx, ry: st.ry, cy: f.cy, off: 0.6, ampScale: 1.2 })
  const outer = ringPath({ ...shape, rx: st.rx, ry: st.ry, cy: f.cy, off: 2.4, cyOff: 1.2, ampScale: 1.35 })
  const middle = ringPath({ ...shape, rx: st.rx, ry: st.ry, cy: f.cy, off: 1.2, cyOff: 0.6, ampScale: 0.95 })

  // 尾鳍：从身体右下方探出（破对称），心情下垂
  const flukeX = CX + st.rx * 0.55
  const flukeY = f.cy + st.ry * 0.72
  const fluke = `<g transform="translate(${r(flukeX)} ${r(flukeY)}) rotate(${r(118 + m.tail * 0.9)})"><path d="${leafPath(st.fluke, 4.2)}" fill="#F2DCBE"/><path d="${leafPath(st.fluke * 0.62, 2.4)}" fill="#FFF3DE" transform="translate(0 -1.5)"/></g>`

  // 鳍肢：以肩点为轴，心情改角度
  const flippers = [-1, 1]
    .map((s) => {
      const x = CX + s * st.rx * 0.9
      const y = f.cy + st.ry * 0.48
      const deg = s * (26 + m.earDelta * 1.1)
      return `<g transform="rotate(${r(deg)} ${r(x)} ${r(y)})"><g class="sway" style="transform-origin:${r(x)}px ${r(y)}px;--sway-deg:1.6deg;--sway-period:2600ms;--sway-delay:0ms"><ellipse cx="${r(x)}" cy="${r(y)}" rx="6" ry="${r(st.flip)}" fill="${C.ear}" transform="rotate(${s * 12} ${r(x)} ${r(y)})"/></g></g>`
    })
    .join('')

  const belly = st.belly
    ? `<ellipse cx="${CX}" cy="${r(f.cy + st.ry * 0.55)}" rx="${r(st.rx * 0.58)}" ry="${r(st.ry * 0.34)}" fill="${C.belly}" opacity=".55"/>`
    : ''
  const muzzle = `<ellipse cx="${CX}" cy="${r(f.mouthY + 0.4)}" rx="${r(f.eyeRx * 1.15 * st.muzzle)}" ry="${r(f.eyeRy * 0.42)}" fill="#FFFFFF" opacity=".5"/>`
  const nose = `<path d="M ${r(CX - 2.4)} ${r(f.mouthY - f.eyeRy * 0.62)} Q ${CX} ${r(f.mouthY - f.eyeRy * 0.62 - 1.2)} ${r(CX + 2.4)} ${r(f.mouthY - f.eyeRy * 0.62)} Q ${r(CX + 1.2)} ${r(f.mouthY - f.eyeRy * 0.62 + 1.6)} ${CX} ${r(f.mouthY - f.eyeRy * 0.62 + 2)} Q ${r(CX - 1.2)} ${r(f.mouthY - f.eyeRy * 0.62 + 1.6)} ${r(CX - 2.4)} ${r(f.mouthY - f.eyeRy * 0.62)} Z" fill="${C.ink}" opacity=".88"/>`
  const whiskers = st.whisker && tier !== 'xs'
    ? [-1, 1]
        .map((s) =>
          [0, 1, 2]
            .map((k) => {
              const x = CX + s * (f.eyeRx * 1.05 + 1.2 + k * 2.4)
              const y = f.mouthY - 1.4 + s * 0 - 1.2 + k * 1.5 + m.cheekDy * 0.4
              return `<circle cx="${r(x)}" cy="${r(y)}" r="0.55" fill="${C.ink}" opacity=".3"/>`
            })
            .join(''),
        )
        .join('')
    : ''

  const clip = `<clipPath id="${uid}-clip"><path d="${body}"/></clipPath>`
  const aura = si === 3 ? auraSvg({ cx: CX, cy: f.cy, rad: st.rx + 15, hiId: `${uid}-hi`, mood }) : ''
  const glints = L.glints > 0
    ? matGeo(f).glints.map((g) => `<path d="${g.d}" fill="${C.highlight}" opacity="${r(g.op * L.glints)}"/>`).join('')
    : ''

  const inner = `${shadowSvg(st.rx * 1.02, tier)}${reflectionSvg({ uid, path: body, tier, mood })}${aura}${fluke}
    ${L.outer > 0 ? `<path d="${outer}" fill="${C.fuzz}" opacity="${L.outer}"/>` : ''}
    ${L.middle > 0 ? `<path d="${middle}" fill="${C.fuzz}" opacity="${L.middle}"/>` : ''}
    <path d="${scallop}" fill="#F7E3C7" opacity=".92"/>
    <path d="${body}" fill="url(#${uid}-body)"/>
    <path d="${body}" fill="url(#${uid}-tone)" opacity="${PAL[mood].tone}"/>
    ${specksSvg({ frame: f, si, mood, clipId: `${uid}-clip` })}
    <g clip-path="url(#${uid}-clip)">${belly}${muzzle}</g>
    ${matGroup({ uid, frame: f, mood, tier })}
    <path d="${body}" fill="none" stroke="url(#${uid}-rim)" stroke-width="1.8"/>
    ${flippers}${glints}
    ${faceSvg({ uid, frame: f, mood, mouthScale: 0.78, clipId: `${uid}-clip` })}
    ${nose}${whiskers}
    ${decoSvg(deco, c1Anchors(si))}
  `
  return `<svg viewBox="0 0 120 120" role="img" aria-label="糯米海豹 阶段${si + 1} ${mood}">${matDefs(uid, f, mood)}<defs>${clip}</defs><g class="pose" transform="translate(0 ${m.dy}) rotate(${m.tilt} 60 104) translate(60 104) scale(${m.sc}) translate(-60 -104)">${inner}</g></svg>`
}

/* ------------------------------------------------------------------ *
 * 6. C2 · 豆豆雀（头身分离型）
 * ------------------------------------------------------------------ */

const C2_ST = [
  { headRx: 17, bodyRx: 15, bodyRy: 15, eyeRx: 6.2, eyeGap: 16.1, crest: 1, tail: 1, legLen: 3 },
  { headRx: 18.5, bodyRx: 17, bodyRy: 17.5, eyeRx: 6.9, eyeGap: 17.9, crest: 2, tail: 2, legLen: 3.5 },
  { headRx: 20, bodyRx: 19, bodyRy: 20, eyeRx: 7.6, eyeGap: 19.8, crest: 3, tail: 3, legLen: 4 },
  { headRx: 21.5, bodyRx: 21, bodyRy: 22.5, eyeRx: 8.3, eyeGap: 21.6, crest: 3, tail: 3, legLen: 4.5 },
]
const C2_FORMS = ['豆豆崽', '学飞雀', '圆胸雀', '翎雀']

function c2Frame(si) {
  const st = C2_ST[si]
  const headRy = st.headRx * 0.96
  const bodyBottom = GROUND - 2
  const bodyCy = bodyBottom - st.bodyRy
  const headCy = bodyCy - st.bodyRy * 0.8 - headRy * 0.58
  const eyeRy = st.eyeRx * 1.32
  const eyeY = headCy - headRy * 0.05
  return {
    st, headRx: st.headRx, headRy, headCy,
    bodyRx: st.bodyRx, bodyRy: st.bodyRy, bodyCy, bodyBottom,
    eyeY, eyeRx: st.eyeRx, eyeRy, eyeGap: st.eyeGap,
    beakY: eyeY + headRy * 0.42,
    mouthY: eyeY + headRy * 0.42 + 4.4,
    cheekY: eyeY + eyeRy * 0.95,
    cheekOffset: st.eyeRx * 0.62,
    neckY: headCy + headRy * 0.95,
  }
}

function c2Anchors(si) {
  const f = c2Frame(si)
  return {
    scarfY: r(f.neckY),
    scarfHalfWidth: r(Math.min(f.headRx, f.bodyRx) * 0.95),
    hatY: hatYFor({ headTop: f.headCy - f.headRy, eyeTop: f.eyeY - f.eyeRy, brimRy: 5, crown: 20, lift: 6 }),
    hatBrim: r(f.headRx * 0.78),
    charmY: r(f.neckY + 11),
    brimRy: 5,
    hatCrown: 20,
  }
}

function renderC2(si, mood, tier = 'lg', deco = null) {
  const f = c2Frame(si)
  const st = f.st
  const m = MOOD[mood]
  const sc = SCAL[si]
  const uid = `c2${si}${mood}${tier}`
  const L = matLayers(tier, mood)
  const headShape = { e: 1, taper: 0.04, n: sc.n, amp: sc.amp, phase: sc.phase }
  const head = ringPath({ ...headShape, rx: f.headRx, ry: f.headRy, cy: f.headCy, ampScale: 0.3 })
  const headScal = ringPath({ ...headShape, rx: f.headRx, ry: f.headRy, cy: f.headCy, off: 0.6, ampScale: 1.2 })
  const headOuter = ringPath({ ...headShape, rx: f.headRx, ry: f.headRy, cy: f.headCy, off: 2.4, cyOff: 1.2, ampScale: 1.35 })
  const headMiddle = ringPath({ ...headShape, rx: f.headRx, ry: f.headRy, cy: f.headCy, off: 1.2, cyOff: 0.6, ampScale: 0.95 })
  const bodyShape = { e: 0.85, taper: 0.06, n: sc.n, amp: sc.amp, phase: sc.phase }
  const body = ringPath({ ...bodyShape, rx: f.bodyRx, ry: f.bodyRy, cy: f.bodyCy, ampScale: 0.3 })
  const bodyAO = `<ellipse cx="${CX}" cy="${r(f.bodyCy + 0.62 * f.bodyRy)}" rx="${r(0.92 * f.bodyRx)}" ry="${r(0.55 * f.bodyRy)}" fill="url(#${uid}-ao)" opacity="1"/>`
  const breast = `<ellipse cx="${CX}" cy="${r(f.bodyCy - f.bodyRy * 0.22)}" rx="${r(f.bodyRx * 0.54)}" ry="${r(f.bodyRy * 0.5)}" fill="${C.belly}" opacity=".5"/>`

  // 腿 + 爪：一条路径一段，缩到 48px 也不掉
  const legs = [-1, 1]
    .map((s) => {
      const x = CX + s * f.bodyRx * 0.42
      const y0 = f.bodyBottom - 1
      return `<path d="M ${r(x)} ${r(y0)} L ${r(x)} ${GROUND - 1} M ${r(x - 2.2)} ${r(GROUND - 0.4)} L ${r(x)} ${r(GROUND - 1)} L ${r(x + 2.2)} ${r(GROUND - 0.4)}" fill="none" stroke="${C.foot}" stroke-width="2.4" stroke-linecap="round"/>`
    })
    .join('')

  // 尾羽：右侧破对称，露出体外，心情改角度
  const tailBaseX = CX + f.bodyRx * 0.86
  const tailBaseY = f.bodyCy + f.bodyRy * 0.42
  const tailFeathers = Array.from({ length: st.tail }, (_, k) => {
    const deg = 30 + k * 16 + m.tail * 0.9
    return `<g transform="translate(${r(tailBaseX)} ${r(tailBaseY)}) rotate(${r(deg)})"><g class="sway" style="transform-origin:${r(tailBaseX)}px ${r(tailBaseY)}px;--sway-deg:2.4deg;--sway-period:2600ms"><path d="${leafPath(12 - k * 1.2, 3.2 - k * 0.3)}" fill="#EFD3AE"/></g></g>`
  }).join('')

  // 翅：贴在身体两侧，心情改收/张
  const wings = [-1, 1]
    .map((s) => {
      const x = CX + s * f.bodyRx * 0.82
      const y = f.bodyCy - f.bodyRy * 0.08
      const deg = s * (16 + m.earDelta * 0.9)
      return `<g transform="translate(${r(x)} ${r(y)}) rotate(${r(deg)})"><g class="sway" style="transform-origin:${r(x)}px ${r(y)}px;--sway-deg:1.4deg;--sway-period:5200ms;--sway-delay:120ms"><path d="${leafPath(f.bodyRy * 0.78, f.bodyRx * 0.36)}" fill="#F0D8B8" opacity=".95" transform="scale(${s},1)"/></g></g>`
    })
    .join('')

  // 羽冠：头顶 1–3 片，心情改张合
  const crestBase = { x: CX, y: f.headCy - f.headRy + 1.5 }
  const crestSlots = st.crest === 1 ? [0] : st.crest === 2 ? [-1, 1] : [-1, 0, 1]
  const crest = crestSlots
    .map((s) => {
      const deg = s * (30 + m.earDelta * 1.5)
      const len = 8 + si * 1.2 + (s === 0 ? 1.6 : 0)
      return `<g transform="translate(${r(crestBase.x + s * 3.2)} ${r(crestBase.y)}) rotate(${r(deg)})"><g class="sway" style="transform-origin:${r(crestBase.x)}px ${r(crestBase.y)}px;--sway-deg:2deg;--sway-period:5200ms;--sway-delay:120ms"><path d="${leafPath(len, 2.8)}" fill="${C.crest}"/></g></g>`
    })
    .join('')

  // 喙：一整个图元，上下喙之间的缝沿用嘴线（corner 直接改喙角）
  const beakHalf = 3.6 + si * 0.3
  const beakLen = 5.2 + si * 0.6
  const beak = `<path d="M ${r(CX - beakHalf)} ${r(f.beakY)} Q ${CX} ${r(f.beakY - 1.4)} ${r(CX + beakHalf)} ${r(f.beakY)} Q ${r(CX + beakHalf * 0.8)} ${r(f.beakY + beakLen * 0.72)} ${CX} ${r(f.beakY + beakLen)} Q ${r(CX - beakHalf * 0.8)} ${r(f.beakY + beakLen * 0.72)} ${r(CX - beakHalf)} ${r(f.beakY)} Z" fill="${C.beak}"/>`
  const beakLine = `<path d="M ${r(CX - beakHalf * 0.82)} ${r(f.beakY + beakLen * 0.42 + m.corner * 0.7)} Q ${CX} ${r(f.beakY + beakLen * 0.52 + m.corner * 0.7)} ${r(CX + beakHalf * 0.82)} ${r(f.beakY + beakLen * 0.42 + m.corner * 0.7)}" fill="none" stroke="${C.beakDeep}" stroke-width="1.2" stroke-linecap="round"/>`

  const clipPaths = `<path d="${head}"/><path d="${body}"/>`
  const clip = `<clipPath id="${uid}-clip">${clipPaths}</clipPath>`
  const aura = si === 3
    ? auraSvg({
        cx: CX,
        cy: (f.headCy + f.bodyCy) / 2,
        rad: Math.max(f.headRx, f.bodyRx) + 15,
        hiId: `${uid}-hi`,
        mood,
      })
    : ''
  const glints = L.glints > 0
    ? matGeo({ rx: f.headRx, ry: f.headRy, cy: f.headCy }).glints.map((g) => `<path d="${g.d}" fill="${C.highlight}" opacity="${r(g.op * L.glints)}"/>`).join('')
    : ''

  const inner = `${shadowSvg(f.bodyRx, tier)}${reflectionSvg({ uid, path: body, tier, mood })}${aura}${tailFeathers}
    <path d="${body}" fill="url(#${uid}-body)"/>
    <path d="${body}" fill="url(#${uid}-tone)" opacity="${PAL[mood].tone}"/>
    <g clip-path="url(#${uid}-clip)">${bodyAO}${breast}</g>
    <path d="${body}" fill="none" stroke="url(#${uid}-rim)" stroke-width="1.8"/>
    ${legs}${wings}
    ${L.outer > 0 ? `<path d="${headOuter}" fill="${C.fuzz}" opacity="${L.outer}"/>` : ''}
    ${L.middle > 0 ? `<path d="${headMiddle}" fill="${C.fuzz}" opacity="${L.middle}"/>` : ''}
    <path d="${headScal}" fill="#F7E3C7" opacity=".92"/>
    <path d="${head}" fill="url(#${uid}-body)"/>
    <path d="${head}" fill="url(#${uid}-tone)" opacity="${PAL[mood].tone}"/>
    ${specksSvg({ frame: { ...f, cy: f.headCy, ry: f.headRy, rx: f.headRx }, si, mood, clipId: `${uid}-clip` })}
    ${matGroup({ uid, frame: { rx: f.headRx, ry: f.headRy, cy: f.headCy, eyeY: f.eyeY, eyeRx: f.eyeRx, eyeRy: f.eyeRy, eyeGap: f.eyeGap, mouthY: f.mouthY }, mood, tier })}
    <path d="${head}" fill="none" stroke="url(#${uid}-rim)" stroke-width="1.8"/>
    ${glints}${beak}${crest}
    ${faceSvg({ uid, frame: f, mood, mouthMode: 'none', clipId: `${uid}-clip`, cheekRx: 6.8 })}
    ${beakLine}
    ${decoSvg(deco, c2Anchors(si))}
  `
  return `<svg viewBox="0 0 120 120" role="img" aria-label="豆豆雀 阶段${si + 1} ${mood}">${matDefs(uid, { rx: f.headRx, ry: f.headRy, cy: f.headCy }, mood)}<defs>${clip}</defs><g class="pose" transform="translate(0 ${m.dy}) rotate(${m.tilt} 60 104) translate(60 104) scale(${m.sc}) translate(-60 -104)">${inner}</g></svg>`
}

/* ------------------------------------------------------------------ *
 * 7. C3 · 盘豆蛇（纵向细长型）
 * ------------------------------------------------------------------ */

const C3_ST = [
  { torsoRx: 12, torsoRy: 14, headRx: 16, headRy: 14, eyeRx: 5.4, eyeGap: 14.6, coilR: 15, rows: 0 },
  { torsoRx: 13.5, torsoRy: 18, headRx: 18, headRy: 15.5, eyeRx: 6, eyeGap: 16.2, coilR: 17, rows: 1 },
  { torsoRx: 15, torsoRy: 21, headRx: 20, headRy: 17, eyeRx: 6.6, eyeGap: 17.8, coilR: 19, rows: 2 },
  { torsoRx: 16.5, torsoRy: 24, headRx: 22, headRy: 18.5, eyeRx: 7.2, eyeGap: 19.4, coilR: 21, rows: 3 },
]
const C3_FORMS = ['盘豆', '竹节豆', '长身豆', '灵豆']

function c3Frame(si) {
  const st = C3_ST[si]
  const coilCy = GROUND - st.coilR * 0.3
  const coilTop = coilCy - st.coilR * 0.55
  const torsoBottom = coilTop + 3
  const torsoCy = torsoBottom - st.torsoRy
  const headCy = torsoCy - st.torsoRy - st.headRy * 0.42
  const eyeRy = st.eyeRx * 1.32
  const eyeY = headCy + st.headRy * 0.02
  return {
    st, coilCy, coilTop, torsoBottom, torsoCy, torsoRx: st.torsoRx, torsoRy: st.torsoRy,
    headCy, headRx: st.headRx, headRy: st.headRy,
    eyeY, eyeRx: st.eyeRx, eyeRy, eyeGap: st.eyeGap,
    mouthY: eyeY + eyeRy * 1.02,
    cheekY: eyeY + eyeRy * 0.85,
    cheekOffset: st.eyeRx * 0.62,
    neckY: headCy + st.headRy * 0.95,
  }
}

function c3Anchors(si) {
  const f = c3Frame(si)
  return {
    scarfY: r(f.neckY),
    scarfHalfWidth: r(f.torsoRx * 0.9 + 3),
    hatY: hatYFor({ headTop: f.headCy - f.headRy, eyeTop: f.eyeY - f.eyeRy, brimRy: 4.4, crown: 14, lift: 1.5 }),
    hatBrim: r(f.headRx * 0.8),
    charmY: r(f.neckY + 11),
    brimRy: 4.4,
    hatCrown: 14,
  }
}

function renderC3(si, mood, tier = 'lg', deco = null) {
  const f = c3Frame(si)
  const st = f.st
  const m = MOOD[mood]
  const sc = SCAL[si]
  const uid = `c3${si}${mood}${tier}`
  const L = matLayers(tier, mood)

  const torsoShape = { e: 0.6, taper: 0.16, n: sc.n, amp: sc.amp * 0.7, phase: sc.phase }
  const torso = ringPath({ ...torsoShape, rx: st.torsoRx, ry: st.torsoRy, cy: f.torsoCy, ampScale: 0.25 })
  const torsoOuter = ringPath({ ...torsoShape, rx: st.torsoRx, ry: st.torsoRy, cy: f.torsoCy, off: 1.8, ampScale: 1.1 })
  const headShape = { e: 1, taper: 0.05, n: sc.n, amp: sc.amp, phase: sc.phase }
  const head = ringPath({ ...headShape, rx: st.headRx, ry: st.headRy, cy: f.headCy, ampScale: 0.3 })
  const headScal = ringPath({ ...headShape, rx: st.headRx, ry: st.headRy, cy: f.headCy, off: 0.6, ampScale: 1.2 })
  const headOuter = ringPath({ ...headShape, rx: st.headRx, ry: st.headRy, cy: f.headCy, off: 2.4, cyOff: 1.2, ampScale: 1.35 })
  const headMiddle = ringPath({ ...headShape, rx: st.headRx, ry: st.headRy, cy: f.headCy, off: 1.2, cyOff: 0.6, ampScale: 0.95 })

  // 盘绕基座：实心盘（保证 48px 不散）+ 一道粗螺线（读作绕起来的身子）+ 尾尖
  const coilRings = si >= 2 ? 2 : 1
  const coilDiscs = Array.from({ length: coilRings }, (_, k) => {
    const rr = st.coilR - k * 4.4
    return `<ellipse cx="${CX}" cy="${r(f.coilCy - k * 3.4)}" rx="${r(rr)}" ry="${r(rr * 0.52)}" fill="url(#${uid}-body)"/>`
  }).join('')
  const coilSpiral = `<path d="${spiralPath({ cx: CX, cy: f.coilCy, r0: st.coilR * 0.28, r1: st.coilR * 0.86, turns: 1.3 + si * 0.08 })}" fill="none" stroke="#EFD4AC" stroke-width="${r(st.coilR * 0.26)}" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>`
  const coilTip = `<path d="${leafPath(7, 2.2)}" fill="#F2DCBE" transform="translate(${r(CX + st.coilR * 0.9)} ${r(f.coilCy + st.coilR * 0.16)}) rotate(118)"/>`

  const scales = Array.from({ length: st.rows }, (_, k) => {
    const y = f.torsoCy - st.torsoRy * 0.42 + k * (st.torsoRy * 0.44)
    const w = st.torsoRx * 0.86
    return `<path d="M ${r(CX - w)} ${r(y)} Q ${CX} ${r(y + 2.2)} ${r(CX + w)} ${r(y)}" fill="none" stroke="${C.scale}" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="2.4 2" opacity=".55"/>`
  }).join('')
  const ventral = `<path d="M ${r(CX - st.torsoRx * 0.42)} ${r(f.neckY + 3)} Q ${CX} ${r(f.neckY + 5)} ${r(CX + st.torsoRx * 0.42)} ${r(f.neckY + 3)} L ${r(CX + st.torsoRx * 0.5)} ${r(f.torsoCy + st.torsoRy * 0.3)} Q ${CX} ${r(f.torsoCy + st.torsoRy * 0.42)} ${r(CX - st.torsoRx * 0.5)} ${r(f.torsoCy + st.torsoRy * 0.3)} Z" fill="${C.ventral}" opacity=".5"/>`

  const tongue = (mood === 'happy' || mood === 'normal')
    ? `<path d="M ${CX} ${r(f.mouthY + 0.8)} L ${CX} ${r(f.mouthY + 3.6)} M ${CX} ${r(f.mouthY + 3.6)} L ${r(CX - 1.4)} ${r(f.mouthY + 5)} M ${CX} ${r(f.mouthY + 3.6)} L ${r(CX + 1.4)} ${r(f.mouthY + 5)}" fill="none" stroke="${C.tongue}" stroke-width="1.1" stroke-linecap="round" opacity=".85"/>`
    : ''

  // 阶段 4 的额角：与耳角同一情绪轴（earDelta 直接映射）
  const horn = si === 3
    ? `<g transform="translate(${CX} ${r(f.headCy - f.headRy + 1)}) rotate(${r(m.earDelta * 0.8)})"><g class="sway" style="transform-origin:${CX}px ${r(f.headCy - f.headRy + 1)}px;--sway-deg:2deg;--sway-period:5200ms"><path d="${leafPath(7, 1.8)}" fill="${C.horn}" stroke="${C.hornDeep}" stroke-width="0.8"/></g></g>`
    : ''

  const coilScale = 1 - m.earDelta * 0.0025
  const headTilt = m.earDelta * 0.45
  const clip = `<clipPath id="${uid}-clip"><path d="${torso}"/><path d="${head}"/></clipPath><clipPath id="${uid}-clipHead"><path d="${head}"/></clipPath>`
  const aura = si === 3
    ? auraSvg({ cx: CX, cy: (f.headCy + f.torsoBottom) / 2, rad: Math.max(st.headRx, st.torsoRx) + 15, hiId: `${uid}-hi`, mood })
    : ''
  const glints = L.glints > 0
    ? matGeo({ rx: st.headRx, ry: st.headRy, cy: f.headCy }).glints.map((g) => `<path d="${g.d}" fill="${C.highlight}" opacity="${r(g.op * L.glints)}"/>`).join('')
    : ''

  const inner = `${shadowSvg(st.coilR * 0.98, tier)}${reflectionSvg({ uid, path: torso, tier, mood })}${aura}
    <g class="coil" style="transform-origin:${CX}px ${r(GROUND)}px" transform="scale(${r(coilScale)})">${coilDiscs}${coilSpiral}${coilTip}</g>
    ${L.outer > 0 ? `<path d="${torsoOuter}" fill="${C.fuzz}" opacity="0.3"/>` : ''}
    <path d="${torso}" fill="url(#${uid}-body)"/>
    <path d="${torso}" fill="url(#${uid}-tone)" opacity="${PAL[mood].tone}"/>
    <g clip-path="url(#${uid}-clip)">${ventral}${scales}</g>
    <path d="${torso}" fill="none" stroke="url(#${uid}-rim)" stroke-width="1.6"/>
    ${L.outer > 0 ? `<path d="${headOuter}" fill="${C.fuzz}" opacity="0.38"/>` : ''}
    ${L.middle > 0 ? `<path d="${headMiddle}" fill="${C.fuzz}" opacity="0.4"/>` : ''}
    <path d="${headScal}" fill="#F7E3C7" opacity=".92"/>
    <g transform="rotate(${r(headTilt)} ${CX} ${r(f.neckY)})">
      <path d="${head}" fill="url(#${uid}-body)"/>
      <path d="${head}" fill="url(#${uid}-tone)" opacity="${PAL[mood].tone}"/>
      ${specksSvg({ frame: { ...f, cy: f.headCy, ry: f.headRy, rx: st.headRx }, si, mood, clipId: `${uid}-clip` })}
      ${matGroup({ uid, frame: { rx: st.headRx, ry: st.headRy, cy: f.headCy }, mood, tier, clipId: `${uid}-clipHead` })}
      <path d="${head}" fill="none" stroke="url(#${uid}-rim)" stroke-width="1.8"/>
      ${glints}${horn}${tongue}
      ${faceSvg({ uid, frame: f, mood, mouthScale: 0.86, clipId: `${uid}-clipHead`, cheekRx: 6.4 })}
    </g>
    ${decoSvg(deco, c3Anchors(si))}
  `
  return `<svg viewBox="0 0 120 120" role="img" aria-label="盘豆蛇 阶段${si + 1} ${mood}">${matDefs(uid, { rx: st.headRx, ry: st.headRy, cy: f.headCy }, mood)}<defs>${clip}</defs><g class="pose" transform="translate(0 ${m.dy}) rotate(${m.tilt} 60 104) translate(60 104) scale(${m.sc}) translate(-60 -104)">${inner}</g></svg>`
}

/* ------------------------------------------------------------------ *
 * 8. 统计：节点数 / 复用率 / 锚点实算
 * ------------------------------------------------------------------ */

const CHARS = [
  { key: 'a', name: '现行 · 麻薯团子', en: 'Mochi Blob（基线）', render: renderA, forms: A_FORMS, anchors: aAnchors },
  { key: 'c1', name: 'C1 · 糯米海豹', en: 'Mochi Seal · 圆润一体型', render: renderC1, forms: C1_FORMS, anchors: c1Anchors },
  { key: 'c2', name: 'C2 · 豆豆雀', en: 'Bean Sparrow · 头身分离型', render: renderC2, forms: C2_FORMS, anchors: c2Anchors },
  { key: 'c3', name: 'C3 · 盘豆蛇', en: 'Coil Bean · 纵向细长型', render: renderC3, forms: C3_FORMS, anchors: c3Anchors },
]

function nodeCount(svg) {
  const body = svg.split('</defs>').pop() || ''
  return (body.match(/<(path|ellipse|circle|rect)\b/g) || []).length
}

const counts = {}
for (const ch of CHARS) {
  const list = []
  for (let si = 0; si < 4; si += 1) {
    for (const mood of MOODS) list.push(nodeCount(ch.render(si, mood, 'lg')))
  }
  counts[ch.key] = { min: Math.min(...list), max: Math.max(...list), s4: nodeCount(ch.render(3, 'happy', 'lg')) }
}

const anchorRows = {}
for (const ch of CHARS) {
  anchorRows[ch.key] = [0, 1, 2, 3].map((si) => ch.anchors(si))
}

/* ------------------------------------------------------------------ *
 * 9. 页面拼装
 * ------------------------------------------------------------------ */

function grid(ch) {
  let out = '<div class="grid"><div class="corner"></div>'
  for (let i = 0; i < 4; i += 1) out += `<div class="gh"><b>阶段 ${i + 1}</b><span>${ch.forms[i]}</span></div>`
  for (const mood of MOODS) {
    out += `<div class="rh"><b>${mood}</b><span>${MOOD_ZH[mood]}</span></div>`
    for (let i = 0; i < 4; i += 1) out += `<div class="cell">${ch.render(i, mood)}</div>`
  }
  return `${out}</div>`
}

function sizeStrip(ch, tier, px) {
  let out = `<div class="sizestrip" data-px="${px}">`
  for (let i = 0; i < 4; i += 1) {
    out += `<figure><div class="s${px}">${ch.render(i, 'happy', tier)}</div><figcaption>阶段 ${i + 1}</figcaption></figure>`
  }
  out += '</div>'
  return out
}

function compareRows() {
  return CHARS.map((ch) => `
    <div class="crow crow--${ch.key}">
      <div class="cname"><b>${ch.name}</b><span>${ch.en}</span></div>
      <div class="carts">${[0, 1, 2, 3].map((i) => `<div class="cell">${ch.render(i, 'happy')}</div>`).join('')}</div>
      <div class="ctiny">
        <div class="tinyrow">${[0, 1, 2, 3].map((i) => `<div class="t60">${ch.render(i, 'happy', 'sm')}</div>`).join('')}<span class="tlabel">60px</span></div>
        <div class="tinyrow">${[0, 1, 2, 3].map((i) => `<div class="t48">${ch.render(i, 'happy', 'xs')}</div>`).join('')}<span class="tlabel">48px</span></div>
      </div>
    </div>`).join('')
}

const anchorTable = (key) => {
  const rows = anchorRows[key]
  return `<table class="mini">
    <thead><tr><th>阶段</th><th>scarfY</th><th>围巾半宽</th><th>hatY</th><th>帽檐半宽</th><th>charmY</th></tr></thead>
    <tbody>${rows.map((a, i) => `<tr><td>${i + 1}</td><td>${a.scarfY}</td><td>${a.scarfHalfWidth}</td><td>${r(a.hatY)}</td><td>${a.hatBrim}</td><td>${a.charmY}${a.charmX && a.charmX !== CX ? `（x=${a.charmX}）` : ''}</td></tr>`).join('')}</tbody>
  </table>`
}

const decoDemo = (ch) => `<div class="deco-row">
  ${['scarf', 'straw-hat', 'star-charm'].map((d) => `<figure><div class="deco-cell">${ch.render(3, 'happy', 'lg', d)}</div><figcaption>${d === 'scarf' ? '小围巾' : d === 'straw-hat' ? '草帽' : '星星挂饰'}</figcaption></figure>`).join('')}
</div>`

const demoRow = () => `<div class="demo-row">
  ${CHARS.map((ch) => `<figure class="demo"><div class="demo-cell">${ch.render(3, 'happy')}</div><figcaption>${ch.name}</figcaption></figure>`).join('')}
</div>`

const page = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>日日喂 · 宠物形象候选（C1 海豹 / C2 雀 / C3 蛇）× 4 阶段 × 4 心情</title>
<style>
  :root { --bg:#f7f8fa; --surface:#fff; --text:#323233; --secondary:#646566; --tertiary:#969799; --primary:#07c160; --primary-deep:#056c37; --border:#ebedf0; --radius:16px; --shadow:0 6px 20px rgba(100,101,102,.06); }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--text); font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif; -webkit-font-smoothing:antialiased; }
  .wrap { max-width:1180px; margin:0 auto; padding:40px 20px 72px; }
  h1 { font-size:32px; margin:0 0 10px; letter-spacing:-.01em; }
  h2 { font-size:21px; margin:0 0 6px; display:flex; align-items:center; gap:10px; }
  h2::before { content:""; width:4px; height:19px; border-radius:2px; background:var(--primary); }
  h3 { font-size:16px; margin:0 0 8px; }
  p { line-height:1.75; color:var(--secondary); margin:0 0 10px; }
  .lead { font-size:15px; max-width:860px; }
  .chips { display:flex; flex-wrap:wrap; gap:8px; margin:18px 0 0; }
  .chip { padding:5px 12px; border-radius:999px; background:#eef8f2; color:var(--primary-deep); font-size:12px; }
  .chip--warn { background:#fff7e8; color:#8a5a14; }
  section { margin-top:44px; }
  .card { background:var(--surface); border-radius:var(--radius); box-shadow:var(--shadow); padding:24px; }
  table { width:100%; border-collapse:collapse; margin-top:14px; background:var(--surface); border-radius:14px; overflow:hidden; box-shadow:var(--shadow); }
  th, td { padding:10px 13px; text-align:left; font-size:13px; border-bottom:1px solid var(--border); vertical-align:top; }
  th { background:#fafcfb; font-weight:600; color:var(--secondary); }
  tr:last-child td { border-bottom:none; }
  table.mini { box-shadow:none; margin-top:10px; background:#fbfcfd; border-radius:10px; }
  table.mini th, table.mini td { padding:7px 10px; font-size:12px; }
  .ok { color:#07803f; font-weight:700; }
  .half { color:#b4741c; font-weight:700; }
  .no { color:#c0392b; font-weight:700; }
  .dir { background:var(--surface); border-radius:var(--radius); box-shadow:var(--shadow); padding:24px; margin-top:18px; }
  .dir-head { display:flex; flex-wrap:wrap; align-items:baseline; gap:10px; margin-bottom:6px; }
  .dir-head h3 { font-size:19px; margin:0; }
  .dir-head .en { color:var(--tertiary); font-size:12px; letter-spacing:.06em; }
  .tags { display:flex; flex-wrap:wrap; gap:6px; margin:10px 0 4px; }
  .tag { font-size:11px; padding:3px 9px; border-radius:999px; background:#f2f3f5; color:var(--secondary); }
  .traits { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px 24px; margin:14px 0 6px; }
  .traits div { font-size:13px; line-height:1.7; color:var(--secondary); }
  .traits b { color:var(--text); font-weight:600; }
  .grid { display:grid; grid-template-columns:66px repeat(4,minmax(0,1fr)); gap:8px; margin-top:18px; }
  .gh { text-align:center; font-size:12px; color:var(--secondary); padding-bottom:4px; }
  .gh b { display:block; font-size:13px; color:var(--text); }
  .gh span { font-size:11px; color:var(--tertiary); }
  .rh { display:flex; flex-direction:column; justify-content:center; align-items:flex-end; padding-right:8px; font-size:12px; color:var(--secondary); }
  .rh b { font-size:12px; color:var(--text); font-weight:600; }
  .rh span { font-size:10px; color:var(--tertiary); }
  .cell { border-radius:14px; overflow:hidden; background:#fbfcfd; padding:4px; }
  .cell svg { display:block; width:100%; height:auto; }
  .crow { background:var(--surface); border-radius:14px; box-shadow:var(--shadow); padding:16px; margin-top:12px; display:grid; grid-template-columns:150px minmax(0,1fr) 232px; gap:16px; align-items:center; }
  .crow--a { background:#fffaf1; }
  .crow--c1 { background:#fffdf7; }
  .crow--c2 { background:#f8fbf6; }
  .crow--c3 { background:#f9f7ff; }
  .cname b { display:block; font-size:14px; }
  .cname span { font-size:11px; color:var(--tertiary); }
  .carts { display:grid; grid-template-columns:repeat(4,1fr); gap:6px; }
  .ctiny { display:flex; flex-direction:column; gap:6px; }
  .tinyrow { display:flex; align-items:flex-end; gap:6px; }
  .t60 svg { width:60px; height:60px; display:block; }
  .t48 svg { width:48px; height:48px; display:block; }
  .tlabel { font-size:10px; color:var(--tertiary); padding-bottom:2px; }
  .sizestrip { display:flex; gap:18px; align-items:flex-end; margin-top:16px; padding-top:12px; border-top:1px dashed var(--border); }
  .sizestrip figure { margin:0; text-align:center; }
  .sizestrip figcaption { font-size:10px; color:var(--tertiary); margin-top:4px; }
  .s60 svg { width:60px; height:60px; display:block; }
  .s48 svg { width:48px; height:48px; display:block; }
  .deco-row { display:flex; gap:14px; margin-top:14px; }
  .deco-row figure { margin:0; text-align:center; }
  .deco-cell { width:132px; border-radius:12px; background:#fbfcfd; padding:4px; }
  .deco-cell svg { display:block; width:100%; height:auto; }
  .deco-row figcaption { font-size:10px; color:var(--tertiary); margin-top:4px; }
  .demo-row { display:grid; grid-template-columns:repeat(4,1fr); gap:14px; margin-top:16px; }
  .demo { margin:0; text-align:center; }
  .demo-cell { background:#fbfcfd; border-radius:14px; padding:6px; }
  .demo-cell svg { display:block; width:100%; height:auto; }
  .demo figcaption { font-size:11px; color:var(--tertiary); margin-top:6px; }
  .pose { transform-box:view-box; }
  .demo .pose { transform-origin:60px 104px; animation:d-breath 3600ms cubic-bezier(.45,.05,.55,.95) infinite; }
  .demo .sway { animation:d-sway var(--sway-period,5200ms) ease-in-out var(--sway-delay,0ms) infinite; transform-box:view-box; }
  @keyframes d-breath { 0%,42%,100% { transform:scale(1,1) translateY(0); } 50%,58% { transform:scale(.989,1.022) translateY(-1px); } }
  @keyframes d-sway { 0%,100% { transform:rotate(calc(var(--sway-deg,1.2deg) * -1)); } 50% { transform:rotate(var(--sway-deg,1.2deg)); } }
  @media (prefers-reduced-motion: reduce) { .demo .pose,.demo .sway { animation:none; } }
  ul.plain { margin:8px 0 0; padding-left:20px; }
  ul.plain li { font-size:13px; line-height:1.85; color:var(--secondary); }
  ul.plain li b { color:var(--text); }
  .note { font-size:12.5px; line-height:1.8; color:var(--secondary); }
  .note b { color:var(--text); }
  .badge { display:inline-block; font-size:11px; padding:2px 8px; border-radius:999px; background:#eef8f2; color:var(--primary-deep); margin-left:6px; }
  .badge--mid { background:#fff7e8; color:#8a5a14; }
  .badge--high { background:#fff1f0; color:#c0392b; }
  .rec { background:linear-gradient(160deg,#f0fbf5,#fff 62%); border-radius:var(--radius); box-shadow:var(--shadow); padding:26px; margin-top:18px; }
  .hero { display:flex; gap:26px; align-items:center; margin-top:14px; flex-wrap:wrap; }
  .hero-art { width:200px; height:200px; border-radius:24px; background:radial-gradient(circle at 50% 40%,#fff7e8,#fffdf9 70%); padding:10px; box-shadow:var(--shadow); }
  .hero-art svg { width:100%; height:100%; display:block; }
  .hero-text { flex:1; min-width:280px; }
  footer { margin-top:40px; font-size:12px; color:var(--tertiary); line-height:1.9; }
  code { background:#f2f3f5; padding:1px 6px; border-radius:6px; font-size:12px; }
  @media (max-width:960px) {
    .crow { grid-template-columns:1fr; }
    .traits { grid-template-columns:1fr; }
    .grid { grid-template-columns:46px repeat(4,minmax(0,1fr)); gap:5px; }
    .demo-row { grid-template-columns:repeat(2,1fr); }
  }
</style>
</head>
<body>
<div class="wrap">
  <h1>宠物形象候选 · 三个新角色</h1>
  <p class="lead">给「多形象可选」做内容储备：三个候选都按同一套 S1 材质（20 层 / <code>PET_MATERIAL</code> 九系数 / T0–T3 红线 / 过曝口径）落地，都能直接喂给现有的 <code>stageIndex / mood / decoration</code> 三个入参。下方每个角色都是 4 阶段 × 4 心情，共 48 个内联 SVG，并附 60 / 48px 小尺寸条，可和现行麻薯团子逐阶段并排比较。</p>
  <div class="chips">
    <span class="chip">纯 SVG · 无位图 · 新增滤镜 0</span>
    <span class="chip">复用 S1 材质栈</span>
    <span class="chip">新增图元 ≤16 / 只</span>
    <span class="chip chip--warn">未改动仓库代码、阶段门槛、心情判定与数值</span>
  </div>

  <section>
    <h2>一、并排对比：同一材质，四种体态语言</h2>
    <p>四行分别是现行麻薯团子（基线）、C1 圆润一体、C2 头身分离、C3 纵向细长。每行左侧是 4 阶段原尺寸，右侧是同样四阶段的 60px 与 48px 缩略——小尺寸下还能不能一眼认出「这是同一只、且是哪一个角色」，是这轮最硬的门槛。</p>
    ${compareRows()}
    <p class="note" style="margin-top:14px"><b>读法：</b>先遮住五官只看剪影，再退到 48px 看轮廓。团子靠「圆 + 耳」；海豹靠「横向水滴 + 鳍」；豆豆雀靠「大圆头 + 小身 + 喙」；盘豆蛇靠「细长竖条 + 盘圈」。四个剪影在 48px 灰阶下互不混淆，这是能做成「可选形象」而不是「换色皮肤」的前提。</p>
  </section>

  <section>
    <h2>二、C1 · 糯米海豹 <span class="badge">圆润一体型</span></h2>
    <div class="dir">
      <div class="dir-head"><h3>C1 · 糯米海豹（Mochi Seal）</h3><span class="en">Ground-hugging blob</span></div>
      <div class="tags"><span class="tag">趴伏 · 低重心</span><span class="tag">奶白 · 蜜桃</span><span class="tag">单只节点 ${counts.c1.min}–${counts.c1.max}</span><span class="tag">难度 低</span></div>
      <p>把「团子」横过来、压低，加一对鳍和一条贴地尾鳍——同一团糯米，但体态语言从「站着等你」变成「趴着蹭你」。没有耳朵，靠吻部和鳍建立辨识，因此 48px 下的剪影比团子更宽、更矮，不会和团子撞脸。</p>
      <div class="traits">
        <div><b>成长叙事</b>：体积横着长；鳍肢 6.2→12、尾鳍 8→15.5；吻部斑块随阶段变宽（1.0→1.18）；胡须第 2 阶段才出现（只在 ≥88px 渲染）。</div>
        <div><b>记忆点</b>：① 横向水滴剪影 ② 吻部浅色斑块 + 小鼻 ③ 两侧鳍肢 + 贴地尾鳍。</div>
        <div><b>吸引人群</b>：想要「抱一下」的成年人、喜欢慵懒气质、对「被依赖」不敏感但很吃「柔软触感」的用户。</div>
        <div><b>情感投射</b>：喂养 = 投喂一只趴着的生物；断签看起来像「它趴着等你」，不像「它生你气」。</div>
        <div><b>心情表达</b>：鳍肢角度 26° + earDelta×1.1（happy 收、sad 摊开贴地）；尾鳍 tailRotate×0.9；胡须随 cheekDy 下沉。</div>
        <div><b>风险</b>：没有耳朵，情绪少一个「耳朵耷下来」的强信号，靠体态 + 尾鳍补；吻部斑块在 48px 会糊，需靠鳍的剪影承担辨识。</div>
      </div>
      ${grid(CHARS[1])}
      ${sizeStrip(CHARS[1], 'sm', 60)}
      ${sizeStrip(CHARS[1], 'xs', 48)}
      <h3 style="margin-top:22px">装饰锚点（按新几何重测，可直接写进 <code>petDecorationAnchors</code> 的候选分支）</h3>
      ${anchorTable('c1')}
      ${decoDemo(CHARS[1])}
      <p class="note" style="margin-top:12px"><b>公式：</b><code>scarfY = mouthY + 5.2</code>（吻部下方，保证不遮嘴）；<code>scarfHalfWidth = rx×0.9 + 2.5</code>；<code>hatY = cy − ry + 6</code>；<code>hatBrim = rx×0.66</code>；<code>charmY = min(scarfY + 9, 100)</code>，挂链向右偏 6 单位（允许的破对称）避让肚皮中线。</p>
    </div>
  </section>

  <section>
    <h2>三、C2 · 豆豆雀 <span class="badge badge--mid">头身分离型</span></h2>
    <div class="dir">
      <div class="dir-head"><h3>C2 · 豆豆雀（Bean Sparrow）</h3><span class="en">Head-body split</span></div>
      <div class="tags"><span class="tag">大头小身</span><span class="tag">暖米 · 橙喙</span><span class="tag">单只节点 ${counts.c2.min}–${counts.c2.max}</span><span class="tag">难度 中</span></div>
      <p>唯一一个「头身分离」的候选：大圆头 + 水滴身，中间靠围巾/颈部收窄断开。它给的是「回应感」——喙是硬结构，动起来有方向性，适合做「它扑过来」的喂养反馈。也是三个里唯一必须新写喙的。</p>
      <div class="traits">
        <div><b>成长叙事</b>：头身比 1.0→1.1→1.15→1.2（头越长越大），羽冠 1→2 片、尾羽 1→2→3 根、腿 3→4.5；喙 5.2→7.1 变长。</div>
        <div><b>记忆点</b>：① 大圆头压在蛋形身上 ② 橙喙 + 喙缝 ③ 头顶羽冠（sad 时外侧下垂）。</div>
        <div><b>吸引人群</b>：喜欢「互动感 / 有回应」的用户；养过鸟或喜欢小鸟的人；对「会扑过来」的动作反馈敏感的用户。</div>
        <div><b>情感投射</b>：喂养 = 手喂；断签时羽冠外耷、翅收拢，读作「它安静了」，不读作「它受伤」。</div>
        <div><b>心情表达</b>：冠角 = earDelta×1.5；翅角 16° + earDelta×0.9；尾羽 44° + tailRotate×0.9；喙缝 corner 直接复用 <code>PET_CRAFT.face.corner</code>。</div>
        <div><b>风险</b>：头身两个剪影 = 外绒/扇贝要做两份，4 阶段节点比团子多；喙在 48px 只剩 2×3px，需保证喙与头部明度差 ≥2 档。</div>
      </div>
      ${grid(CHARS[2])}
      ${sizeStrip(CHARS[2], 'sm', 60)}
      ${sizeStrip(CHARS[2], 'xs', 48)}
      <h3 style="margin-top:22px">装饰锚点</h3>
      ${anchorTable('c2')}
      ${decoDemo(CHARS[2])}
      <p class="note" style="margin-top:12px"><b>公式：</b><code>scarfY = headCy + headRy×0.95</code>（落在头身接缝，正好遮住两个剪影的交叠）；<code>scarfHalfWidth = min(headRx, bodyRx)×0.95</code>；<code>hatY = headCy − headRy + 6</code>；<code>hatBrim = headRx×0.78</code>；<code>charmY = scarfY + 11</code>。草帽与羽冠的绘制顺序为「帽在后、冠在前」，让冠从帽顶穿出，而不是压住冠。</p>
    </div>
  </section>

  <section>
    <h2>四、C3 · 盘豆蛇 <span class="badge badge--mid">纵向细长型</span></h2>
    <div class="dir">
      <div class="dir-head"><h3>C3 · 盘豆蛇（Coil Bean）</h3><span class="en">Vertical coil</span></div>
      <div class="tags"><span class="tag">竖条 · 盘绕</span><span class="tag">暖米 · 浅鳞</span><span class="tag">单只节点 ${counts.c3.min}–${counts.c3.max}</span><span class="tag">难度 中高</span></div>
      <p>直接把比例拉到纵向：躯干是竖着的胶囊，脑袋比躯干宽一档，底下盘 1–2 圈。这是三个里剪影差异最大、也最不像「团子换色」的一个；代价是没有手脚，喂养反馈的落点要重新设计（建议落在「盘圈收紧 + 头部前探」）。</p>
      <div class="traits">
        <div><b>成长叙事</b>：躯干 15→27 高、盘圈 1→2 圈、鳞带 0→3 条、额角仅阶段 4；头 32→44 宽，靠「头越来越大 + 身体越盘越高」表达长大。</div>
        <div><b>记忆点</b>：① 竖长剪影 + 盘圈基座 ② 比躯干宽一档的大头 ③ 腹甲浅带 + 3 条鳞带（≥60px）。</div>
        <div><b>吸引人群</b>：喜欢冷感 / 个性 / 「不甜腻」的用户；对毛绒无感但吃「安静陪伴」叙事的人。</div>
        <div><b>情感投射</b>：喂养 = 它抬头接住；断签 = 盘得更紧、头低一点，是「安静」而不是「生气」，符合温柔档。</div>
        <div><b>心情表达</b>：头部倾角 = earDelta×0.45（0→−2.7→+5.4→+9）；盘圈 scale = 1 − earDelta×0.0025；舌尖仅在 happy/normal 出现。</div>
        <div><b>风险</b>：鳞带是 dash 描边，48px 会消失（按档位关闭）；没有四肢，打卡/喂养的挤压反馈必须靠头部与盘圈两个轴完成。</div>
      </div>
      ${grid(CHARS[3])}
      ${sizeStrip(CHARS[3], 'sm', 60)}
      ${sizeStrip(CHARS[3], 'xs', 48)}
      <h3 style="margin-top:22px">装饰锚点</h3>
      ${anchorTable('c3')}
      ${decoDemo(CHARS[3])}
      <p class="note" style="margin-top:12px"><b>公式：</b><code>scarfY = headCy + headRy×0.95</code>（颈环，正好压住头与躯干的接缝）；<code>scarfHalfWidth = torsoRx×0.9 + 3</code>；<code>hatY = headCy − headRy + 1.5</code>（无耳，帽子直接扣在颅顶，须满足 <code>hatY + 4.4 ≤ eyeY − eyeRy</code>）；<code>hatBrim = headRx×0.8</code>；<code>charmY = scarfY + 11</code>。</p>
    </div>
  </section>

  <section>
    <h2>五、材质复用与图元预算</h2>
    <div class="card">
      <p>20 层材质栈的复用判定：<span class="ok">直接复用</span> = 公式与参数都不动；<span class="half">改参数</span> = 公式沿用、喂不同几何；<span class="no">新写</span> = 现有体系里没有的图元；「删除」= 该角色没有对应器官。</p>
      <table>
        <thead><tr><th style="width:26%">S1 层</th><th>C1 海豹</th><th>C2 豆豆雀</th><th>C3 盘豆蛇</th></tr></thead>
        <tbody>
          <tr><td>1 接触阴影 ×3</td><td class="ok">直接</td><td class="ok">直接</td><td class="ok">直接（rx 取盘圈）</td></tr>
          <tr><td>2 地面倒影</td><td class="ok">直接</td><td class="half">改参（只镜像身体）</td><td class="half">改参（只镜像躯干）</td></tr>
          <tr><td>3 光环 / 星饰</td><td class="ok">直接</td><td class="ok">直接（挂头）</td><td class="ok">直接（挂头）</td></tr>
          <tr><td>4 外绒</td><td class="half">改参（径向绒环）</td><td class="half">改参（仅头部）</td><td class="half">改参（仅头部）</td></tr>
          <tr><td>5 中绒</td><td class="half">改参</td><td class="half">改参</td><td class="half">改参</td></tr>
          <tr><td>6 尾</td><td class="half">改参（绒球 → 尾鳍）</td><td class="half">改参（→ 尾羽）</td><td class="half">改参（→ 盘圈）</td></tr>
          <tr><td>7 耳</td><td class="no">删除（无耳）</td><td class="half">改参（→ 羽冠）</td><td class="no">删除（无耳）</td></tr>
          <tr><td>8 身体</td><td class="half">改参（梨形轮廓）</td><td class="half">改参（头身两剪影）</td><td class="half">改参（竖胶囊）</td></tr>
          <tr><td>9 AO / 10 SSS / 11 核心光</td><td class="ok">直接</td><td class="ok">直接</td><td class="ok">直接</td></tr>
          <tr><td>12 顶部面高光 / 13 柔光带</td><td class="ok">直接</td><td class="ok">直接</td><td class="ok">直接</td></tr>
          <tr><td>14 釉面弧 / 15 暖色反光</td><td class="ok">直接</td><td class="ok">直接</td><td class="ok">直接</td></tr>
          <tr><td>16 脚 / 手</td><td class="half">改参（→ 鳍肢）</td><td class="half">改参（→ 腿爪）</td><td class="no">删除（无肢）</td></tr>
          <tr><td>17 点高光 / 18 腮红 / 19 眼睛 / 20 嘴</td><td class="ok">直接</td><td class="ok">直接（嘴改喙缝）</td><td class="ok">直接</td></tr>
        </tbody>
      </table>
      <table>
        <thead><tr><th>角色</th><th>直接复用</th><th>改参数</th><th>删除</th><th>S1 复用率<sup>*</sup></th><th>新增图元</th><th>单只节点（实测）</th></tr></thead>
        <tbody>
          <tr><td>现行 · 麻薯团子</td><td>20</td><td>0</td><td>0</td><td>100%</td><td>—</td><td>${counts.a.min}–${counts.a.max}</td></tr>
          <tr><td>C1 · 糯米海豹</td><td>14</td><td>5</td><td>1</td><td>82.5%</td><td>13（吻 1 + 鼻 1 + 肚皮 1 + 胡须 6 + 尾鳍 2 + 鳍肢 2）</td><td>${counts.c1.min}–${counts.c1.max}</td></tr>
          <tr><td>C2 · 豆豆雀</td><td>13</td><td>7</td><td>0</td><td>82.5%</td><td>15（身体 1 + 身体 AO 1 + 身体描边 1 + 胸羽 1 + 喙 1 + 羽冠 3 + 翅 2 + 尾羽 3 + 腿爪 2）</td><td>${counts.c2.min}–${counts.c2.max}</td></tr>
          <tr><td>C3 · 盘豆蛇</td><td>14</td><td>4</td><td>2</td><td>80%</td><td>13（躯干 1 + 躯干 AO 1 + 躯干描边 1 + 盘面 2 + 螺线 1 + 尾尖 1 + 腹甲 1 + 鳞带 3 + 舌尖 1 + 额角 1）</td><td>${counts.c3.min}–${counts.c3.max}</td></tr>
        </tbody>
      </table>
      <p class="note" style="margin-top:10px"><sup>*</sup>复用率 =（直接复用 + 改参数 × 0.5）/ 20。预算：新增静态 primitive ≤16 / 只、单只总数 ≤96、<b>新增滤镜 0</b>（沿用全文档唯一的 <code>feTurbulence</code> 噪点 pattern）、新增渐变 0（沿用 body / tone / AO / SSS / core / hi / blush / glaze / rim / reflFade 十支）。C2 因为有两个剪影，节点最接近上限，若后续要加强节需先砍尾羽。</p>
    </div>
  </section>

  <section>
    <h2>六、动效节奏：同一套主时钟，不同的跟随器官</h2>
    <div class="card">
      <p>主时钟仍是呼吸 3600ms（S0 §1.1），四个角色只换「跟随器官」与相位，周期集合不变，所以混排在一个页面里也不会互相打拍子。下面一排是可动的实渲染（<code>transform</code> / <code>opacity</code>，无滤镜），系统开启「减少动态效果」时自动静止。</p>
      ${demoRow()}
      <table>
        <thead><tr><th>动作</th><th>团子</th><th>C1 海豹</th><th>C2 豆豆雀</th><th>C3 盘豆蛇</th></tr></thead>
        <tbody>
          <tr><td>呼吸 3600ms</td><td>scaleY +2.2% / scaleX −1.1%</td><td>scaleY +1.6% / scaleX −0.8%（趴伏，幅度收一半）</td><td>头 −1.2 单位、身 +0.8 单位（两段错相）</td><td>纵向 +2.0%，盘圈不动</td></tr>
          <tr><td>待机跟随 5200ms</td><td>耳 ±1.2°，延迟 120ms</td><td>鳍 ±1.6°，延迟 90ms</td><td>羽冠 ±2.0°，延迟 120ms</td><td>额角 ±2.0°（仅阶段 4）</td></tr>
          <tr><td>尾 / 盘 2600ms</td><td>绒球 ±3.5–6°</td><td>尾鳍 ±2.4°</td><td>尾羽 ±2.4°</td><td>盘圈 scale 1→1.015（呼吸式收紧）</td></tr>
          <tr><td>打卡挤压 600ms</td><td>身体 squash（轴心 60,104）</td><td>身体 squash，幅度 ×0.8（横向已很宽）</td><td>头 squash ×0.6 + 身 ×0.9，延迟 0 / 80ms</td><td>头 −2 单位 + 盘圈 ×0.96，延迟 0 / 60ms</td></tr>
          <tr><td>喂养 480ms</td><td>整只鼓一下</td><td>鳍向前收 + 肚皮鼓起</td><td>头前探 2 单位 + 喙闭合</td><td>头前探 2.5 单位 + 舌尖探出</td></tr>
        </tbody>
      </table>
      <p class="note" style="margin-top:10px">红线不变：动画层只允许 <code>transform / opacity</code>、<code>filter</code> 恒为 none；同一页面同时运行的循环周期两两不等（3600 / 5200 / 2600）；<code>prefers-reduced-motion</code> 时只切终态，材质层全部保留。</p>
    </div>
  </section>

  <section id="rec">
    <h2>七、如果只做一个</h2>
    <div class="rec">
      <div class="hero">
        <div class="hero-art">${renderC1(3, 'happy')}</div>
        <div class="hero-text">
          <h3>推荐 C1 · 糯米海豹</h3>
          <p>理由只有一条，但很硬：<b>它是唯一一个「换一个体态语言、却几乎不增加实现风险」的选项。</b>三个候选里它的实现差异最小——材质层只改 5 处参数、新增 13 个图元，单只节点与现行团子同量级（${counts.c1.min}–${counts.c1.max} vs ${counts.a.min}–${counts.a.max}），验收口径可以逐条照搬 S1。</p>
          <ul class="plain">
            <li><b>差异够大</b>：剪影从「竖蛋」变「横水滴」，48px 下与团子零混淆，足以支撑「多形象可选」而不是换色。</li>
            <li><b>情绪安全</b>：没有耳朵，也就没有「耳朵耷下来」这种容易被读成委屈的信号；down/sad 只表现为鳍摊开、贴地、尾鳍下垂，符合温柔档。</li>
            <li><b>手艺兼容</b>：吻部、鳍、尾鳍都是既有图元（椭圆 + 两条 Q），不需要新写描边、鳞片、羽毛这类在 48px 容易发脏的东西。</li>
            <li><b>成本可控</b>：新增 13 个静态图元、0 个滤镜、0 个新渐变；<code>PET_MATERIAL</code> 九系数与 60/48px 降级规则原样生效。</li>
          </ul>
          <p class="note">排序建议：<b>C1 首发</b>（“第二形象”），<b>C2 做活动限定 / 图鉴</b>（喙与羽冠在喂养动作里最有戏，但节点最紧），<b>C3 作为风格化皮肤</b>（差异最大，但需要重设喂养反馈的落点，建议等有「多形象」入口后再上）。</p>
        </div>
      </div>
    </div>
    <div class="card" style="margin-top:16px">
      <h3>落地顺序（不改任何业务数值）</h3>
      <ul class="plain">
        <li><b>1 · 参数层</b>：在 <code>petLook.ts</code> 旁增一份「角色几何表」，<code>resolvePetStage</code> 增加 <code>species</code> 维度，<code>PetStageLook</code> 字段不变（<code>cy / eyeY / mouthY / cheekY / earX / tailX…</code> 由角色分支产出），组件与 <code>PetEye</code> 一行不改。</li>
        <li><b>2 · 绘制层</b>：<code>PetStageArt</code> 的 body / ear / tail 三段改为按 <code>species</code> 取路径；S1 的 20 层顺序、<code>PET_MATERIAL</code> 系数、尺寸档控制完全不改。</li>
        <li><b>3 · 装饰层</b>：<code>petDecorationAnchors</code> 按角色分支返回，锚点实算值见各角色规格文档（本页已给四阶段表）。</li>
        <li><b>4 · 验收</b>：先跑 S1 §7.1 的 10 条（过曝、明暗台阶、SSS 不越界、48/60 档），再加一条「同页四种形象同时渲染，渐变 id 不串、48px 两两可辨」。</li>
      </ul>
    </div>
  </section>

  <footer>
    预览口径：所有小图都是内联 SVG，画布 <code>viewBox 0 0 120 120</code>、地面线 <code>y=104</code>、中线 <code>x=60</code>，与仓库一致；材质层按 <code>S1-纯SVG材质规格.md</code> 的公式逐层合成。<br/>
    与 A/B/C 轮一致的两点简化：① <code>feTurbulence</code> 噪点 pattern 未在此页烘焙（单页多实例共享 pattern 会串 id），实际实现仍沿用全文档唯一那份；② 页面只演示静态与待机两态，一次性动作（打卡 / 喂养 / 进阶）以第五节表格的时长与节点为准。<br/>
    页面与 SVG 均为手写原型，只用于形象选型；阶段门槛、心情判定、积分与亲密度未做任何改动，仓库代码未修改。
  </footer>
</div>
</body>
</html>
`

writeFileSync(join(here, 'index.html'), page)
console.log('written', join(here, 'index.html'))

/* 放大检查页：每只 200px，方便看边缘、釉面与装饰是否穿模 */
const inspectRows = CHARS.map((ch) => ({
  name: ch.name,
  stages: [0, 1, 2, 3].map((i) => ({ svg: ch.render(i, 'happy'), cap: `阶段 ${i + 1} · ${ch.forms[i]}` })),
  moods: MOODS.map((mo) => ({ svg: ch.render(2, mo), cap: mo })),
  decos: ['scarf', 'straw-hat', 'star-charm'].map((d) => ({ svg: ch.render(3, 'happy', 'lg', d), cap: d })),
}))

const inspect = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"/><title>候选形象 · 放大检查</title>
<style>
body{margin:0;background:#f7f8fa;font-family:-apple-system,"PingFang SC",sans-serif;color:#323233}
.wrap{max-width:1280px;margin:0 auto;padding:26px 20px 60px}
h1{font-size:20px;margin:0 0 4px}p{font-size:12px;color:#646566;margin:0 0 16px}
.block{background:#fff;border-radius:16px;padding:16px;margin-bottom:16px;box-shadow:0 6px 20px rgba(100,101,102,.06)}
.block h2{font-size:14px;margin:0 0 10px;color:#646566}
.row{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:8px}
.item{background:#fbfcfd;border-radius:12px;overflow:hidden}
.item svg{display:block;width:100%;height:auto}
.cap{text-align:center;font-size:11px;color:#969799;padding:2px 0 6px}
.mini{display:flex;gap:10px;align-items:flex-end;padding-top:6px;border-top:1px dashed #ebedf0}
.m60 svg{width:60px;height:60px;display:block}.m48 svg{width:48px;height:48px;display:block}
</style></head><body><div class="wrap"><h1>候选形象 · 放大检查</h1>
<p>200px 渲染，画布 120 单位。第一排看成长，第二排看心情，第三排看三种装饰；最后一行是 60 / 48px 缩略。</p>
${inspectRows.map((row) => `<div class="block"><h2>${row.name} · 四阶段（happy）</h2><div class="row">${row.stages.map((it) => `<div class="item">${it.svg}<div class="cap">${it.cap}</div></div>`).join('')}</div>
<h2>${row.name} · 四心情（阶段 3）</h2><div class="row">${row.moods.map((it) => `<div class="item">${it.svg}<div class="cap">${it.cap}</div></div>`).join('')}</div>
<h2>${row.name} · 装饰（阶段 4 happy）</h2><div class="row">${row.decos.map((it) => `<div class="item">${it.svg}<div class="cap">${it.cap}</div></div>`).join('')}</div>
<div class="mini">${[0, 1, 2, 3].map((i) => `<div class="m60">${CHARS.find((c) => c.name === row.name).render(i, 'happy', 'sm')}</div>`).join('')}${[0, 1, 2, 3].map((i) => `<div class="m48">${CHARS.find((c) => c.name === row.name).render(i, 'happy', 'xs')}</div>`).join('')}</div></div>`).join('')}
</div></body></html>`
writeFileSync(join(here, 'inspect.html'), inspect)
console.log('written', join(here, 'inspect.html'))
console.log('counts', JSON.stringify(counts, null, 0))
console.log('anchors', JSON.stringify(anchorRows, null, 0))
