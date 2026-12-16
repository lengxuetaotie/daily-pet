/**
 * 临时性能测量脚本：CDP CPU 降频 4x / 6x，390x844，跑 dist 构建产物。
 * 用法：node scripts/perf-measure.mjs（需先 pnpm build + pnpm preview --port 4173）
 */
import { chromium } from '@playwright/test'

const BASE = 'http://127.0.0.1:4173'
const VIEWPORT = { width: 390, height: 844 }
const RATES = [4, 6]
const COLD_RUNS = 3

const HABITS = [
  { id: 'h1', name: '早睡', icon: 'bed', color: '#07c160', order: 0 },
  { id: 'h2', name: '喝水', icon: 'water', color: '#1989fa', order: 1 },
  { id: 'h3', name: '读书', icon: 'book', color: '#ff976a', order: 2 },
  { id: 'h4', name: '运动', icon: 'run', color: '#ee0a24', order: 3 },
  { id: 'h5', name: '冥想', icon: 'smile', color: '#8b5cf6', order: 4 },
  { id: 'h6', name: '记账', icon: 'balance', color: '#f2a93b', order: 5 },
].map((h) => ({
  ...h,
  type: 'daily',
  target: 1,
  createdAt: '2026-08-18T08:00:00+08:00',
  archivedAt: null,
}))

function pad(n) {
  return String(n).padStart(2, '0')
}
function dateKey(d) {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
}
function iso(date, hour, minute = 0) {
  return `${date}T${pad(hour)}:${pad(minute)}:00+08:00`
}

function buildSeed() {
  const events = []
  let seq = 0
  const push = (event) => {
    seq += 1
    events.push({ id: `seed-${seq}`, ...event })
  }

  const end = Date.UTC(2026, 11, 15)
  const start = end - 119 * 86400000
  for (let i = 0; i < 120; i += 1) {
    const d = new Date(start + i * 86400000)
    const date = dateKey(d)
    const count = 4 + (i % 3)
    for (let j = 0; j < count; j += 1) {
      push({
        kind: 'checkin',
        date,
        habitId: HABITS[j].id,
        intimacy: j === 0 ? 15 : 10,
        balance: j === 0 ? 15 : 10,
        createdAt: iso(date, 8, 10 + j),
        source: 'manual',
      })
    }
    if (i % 7 === 0) {
      push({
        kind: 'feed',
        date,
        foodId: 'dry',
        intimacy: 12,
        balance: 0,
        createdAt: iso(date, 12, 5),
      })
    }
    if (i % 5 === 0) {
      push({
        kind: 'foodPurchase',
        date,
        foodId: 'dry',
        quantity: 2,
        unitCost: 30,
        totalCost: 60,
        createdAt: iso(date, 11, 30),
      })
    }
    if (i % 30 === 0) {
      push({ kind: 'star', date, stars: 1, reason: 'stageUp', createdAt: iso(date, 9, 0) })
    }
    if (i % 9 === 0) {
      push({
        kind: 'interaction',
        date,
        action: i % 18 === 0 ? 'rename' : 'stroke',
        createdAt: iso(date, 20, 0),
      })
    }
  }

  push({
    kind: 'onboardingComplete',
    date: dateKey(new Date(start)),
    createdAt: iso(dateKey(new Date(start)), 7, 0),
  })
  push({
    kind: 'foodGrant',
    date: dateKey(new Date(start)),
    foodId: 'dry',
    quantity: 2,
    source: 'onboarding',
    createdAt: iso(dateKey(new Date(start)), 7, 1),
  })

  return {
    pet: { id: 'pet-seed', name: '豆包', createdAt: '2026-08-18T07:30:00+08:00' },
    habits: HABITS,
    settings: {
      reminderEnabled: false,
      reminderTime: '21:00',
      petName: '豆包',
      theme: 'system',
      schemaVersion: 3,
      lastSeenDate: '2026-12-15',
    },
    events,
  }
}

const SEED = buildSeed()

async function seedDatabase(page) {
  await page.goto(`${BASE}/#/home`)
  // 等应用完成 Dexie 建库
  await page.waitForTimeout(800)
  await page.evaluate(async (seed) => {
    function openDb() {
      return new Promise((resolve, reject) => {
        const request = indexedDB.open('pet-habit')
        request.onupgradeneeded = () => {
          const db = request.result
          if (!db.objectStoreNames.contains('events')) {
            const store = db.createObjectStore('events', { keyPath: 'id' })
            for (const index of ['kind', 'date', 'habitId', '[kind+date]', '[habitId+date]']) {
              store.createIndex(index, index.includes('+') ? index.slice(1, -1).split('+') : index)
            }
          }
          if (!db.objectStoreNames.contains('snapshot')) {
            db.createObjectStore('snapshot', { keyPath: 'key' })
          }
          if (!db.objectStoreNames.contains('backups')) {
            db.createObjectStore('backups', { keyPath: 'seq', autoIncrement: true })
          }
          if (!db.objectStoreNames.contains('meta')) {
            db.createObjectStore('meta', { keyPath: 'key' })
          }
        }
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error)
      })
    }

    const db = await openDb()
    await new Promise((resolve, reject) => {
      const tx = db.transaction(['events', 'snapshot', 'meta', 'backups'], 'readwrite')
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
      tx.objectStore('events').clear()
      tx.objectStore('snapshot').clear()
      tx.objectStore('backups').clear()
      tx.objectStore('meta').clear()
      const events = tx.objectStore('events')
      for (const event of seed.events) events.put(event)
      const snapshot = tx.objectStore('snapshot')
      snapshot.put({ key: 'pet', value: seed.pet })
      snapshot.put({ key: 'habits', value: seed.habits })
      snapshot.put({ key: 'settings', value: seed.settings })
      const meta = tx.objectStore('meta')
      meta.put({ key: 'maxStageReached', value: 2 })
      meta.put({ key: 'deviceId', value: 'perf-device' })
      meta.put({ key: 'achievementSeenCount', value: 0 })
    })
    db.close()
  }, SEED)
}

async function createContext(browser) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    screen: VIEWPORT,
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
  })
  const page = await context.newPage()
  await seedDatabase(page)
  await page.close()
  return context
}

async function startPage(context, rate, profile = false) {
  const page = await context.newPage()
  await page.addInitScript(() => {
    const perf = {
      interactive: null,
      longTasks: [],
      frames: [],
      collecting: false,
    }
    window.__perf = perf

    try {
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          perf.longTasks.push({
            start: entry.startTime,
            duration: entry.duration,
            name: entry.name,
          })
        }
      }).observe({ type: 'longtask', buffered: true })
    } catch {
      /* 忽略不支持的环境 */
    }

    const tick = (time) => {
      if (perf.collecting) perf.frames.push(time)
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)

    const waitInteractive = () => {
      if (document.querySelector('.hero-card__name') && document.querySelector('.habit-item')) {
        requestAnimationFrame(() => {
          if (perf.interactive === null) perf.interactive = performance.now()
        })
        return
      }
      requestAnimationFrame(waitInteractive)
    }
    requestAnimationFrame(waitInteractive)
  })

  const client = await context.newCDPSession(page)
  await client.send('Performance.enable')
  await client.send('Emulation.setCPUThrottlingRate', { rate })
  if (profile) await startProfiler(client)
  const started = Date.now()
  await page.goto(`${BASE}/#/home`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__perf?.interactive !== null, null, { timeout: 60000 })
  const bootProfile = profile ? await stopProfiler(client) : null
  const bootResources = await page.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .filter((entry) => entry.name.endsWith('.js'))
      .map((entry) => entry.name.split('/').pop()),
  )
  const timing = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0]
    const paints = performance.getEntriesByType('paint')
    const fcp = paints.find((entry) => entry.name === 'first-contentful-paint')
    return {
      interactive: window.__perf.interactive,
      dcl: nav?.domContentLoadedEventEnd ?? null,
      load: nav?.loadEventEnd ?? null,
      fcp: fcp?.startTime ?? null,
      longTasks: window.__perf.longTasks.slice(),
    }
  })
  return { page, client, timing, wall: Date.now() - started, bootProfile, bootResources }
}

function quantile(values, q) {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.min(sorted.length - 1, Math.floor(q * (sorted.length - 1)))
  return Number(sorted[index].toFixed(2))
}

function frameStats(frames) {
  const deltas = []
  for (let i = 1; i < frames.length; i += 1) {
    const delta = frames[i] - frames[i - 1]
    if (delta > 0 && delta < 1000) deltas.push(delta)
  }
  return {
    frames: deltas.length,
    p50: quantile(deltas, 0.5),
    p95: quantile(deltas, 0.95),
    max: deltas.length ? Number(Math.max(...deltas).toFixed(2)) : null,
    over50: deltas.filter((d) => d > 50).length,
  }
}

async function metrics(client, page) {
  const { metrics: list } = await client.send('Performance.getMetrics')
  const map = Object.fromEntries(list.map((item) => [item.name, item.value]))
  const dom = await page.evaluate(() => ({
    nodes: document.getElementsByTagName('*').length,
    scripts: document.scripts.length,
    stylesheets: document.styleSheets.length,
  }))
  return {
    heapMB: Number((map.JSHeapUsedSize / 1024 / 1024).toFixed(2)),
    heapTotalMB: Number((map.JSHeapTotalSize / 1024 / 1024).toFixed(2)),
    documents: map.Documents,
    nodes: map.Nodes,
    dom,
  }
}

async function startProfiler(client) {
  await client.send('Profiler.enable')
  await client.send('Profiler.setSamplingInterval', { interval: 1000 })
  await client.send('Profiler.start')
}

async function stopProfiler(client) {
  const { profile } = await client.send('Profiler.stop')
  const byNode = new Map(profile.nodes.map((node) => [node.id, node.callFrame]))
  const totals = new Map()
  for (let i = 0; i < profile.samples.length; i += 1) {
    const callFrame = byNode.get(profile.samples[i])
    if (!callFrame) continue
    const key = `${callFrame.functionName || '(anonymous)'} @ ${callFrame.url.split('/').pop()}:${callFrame.lineNumber + 1}`
    totals.set(key, (totals.get(key) ?? 0) + (profile.timeDeltas[i] ?? 0))
  }
  return [...totals.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([name, micros]) => ({ name, ms: Number((micros / 1000).toFixed(1)) }))
}

async function resetCollect(page) {
  await page.evaluate(() => {
    window.__perf.frames = []
    window.__perf.longTasks = []
    window.__perf.collecting = true
  })
}

async function stopCollect(page) {
  return page.evaluate(() => {
    window.__perf.collecting = false
    return {
      frames: window.__perf.frames.slice(),
      longTasks: window.__perf.longTasks.slice(),
    }
  })
}

async function switchTo(page, hash, selector) {
  return page.evaluate(
    async ({ hash, selector }) => {
      const start = performance.now()
      location.hash = hash
      await new Promise((resolve) => {
        const check = () => {
          if (document.querySelector(selector)) resolve()
          else requestAnimationFrame(check)
        }
        check()
      })
      await new Promise((resolve) => requestAnimationFrame(() => resolve()))
      return Number((performance.now() - start).toFixed(1))
    },
    { hash, selector },
  )
}

const PAGES = [
  { name: '今日', hash: '#/home', selector: '.hero-card__name' },
  { name: '数据', hash: '#/stats', selector: '.stat-tile' },
  { name: '养成', hash: '#/pet', selector: '.stage-progress' },
  { name: '商城', hash: '#/shop', selector: '.shop-header__title' },
  { name: '图鉴', hash: '#/codex', selector: '.ach-progress' },
  { name: '伙伴', hash: '#/pets', selector: '.pets-grid' },
  { name: '我的', hash: '#/settings', selector: '.page__title' },
  { name: '月报', hash: '#/review/2026-11', selector: '.review__screens' },
]

const results = { rates: {} }

const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-precise-memory-info', '--disable-dev-shm-usage'],
})

try {
  for (const rate of RATES) {
    const cold = []
    const bootProfile = []
    for (let run = 0; run < COLD_RUNS; run += 1) {
      const context = await createContext(browser)
      const session = await startPage(context, rate, run === 0)
      if (session.bootProfile) bootProfile.push(...session.bootProfile)
      const longTasks = session.timing.longTasks
      cold.push({
        wall: session.wall,
        interactive: Number(session.timing.interactive?.toFixed(1)),
        fcp: session.timing.fcp === null ? null : Number(session.timing.fcp.toFixed(1)),
        dcl: session.timing.dcl === null ? null : Number(session.timing.dcl.toFixed(1)),
        load: session.timing.load === null ? null : Number(session.timing.load.toFixed(1)),
        longTaskCount: longTasks.length,
        longestTask: longTasks.length
          ? Number(Math.max(...longTasks.map((t) => t.duration)).toFixed(1))
          : 0,
      })
      await context.close()
    }

    const context = await createContext(browser)
    const session = await startPage(context, rate)
    const page = session.page

    // 稳定态首页指标
    await page.waitForTimeout(1200)
    const homeStable = await metrics(session.client, page)

    const switching = []
    for (let round = 0; round < 2; round += 1) {
      for (const target of PAGES) {
        if (target.hash === '#/home') {
          await switchTo(page, '#/home', '.hero-card__name')
          continue
        }
        await switchTo(page, '#/home', '.hero-card__name')
        const elapsed = await switchTo(page, target.hash, target.selector)
        switching.push({ page: target.name, round: round + 1, ms: elapsed })
      }
    }

    // 图鉴首次进入（懒加载 chunk + 28 条成就派生）单独剖析
    await switchTo(page, '#/home', '.hero-card__name')
    await startProfiler(session.client)
    const codexCold = await switchTo(page, '#/codex', '.ach-progress')
    const codexProfile = await stopProfiler(session.client)
    await switchTo(page, '#/pet', '.stage-progress')
    await page.waitForTimeout(600)
    await startProfiler(session.client)
    await resetCollect(page)
    await page.waitForTimeout(4000)
    const petFrames = await stopCollect(page)
    const petProfile = await stopProfiler(session.client)
    await page.waitForTimeout(400)
    const petStable = await metrics(session.client, page)

    // 一键收工特效 2.5s
    await switchTo(page, '#/home', '.hero-card__name')
    await page.waitForTimeout(500)
    await resetCollect(page)
    const button = page.getByRole('button', { name: /一键收工/ })
    const hasButton = (await button.count()) > 0
    if (hasButton) await button.first().click({ force: true })
    await page.waitForTimeout(2500)
    const bulkFrames = await stopCollect(page)
    await page.waitForTimeout(400)
    const bulkStable = await metrics(session.client, page)
    const bulkLongTasks = bulkFrames.longTasks.filter((task) => task.start > 0)

    // 冷路由：全新 context 启动后第一次进入，包含懒加载 chunk 的下载与编译
    const coldRoutes = []
    for (const target of PAGES.filter((item) =>
      ['数据', '图鉴', '月报', '伙伴'].includes(item.name),
    )) {
      const coldContext = await createContext(browser)
      const coldSession = await startPage(coldContext, rate)
      await coldSession.page.waitForTimeout(300)
      await startProfiler(coldSession.client)
      const elapsed = await switchTo(coldSession.page, target.hash, target.selector)
      const profile = await stopProfiler(coldSession.client)
      coldRoutes.push({ page: target.name, ms: elapsed, profile })
      await coldContext.close()
    }

    const allSwitch = switching.map((item) => item.ms)
    results.rates[rate] = {
      cold,
      coldMedian: {
        interactive: quantile(
          cold.map((item) => item.interactive),
          0.5,
        ),
        fcp: quantile(
          cold.map((item) => item.fcp).filter((v) => v !== null),
          0.5,
        ),
        load: quantile(
          cold.map((item) => item.load).filter((v) => v !== null),
          0.5,
        ),
        longTaskCount: quantile(
          cold.map((item) => item.longTaskCount),
          0.5,
        ),
        longestTask: quantile(
          cold.map((item) => item.longestTask),
          0.5,
        ),
      },
      switching,
      switchingMax: allSwitch.length ? Math.max(...allSwitch) : null,
      codexCold,
      bootProfile,
      codexProfile,
      pet: {
        frame: frameStats(petFrames.frames),
        longTasks: petFrames.longTasks.length,
        longest: petFrames.longTasks.length
          ? Number(Math.max(...petFrames.longTasks.map((t) => t.duration)).toFixed(1))
          : 0,
        profile: petProfile,
      },
      bulk: {
        clicked: hasButton,
        frame: frameStats(bulkFrames.frames),
        longTasks: bulkLongTasks.length,
        longest: bulkLongTasks.length
          ? Number(Math.max(...bulkLongTasks.map((t) => t.duration)).toFixed(1))
          : 0,
      },
      heap: { home: homeStable, pet: petStable, bulk: bulkStable },
      bootResources: session.bootResources,
      coldRoutes,
    }

    await context.close()
  }
} finally {
  await browser.close()
}

console.log(JSON.stringify(results, null, 2))
