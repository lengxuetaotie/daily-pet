/**
 * 性能 / 材质测量共用种子：6 个每日习惯、120 天打卡、阶段 4 + happy。
 * 只用于测量脚本，不参与产品运行。
 */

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

export function buildSeed(roleId = 'mochi') {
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

  // 四个伙伴全部补发（120 天足够解锁），当前在场由 roleId 指定：
  // 材质审计要能逐个角色截图，不能只测默认的糯米。
  const ROLE_NAMES = { mochi: '豆包', seal: '布丁', bird: '啾啾', snake: '芝麻' }
  const companions = Object.keys(ROLE_NAMES).map((id) => ({
    id: `companion-${id}`,
    roleId: id,
    name: ROLE_NAMES[id],
    metAt: '2026-08-18T07:30:00+08:00',
    active: id === roleId,
  }))

  return {
    pet: { id: 'companion-mochi', name: '豆包', createdAt: '2026-08-18T07:30:00+08:00' },
    companions,
    habits: HABITS,
    settings: {
      reminderEnabled: false,
      reminderTime: '21:00',
      petName: ROLE_NAMES[roleId],
      activeRoleId: roleId,
      theme: 'system',
      schemaVersion: 4,
      lastSeenDate: '2026-12-15',
    },
    events,
  }
}

export async function seedDatabase(page, base, seed) {
  await page.goto(`${base}/#/home`)
  // 等应用完成 Dexie 建库
  await page.waitForTimeout(800)
  await page.evaluate(async (data) => {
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
      for (const event of data.events) events.put(event)
      const snapshot = tx.objectStore('snapshot')
      snapshot.put({ key: 'pet', value: data.pet })
      snapshot.put({ key: 'companions', value: data.companions ?? [] })
      snapshot.put({ key: 'habits', value: data.habits })
      snapshot.put({ key: 'settings', value: data.settings })
      const meta = tx.objectStore('meta')
      meta.put({ key: 'maxStageReached', value: 2 })
      meta.put({ key: 'deviceId', value: 'perf-device' })
      meta.put({ key: 'achievementSeenCount', value: 0 })
    })
    db.close()
  }, seed)
}
