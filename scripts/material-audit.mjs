/**
 * S1 材质层像素审计：截图渲染后的宠物本体，按验收口径统计明度分布与明暗台阶。
 * 用法：pnpm build && pnpm preview --port 4173，然后 node scripts/material-audit.mjs
 *
 * 做法：把页面背景临时置透明（只影响测量，不改代码），用 alpha ≥ 250 的像素当作
 * 「身体 mask」——本体填充是不透明的，绒毛 / 倒影 / 光环都是半透明，天然被排除。
 */
import { inflateSync } from 'node:zlib'

import { chromium } from '@playwright/test'

import { buildSeed, seedDatabase } from './lib/pet-seed.mjs'

const BASE = 'http://127.0.0.1:4173'
const VIEWPORT = { width: 390, height: 844 }
const DPR = 3
const SIZES = [140, 88, 60, 48]
/** 四个角色逐个审计：0.8.0 起 C1/C2/C3 与团子共用同一套材质栈 */
const ROLES = ['mochi', 'seal', 'bird', 'snake']
const MOODS = [
  { mood: 'happy', cutoff: '2026-12-15' },
  { mood: 'normal', cutoff: '2026-12-14' },
  { mood: 'down', cutoff: '2026-12-11' },
  { mood: 'sad', cutoff: '2026-12-07' },
]

/** 最小 PNG 解码器：只处理 8bit 非隔行的 RGB / RGBA（Chromium 截图输出） */
function decodePng(buffer) {
  let pos = 8
  let width = 0
  let height = 0
  let bitDepth = 0
  let colorType = 0
  const idat = []
  while (pos < buffer.length) {
    const length = buffer.readUInt32BE(pos)
    const type = buffer.toString('ascii', pos + 4, pos + 8)
    const data = buffer.subarray(pos + 8, pos + 8 + length)
    if (type === 'IHDR') {
      width = data.readUInt32BE(0)
      height = data.readUInt32BE(4)
      bitDepth = data[8]
      colorType = data[9]
      if (data[12] !== 0) throw new Error('不支持隔行 PNG')
    } else if (type === 'IDAT') idat.push(data)
    else if (type === 'IEND') break
    pos += 12 + length
  }
  if (bitDepth !== 8) throw new Error(`不支持的位深 ${bitDepth}`)
  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : 0
  if (!channels) throw new Error(`不支持的颜色类型 ${colorType}`)
  const raw = inflateSync(Buffer.concat(idat))
  const stride = width * channels
  const out = Buffer.alloc(width * height * 4)
  let prev = Buffer.alloc(stride)
  let offset = 0
  for (let y = 0; y < height; y += 1) {
    const filter = raw[offset]
    offset += 1
    const line = Buffer.from(raw.subarray(offset, offset + stride))
    offset += stride
    for (let x = 0; x < stride; x += 1) {
      const a = x >= channels ? line[x - channels] : 0
      const b = prev[x]
      const c = x >= channels ? prev[x - channels] : 0
      if (filter === 1) line[x] = (line[x] + a) & 255
      else if (filter === 2) line[x] = (line[x] + b) & 255
      else if (filter === 3) line[x] = (line[x] + ((a + b) >> 1)) & 255
      else if (filter === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a)
        const pb = Math.abs(p - b)
        const pc = Math.abs(p - c)
        line[x] = (line[x] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255
      }
    }
    for (let x = 0; x < width; x += 1) {
      const src = x * channels
      const dst = (y * width + x) * 4
      out[dst] = line[src]
      out[dst + 1] = channels === 4 ? line[src + 1] : line[src]
      out[dst + 2] = channels === 4 ? line[src + 2] : line[src]
      out[dst + 3] = channels === 4 ? line[src + 3] : 255
    }
    prev = line
  }
  return { width, height, data: out }
}

function pixelLuminance(png, x, y) {
  const index = (y * png.width + x) * 4
  return (
    0.2126 * png.data[index] +
    0.7152 * png.data[index + 1] +
    0.0722 * png.data[index + 2]
  )
}

/** 最小通道：三通道同时接近饱和才算「糊成白」，是过曝的严格口径 */
function pixelMinChannel(png, x, y) {
  const index = (y * png.width + x) * 4
  return Math.min(png.data[index], png.data[index + 1], png.data[index + 2])
}

function pixelAlpha(png, x, y) {
  return png.data[(y * png.width + x) * 4 + 3]
}

function analyze(png) {
  const block = 4 * DPR
  const stride = 2 * DPR
  let total = 0
  let bright = 0
  let near = 0
  let whiteBright = 0
  let whiteNear = 0
  let max = 0
  let sum = 0
  const centerX = Math.round(png.width / 2)
  const profile = []
  for (let py = 0; py + block < png.height; py += stride) {
    let rowSum = 0
    let rowCount = 0
    for (let px = 0; px + block < png.width; px += stride) {
      let alphaOk = true
      let value = 0
      let minValue = 0
      for (let y = py; y < py + block && alphaOk; y += 1) {
        for (let x = px; x < px + block; x += 1) {
          if (pixelAlpha(png, x, y) < 250) {
            alphaOk = false
            break
          }
          value += pixelLuminance(png, x, y)
          minValue += pixelMinChannel(png, x, y)
        }
      }
      if (!alphaOk) continue
      value /= block * block
      minValue /= block * block
      total += 1
      sum += value
      if (value > max) max = value
      if (value >= 253) bright += 1
      if (value >= 245) near += 1
      if (minValue >= 253) whiteBright += 1
      if (minValue >= 245) whiteNear += 1
      if (Math.abs(px + block / 2 - centerX) <= DPR) {
        rowSum += value
        rowCount += 1
      }
    }
    if (rowCount > 0) profile.push(rowSum / rowCount)
  }
  const smoothed = profile.map((_, index) => {
    const from = Math.max(0, index - 1)
    const to = Math.min(profile.length, index + 2)
    const slice = profile.slice(from, to)
    return slice.reduce((acc, value) => acc + value, 0) / slice.length
  })
  let bands = 1
  for (let index = 1; index < smoothed.length; index += 1) {
    if (Math.abs(smoothed[index] - smoothed[index - 1]) >= 2) bands += 1
  }
  const span = smoothed.length ? Math.max(...smoothed) - Math.min(...smoothed) : 0
  return {
    samples: total,
    brightRatio: Number(((total ? bright / total : 0) * 100).toFixed(2)),
    nearRatio: Number(((total ? near / total : 0) * 100).toFixed(2)),
    whiteBrightRatio: Number(((total ? whiteBright / total : 0) * 100).toFixed(2)),
    whiteNearRatio: Number(((total ? whiteNear / total : 0) * 100).toFixed(2)),
    meanL: Number((total ? sum / total : 0).toFixed(1)),
    maxL: Number(max.toFixed(1)),
    steps: { bands, span: Number(span.toFixed(1)) },
    profile: smoothed.map((value) => Number(value.toFixed(1))),
  }
}

function truncateSeed(seed, cutoff) {
  return {
    ...seed,
    events: seed.events.filter((event) => !event.date || event.date <= cutoff),
    settings: { ...seed.settings, lastSeenDate: cutoff },
  }
}

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--disable-dev-shm-usage'],
})

const result = { viewport: VIEWPORT, dpr: DPR, roles: {} }

try {
  for (const role of ROLES) {
    result.roles[role] = {}
    for (const { mood, cutoff } of MOODS) {
      const context = await browser.newContext({
        viewport: VIEWPORT,
        screen: VIEWPORT,
        deviceScaleFactor: DPR,
        isMobile: true,
        hasTouch: true,
        locale: 'zh-CN',
        timezoneId: 'Asia/Shanghai',
      })
      const page = await context.newPage()
      await seedDatabase(page, BASE, truncateSeed(buildSeed(role), cutoff))
      await page.goto(`${BASE}/#/pet`)
      // 种子写入的是 IndexedDB，SPA 启动时已读过空库，必须整页重载才会重放事件
      await page.reload()
      await page.waitForSelector('.pet-avatar .pet-art', { timeout: 30000 })
      await page.waitForTimeout(900)
      const entry = {
        renderedRole: await page.evaluate(() => {
          const svg = document.querySelector('.pet-avatar .pet-art')
          return svg?.className?.baseVal ?? null
        }),
        renderedMood: await page.evaluate(
          () => document.querySelector('.pet-hero__mood')?.textContent ?? null,
        ),
        lastCheckin: await page.evaluate(
          () => document.querySelector('.page__subtitle')?.textContent ?? null,
        ),
        primitives: await page.evaluate(() => {
          const svg = document.querySelector('.pet-avatar .pet-art')
          const defs = svg.querySelector('defs')
          const defsCount = defs ? defs.querySelectorAll('*').length : 0
          const total = svg.querySelectorAll('*').length
          return {
            total,
            defs: defsCount,
            drawn: total - defsCount,
            filters: svg.querySelectorAll('filter').length,
            turbulence: svg.querySelectorAll('feTurbulence').length,
            masks: svg.querySelectorAll('mask').length,
          }
        }),
        tiers: {},
      }

      for (const size of SIZES) {
        await page.evaluate((value) => {
          const avatar = document.querySelector('.pet-avatar')
          if (avatar) avatar.style.setProperty('--pet-size', `${value}px`)
        }, size)
        await page.addStyleTag({
          content:
            '*{background:transparent !important;box-shadow:none !important;} .pet-avatar__badge{display:none !important}',
        })
        await page.waitForTimeout(400)
        const avatar = page.locator('.pet-avatar').first()
        await avatar.scrollIntoViewIfNeeded()
        const box = await avatar.boundingBox()
        const shot = await avatar.screenshot({ omitBackground: true, animations: 'disabled' })
        const png = decodePng(shot)
        entry.tiers[size] = {
          box: { w: Number(box.width.toFixed(1)), h: Number(box.height.toFixed(1)) },
          png: { w: png.width, h: png.height },
          ...analyze(png),
        }
      }
      result.roles[role][mood] = entry
      await context.close()
    }
  }
} finally {
  await browser.close()
}

console.log(JSON.stringify(result, null, 2))
