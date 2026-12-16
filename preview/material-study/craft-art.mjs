/**
 * 质感对比原型：A 方向（麻薯团子）基础几何 + 三种材质方案
 * mode: 'craft' 纯 SVG 质感强化 | 'soft3d' 外部 3D 预渲染示意
 */
const r = (n) => Math.round(n * 100) / 100

export const MOODS = ['happy', 'normal', 'down', 'sad']
const MOOD = {
  happy: { dy: 0, sc: 1, tilt: 0, ear: -6, tail: -10, blush: 0.6, eye: 'open', mouth: 'smile' },
  normal: { dy: 0, sc: 1, tilt: 0, ear: 0, tail: 0, blush: 0.44, eye: 'open', mouth: 'line' },
  down: { dy: 2, sc: 0.98, tilt: -1, ear: 12, tail: 12, blush: 0.22, eye: 'half', mouth: 'soft' },
  sad: { dy: 3, sc: 0.96, tilt: -2, ear: 20, tail: 22, blush: 0.1, eye: 'closed', mouth: 'down' },
}

const ST = [
  { ry: 25, rx: 27, ex: 5.8, ey: 7.6, gap: 22, ear: 'nub', es: 6, tail: 0, arms: 0 },
  { ry: 29, rx: 29, ex: 6.4, ey: 8.4, gap: 24, ear: 'nub', es: 8, tail: 1, arms: 1 },
  { ry: 33, rx: 31, ex: 7.0, ey: 9.2, gap: 26, ear: 'cat', es: 16, tail: 2, arms: 1 },
  { ry: 37, rx: 33, ex: 7.6, ey: 10.0, gap: 28, ear: 'cat', es: 19, tail: 3, arms: 1 },
]

const C = {
  light: '#FFFCF3',
  mid: '#FFF4E3',
  base: '#F9E6CB',
  shade: '#F0D3AE',
  deep: '#DFBE95',
  warm: '#FFB98A',
  pink: '#FFA69E',
  fuzz: '#FFF8EA',
  ear: '#FFF0DA',
  inner: '#FFC7BB',
  eye: '#463731',
  irisLow: '#725646',
  pupil: '#2B211D',
  blush: '#FFA99C',
  glaze: '#FFFFFF',
}

function blob(cx, cy, rx, ry, top = 0.94, bottom = 1.05) {
  const ty = cy - ry
  const by = cy + ry
  return `M ${r(cx - rx * 0.96)} ${r(cy + ry * 0.05)}
    C ${r(cx - rx * 1.02)} ${r(cy - ry * 0.55)} ${r(cx - rx * 0.6 * top)} ${r(ty)} ${cx} ${r(ty)}
    C ${r(cx + rx * 0.6 * top)} ${r(ty)} ${r(cx + rx * 1.02)} ${r(cy - ry * 0.55)} ${r(cx + rx * 0.96)} ${r(cy + ry * 0.05)}
    C ${r(cx + rx * 0.98 * bottom)} ${r(cy + ry * 0.72)} ${r(cx + rx * 0.55 * bottom)} ${r(by)} ${cx} ${r(by)}
    C ${r(cx - rx * 0.55 * bottom)} ${r(by)} ${r(cx - rx * 0.98 * bottom)} ${r(cy + ry * 0.72)} ${r(cx - rx * 0.96)} ${r(cy + ry * 0.05)} Z`
}

function scallop(cx, cy, radius, count, amp) {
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

function earTri(cx, baseY, w, h) {
  return `M ${r(cx - w / 2)} ${r(baseY)}
    C ${r(cx - w * 0.56)} ${r(baseY - h * 0.52)} ${r(cx - w * 0.3)} ${r(baseY - h * 0.94)} ${r(cx)} ${r(baseY - h)}
    C ${r(cx + w * 0.3)} ${r(baseY - h * 0.94)} ${r(cx + w * 0.56)} ${r(baseY - h * 0.52)} ${r(cx + w / 2)} ${r(baseY)}
    Q ${r(cx)} ${r(baseY + h * 0.08)} ${r(cx - w / 2)} ${r(baseY)} Z`
}

function star(cx, cy, size, color, opacity = 1) {
  const k = size * 0.34
  return `<path d="M ${cx} ${r(cy - size)} Q ${r(cx + k)} ${r(cy - k)} ${r(cx + size)} ${cy} Q ${r(cx + k)} ${r(cy + k)} ${cx} ${r(cy + size)} Q ${r(cx - k)} ${r(cy + k)} ${r(cx - size)} ${cy} Q ${r(cx - k)} ${r(cy - k)} ${cx} ${r(cy - size)} Z" fill="${color}" opacity="${opacity}"/>`
}

function eyes(cxL, cxR, cy, rx, ry, mode, uid) {
  if (mode === 'closed') {
    const arc = (cx) =>
      `<path d="M ${r(cx - rx * 1.15)} ${r(cy + 0.6)} Q ${cx} ${r(cy - ry * 0.4)} ${r(cx + rx * 1.15)} ${r(cy + 0.6)}" fill="none" stroke="${C.eye}" stroke-width="2.4" stroke-linecap="round"/>`
    return arc(cxL) + arc(cxR)
  }
  const half = mode === 'half'
  const ry2 = half ? ry * 0.56 : ry
  const cy2 = half ? cy + ry * 0.18 : cy
  const one = (cx, i) => {
    const clip = `${uid}-eye${i}`
    return `<defs><clipPath id="${clip}"><ellipse cx="${cx}" cy="${r(cy2)}" rx="${rx}" ry="${r(ry2)}"/></clipPath></defs>
      <ellipse cx="${cx}" cy="${r(cy2)}" rx="${rx}" ry="${r(ry2)}" fill="${C.eye}"/>
      <g clip-path="url(#${clip})">
        <ellipse cx="${cx}" cy="${r(cy2 + ry2 * 0.34)}" rx="${rx * 1.02}" ry="${r(ry2 * 0.72)}" fill="url(#${uid}-irisL)"/>
        <ellipse cx="${cx}" cy="${r(cy2 + ry2 * 0.1)}" rx="${r(rx * 0.56)}" ry="${r(ry2 * 0.6)}" fill="${C.pupil}" opacity=".9"/>
        <ellipse cx="${cx}" cy="${r(cy2 + ry2 * 0.62)}" rx="${r(rx * 0.72)}" ry="${r(ry2 * 0.22)}" fill="#FFFFFF" opacity=".22"/>
        <path d="M ${r(cx - rx * 0.86)} ${r(cy2 - ry2 * 0.3)} Q ${cx} ${r(cy2 - ry2 * 0.62)} ${r(cx + rx * 0.86)} ${r(cy2 - ry2 * 0.3)}" fill="none" stroke="rgba(31,25,20,.55)" stroke-width="0.8"/>
      </g>
      ${half
        ? `<circle cx="${r(cx - rx * 0.28)}" cy="${r(cy2 + ry2 * 0.2)}" r="${r(rx * 0.3)}" fill="#fff" opacity=".55"/>`
        : `<circle cx="${r(cx - rx * 0.34)}" cy="${r(cy2 - ry2 * 0.42)}" r="${r(rx * 0.46)}" fill="#fff" opacity=".95"/>
           <circle cx="${r(cx + rx * 0.38)}" cy="${r(cy2 + ry2 * 0.46)}" r="${r(rx * 0.17)}" fill="#fff" opacity=".65"/>
           <circle cx="${r(cx - rx * 0.52)}" cy="${r(cy2 - ry2 * 0.18)}" r="${r(rx * 0.09)}" fill="#fff" opacity=".85"/>`}`
  }
  return one(cxL, 'L') + one(cxR, 'R')
}

function mouth(kind, cx, cy, width = 3.6) {
  if (kind === 'smile') {
    return `<path d="M ${r(cx - width)} ${cy} Q ${cx} ${r(cy + width * 0.85)} ${r(cx + width)} ${cy}" fill="none" stroke="${C.eye}" stroke-width="2.2" stroke-linecap="round"/>`
  }
  if (kind === 'line') {
    return `<path d="M ${r(cx - width)} ${cy} L ${r(cx + width)} ${cy}" fill="none" stroke="${C.eye}" stroke-width="2.2" stroke-linecap="round"/>`
  }
  if (kind === 'soft') {
    return `<path d="M ${r(cx - width)} ${cy} Q ${cx} ${r(cy + 1)} ${r(cx + width)} ${cy}" fill="none" stroke="${C.eye}" stroke-width="2" stroke-linecap="round"/>`
  }
  return `<path d="M ${r(cx - width)} ${cy + 1.4} Q ${cx} ${r(cy - 1.6)} ${r(cx + width)} ${cy + 1.4}" fill="none" stroke="${C.eye}" stroke-width="2" stroke-linecap="round"/>`
}

/**
 * @param {number} si 0..3
 * @param {'happy'|'normal'|'down'|'sad'} mood
 * @param {'craft'|'soft3d'} mode
 */
export function renderPet(si, mood, mode = 'craft', sfx = '') {
  const st = ST[si]
  const m = MOOD[mood]
  const uid = `p${si}${mood}${mode}${sfx}`
  const craft = mode === 'craft'
  const soft = mode === 'soft3d'
  const bottom = 104
  const cy = bottom - st.ry
  const eyeY = cy - st.ry * 0.1
  const cxL = 60 - st.gap / 2
  const cxR = 60 + st.gap / 2
  const mouthY = eyeY + st.ey * 1.35
  const cheekY = eyeY + st.ey * 1.05
  const bodyD = blob(60, cy, st.rx, st.ry)
  const n = craft ? [0, 14, 18, 22, 24][si + 1] || 14 : 0
  const amp = [0, 1.2, 1.4, 1.6, 1.8][si + 1] || 1.2

  const defs = `<defs>
    <linearGradient id="${uid}-body" x1="0.18" y1="0" x2="0.26" y2="1">
      <stop offset="0" stop-color="${craft ? '#FFFDF8' : '#FFF9EE'}"/>
      <stop offset="0.22" stop-color="${C.light}"/>
      <stop offset="0.48" stop-color="${C.mid}"/>
      <stop offset="0.72" stop-color="${C.base}"/>
      <stop offset="0.88" stop-color="${C.shade}"/>
      <stop offset="1" stop-color="#D9B78E"/>
    </linearGradient>
    <radialGradient id="${uid}-ao" cx="0.5" cy="0.42" r="0.58">
      <stop offset="0" stop-color="${C.deep}" stop-opacity=".5"/>
      <stop offset="0.62" stop-color="${C.deep}" stop-opacity=".16"/>
      <stop offset="1" stop-color="${C.deep}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${uid}-sss" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${C.warm}" stop-opacity=".55"/>
      <stop offset="1" stop-color="${C.warm}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${uid}-glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity=".9"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${uid}-shadeSoft" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#D9AE86" stop-opacity=".6"/>
      <stop offset="1" stop-color="#D9AE86" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${uid}-rimG" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity=".75"/>
      <stop offset="0.5" stop-color="#FFFFFF" stop-opacity=".12"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="${uid}-glaze" x1="0" y1="0" x2="0.85" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity=".72"/>
      <stop offset="0.55" stop-color="#FFFFFF" stop-opacity=".18"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="${uid}-irisL" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.eye}" stop-opacity="0"/>
      <stop offset="0.55" stop-color="${C.irisLow}" stop-opacity=".7"/>
      <stop offset="1" stop-color="${C.irisLow}" stop-opacity=".95"/>
    </linearGradient>
    <linearGradient id="${uid}-fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity=".55"/>
      <stop offset="0.45" stop-color="#fff" stop-opacity=".12"/>
      <stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <radialGradient id="${uid}-blush">
      <stop offset="0" stop-color="${C.blush}" stop-opacity=".95"/>
      <stop offset="1" stop-color="${C.blush}" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="${uid}-clipBody"><path d="${bodyD}"/></clipPath>
    <mask id="${uid}-reflMask"><rect x="0" y="${bottom}" width="120" height="14" fill="url(#${uid}-fade)"/></mask>
  </defs>`

  const shadow = `<ellipse cx="60" cy="${bottom + 2.5}" rx="${r(st.rx * 0.78)}" ry="4.2" fill="#2F2A24" opacity=".16"/>
    <ellipse cx="60" cy="${bottom + 2.5}" rx="${r(st.rx * 0.95)}" ry="6.2" fill="#2F2A24" opacity=".08"/>
    <ellipse cx="60" cy="${bottom + 3}" rx="${r(st.rx * 1.1)}" ry="8" fill="#2F2A24" opacity=".05"/>`

  const reflection = craft
    ? `<g mask="url(#${uid}-reflMask)" opacity=".22"><g transform="translate(0 ${bottom * 2}) scale(1 -1)"><path d="${bodyD}" fill="url(#${uid}-body)"/></g></g>`
    : ''

  let tail = ''
  if (st.tail > 0) {
    const tx = 60 + st.rx * 0.8
    const ty = cy + st.ry * 0.42
    const circles =
      st.tail === 1
        ? [[0, 0, 5]]
        : st.tail === 2
          ? [[0, 0, 6.5], [4.5, -5, 4.6]]
          : [[-1, 2, 8], [6.5, -5, 6.8], [2, -10.5, 5.6]]
    tail = `<g transform="rotate(${m.tail} ${r(tx)} ${r(ty)})">${circles
      .map(([dx, dy, rad]) => `<circle cx="${r(tx + dx)}" cy="${r(ty + dy)}" r="${rad}" fill="url(#${uid}-body)"/>`)
      .join('')}</g>`
  }

  const earBaseY = cy - st.ry * 0.9
  const earX = st.rx * 0.55
  const ears =
    st.ear === 'nub'
      ? `<g transform="rotate(${-8 - m.ear} ${r(60 - earX)} ${r(earBaseY)})"><ellipse cx="${r(60 - earX)}" cy="${r(earBaseY)}" rx="${r(st.es * 0.55)}" ry="${st.es}" fill="url(#${uid}-body)"/></g>
         <g transform="rotate(${8 + m.ear} ${r(60 + earX)} ${r(earBaseY)})"><ellipse cx="${r(60 + earX)}" cy="${r(earBaseY)}" rx="${r(st.es * 0.55)}" ry="${st.es}" fill="url(#${uid}-body)"/></g>`
      : `<g transform="rotate(${-16 - m.ear} ${r(60 - earX)} ${r(earBaseY)})"><path d="${earTri(60 - earX, earBaseY, st.es, st.es * 1.15)}" fill="${C.ear}"/><path d="${earTri(60 - earX, earBaseY - 2, st.es * 0.5, st.es * 0.69)}" fill="${C.inner}" opacity=".9"/></g>
         <g transform="rotate(${16 + m.ear} ${r(60 + earX)} ${r(earBaseY)})"><path d="${earTri(60 + earX, earBaseY, st.es, st.es * 1.15)}" fill="${C.ear}"/><path d="${earTri(60 + earX, earBaseY - 2, st.es * 0.5, st.es * 0.69)}" fill="${C.inner}" opacity=".9"/></g>`

  const feet = `<ellipse cx="${r(60 - st.rx * 0.38)}" cy="${bottom}" rx="7" ry="3.8" fill="#F0D5B0"/>
    <ellipse cx="${r(60 + st.rx * 0.38)}" cy="${bottom}" rx="7" ry="3.8" fill="#F0D5B0"/>`
  const arms = st.arms
    ? `<ellipse cx="${r(60 - st.rx + 1.5)}" cy="${r(cy + st.ry * 0.3)}" rx="4.6" ry="8" fill="${C.ear}" transform="rotate(-16 ${r(60 - st.rx + 1.5)} ${r(cy + st.ry * 0.3)})"/>
       <ellipse cx="${r(60 + st.rx - 1.5)}" cy="${r(cy + st.ry * 0.3)}" rx="4.6" ry="8" fill="${C.ear}" transform="rotate(16 ${r(60 + st.rx - 1.5)} ${r(cy + st.ry * 0.3)})"/>`
    : ''

  const fuzzLayers = craft
    ? `<path d="${scallop(60, cy + 1.2, st.rx + 2.4, n, amp * 1.15)}" fill="${C.fuzz}" opacity=".55"/>
       <path d="${scallop(60, cy + 0.6, st.rx + 1.2, n, amp * 0.8)}" fill="${C.fuzz}" opacity=".72"/>`
    : ''

  const body = `<path d="${bodyD}" fill="url(#${uid}-body)"/>
    <g clip-path="url(#${uid}-clipBody)">
      <ellipse cx="60" cy="${r(cy + st.ry * 0.62)}" rx="${r(st.rx * 0.92)}" ry="${r(st.ry * 0.55)}" fill="url(#${uid}-ao)"/>
      ${craft ? `<ellipse cx="60" cy="${r(cy + st.ry * 0.74)}" rx="${r(st.rx * 0.9)}" ry="${r(st.ry * 0.46)}" fill="url(#${uid}-sss)" opacity=".5"/>
      <ellipse cx="60" cy="${r(cy + st.ry * 0.18)}" rx="${r(st.rx * 0.62)}" ry="${r(st.ry * 0.36)}" fill="url(#${uid}-glow)" opacity=".18"/>
      ` : ''}
      <ellipse cx="${r(60 - st.rx * 0.3)}" cy="${r(cy - st.ry * 0.6)}" rx="${r(st.rx * 0.46)}" ry="${r(st.ry * 0.3)}" fill="url(#${uid}-glow)" transform="rotate(-18 ${r(60 - st.rx * 0.3)} ${r(cy - st.ry * 0.6)})"/>
      ${craft ? `<ellipse cx="${r(60 - st.rx * 0.05)}" cy="${r(cy - st.ry * 0.82)}" rx="${r(st.rx * 0.62)}" ry="${r(st.ry * 0.16)}" fill="#FFFFFF" opacity=".22"/>` : ''}
      ${soft ? `<ellipse cx="${r(60 - st.rx * 0.24)}" cy="${r(cy - st.ry * 0.56)}" rx="${r(st.rx * 0.66)}" ry="${r(st.ry * 0.42)}" fill="url(#${uid}-glow)" opacity=".7"/>
      <ellipse cx="${r(60 + st.rx * 0.5)}" cy="${r(cy + st.ry * 0.44)}" rx="${r(st.rx * 0.42)}" ry="${r(st.ry * 0.34)}" fill="url(#${uid}-sss)" opacity=".5"/>
      <path d="M ${r(60 + st.rx * 0.6)} ${r(cy + st.ry * 0.46)} Q ${r(60 + st.rx * 0.94)} ${r(cy + st.ry * 0.05)} ${r(60 + st.rx * 0.84)} ${r(cy - st.ry * 0.36)}" fill="none" stroke="${C.warm}" stroke-width="2.6" stroke-linecap="round" opacity=".5"/>` : ''}
      ${craft ? `<path d="M ${r(60 - st.rx * 0.86)} ${r(cy - st.ry * 0.18)} Q ${r(60 - st.rx * 0.66)} ${r(cy - st.ry * 0.62)} ${r(60 - st.rx * 0.2)} ${r(cy - st.ry * 0.74)}" fill="none" stroke="url(#${uid}-glaze)" stroke-width="3.6" stroke-linecap="round"/>` : ''}
      ${craft ? `<path d="M ${r(60 + st.rx * 0.62)} ${r(cy + st.ry * 0.42)} Q ${r(60 + st.rx * 0.9)} ${r(cy + st.ry * 0.08)} ${r(60 + st.rx * 0.82)} ${r(cy - st.ry * 0.34)}" fill="none" stroke="${C.warm}" stroke-width="1.2" stroke-linecap="round" opacity=".2"/>` : ''}
    </g>${soft ? `<path d="${bodyD}" fill="none" stroke="url(#${uid}-rimG)" stroke-width="2.2" opacity=".55"/>` : ''}`

  const glints = craft
    ? `${star(60 - st.rx * 0.55, cy - st.ry * 0.5, 2.6, '#FFFFFF', 0.95)}${star(60 + st.rx * 0.45, cy - st.ry * 0.3, 1.8, '#FFFFFF', 0.8)}`
    : soft
      ? `<ellipse cx="${r(60 - st.rx * 0.4)}" cy="${r(cy - st.ry * 0.52)}" rx="${r(st.rx * 0.26)}" ry="${r(st.ry * 0.14)}" fill="#FFFFFF" opacity=".55" transform="rotate(-18 ${r(60 - st.rx * 0.4)} ${r(cy - st.ry * 0.52)})"/>`
      : ''

  const face = `${craft ? '' : ''}
    <ellipse cx="${r(cxL - st.ex * 0.7)}" cy="${r(cheekY)}" rx="8" ry="4.4" fill="url(#${uid}-blush)" opacity="${m.blush}"/>
    <ellipse cx="${r(cxR + st.ex * 0.7)}" cy="${r(cheekY)}" rx="8" ry="4.4" fill="url(#${uid}-blush)" opacity="${m.blush}"/>
    ${eyes(cxL, cxR, eyeY, st.ex, st.ey, m.eye, uid)}
    ${mouth(m.mouth, 60, mouthY)}`

  const stage4 =
    si === 3
      ? `<circle cx="60" cy="${cy}" r="${st.rx + 15}" fill="url(#${uid}-glow)" opacity=".45"/>`
      : ''
  const stars4 =
    si === 3
      ? `${star(38, cy - 26, 4.2, '#FFFFFF', 0.95)}${star(82, cy - 20, 3.4, '#FFFFFF', 0.85)}${star(60, cy - 34, 3, '#FFE3A6', 0.9)}`
      : ''

  return `<svg viewBox="0 0 120 120" role="img">${defs}<g transform="translate(0 ${m.dy})"><g transform="rotate(${m.tilt} 60 104)"><g transform="translate(60 104) scale(${m.sc}) translate(-60 -104)">${shadow}${reflection}${stage4}${fuzzLayers}${tail}${ears}${body}${feet}${arms}${glints}${stars4}${face}</g></g></g></svg>`
}

export function countBytes(svg) {
  return Buffer.byteLength(svg, 'utf8')
}
