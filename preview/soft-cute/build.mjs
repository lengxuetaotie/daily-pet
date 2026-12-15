/**
 * 日日喂 · 软萌形象重做原型生成器
 * 输出：index.html（内含 3 方向 × 4 阶段 × 4 心情 = 48 个内联 SVG）
 * 运行：node build.mjs
 */
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const r = (n) => Math.round(n * 100) / 100

const MOODS = ['happy', 'normal', 'down', 'sad']
const MOOD_ZH = {
  happy: '心情很好',
  normal: '状态平稳',
  down: '有点低落',
  sad: '很想你',
}
const MOOD_CFG = {
  happy: { dy: 0, sc: 1, tilt: 0, ear: -6, tail: -10, blush: 0.55, eye: 'open', mouth: 'smile' },
  normal: { dy: 0, sc: 1, tilt: 0, ear: 0, tail: 0, blush: 0.42, eye: 'open', mouth: 'line' },
  down: { dy: 2, sc: 0.98, tilt: -1, ear: 12, tail: 12, blush: 0.2, eye: 'half', mouth: 'soft' },
  sad: { dy: 3, sc: 0.96, tilt: -2, ear: 20, tail: 22, blush: 0.08, eye: 'closed', mouth: 'down' },
}

/* ---------- 通用零件 ---------- */

function pose(inner, mood) {
  const m = MOOD_CFG[mood]
  return `<g transform="translate(0 ${m.dy})"><g transform="rotate(${m.tilt} 60 104)"><g transform="translate(60 104) scale(${m.sc}) translate(-60 -104)">${inner}</g></g></g>`
}

function svgFrame(inner, label) {
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${label}">${inner}</svg>`
}

function blobPath(cx, cy, rx, ry, top = 0.94, bottom = 1.05) {
  const ty = cy - ry
  const by = cy + ry
  return `M ${r(cx - rx * 0.96)} ${r(cy + ry * 0.05)}
    C ${r(cx - rx * 1.02)} ${r(cy - ry * 0.55)} ${r(cx - rx * 0.6 * top)} ${r(ty)} ${cx} ${r(ty)}
    C ${r(cx + rx * 0.6 * top)} ${r(ty)} ${r(cx + rx * 1.02)} ${r(cy - ry * 0.55)} ${r(cx + rx * 0.96)} ${r(cy + ry * 0.05)}
    C ${r(cx + rx * 0.98 * bottom)} ${r(cy + ry * 0.72)} ${r(cx + rx * 0.55 * bottom)} ${r(by)} ${cx} ${r(by)}
    C ${r(cx - rx * 0.55 * bottom)} ${r(by)} ${r(cx - rx * 0.98 * bottom)} ${r(cy + ry * 0.72)} ${r(cx - rx * 0.96)} ${r(cy + ry * 0.05)} Z`
}

function scallopPath(cx, cy, radius, count, amp) {
  const step = (Math.PI * 2) / count
  let d = ''
  for (let i = 0; i < count; i += 1) {
    const a0 = -Math.PI / 2 + i * step
    const a1 = a0 + step
    const mid = a0 + step / 2
    const p0x = cx + Math.cos(a0) * (radius - amp * 0.55)
    const p0y = cy + Math.sin(a0) * (radius - amp * 0.55)
    const p1x = cx + Math.cos(a1) * (radius - amp * 0.55)
    const p1y = cy + Math.sin(a1) * (radius - amp * 0.55)
    const cxp = cx + Math.cos(mid) * (radius + amp * 0.85)
    const cyp = cy + Math.sin(mid) * (radius + amp * 0.85)
    d += `${i === 0 ? `M ${r(p0x)} ${r(p0y)}` : ''} Q ${r(cxp)} ${r(cyp)} ${r(p1x)} ${r(p1y)} `
  }
  return `${d}Z`
}

function earTriangle(cx, baseY, w, h) {
  return `M ${r(cx - w / 2)} ${r(baseY)}
    C ${r(cx - w * 0.56)} ${r(baseY - h * 0.52)} ${r(cx - w * 0.3)} ${r(baseY - h * 0.94)} ${r(cx)} ${r(baseY - h)}
    C ${r(cx + w * 0.3)} ${r(baseY - h * 0.94)} ${r(cx + w * 0.56)} ${r(baseY - h * 0.52)} ${r(cx + w / 2)} ${r(baseY)}
    Q ${r(cx)} ${r(baseY + h * 0.08)} ${r(cx - w / 2)} ${r(baseY)} Z`
}

function star(cx, cy, size, color, opacity = 1) {
  const k = size * 0.34
  return `<path d="M ${cx} ${r(cy - size)} Q ${r(cx + k)} ${r(cy - k)} ${r(cx + size)} ${cy} Q ${r(cx + k)} ${r(cy + k)} ${cx} ${r(cy + size)} Q ${r(cx - k)} ${r(cy + k)} ${r(cx - size)} ${cy} Q ${r(cx - k)} ${r(cy - k)} ${cx} ${r(cy - size)} Z" fill="${color}" opacity="${opacity}"/>`
}

function eyesBig(cxL, cxR, cy, rx, ry, mood, pal, uid) {
  if (mood === 'closed') {
    const arc = (cx) =>
      `<path d="M ${r(cx - rx * 1.15)} ${r(cy + 0.6)} Q ${cx} ${r(cy - ry * 0.4)} ${r(cx + rx * 1.15)} ${r(cy + 0.6)}" fill="none" stroke="${pal.eye}" stroke-width="2.4" stroke-linecap="round"/>`
    return arc(cxL) + arc(cxR)
  }
  const half = mood === 'half'
  const ry2 = half ? ry * 0.56 : ry
  const clip = ''
  const eye = (cx) => `<ellipse cx="${cx}" cy="${r(cy + (half ? ry * 0.18 : 0))}" rx="${rx}" ry="${ry2}" fill="${pal.eye}"/>`
  const shine = (cx) =>
    half
      ? `<circle cx="${r(cx - rx * 0.28)}" cy="${r(cy + ry * 0.14)}" r="${r(rx * 0.3)}" fill="#fff" opacity=".55"/>`
      : `<circle cx="${r(cx - rx * 0.34)}" cy="${r(cy - ry * 0.42)}" r="${r(rx * 0.46)}" fill="#fff" opacity=".95"/><circle cx="${r(cx + rx * 0.38)}" cy="${r(cy + ry * 0.46)}" r="${r(rx * 0.17)}" fill="#fff" opacity=".65"/>`
  const lid = ''
  return clip + eye(cxL) + eye(cxR) + shine(cxL) + shine(cxR) + lid
}

function eyesDot(cxL, cxR, cy, radius, mood, pal) {
  if (mood === 'closed') {
    const arc = (cx) =>
      `<path d="M ${r(cx - radius * 1.5)} ${r(cy + 1)} Q ${cx} ${r(cy - radius * 1.15)} ${r(cx + radius * 1.5)} ${r(cy + 1)}" fill="none" stroke="${pal.eye}" stroke-width="2.6" stroke-linecap="round"/>`
    return arc(cxL) + arc(cxR)
  }
  const half = mood === 'half'
  const ry = half ? radius * 0.6 : radius
  const dot = (cx) =>
    `<ellipse cx="${cx}" cy="${r(cy + (half ? radius * 0.16 : 0))}" rx="${radius}" ry="${r(ry)}" fill="${pal.eye}"/>` +
    (half
      ? `<circle cx="${r(cx - radius * 0.26)}" cy="${r(cy + radius * 0.1)}" r="${r(radius * 0.3)}" fill="#fff" opacity=".5"/>`
      : `<circle cx="${r(cx - radius * 0.32)}" cy="${r(cy - radius * 0.38)}" r="${r(radius * 0.34)}" fill="#fff" opacity=".92"/>`)
  return dot(cxL) + dot(cxR)
}

function mouth(kind, cx, cy, color, width = 4) {
  if (kind === 'smile') {
    return `<path d="M ${r(cx - width)} ${cy} Q ${cx} ${r(cy + width * 0.85)} ${r(cx + width)} ${cy}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`
  }
  if (kind === 'line') {
    return `<path d="M ${r(cx - width)} ${cy} L ${r(cx + width)} ${cy}" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`
  }
  if (kind === 'soft') {
    return `<path d="M ${r(cx - width)} ${cy} Q ${cx} ${r(cy + 1)} ${r(cx + width)} ${cy}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`
  }
  return `<path d="M ${r(cx - width)} ${r(cy + 1.4)} Q ${cx} ${r(cy - 1.6)} ${r(cx + width)} ${r(cy + 1.4)}" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round"/>`
}

function cheek(cx, cy, rx, ry, uid, opacity) {
  return `<ellipse cx="${r(cx)}" cy="${r(cy)}" rx="${r(rx)}" ry="${r(ry)}" fill="url(#${uid}-blush)" opacity="${opacity}"/>`
}

function blushDefs(uid, color) {
  return `<radialGradient id="${uid}-blush"><stop offset="0" stop-color="${color}" stop-opacity=".95"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`
}

/* ---------- 方向 A：麻薯团子 ---------- */

const A_PAL = {
  light: '#FFFDF7',
  mid: '#FFF3E0',
  bottom: '#F7E3C7',
  ear: '#FFF0DA',
  inner: '#FFC7BB',
  eye: '#4A3A33',
  blush: '#FFA99C',
  deep: '#E3C39C',
}
const A_ST = [
  { ry: 25, rx: 27, ex: 5.8, ey: 7.6, gap: 22, ear: 'nub', es: 6, tail: 0, arms: 0 },
  { ry: 29, rx: 29, ex: 6.4, ey: 8.4, gap: 24, ear: 'nub', es: 8, tail: 1, arms: 1 },
  { ry: 33, rx: 31, ex: 7, ey: 9.2, gap: 26, ear: 'cat', es: 16, tail: 2, arms: 1 },
  { ry: 37, rx: 33, ex: 7.6, ey: 10, gap: 28, ear: 'cat', es: 19, tail: 3, arms: 1 },
]
const A_FORMS = ['奶团', '糯米团', '长耳糯米', '灵猫糯米']

function renderA(si, mood, sfx = '') {
  const st = A_ST[si]
  const pal = A_PAL
  const m = MOOD_CFG[mood]
  const uid = `a${si}${mood}${sfx}`
  const bottom = 104
  const cy = bottom - st.ry
  const eyeY = cy - st.ry * 0.1
  const cxL = 60 - st.gap / 2
  const cxR = 60 + st.gap / 2
  const mouthY = eyeY + st.ey * 1.35
  const cheekY = eyeY + st.ey * 1.05
  const defs = `<defs>
    <linearGradient id="${uid}-body" x1="0.2" y1="0" x2="0.25" y2="1">
      <stop offset="0" stop-color="${pal.light}"/><stop offset="0.58" stop-color="${pal.mid}"/><stop offset="1" stop-color="${pal.bottom}"/>
    </linearGradient>
    <radialGradient id="${uid}-shade" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${pal.deep}" stop-opacity=".55"/><stop offset="1" stop-color="${pal.deep}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${uid}-hi" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    ${blushDefs(uid, pal.blush)}
  </defs>`

  const shadow = `<ellipse cx="60" cy="106.5" rx="${r(st.rx * 0.7)}" ry="4" fill="${pal.deep}" opacity=".26"/>`

  let tail = ''
  if (st.tail > 0) {
    const tx = 60 + st.rx * 0.8
    const ty = cy + st.ry * 0.42
    const t =
      st.tail === 1
        ? `<circle cx="${r(tx)}" cy="${r(ty)}" r="5" fill="${pal.ear}"/>`
        : st.tail === 2
          ? `<circle cx="${r(tx)}" cy="${r(ty)}" r="6.5" fill="${pal.ear}"/><circle cx="${r(tx + 4.5)}" cy="${r(ty - 5)}" r="4.6" fill="${pal.ear}"/>`
          : `<circle cx="${r(tx - 1)}" cy="${r(ty + 2)}" r="8" fill="${pal.ear}"/><circle cx="${r(tx + 6.5)}" cy="${r(ty - 5)}" r="6.8" fill="${pal.ear}"/><circle cx="${r(tx + 2)}" cy="${r(ty - 10.5)}" r="5.6" fill="${pal.ear}"/>`
    tail = `<g transform="rotate(${m.tail} ${r(tx)} ${r(ty)})">${t}</g>`
  }

  const earBaseY = cy - st.ry * 0.9
  const earX = st.rx * 0.55
  let ears = ''
  if (st.ear === 'nub') {
    ears = `<g transform="rotate(${-8 - m.ear} ${r(60 - earX)} ${r(earBaseY)})"><ellipse cx="${r(60 - earX)}" cy="${r(earBaseY)}" rx="${r(st.es * 0.55)}" ry="${st.es}" fill="${pal.ear}"/></g>
      <g transform="rotate(${8 + m.ear} ${r(60 + earX)} ${r(earBaseY)})"><ellipse cx="${r(60 + earX)}" cy="${r(earBaseY)}" rx="${r(st.es * 0.55)}" ry="${st.es}" fill="${pal.ear}"/></g>`
  } else {
    const h = st.es * 1.15
    ears = `<g transform="rotate(${-16 - m.ear} ${r(60 - earX)} ${r(earBaseY)})"><path d="${earTriangle(60 - earX, earBaseY, st.es, h)}" fill="${pal.ear}"/><path d="${earTriangle(60 - earX, earBaseY - 2, st.es * 0.5, h * 0.6)}" fill="${pal.inner}" opacity=".9"/></g>
      <g transform="rotate(${16 + m.ear} ${r(60 + earX)} ${r(earBaseY)})"><path d="${earTriangle(60 + earX, earBaseY, st.es, h)}" fill="${pal.ear}"/><path d="${earTriangle(60 + earX, earBaseY - 2, st.es * 0.5, h * 0.6)}" fill="${pal.inner}" opacity=".9"/></g>`
  }

  const body = `<path d="${blobPath(60, cy, st.rx, st.ry)}" fill="url(#${uid}-body)"/>`
  const shade = `<ellipse cx="60" cy="${r(cy + st.ry * 0.6)}" rx="${r(st.rx * 0.82)}" ry="${r(st.ry * 0.5)}" fill="url(#${uid}-shade)"/>`
  const rim = `<ellipse cx="${r(60 - st.rx * 0.3)}" cy="${r(cy - st.ry * 0.6)}" rx="${r(st.rx * 0.42)}" ry="${r(st.ry * 0.26)}" fill="url(#${uid}-hi)" transform="rotate(-18 ${r(60 - st.rx * 0.3)} ${r(cy - st.ry * 0.6)})"/>`

  const feet = `<ellipse cx="${r(60 - st.rx * 0.38)}" cy="${bottom}" rx="7" ry="3.8" fill="#F0D5B0"/>
    <ellipse cx="${r(60 + st.rx * 0.38)}" cy="${bottom}" rx="7" ry="3.8" fill="#F0D5B0"/>`

  const arms = st.arms
    ? `<ellipse cx="${r(60 - st.rx + 1.5)}" cy="${r(cy + st.ry * 0.3)}" rx="4.6" ry="8" fill="${pal.ear}" transform="rotate(-16 ${r(60 - st.rx + 1.5)} ${r(cy + st.ry * 0.3)})"/>
       <ellipse cx="${r(60 + st.rx - 1.5)}" cy="${r(cy + st.ry * 0.3)}" rx="4.6" ry="8" fill="${pal.ear}" transform="rotate(16 ${r(60 + st.rx - 1.5)} ${r(cy + st.ry * 0.3)})"/>`
    : ''

  const face = `${cheek(cxL - st.ex * 0.7, cheekY, 8, 4.4, uid, m.blush, pal.blush)}
    ${cheek(cxR + st.ex * 0.7, cheekY, 8, 4.4, uid, m.blush, pal.blush)}
    ${eyesBig(cxL, cxR, eyeY, st.ex, st.ey, m.eye, pal, `${uid}-eye`)}
    ${mouth(m.mouth, 60, mouthY, pal.eye, 3.6)}`

  const stage4 =
    si === 3
      ? `<circle cx="60" cy="${r(cy)}" r="${r(st.rx + 15)}" fill="url(#${uid}-hi)" opacity=".5"/>
         ${star(38, cy - 26, 4.2, '#FFFFFF', 0.95)}${star(82, cy - 20, 3.4, '#FFFFFF', 0.85)}${star(60, cy - 36, 3, '#FFE3A6', 0.9)}`
      : ''

  return svgFrame(`${defs}${pose(`${shadow}${stage4}${tail}${ears}${body}${shade}${rim}${feet}${arms}${face}`, mood)}`, `麻薯团子 阶段${si + 1} ${mood}`)
}

/* ---------- 方向 B：薄荷毛球 ---------- */

const B_PAL = {
  light: '#EEFCF5',
  mid: '#C9F2DF',
  bottom: '#A7E4CB',
  deep: '#7FC9AC',
  eye: '#2E4A3C',
  blush: '#FFBDC7',
  spark: '#FFFFFF',
}
const B_ST = [
  { r: 24, n: 10, amp: 3, eyeR: 3, gap: 14, ear: 0, tail: 0, spark: 0 },
  { r: 27, n: 12, amp: 3.2, eyeR: 3.2, gap: 15, ear: 1, tail: 0, spark: 0 },
  { r: 30, n: 14, amp: 3.4, eyeR: 3.5, gap: 16, ear: 1, tail: 1, spark: 0 },
  { r: 33, n: 16, amp: 3.6, eyeR: 3.8, gap: 17, ear: 1, tail: 1, spark: 1 },
]
const B_FORMS = ['小绒球', '毛球', '蓬松毛球', '星屑毛球']

function renderB(si, mood, sfx = '') {
  const st = B_ST[si]
  const pal = B_PAL
  const m = MOOD_CFG[mood]
  const uid = `b${si}${mood}${sfx}`
  const cy = 101 - st.r
  const eyeY = cy - st.r * 0.05
  const cxL = 60 - st.gap / 2
  const cxR = 60 + st.gap / 2
  const mouthY = eyeY + st.r * 0.34
  const cheekY = eyeY + st.r * 0.3
  const defs = `<defs>
    <linearGradient id="${uid}-body" x1="0.25" y1="0" x2="0.3" y2="1">
      <stop offset="0" stop-color="${pal.light}"/><stop offset="0.55" stop-color="${pal.mid}"/><stop offset="1" stop-color="${pal.bottom}"/>
    </linearGradient>
    <radialGradient id="${uid}-hi" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${uid}-shade" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${pal.deep}" stop-opacity=".5"/><stop offset="1" stop-color="${pal.deep}" stop-opacity="0"/>
    </radialGradient>
    ${blushDefs(uid, pal.blush)}
  </defs>`

  const shadow = `<ellipse cx="60" cy="107" rx="${r(st.r * 0.5)}" ry="3" fill="${pal.deep}" opacity=".12"/>`

  const tail =
    st.tail > 0
      ? `<g transform="rotate(${m.tail} ${r(60 + st.r * 0.7)} ${r(cy + st.r * 0.4)})"><path d="${scallopPath(60 + st.r * 0.78, cy + st.r * 0.32, 8, 7, 2)}" fill="${pal.bottom}"/><path d="${scallopPath(60 + st.r * 0.76, cy + st.r * 0.3, 5.4, 6, 1.4)}" fill="${pal.light}" opacity=".6"/></g>`
      : ''

  const ears =
    st.ear > 0
      ? `<g transform="rotate(${-10 - m.ear} ${r(60 - st.r * 0.55)} ${r(cy - st.r * 0.82)})"><path d="${scallopPath(60 - st.r * 0.58, cy - st.r * 0.88, 10, 9, 2.2)}" fill="${pal.mid}"/></g>
         <g transform="rotate(${10 + m.ear} ${r(60 + st.r * 0.55)} ${r(cy - st.r * 0.82)})"><path d="${scallopPath(60 + st.r * 0.58, cy - st.r * 0.88, 10, 9, 2.2)}" fill="${pal.mid}"/></g>`
      : ''

  const body = `<path d="${scallopPath(60, cy, st.r, st.n, st.amp)}" fill="url(#${uid}-body)"/>`
  const shade = `<ellipse cx="60" cy="${r(cy + st.r * 0.55)}" rx="${r(st.r * 0.72)}" ry="${r(st.r * 0.45)}" fill="url(#${uid}-shade)"/>`
  const rim = `<ellipse cx="${r(60 - st.r * 0.34)}" cy="${r(cy - st.r * 0.4)}" rx="${r(st.r * 0.4)}" ry="${r(st.r * 0.28)}" fill="url(#${uid}-hi)" transform="rotate(-22 ${r(60 - st.r * 0.34)} ${r(cy - st.r * 0.4)})"/>`

  const face = `${cheek(cxL - st.eyeR * 1.5, cheekY, 7, 3.4, uid, m.blush, pal.blush)}
    ${cheek(cxR + st.eyeR * 1.5, cheekY, 7, 3.4, uid, m.blush, pal.blush)}
    ${eyesDot(cxL, cxR, eyeY, st.eyeR, m.eye, pal)}
    ${mouth(m.mouth, 60, mouthY, pal.eye, 3.2)}`

  let spark = ''
  if (st.spark) {
    for (let i = 0; i < 6; i += 1) {
      const a = -Math.PI / 2 + (i * Math.PI) / 3
      const sx = 60 + Math.cos(a) * (st.r + 9)
      const sy = cy + Math.sin(a) * (st.r + 9)
      spark += star(sx, sy, i % 2 === 0 ? 3.2 : 2.2, pal.spark, i % 2 === 0 ? 0.9 : 0.6)
    }
  }

  return svgFrame(`${defs}${pose(`${shadow}${spark}${tail}${ears}${body}${shade}${rim}${face}`, mood)}`, `薄荷毛球 阶段${si + 1} ${mood}`)
}

/* ---------- 方向 C：布偶猫 ---------- */

const C_PAL = {
  light: '#FFF3F1',
  mid: '#FFE1E4',
  bottom: '#F8C9D3',
  ear: '#FFD3DA',
  inner: '#FFB3C1',
  eye: '#4E3B39',
  line: '#7A5A52',
  blush: '#FF9FB2',
  stitch: '#C99A90',
  cream: '#FFF6E8',
}
const C_ST = [
  { hw: 42, hh: 38, bw: 30, bh: 24, earW: 15, earH: 17, tail: 0, fluff: 0, stars: 0 },
  { hw: 46, hh: 42, bw: 33, bh: 27, earW: 17, earH: 20, tail: 1, fluff: 0, stars: 0 },
  { hw: 50, hh: 46, bw: 37, bh: 30, earW: 19, earH: 22, tail: 2, fluff: 1, stars: 0 },
  { hw: 54, hh: 52, bw: 41, bh: 34, earW: 21, earH: 25, tail: 3, fluff: 1, stars: 1 },
]
const C_FORMS = ['布偶崽', '布偶猫', '大布偶', '星纹布偶']

function renderC(si, mood, sfx = '') {
  const st = C_ST[si]
  const pal = C_PAL
  const m = MOOD_CFG[mood]
  const uid = `c${si}${mood}${sfx}`
  const hrx = st.hw / 2
  const hry = st.hh / 2
  const brx = st.bw / 2
  const bry = st.bh / 2
  const bodyCy = 106 - bry
  const headCy = bodyCy - bry - hry + 7 + si
  const eyeY = headCy - hry * 0.05
  const gap = 24 + si
  const cxL = 60 - gap / 2
  const cxR = 60 + gap / 2
  const eyeRx = 6.4 + si * 0.5
  const eyeRy = 8.4 + si * 0.7
  const mouthY = eyeY + hry * 0.46
  const cheekY = eyeY + hry * 0.3
  const defs = `<defs>
    <linearGradient id="${uid}-head" x1="0.2" y1="0" x2="0.25" y2="1">
      <stop offset="0" stop-color="${pal.light}"/><stop offset="0.6" stop-color="${pal.mid}"/><stop offset="1" stop-color="${pal.bottom}"/>
    </linearGradient>
    <radialGradient id="${uid}-hi" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${uid}-shade" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${pal.bottom}" stop-opacity=".55"/><stop offset="1" stop-color="${pal.bottom}" stop-opacity="0"/>
    </radialGradient>
    ${blushDefs(uid, pal.blush)}
  </defs>`

  const shadow = `<ellipse cx="60" cy="107" rx="${r(brx + 6)}" ry="3.6" fill="${pal.line}" opacity=".1"/>`

  let tail = ''
  if (st.tail > 0) {
    const w = 8 + st.tail * 1.2
    const x0 = 60 + brx * 0.55
    const y0 = bodyCy + 4
    const ex = x0 + 8
    const ey = y0 - 25
    const path = `M ${r(x0)} ${r(y0)} C ${r(x0 + 13)} ${r(y0 - 2)} ${r(x0 + 20)} ${r(y0 - 16)} ${r(ex)} ${r(ey)}`
    tail = `<g transform="rotate(${m.tail} ${r(x0)} ${r(y0)})"><path d="${path}" fill="none" stroke="${pal.line}" stroke-width="${r(w + 3.2)}" stroke-linecap="round"/><path d="${path}" fill="none" stroke="${pal.ear}" stroke-width="${r(w)}" stroke-linecap="round"/><circle cx="${r(ex)}" cy="${r(ey)}" r="${r(w * 0.62)}" fill="${pal.ear}" stroke="${pal.line}" stroke-width="1.6"/></g>`
  }

  const earBaseY = headCy - hry * 0.7
  const earX = st.hw * 0.36
  const earW = st.earW + 2
  const earH = st.earH - 3
  const ears = `<g transform="rotate(${-14 - m.ear} ${r(60 - earX)} ${r(earBaseY)})"><path d="${earTriangle(60 - earX, earBaseY, earW, earH)}" fill="${pal.ear}" stroke="${pal.line}" stroke-width="1.6"/><path d="${earTriangle(60 - earX, earBaseY - 3, earW * 0.46, earH * 0.55)}" fill="${pal.inner}"/></g>
    <g transform="rotate(${14 + m.ear} ${r(60 + earX)} ${r(earBaseY)})"><path d="${earTriangle(60 + earX, earBaseY, earW, earH)}" fill="${pal.ear}" stroke="${pal.line}" stroke-width="1.6"/><path d="${earTriangle(60 + earX, earBaseY - 3, earW * 0.46, earH * 0.55)}" fill="${pal.inner}"/></g>`

  const body = `<path d="${blobPath(60, bodyCy, brx, bry, 1.02, 1)}" fill="url(#${uid}-head)" stroke="${pal.line}" stroke-width="1.6"/>
    <ellipse cx="60" cy="${r(bodyCy + bry * 0.5)}" rx="${r(brx * 0.78)}" ry="${r(bry * 0.42)}" fill="url(#${uid}-shade)"/>
    <path d="M ${r(60 - brx * 0.5)} ${r(bodyCy + bry * 0.55)} Q 60 ${r(bodyCy + bry * 0.82)} ${r(60 + brx * 0.5)} ${r(bodyCy + bry * 0.55)}" fill="none" stroke="${pal.stitch}" stroke-width="1.2" stroke-dasharray="2 3.4" opacity=".8"/>`

  const arms = `<ellipse cx="${r(60 - brx + 1)}" cy="${r(bodyCy + 2)}" rx="4.8" ry="8.4" fill="${pal.ear}" stroke="${pal.line}" stroke-width="1.6" transform="rotate(-18 ${r(60 - brx + 1)} ${r(bodyCy + 2)})"/>
    <ellipse cx="${r(60 + brx - 1)}" cy="${r(bodyCy + 2)}" rx="4.8" ry="8.4" fill="${pal.ear}" stroke="${pal.line}" stroke-width="1.6" transform="rotate(18 ${r(60 + brx - 1)} ${r(bodyCy + 2)})"/>`

  const feet = `<ellipse cx="${r(60 - brx * 0.45)}" cy="104.5" rx="8.4" ry="4.4" fill="${pal.ear}" stroke="${pal.line}" stroke-width="1.6"/>
    <ellipse cx="${r(60 + brx * 0.45)}" cy="104.5" rx="8.4" ry="4.4" fill="${pal.ear}" stroke="${pal.line}" stroke-width="1.6"/>`

  const head = `<path d="${blobPath(60, headCy, hrx, hry, 1, 1.02)}" fill="url(#${uid}-head)" stroke="${pal.line}" stroke-width="1.6"/>
    <ellipse cx="${r(60 - hrx * 0.32)}" cy="${r(headCy - hry * 0.52)}" rx="${r(hrx * 0.4)}" ry="${r(hry * 0.24)}" fill="url(#${uid}-hi)" transform="rotate(-20 ${r(60 - hrx * 0.32)} ${r(headCy - hry * 0.52)})"/>
    <path d="M ${r(60 - hrx * 0.62)} ${r(headCy - hry * 0.42)} Q ${r(60 - hrx * 0.4)} ${r(headCy - hry * 0.7)} ${r(60 - hrx * 0.16)} ${r(headCy - hry * 0.76)}" fill="none" stroke="${pal.stitch}" stroke-width="1.2" stroke-dasharray="2 3.2" opacity=".75"/>`

  const whiskers = ''

  const nose = `<path d="M ${r(60 - 1.8)} ${r(mouthY - 4.4)} L ${r(60 + 1.8)} ${r(mouthY - 4.4)} L 60 ${r(mouthY - 2.4)} Z" fill="${pal.inner}"/>`

  const muzzle = ''
  const face = `${cheek(cxL - eyeRx * 0.5, cheekY, 8, 4.2, uid, m.blush, pal.blush)}
    ${cheek(cxR + eyeRx * 0.5, cheekY, 8, 4.2, uid, m.blush, pal.blush)}
    ${eyesBig(cxL, cxR, eyeY, eyeRx, eyeRy, m.eye, pal, `${uid}-eye`)}
    ${nose}${mouth(m.mouth, 60, mouthY, pal.eye, 3.8)}`

  const stars = st.stars ? star(60, headCy - hry * 0.62, 5, '#E7B7C0', 0.95) : ''
  const fluff = ''

  return svgFrame(`${defs}${pose(`${shadow}${tail}${ears}${feet}${arms}${body}${head}${fluff}${stars}${face}`, mood)}`, `布偶猫 阶段${si + 1} ${mood}`)
}

/* ---------- 当前实现对照（happy） ---------- */

function renderCurrent(si) {
  const cur = `cur${si}`
  const face = [
    { eyeY: 76, eyeGap: 10, eyeRx: 3.2, mouthY: 87, cheekY: 84, cheekGap: 17 },
    { eyeY: 69, eyeGap: 11, eyeRx: 3.5, mouthY: 80, cheekY: 77, cheekGap: 19 },
    { eyeY: 63, eyeGap: 12, eyeRx: 3.9, mouthY: 74, cheekY: 71, cheekGap: 21 },
    { eyeY: 59, eyeGap: 13, eyeRx: 4.2, mouthY: 70, cheekY: 67, cheekGap: 22 },
  ][si]
  const defs = `<defs><linearGradient id="${cur}-body" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#b6f4d0"/><stop offset="0.7" stop-color="#4cd98d"/></linearGradient>
    <linearGradient id="${cur}-fluff" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#d8f7e5" stop-opacity=".4"/></linearGradient>
    <linearGradient id="${cur}-wing" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9b6ff" stop-opacity=".75"/><stop offset="1" stop-color="#8fd8ff" stop-opacity=".15"/></linearGradient></defs>`
  let aura = ''
  if (si === 3) {
    aura = `<g><path d="M22 92 Q6 62 30 40 Q22 70 38 84 Z" fill="url(#${cur}-wing)"/><path d="M98 92 Q114 62 90 40 Q98 70 82 84 Z" fill="url(#${cur}-wing)"/><circle cx="60" cy="58" r="46" fill="none" stroke="#c9b6ff" stroke-opacity="0.35" stroke-width="2"/><path d="M60 8 l3 7 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1z" fill="#f2c14e"/></g>`
  }
  let body = ''
  if (si === 0) {
    body = `<ellipse cx="60" cy="82" rx="27" ry="26" fill="url(#${cur}-body)"/><path d="M40 60 Q36 48 48 52 Z" fill="#7ee0a9"/><path d="M80 60 Q84 48 72 52 Z" fill="#7ee0a9"/><ellipse cx="48" cy="104" rx="7" ry="4" fill="#7ee0a9"/><ellipse cx="72" cy="104" rx="7" ry="4" fill="#7ee0a9"/>`
  } else if (si === 1) {
    body = `<path d="M86 88 Q104 84 100 68" stroke="#7ee0a9" stroke-width="7" fill="none" stroke-linecap="round"/><rect x="37" y="50" width="46" height="48" rx="23" fill="url(#${cur}-body)"/><path d="M45 54 L36 22 L62 44 Z" fill="#7ee0a9"/><path d="M75 54 L84 22 L58 44 Z" fill="#7ee0a9"/><ellipse cx="49" cy="99" rx="7" ry="4" fill="#7ee0a9"/><ellipse cx="71" cy="99" rx="7" ry="4" fill="#7ee0a9"/>`
  } else if (si === 2) {
    body = `<path d="M88 96 Q112 88 104 62" stroke="#7ee0a9" stroke-width="8" fill="none" stroke-linecap="round"/><rect x="30" y="42" width="60" height="58" rx="28" fill="url(#${cur}-body)"/><path d="M41 48 L30 14 L60 36 Z" fill="#7ee0a9"/><path d="M79 48 L90 14 L60 36 Z" fill="#7ee0a9"/><path d="M33 20 L38 28 L42 18 Z" fill="#b6f4d0"/><path d="M87 20 L82 28 L78 18 Z" fill="#b6f4d0"/><ellipse cx="60" cy="88" rx="17" ry="12" fill="url(#${cur}-fluff)"/><ellipse cx="46" cy="103" rx="8" ry="4" fill="#7ee0a9"/><ellipse cx="74" cy="103" rx="8" ry="4" fill="#7ee0a9"/>`
  } else {
    body = `<path d="M90 100 Q118 90 108 60" stroke="#7ee0a9" stroke-width="9" fill="none" stroke-linecap="round"/><rect x="26" y="36" width="68" height="66" rx="32" fill="url(#${cur}-body)"/><path d="M37 42 L26 4 L60 30 Z" fill="#7ee0a9"/><path d="M83 42 L94 4 L60 30 Z" fill="#7ee0a9"/><path d="M29 9 L35 19 L40 7 Z" fill="#f2c14e"/><path d="M91 9 L85 19 L80 7 Z" fill="#f2c14e"/><ellipse cx="60" cy="84" rx="20" ry="14" fill="url(#${cur}-fluff)"/><circle cx="60" cy="92" r="5" fill="#f2c14e"/><ellipse cx="45" cy="106" rx="8" ry="4" fill="#7ee0a9"/><ellipse cx="75" cy="106" rx="8" ry="4" fill="#7ee0a9"/>`
  }
  const e = (cx) => `<ellipse cx="${cx}" cy="${face.eyeY}" rx="${face.eyeRx}" ry="${face.eyeRx * 1.25}" fill="#1f3d2c"/><circle cx="${cx - 1.2}" cy="${face.eyeY - 1.4}" r="1" fill="#fff"/>`
  const faceSvg = `${e(60 - face.eyeGap)}${e(60 + face.eyeGap)}
    <ellipse cx="${60 - face.cheekGap}" cy="${face.cheekY}" rx="5" ry="3" fill="#ff9d9d" opacity="0.45"/>
    <ellipse cx="${60 + face.cheekGap}" cy="${face.cheekY}" rx="5" ry="3" fill="#ff9d9d" opacity="0.45"/>
    <path d="M ${60 - 6} ${face.mouthY - 1} Q 60 ${face.mouthY + 5} ${60 + 6} ${face.mouthY - 1}" stroke="#1f3d2c" stroke-width="2.4" stroke-linecap="round" fill="none"/>`
  return svgFrame(`${defs}${aura}${body}${faceSvg}`, `当前实现 阶段${si + 1}`)
}

/* ---------- 页面拼装 ---------- */

const counts = { a: [], b: [], c: [] }

function countNodes(svg) {
  return (svg.match(/<(path|ellipse|circle|rect)\b/g) || []).length
}

function cell(render, si, mood) {
  const svg = render(si, mood)
  return svg
}

function grid(render, key, forms) {
  let out = '<div class="grid"><div class="corner"></div>'
  for (let i = 0; i < 4; i += 1) {
    out += `<div class="gh"><b>阶段 ${i + 1}</b><span>${forms[i]}</span></div>`
  }
  for (const mood of MOODS) {
    out += `<div class="rh"><b>${mood}</b><span>${MOOD_ZH[mood]}</span></div>`
    for (let i = 0; i < 4; i += 1) {
      const svg = cell(render, i, mood)
      counts[key].push(countNodes(svg))
      out += `<div class="cell">${svg}</div>`
    }
  }
  out += '</div>'
  return out
}

function strip(render) {
  let out = '<div class="strip">'
  for (let i = 0; i < 4; i += 1) {
    const svg = render(i, 'happy', 't').replace('<svg ', '<svg class="tiny-svg" ')
    out += `<figure><div class="tiny">${svg}</div><figcaption>阶段 ${i + 1}</figcaption></figure>`
  }
  out += '</div>'
  return out
}

const stat = (key) => {
  const list = counts[key]
  return `节点 ${Math.min(...list)}–${Math.max(...list)} / 单只`
}

const currentStrip = [0, 1, 2, 3].map((i) => `<div class="cell">${renderCurrent(i)}</div>`).join('')

const page = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>日日喂 · 软萌形象重做原型</title>
<style>
  :root {
    --bg: #f7f8fa; --surface: #fff; --text: #323233; --secondary: #646566; --tertiary: #969799;
    --primary: #07c160; --primary-deep: #056c37; --border: #ebedf0;
    --radius: 16px; --shadow: 0 6px 20px rgba(100, 101, 102, 0.06);
  }
  * { box-sizing: border-box; }
  body {
    margin: 0; background: var(--bg); color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .wrap { max-width: 1180px; margin: 0 auto; padding: 40px 20px 72px; }
  h1 { font-size: 34px; margin: 0 0 10px; letter-spacing: -0.01em; }
  h2 { font-size: 22px; margin: 0 0 4px; display: flex; align-items: center; gap: 10px; }
  h2::before { content: ""; width: 4px; height: 20px; border-radius: 2px; background: var(--primary); }
  h3 { font-size: 17px; margin: 0 0 8px; }
  p { line-height: 1.75; color: var(--secondary); margin: 0 0 10px; }
  .lead { font-size: 15px; max-width: 820px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; margin: 18px 0 0; }
  .chip { padding: 5px 12px; border-radius: 999px; background: #eef8f2; color: var(--primary-deep); font-size: 12px; }
  .chip--warn { background: #fff7e8; color: #8a5a14; }
  section { margin-top: 44px; }
  .card { background: var(--surface); border-radius: var(--radius); box-shadow: var(--shadow); padding: 24px; }
  .research { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin-top: 18px; }
  .ref { background: var(--surface); border-radius: 14px; box-shadow: var(--shadow); padding: 16px; }
  .ref b { display: block; font-size: 14px; margin-bottom: 4px; }
  .ref span { font-size: 12px; color: var(--tertiary); }
  .ref p { font-size: 13px; margin: 8px 0 0; }
  table { width: 100%; border-collapse: collapse; margin-top: 18px; background: var(--surface); border-radius: 14px; overflow: hidden; box-shadow: var(--shadow); }
  th, td { padding: 11px 14px; text-align: left; font-size: 13px; border-bottom: 1px solid var(--border); vertical-align: top; }
  th { background: #fafcfb; font-weight: 600; color: var(--secondary); }
  tr:last-child td { border-bottom: none; }
  .ok { color: #07803f; font-weight: 700; }
  .half { color: #b4741c; font-weight: 700; }
  .no { color: #c0392b; font-weight: 700; }
  .compare { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; margin-top: 18px; }
  .compare .card { padding: 18px; }
  .compare h3 { font-size: 15px; }
  .stage-row { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 10px; }
  .stage-row .cell { background: #fbfcfd; border-radius: 12px; padding: 4px; }
  .stage-row figcaption { text-align: center; font-size: 11px; color: var(--tertiary); margin-top: 2px; }
  .dir { background: var(--surface); border-radius: var(--radius); box-shadow: var(--shadow); padding: 24px; margin-top: 18px; }
  .dir-head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 10px; margin-bottom: 6px; }
  .dir-head h3 { font-size: 20px; margin: 0; }
  .dir-head .en { color: var(--tertiary); font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; }
  .tags { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 4px; }
  .tag { font-size: 11px; padding: 3px 9px; border-radius: 999px; background: #f2f3f5; color: var(--secondary); }
  .traits { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 24px; margin: 14px 0 6px; }
  .traits div { font-size: 13px; line-height: 1.7; color: var(--secondary); }
  .traits b { color: var(--text); font-weight: 600; }
  .grid { display: grid; grid-template-columns: 64px repeat(4, minmax(0, 1fr)); gap: 8px; margin-top: 18px; }
  .gh { text-align: center; font-size: 12px; color: var(--secondary); padding-bottom: 4px; }
  .gh b { display: block; font-size: 13px; color: var(--text); }
  .gh span { font-size: 11px; color: var(--tertiary); }
  .rh { display: flex; flex-direction: column; justify-content: center; align-items: flex-end; padding-right: 8px; font-size: 12px; color: var(--secondary); }
  .rh b { font-size: 12px; color: var(--text); font-weight: 600; }
  .rh span { font-size: 10px; color: var(--tertiary); }
  .cell { border-radius: 14px; overflow: hidden; background: #fbfcfd; padding: 4px; }
  .cell svg { display: block; width: 100%; height: auto; }
  .dir--a .cell { background: #fffaf1; }
  .dir--b .cell { background: #f3fcf8; }
  .dir--c .cell { background: #fff6f7; }
  .strip { display: flex; gap: 18px; align-items: flex-end; margin-top: 16px; padding: 12px 4px 0; border-top: 1px dashed var(--border); }
  .strip figure { margin: 0; text-align: center; }
  .tiny { width: 48px; height: 48px; }
  .tiny svg { width: 48px; height: 48px; display: block; }
  .strip figcaption { font-size: 10px; color: var(--tertiary); margin-top: 4px; }
  .cols { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; margin-top: 16px; }
  .note { font-size: 13px; line-height: 1.8; color: var(--secondary); }
  .note b { color: var(--text); }
  .badge { display: inline-block; font-size: 11px; padding: 2px 8px; border-radius: 999px; background: #eef8f2; color: var(--primary-deep); margin-left: 6px; }
  .badge--mid { background: #fff7e8; color: #8a5a14; }
  .badge--high { background: #fff1f0; color: #c0392b; }
  ul.plain { margin: 8px 0 0; padding-left: 20px; }
  ul.plain li { font-size: 13px; line-height: 1.9; color: var(--secondary); }
  ul.plain li b { color: var(--text); }
  .rec { background: linear-gradient(160deg, #f0fbf5, #fff 62%); border-radius: var(--radius); box-shadow: var(--shadow); padding: 26px; margin-top: 18px; }
  .rec h3 { font-size: 20px; }
  .hero { display: flex; gap: 26px; align-items: center; margin-top: 20px; flex-wrap: wrap; }
  .hero-art { width: 200px; height: 200px; border-radius: 24px; background: radial-gradient(circle at 50% 40%, #fff7e8, #fffdf9 70%); padding: 10px; box-shadow: var(--shadow); }
  .hero-art svg { width: 100%; height: 100%; display: block; }
  .hero-text { flex: 1; min-width: 260px; }
  footer { margin-top: 40px; font-size: 12px; color: var(--tertiary); line-height: 1.9; }
  code { background: #f2f3f5; padding: 1px 6px; border-radius: 6px; font-size: 12px; }
  @media (max-width: 900px) {
    .research { grid-template-columns: 1fr; }
    .compare, .cols, .traits { grid-template-columns: 1fr; }
    .grid { grid-template-columns: 44px repeat(4, minmax(0, 1fr)); gap: 5px; }
  }
</style>
</head>
<body>
<div class="wrap">
  <h1>软萌重做 · 三方向 SVG 原型</h1>
  <p class="lead">针对「现在的形象更丑了」这一反馈，先从公认做得好的一批作品里拆出「软萌」真正起作用的特征，再给出三个可落地的方向。下方所有小图都是内联 SVG，画布与线上一致（<code>viewBox 0 0 120 120</code>），四个阶段 × 四种心情，共 48 个原型。</p>
  <div class="chips">
    <span class="chip">纯 SVG 手写 · 无位图</span>
    <span class="chip">不改仓库代码</span>
    <span class="chip">基线 feat/mvp-core @ 6f30344</span>
    <span class="chip chip--warn">阶段 / 心情判定与数值未改动</span>
  </div>

  <section>
    <h2>一、参考研究：软萌到底由什么构成</h2>
    <p>选的样本覆盖四个品类：电子宠物（Tamagotchi）、猫咪收集养成（Neko Atsume）、陪伴型角色（Chiikawa、Molang）、潮玩 IP（Labubu）。它们的共同点不是「画得细」，而是<strong>在少数几个变量上做得极端</strong>。</p>
    <div class="research">
      <div class="ref"><b>Chiikawa</b><span>陪伴型角色 · 日本</span><p>白 + 粉两种颜色、极少的线，几乎不画阴影；角色被描述为「小小的、可爱的」，靠简单的形状和表情承担情绪。</p></div>
      <div class="ref"><b>Neko Atsume</b><span>猫咪收集养成 · 日本</span><p>像笔记本涂鸦：平涂、不追求线条笔直、几乎没有明暗；「缺少细节」本身反而增强了纯净和可爱。</p></div>
      <div class="ref"><b>Tamagotchi</b><span>电子宠物 · 日本</span><p>同一只宠物按养育方式经历宝宝 → 儿童 → 成年多个形态；每阶段只改轮廓、耳朵、体量，不改物种。</p></div>
      <div class="ref"><b>Labubu</b><span>潮玩 IP · 2020 改版</span><p>从「丑怪」转向「怪萌」的关键动作：脸变圆、眼睛放大、表情更呆、五官比例夸张、身体更短——正是婴儿图式。</p></div>
      <div class="ref"><b>Molang</b><span>陪伴型角色 · 韩国</span><p>圆到接近棉花糖的身体、极简脸、小眼睛、马卡龙色；没有细节，靠轮廓与动作传达情绪。</p></div>
      <div class="ref"><b>Chibi 通则</b><span>角色设计方法</span><p>2–3 头身、眼睛占到脸的一半；大头短身会触发「照顾欲」，这是跨文化的稳定偏好。</p></div>
    </div>

    <table>
      <thead><tr><th style="width:22%">特征</th><th style="width:34%">做法</th><th style="width:14%">纯 SVG 复现</th><th>在我们的 120 画布里怎么落</th></tr></thead>
      <tbody>
        <tr><td>大头小身 / 婴儿图式</td><td>头占全身 50%–65%，身体缩到 1–1.5 个头高</td><td class="ok">可以</td><td>眼睛所在区块 ≥ 体高一半；阶段 1 甚至做成一体团子</td></tr>
        <tr><td>眼睛占比</td><td>单眼宽度 = 脸宽 18%–28%，眼距 ≈ 0.8–1.2 个眼宽</td><td class="ok">可以</td><td>单眼 rx 6–8 单位（当前 3.2–4.2），眼距中心 22–28</td></tr>
        <tr><td>双高光 + 下缘反光</td><td>左上大高光 + 右下小反光，虹膜不纯黑</td><td class="ok">可以</td><td>白圆 r≈0.46×rx + 小圆 opacity .65；眼睛用暖褐 #4A3A33</td></tr>
        <tr><td>轮廓连续、无尖角</td><td>只用大半径曲线，尖角处也做圆</td><td class="ok">可以</td><td>贝塞尔 blob / 圆角三角耳，去掉等半径圆角矩形与尖三角</td></tr>
        <tr><td>五官极简</td><td>一条小嘴、几乎不画鼻子、不画牙</td><td class="ok">可以</td><td>嘴宽 6–8 单位（≈ 眼径 0.5），不画牙、不画鼻影</td></tr>
        <tr><td>腮红</td><td>低透明度暖粉，落在眼下方外侧</td><td class="ok">可以</td><td>radial 渐变椭圆 8×4.4，opacity .35–.55</td></tr>
        <tr><td>低饱和高明度配色</td><td>S 30%–55%、L 80%–92%，同色系做明暗</td><td class="ok">可以</td><td>奶白 / 薄荷 / 藕粉三套，阴影用同色深一档，不用黑</td></tr>
        <tr><td>柔光与体积</td><td>顶部 rim light + 底部内阴影 + 接触阴影</td><td class="half">部分可以</td><td>用径向渐变伪造柔光；真正的模糊 / 次表面散射需要滤镜或位图，本方案不用</td></tr>
        <tr><td>材质（毛绒、植绒、针织）</td><td>绒毛颗粒、织物纹理、3D 光泽</td><td class="no">做不到</td><td>需要位图或 3D 渲染；纯 SVG 只能用「剪影毛边」暗示，不能做真实毛感</td></tr>
        <tr><td>手绘抖动线 / 水彩晕染</td><td>不等宽线条、纸纹、颜料扩散</td><td class="no">性价比低</td><td>要靠大量路径或滤镜堆，节点暴涨且中端机掉帧，不建议</td></tr>
      </tbody>
    </table>
    <p class="note" style="margin-top:12px"><b>结论：</b>纯 SVG 能复刻的是「Chiikawa / Molang / Neko Atsume」这一支——靠比例、圆轮廓、大眼高光、低饱和配色和腮红；不能复刻「Labubu 潮玩」这一支的材质与光泽。所以方向必须选前者，不能照着盲盒照片画。</p>
  </section>

  <section>
    <h2>二、当前实现为什么显丑</h2>
    <p>不是「画得不够精致」，而是几个可量化的比例与轮廓问题叠在一起。下面四只是当前代码的 happy 状态（原样复制，仅作对照）。</p>
    <div class="card">
      <div class="stage-row">${currentStrip}
        <figcaption style="grid-column:1/-1">当前实现 · 阶段 1→4（happy）</figcaption>
      </div>
      <div class="cols">
        <div>
          <h3 style="font-size:15px;margin-top:18px">比例：读作「瘦长条」，不是「幼崽」</h3>
          <ul class="plain">
            <li><b>没有头身分离</b>：阶段 2–4 是一个圆角矩形（46×48 / 60×58 / 68×66），宽高比 0.96 / 1.03 / 1.03，加上耳朵后身高 81–106，读起来像站立的胶囊。</li>
            <li><b>眼睛太小</b>：rx 3.2→4.2，只占体宽 46–68 的 <b>9%–12%</b>；可爱角色的常见区间是 18%–28%。</li>
            <li><b>眼距过大</b>：中心距 20–26，内眼角间距是眼宽的 <b>1.9–2.5 倍</b>，眼神发散、显呆。</li>
            <li><b>五官偏低</b>：眼在体高 40% 处、嘴在 60% 处，脸被压在下半身，没有「抬头看你」的感觉。</li>
            <li><b>嘴太大</b>：嘴宽 10–12，是眼径（6.4–8.4）的 <b>1.4 倍</b>；软萌角色嘴宽通常 ≤ 眼径的 0.6。</li>
          </ul>
        </div>
        <div>
          <h3 style="font-size:15px;margin-top:18px">轮廓与光：全是「硬边 + 平涂」</h3>
          <ul class="plain">
            <li><b>形状语言冲突</b>：身体是等半径圆角矩形（rx 23–32），耳朵是尖三角（如 <code>M45 54 L36 22 L62 44</code>），尾巴是等宽圆头描边（stroke 7–9）。三种语言拼在一起，既不像毛绒也不像手绘。</li>
            <li><b>只有一条渐变</b>：<code>#b6f4d0 → #4cd98d</code>，明度跨度大、绿色发亮，像塑料；没有顶部高光、没有底部内阴影、没有接触阴影，所以贴纸感强、体积感弱。</li>
            <li><b>高光只有一个点</b>：<code>r=1</code> 的单点高光在 140px 下只有 1.2px，等于没有水光；虹膜是接近黑的 <code>#1f3d2c</code>。</li>
            <li><b>腮红位置偏外</b>：间距 17–22、半径只有 5×3，落在绿色上会发灰，不「奶」。</li>
            <li><b>装饰压轮廓</b>：围巾 stroke 7 盖住身体近 1/5，阶段 4 再加胸坠、光环、翼饰，剪影被切碎。</li>
          </ul>
        </div>
      </div>
      <p class="note" style="margin-top:8px"><b>一句话：</b>当前版本把「猫的部件」按工程图的方式拼在了一个胶囊体上，比例又按成年猫来，所以既不可爱也不像幼崽。</p>
    </div>
  </section>

  <section>
    <h2>三、三个方向</h2>
    <p>三个方向都遵守同一条纪律：<strong>只改外观，不动任何数值与判定</strong>；每个方向都要能回答「阶段怎么长大」和「纯 SVG 实现难度」。</p>

    <div class="dir dir--a" id="dir-a">
      <div class="dir-head"><h3>A · 麻薯团子（Mochi Blob）</h3><span class="en">recommended</span></div>
      <div class="tags"><span class="tag">无定形团子</span><span class="tag">奶白 · 蜜桃</span><span class="tag">${stat('a')}</span><span class="tag">难度 低</span></div>
      <p>不是猫，是一团会呼吸的糯米。头身一体，靠「发酵」长大：先变大，再冒小耳，最后长成带猫耳和绒尾的灵猫。它最贴合「喂食 = 亲密度」的产品叙事——喂的就是它本身。</p>
      <div class="traits">
        <div><b>比例</b>：一体团子，宽 ≥ 高；眼睛占体宽 22%–24%，眼距 = 1.0 眼宽；嘴巴 0.5 眼径。</div>
        <div><b>五官</b>：竖椭圆大眼 + 左上大高光 + 右下小反光；无鼻；小弧嘴；腮红压在眼下方外侧。</div>
        <div><b>肢体</b>：两只椭圆短脚 + 阶段 2 起的小手；尾巴是三个圆叠成的绒球，不做等宽描边。</div>
        <div><b>配色</b>：奶白 #FFFDF7→#F7E3C7，耳朵 #FFF0DA，腮红 #FFA99C，眼 #4A3A33。</div>
        <div><b>动作</b>：果冻式 squash &amp; stretch（压扁 6%、回弹 1.03），呼吸 3.4s，耳朵延迟 80ms 跟随。</div>
        <div><b>成长</b>：体高 50→58→66→74；耳 无→小豆→猫耳→大猫耳 + 耳内；尾 无→小团→双球→三球；阶段 4 加柔光与星点。</div>
      </div>
      ${grid(renderA, 'a', A_FORMS)}
      ${strip(renderA)}
      <p class="note" style="margin-top:14px"><b>SVG 难度 低</b><span class="badge">${stat('a')}</span>：全部是 blob 路径 + 椭圆 + 径向渐变，没有描边、没有拼色、没有花纹，最不容易在 48px 糊掉。风险是「太像汤圆」，所以阶段 2 就必须出耳、阶段 3 必须出尾，靠配件建立辨识。</p>
    </div>

    <div class="dir dir--b" id="dir-b">
      <div class="dir-head"><h3>B · 薄荷毛球（Fuzz）</h3><span class="en">soft / float</span></div>
      <div class="tags"><span class="tag">毛球精灵</span><span class="tag">薄荷 · 粉</span><span class="tag">${stat('b')}</span><span class="tag">难度 中</span></div>
      <p>一颗浮在空中的蒲公英毛球，气质更「精灵」而不是「宠物」。它没有手脚，靠毛边、耳羽和尾绒球表达情绪，动起来像一团会飘的棉花。</p>
      <div class="traits">
        <div><b>比例</b>：接近正圆，直径 48→54→60→66；点状小眼占直径 12%–14%，眼距 0.9 眼宽。</div>
        <div><b>五官</b>：点眼 + 单点高光；嘴只有 3.2 单位宽；腮红极淡，几乎只是气色。</div>
        <div><b>肢体</b>：无手脚，靠「耳羽 + 尾绒球」两个配件；全身是 10–16 个花瓣状毛边。</div>
        <div><b>配色</b>：薄荷 #EEFCF5→#A7E4CB，与品牌绿同源；眼睛 #2E4A3C；腮红 #FFBDC7。</div>
        <div><b>动作</b>：悬浮 2.8s、上下 2 单位 + 毛边相位错开；受击/打卡时「抖毛」一次（scale 1.04 → 0.98）。</div>
        <div><b>成长</b>：直径与毛边数量同步增加；阶段 2 出耳羽、阶段 3 出尾绒球、阶段 4 出星屑环与呆毛。</div>
      </div>
      ${grid(renderB, 'b', B_FORMS)}
      ${strip(renderB)}
      <p class="note" style="margin-top:14px"><b>SVG 难度 中</b><span class="badge badge--mid">${stat('b')}</span>：毛边是一条参数化长路径，生成容易，但要控制振幅（3–3.6 单位）——太大在 48px 会变锯齿，太小又看不出毛。品牌一致性最好，缺点是「缺少手脚」会让喂养反馈少一个落点。</p>
    </div>

    <div class="dir dir--c" id="dir-c">
      <div class="dir-head"><h3>C · 布偶猫（Plush Cat）</h3><span class="en">closest to copy</span></div>
      <div class="tags"><span class="tag">手缝布偶</span><span class="tag">藕粉 · 奶咖</span><span class="tag">${stat('c')}</span><span class="tag">难度 中高</span></div>
      <p>保留「猫」的品类认知，但把比例改成潮玩式大头小身，用暖褐细描边和缝线做「手作感」。它最贴近现有文案里的耳朵、尾巴、猫叫，迁移成本最低。</p>
      <div class="traits">
        <div><b>比例</b>：2–2.4 头身；头 42→54 宽，身体 30→41；眼睛占头宽 30%，眼距 = 0.95 眼宽。</div>
        <div><b>五官</b>：大椭圆眼 + 双高光 + 小三角鼻 +「ω」嘴；两根淡胡须；腮红贴眼下。</div>
        <div><b>肢体</b>：短手短脚（椭圆）+ 布条尾巴；阶段 3 起腮边绒毛，阶段 4 额头星纹。</div>
        <div><b>配色</b>：藕粉 #FFF3F1→#F8C9D3，耳内 #FFB3C1，描边 #6B4A45（不是黑），缝线 #C99A90。</div>
        <div><b>动作</b>：耳朵「啪嗒」延迟 120ms，尾巴慢半拍；喂食时整只「布偶倒下再弹起」。</div>
        <div><b>成长</b>：头身比 1.3→1.7→2.0→2.4；耳朵从小圆到圆三角；尾巴从短线到布条到蓬松；阶段 4 加星纹。</div>
      </div>
      ${grid(renderC, 'c', C_FORMS)}
      ${strip(renderC)}
      <p class="note" style="margin-top:14px"><b>SVG 难度 中高</b><span class="badge badge--high">${stat('c')}</span>：每个形状都带 1.8 单位描边，节点不算多但每只多一层 stroke，48px 时线宽只剩约 0.7px，容易发脏；拼色与缝线还要求锚点精确。好处是与现有「小猫/大猫/灵猫」叙事和文案完全兼容，可当第二个皮肤方向。</p>
    </div>
  </section>

  <section id="rec">
    <h2>四、推荐</h2>
    <div class="rec">
      <div class="hero">
        <div class="hero-art">${renderA(3, 'happy', 'hero')}</div>
        <div class="hero-text">
          <h3>主推 A · 麻薯团子</h3>
          <p>软萌是「比例 + 圆轮廓 + 眼神」的函数，不是细节的函数。A 方向把这三项做到最彻底，同时没有描边与拼色，是三个方向里唯一一个在 <b>48px 下还能保持干净</b>的。</p>
          <ul class="plain">
            <li><b>更像幼崽</b>：一体团子天然是 1 头身，眼睛占体宽 23%，比当前实现的 9%–12% 高出两倍多。</li>
            <li><b>最抗缩小</b>：无描边、无拼色，缩到 48px 只剩大轮廓和大眼，反而更清楚。</li>
            <li><b>成长讲得通</b>：团子→冒耳→长尾→灵猫，四个阶段是同一只生物的四个年龄，符合 Tamagotchi 式「只改轮廓不改物种」。</li>
            <li><b>与文案兼容</b>：阶段 2 起有耳、阶段 3 起有尾，文案里的「尾巴摇得挺快」「耳朵立起来」仍然成立；名字「糯米」也更贴。</li>
            <li><b>实现成本最低</b>：现有 <code>PetStageArt</code> 的 props（stageIndex / mood / decoration）与尺寸档都不用改，只换内部 SVG。</li>
          </ul>
          <p class="note">C 方向建议作为 V1.2 的「皮肤 / 图鉴收藏」第二套外观：它最像猫，但节点多、描边在低分辨率风险高。B 方向适合作为「活动限定」或低端机简化版，毛边在动画里最容易掉帧。</p>
        </div>
      </div>
    </div>
    <div class="card" style="margin-top:16px">
      <h3>如果采纳 A，落地顺序</h3>
      <ul class="plain">
        <li><b>第一步（只换静态）</b>：用 A 的四阶段替换 <code>PetStageArt</code> 的 body 与 face，保留 stageIndex/mood/decoration 入参；阶段 3–4 的装饰锚点按新体高重测。</li>
        <li><b>第二步（心情）</b>：接入四套眼型（open / half / closed-up）与耳尾角度；down 与 sad 不再共用同一闭眼弧。</li>
        <li><b>第三步（动效）</b>：待机呼吸改成 squash &amp; stretch（3.4s），打卡时压扁 6% 回弹，喂食时「鼓一下」；沿用现有 <code>prefers-reduced-motion</code> 双通道。</li>
        <li><b>第四步（验收）</b>：用本页的 48px 缩略做「一眼可辨」测试，四阶段两两可区分才收。</li>
      </ul>
      <p class="note" style="margin-top:10px">原型代码在 <code>preview/soft-cute/</code>，页面由 <code>build.mjs</code> 生成；<b>没有改动 <code>src/</code> 下任何文件</b>，也没有动阶段与心情的判定。</p>
    </div>
  </section>

  <footer>
    参考来源：
    <a href="https://picon.fun/illustration/20240201/" target="_blank" rel="noreferrer">PicoN! · ちいかわ为什么受欢迎</a> ·
    <a href="https://www.nippon.com/en/articles/-/19889" target="_blank" rel="noreferrer">Nippon.com · Nekoatsume</a> ·
    <a href="https://tamagotchi-official.com/" target="_blank" rel="noreferrer">Tamagotchi 官方</a> ·
    <a href="https://xinwen.bjd.com.cn/content/s685a03e4e4b0bd64e2e000c7.html" target="_blank" rel="noreferrer">北京日报 · LABUBU 从「丑怪」到「怪萌」</a> ·
    <a href="https://www.molang.com/characters" target="_blank" rel="noreferrer">Molang 官方角色页</a> ·
    <a href="https://gootaku.com/blog/chibi-manga-style-guide" target="_blank" rel="noreferrer">Chibi 比例指南</a>
    <br />页面与 SVG 均为手写原型，用于方向评审；数值与判定以仓库 <code>feat/mvp-core</code> 为准。
  </footer>
</div>
</body>
</html>
`

writeFileSync(join(here, 'index.html'), page)
console.log('written', join(here, 'index.html'))

const inspectRows = [
  ['A · 麻薯团子 · 四阶段（happy）', renderA, 4],
  ['A · 麻薯团子 · 四心情（阶段 3）', (m) => renderA(2, m), 4],
  ['B · 薄荷毛球 · 四阶段（happy）', renderB, 4],
  ['B · 薄荷毛球 · 四心情（阶段 3）', (m) => renderB(2, m), 4],
  ['C · 布偶猫 · 四阶段（happy）', renderC, 4],
  ['C · 布偶猫 · 四心情（阶段 3）', (m) => renderC(2, m), 4],
]

const inspect = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>原型放大检查</title>
<style>
body{margin:0;background:#f7f8fa;font-family:-apple-system,"PingFang SC",sans-serif;color:#323233}
.wrap{max-width:1240px;margin:0 auto;padding:28px 20px 60px}
h1{font-size:22px;margin:0 0 6px}p{font-size:13px;color:#646566;margin:0 0 18px}
.row{background:#fff;border-radius:16px;padding:16px;margin-bottom:14px;box-shadow:0 6px 20px rgba(100,101,102,.06)}
.row h2{font-size:14px;margin:0 0 10px;color:#646566;font-weight:600}
.items{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.item{background:#fbfcfd;border-radius:12px;overflow:hidden}
.item svg{display:block;width:100%;height:auto}
.cap{text-align:center;font-size:11px;color:#969799;padding:2px 0 6px}
</style></head><body><div class="wrap"><h1>原型放大检查</h1><p>上排看阶段成长，下排看心情差异；均为 120 画布的真实渲染。</p>
${inspectRows.map(([title, render, n]) => `<div class="row"><h2>${title}</h2><div class="items">${Array.from({ length: n }, (_, i) => {
  const svg = n === 4 && title.includes('四阶段') ? render(i, 'happy') : render(MOODS[i])
  const label = title.includes('四阶段') ? `阶段 ${i + 1}` : MOODS[i]
  return `<div class="item">${svg}<div class="cap">${label}</div></div>`
}).join('')}</div></div>`).join('\n')}
</div></body></html>`
writeFileSync(join(here, 'inspect.html'), inspect)
console.log('written', join(here, 'inspect.html'))

for (const [key, render] of [['a', renderA], ['b', renderB], ['c', renderC]]) {
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>zoom ${key}</title>
<style>body{margin:0;background:#f7f8fa;font-family:-apple-system,"PingFang SC",sans-serif}
.wrap{display:grid;grid-template-columns:repeat(2,300px);gap:12px;padding:16px;justify-content:center}
.item{background:#fff;border-radius:14px;padding:6px}
.item svg{display:block;width:100%;height:auto}
.cap{text-align:center;font-size:12px;color:#969799;padding:2px 0 4px}</style></head>
<body><div class="wrap">${MOODS.map((m) => `<div class="item">${render(2, m)}<div class="cap">${key} · stage3 · ${m}</div></div>`).join('')}</div></body></html>`
  writeFileSync(join(tmpdir(), `zoom-${key}.html`), html)
}
console.log('nodes', JSON.stringify({ a: stat('a'), b: stat('b'), c: stat('c') }))
