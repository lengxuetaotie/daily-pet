import { isValidLocalDate } from '@/domain/calendar'
import { ECONOMY } from '@/domain/economy'
import {
  HABIT_TARGET_RANGE,
  isHabitType,
  isValidHabitTarget,
} from '@/domain/habits'
import { isPetRoleId } from '@/domain/petRoles'
import { isValidReminderTime, SCHEMA_VERSION } from '@/domain/settings'
import type { Mood } from '@/domain/types'

import { APP_NAME } from '@/constants/app'
import { ACHIEVEMENT_DECORATION_IDS } from '@/config/achievements'
import { DECORATION_IDS, FOODS, INVENTORY_LIMIT } from '@/config/commerce'
import { MAKEUP_CONFIG } from '@/config/makeup'

import {
  SNAPSHOT_FORMAT,
  computeChecksum,
  detectChecksumAlgorithm,
  type SnapshotEnvelope,
} from './serialize'

export interface ValidationResult {
  ok: boolean
  errors: string[]
}

const KNOWN_EVENT_KINDS = new Set([
  'checkin',
  'feed',
  'makeup',
  'star',
  'appearanceSeen',
  'foodPurchase',
  'foodGrant',
  'decorationPurchase',
  'makeupCardGrant',
  'decorationEquip',
  'habitProgress',
  'onboardingComplete',
  'interaction',
  'petSwitch',
])
const MOODS = new Set<Mood>(['happy', 'normal', 'down', 'sad'])
const GRANT_SOURCES = new Set(['onboarding', 'milestone', 'evolution'])
const FOOD_IDS = new Set(FOODS.map((food) => food.id))
const FOOD_DAILY_LIMITS = new Map(FOODS.map((food) => [food.id, food.dailyLimit]))

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function isCount(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0
}

function isPositiveInt(value: unknown): value is number {
  return isFiniteNumber(value) && Number.isInteger(value) && value > 0
}

/** 导入前的结构校验：系统边界必须严格校验，任何失败都不落库 */
export function validateSnapshotEnvelope(value: unknown): ValidationResult {
  const errors: string[] = []

  if (!isRecord(value)) {
    return { ok: false, errors: ['文件内容不是有效的 JSON 对象'] }
  }

  if (value.app !== APP_NAME) errors.push('不是本应用导出的备份文件')
  if (value.format !== SNAPSHOT_FORMAT) errors.push('备份文件格式不受支持')
  if (!isNonEmptyString(value.checksum)) errors.push('缺少校验和')

  const schemaVersion = value.schemaVersion
  if (!isFiniteNumber(schemaVersion) || !Number.isInteger(schemaVersion) || schemaVersion < 1) {
    errors.push('schemaVersion 非法')
  } else if (schemaVersion > SCHEMA_VERSION) {
    errors.push(`备份文件版本（v${schemaVersion}）高于当前应用支持的 v${SCHEMA_VERSION}`)
  }

  if (!isNonEmptyString(value.exportedAt)) errors.push('缺少导出时间')
  if (!isNonEmptyString(value.deviceId)) errors.push('缺少设备标识')

  const data = value.data
  if (!isRecord(data)) {
    errors.push('缺少 data 数据体')
    return { ok: false, errors }
  }

  validatePet(data.pet, errors)
  validateCompanions(data.companions, data.pet, errors)
  const habitIds = validateHabits(data.habits, errors)
  validateEvents(data.events, habitIds, errors)
  validateSettings(data.settings, errors)

  return { ok: errors.length === 0, errors }
}

/**
 * 伙伴列表：v4 起必须导出；v1–v3 缺失时由 migrate 补成单伙伴。
 * 角色 id 必须来自注册表，同一只不能出现两次。
 */
function validateCompanions(value: unknown, pet: unknown, errors: string[]): void {
  if (value === undefined) return
  if (!Array.isArray(value)) {
    errors.push('companions 必须是数组')
    return
  }

  const ids = new Set<string>()
  const roles = new Set<string>()
  let activeCount = 0
  value.forEach((companion, index) => {
    if (!isRecord(companion)) {
      errors.push(`companions[${index}] 格式错误`)
      return
    }
    if (!isNonEmptyString(companion.id)) {
      errors.push(`companions[${index}].id 非法`)
      return
    }
    if (ids.has(companion.id)) errors.push(`伙伴 id 重复：${companion.id}`)
    ids.add(companion.id)

    if (!isPetRoleId(companion.roleId)) {
      errors.push(`companions[${index}].roleId 非法`)
    } else if (roles.has(companion.roleId)) {
      errors.push(`伙伴角色重复：${companion.roleId}`)
    } else {
      roles.add(companion.roleId)
    }
    if (!isNonEmptyString(companion.name)) errors.push(`companions[${index}].name 非法`)
    if (!isNonEmptyString(companion.metAt)) errors.push(`companions[${index}].metAt 非法`)
    if (typeof companion.active !== 'boolean') {
      errors.push(`companions[${index}].active 非法`)
    } else if (companion.active) {
      activeCount += 1
    }
  })

  if (activeCount > 1) errors.push('同一时刻只能有一只伙伴在场')
  if (value.length > 0 && isRecord(pet) && isNonEmptyString(pet.id) && !ids.has(pet.id)) {
    errors.push('pet 与伙伴列表的主宠身份不一致')
  }
}

function validatePet(value: unknown, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push('pet 字段缺失或格式错误')
    return
  }
  if (!isNonEmptyString(value.id)) errors.push('pet.id 非法')
  if (!isNonEmptyString(value.name)) errors.push('pet.name 非法')
  if (!isNonEmptyString(value.createdAt)) errors.push('pet.createdAt 非法')
}

function validateHabits(value: unknown, errors: string[]): Set<string> {
  const ids = new Set<string>()
  if (!Array.isArray(value)) {
    errors.push('habits 必须是数组')
    return ids
  }

  let activeCount = 0
  value.forEach((habit, index) => {
    if (!isRecord(habit)) {
      errors.push(`habits[${index}] 格式错误`)
      return
    }
    if (!isNonEmptyString(habit.id)) {
      errors.push(`habits[${index}].id 非法`)
      return
    }
    if (ids.has(habit.id)) errors.push(`习惯 id 重复：${habit.id}`)
    ids.add(habit.id)

    if (!isNonEmptyString(habit.name)) errors.push(`habits[${index}].name 非法`)
    if (typeof habit.icon !== 'string') errors.push(`habits[${index}].icon 非法`)
    if (typeof habit.color !== 'string') errors.push(`habits[${index}].color 非法`)
    if (!isFiniteNumber(habit.order) || habit.order < 0) errors.push(`habits[${index}].order 非法`)
    if (!isNonEmptyString(habit.createdAt)) errors.push(`habits[${index}].createdAt 非法`)
    if (habit.archivedAt !== null && !isNonEmptyString(habit.archivedAt)) {
      errors.push(`habits[${index}].archivedAt 非法`)
    }
    // type / target 为 v2 新增的可选字段：旧备份缺失时按每日布尔型兼容
    if (habit.type !== undefined && !isHabitType(habit.type)) {
      errors.push(`habits[${index}].type 非法`)
    } else if (habit.type === 'count' || habit.type === 'weekly') {
      if (habit.target === undefined) {
        errors.push(`habits[${index}] 缺少目标次数`)
      } else if (!isValidHabitTarget(habit.type, habit.target)) {
        errors.push(
          `habits[${index}].target 超出范围（${HABIT_TARGET_RANGE[habit.type].min}-${HABIT_TARGET_RANGE[habit.type].max}）`,
        )
      }
    } else if (
      habit.target !== undefined &&
      !isValidHabitTarget('daily', habit.target)
    ) {
      errors.push(`habits[${index}].target 非法`)
    }
    if (habit.archivedAt === null) activeCount += 1
  })

  if (activeCount > 3) errors.push(`启用中的习惯超过上限 3 个（当前 ${activeCount} 个）`)

  return ids
}

function validateEvents(value: unknown, habitIds: Set<string>, errors: string[]): void {
  if (!Array.isArray(value)) {
    errors.push('events 必须是数组')
    return
  }

  const eventIds = new Set<string>()
  const checkinKeys = new Set<string>()
  const feedPerDay = new Map<string, number>()
  const makeupPerMonth = new Map<string, number>()
  const purchasePerDay = new Map<string, number>()
  let inventoryTotal = 0
  let makeupCards = 0
  const ownedDecorations = new Set<string>()

  value.forEach((event, index) => {
    if (!isRecord(event)) {
      errors.push(`events[${index}] 格式错误`)
      return
    }
    if (!isNonEmptyString(event.id)) {
      errors.push(`events[${index}].id 非法`)
      return
    }
    if (eventIds.has(event.id)) errors.push(`事件 id 重复：${event.id}`)
    eventIds.add(event.id)

    if (!isValidLocalDate(event.date)) {
      errors.push(`events[${index}].date 非法`)
      return
    }
    if (!isNonEmptyString(event.createdAt)) errors.push(`events[${index}].createdAt 非法`)
    if (typeof event.kind !== 'string' || !KNOWN_EVENT_KINDS.has(event.kind)) return

    switch (event.kind) {
      case 'checkin': {
        if (!isNonEmptyString(event.habitId) || !habitIds.has(event.habitId)) {
          errors.push(`events[${index}] 引用了不存在的习惯`)
          return
        }
        if (!isCount(event.intimacy) || !isCount(event.balance)) {
          errors.push(`events[${index}] 积分字段非法`)
        }
        if (event.source !== 'manual' && event.source !== 'makeup') {
          errors.push(`events[${index}].source 非法`)
        }
        const key = `${event.habitId}:${event.date}`
        if (checkinKeys.has(key)) errors.push(`同一习惯同一天存在重复打卡：${key}`)
        checkinKeys.add(key)
        break
      }
      case 'feed': {
        if (!isCount(event.intimacy) || !isCount(event.balance)) {
          errors.push(`events[${index}] 积分字段非法`)
        }
        // 旧版数据可能没有 foodId；有值时必须是已知食物
        if (event.foodId !== undefined && !FOOD_IDS.has(String(event.foodId))) {
          errors.push(`events[${index}] 引用了未知食物`)
        }
        inventoryTotal = Math.max(0, inventoryTotal - 1)
        const count = (feedPerDay.get(event.date) ?? 0) + 1
        feedPerDay.set(event.date, count)
        if (count > ECONOMY.feedDailyLimit) {
          errors.push(`${event.date} 的喂养次数超过上限 ${ECONOMY.feedDailyLimit}`)
        }
        break
      }
      case 'foodGrant': {
        if (!isNonEmptyString(event.foodId) || !FOOD_IDS.has(event.foodId)) {
          errors.push(`events[${index}] 引用了未知食物`)
          break
        }
        if (!isPositiveInt(event.quantity)) errors.push(`events[${index}].quantity 非法`)
        if (typeof event.source !== 'string' || !GRANT_SOURCES.has(event.source)) {
          errors.push(`events[${index}].source 非法`)
        }
        inventoryTotal += Number(event.quantity)
        if (inventoryTotal > INVENTORY_LIMIT) {
          errors.push(`库存超过上限 ${INVENTORY_LIMIT} 份`)
        }
        break
      }
      case 'foodPurchase': {
        if (!isNonEmptyString(event.foodId) || !FOOD_IDS.has(event.foodId)) {
          errors.push(`events[${index}] 引用了未知食物`)
          break
        }
        if (!isPositiveInt(event.quantity)) {
          errors.push(`events[${index}].quantity 非法`)
          break
        }
        if (!isCount(event.unitCost)) errors.push(`events[${index}].unitCost 非法`)
        if (!isCount(event.totalCost) || event.totalCost !== Number(event.unitCost) * event.quantity) {
          errors.push(`events[${index}].totalCost 与单价 / 份数不匹配`)
        }
        const key = `${event.foodId}:${event.date}`
        const purchased = (purchasePerDay.get(key) ?? 0) + event.quantity
        purchasePerDay.set(key, purchased)
        const dailyLimit = FOOD_DAILY_LIMITS.get(event.foodId)
        if (dailyLimit !== null && dailyLimit !== undefined && purchased > dailyLimit) {
          errors.push(`${event.date} 的 ${event.foodId} 购买份数超过每日限购 ${dailyLimit}`)
        }
        inventoryTotal += event.quantity
        if (inventoryTotal > INVENTORY_LIMIT) {
          errors.push(`库存超过上限 ${INVENTORY_LIMIT} 份`)
        }
        break
      }
      case 'decorationPurchase': {
        if (!isNonEmptyString(event.decorationId) || !DECORATION_IDS.includes(event.decorationId)) {
          errors.push(`events[${index}] 引用了未知装饰`)
          break
        }
        if (!isCount(event.costStars)) errors.push(`events[${index}].costStars 非法`)
        ownedDecorations.add(event.decorationId)
        break
      }
      case 'decorationEquip': {
        const decorationId = event.decorationId
        if (decorationId === null) break
        const isAchievementDecoration =
          typeof decorationId === 'string' && ACHIEVEMENT_DECORATION_IDS.includes(decorationId)
        if (
          !isNonEmptyString(decorationId) ||
          (!DECORATION_IDS.includes(decorationId) && !isAchievementDecoration)
        ) {
          errors.push(`events[${index}] 引用了未知装饰`)
          break
        }
        // 成就限定装饰由事件流派生，不需要购买记录；商店装饰仍必须已拥有
        if (!isAchievementDecoration && !ownedDecorations.has(decorationId)) {
          errors.push(`events[${index}] 佩戴了未拥有的装饰`)
        }
        break
      }
      case 'makeup': {
        if (!isNonEmptyString(event.habitId) || !habitIds.has(event.habitId)) {
          errors.push(`events[${index}] 引用了不存在的习惯`)
        }
        if (!isCount(event.cost)) errors.push(`events[${index}].cost 非法`)
        if (event.payment !== undefined && event.payment !== 'card' && event.payment !== 'points') {
          errors.push(`events[${index}].payment 非法`)
        }
        if (event.payment === 'card') {
          if (event.cost !== 0) errors.push(`events[${index}] 补签卡补签不应消耗积分`)
          if (makeupCards <= 0) {
            errors.push(`events[${index}] 使用了不存在的补签卡`)
          } else {
            makeupCards -= 1
          }
        }
        const month = event.date.slice(0, 7)
        const count = (makeupPerMonth.get(month) ?? 0) + 1
        makeupPerMonth.set(month, count)
        if (count > MAKEUP_CONFIG.monthlyLimit) {
          errors.push(`${month} 的补签次数超过上限 ${MAKEUP_CONFIG.monthlyLimit} 次`)
        }
        break
      }
      case 'makeupCardGrant': {
        if (!isPositiveInt(event.quantity)) {
          errors.push(`events[${index}].quantity 非法`)
        }
        if (event.source !== 'milestone') errors.push(`events[${index}].source 非法`)
        makeupCards += Number(event.quantity)
        break
      }
      case 'star': {
        if (!isFiniteNumber(event.stars)) errors.push(`events[${index}].stars 非法`)
        break
      }
      case 'appearanceSeen': {
        if (typeof event.mood !== 'string' || !MOODS.has(event.mood as Mood)) {
          errors.push(`events[${index}].mood 非法`)
        }
        break
      }
      case 'habitProgress': {
        if (!isNonEmptyString(event.habitId) || !habitIds.has(event.habitId)) {
          errors.push(`events[${index}] 引用了不存在的习惯`)
          break
        }
        // 只记录单次 +1 的增量；上限防止异常文件写入夸张数值
        if (!isPositiveInt(event.delta) || event.delta > HABIT_TARGET_RANGE.count.max) {
          errors.push(`events[${index}].delta 非法`)
        }
        break
      }
      case 'onboardingComplete': {
        if (event.skipped !== undefined && typeof event.skipped !== 'boolean') {
          errors.push(`events[${index}].skipped 非法`)
        }
        break
      }
      case 'interaction': {
        if (
          event.action !== 'rename' &&
          event.action !== 'stroke' &&
          event.action !== 'restock'
        ) {
          errors.push(`events[${index}].action 非法`)
        }
        break
      }
      case 'petSwitch': {
        if (!isPetRoleId(event.from) || !isPetRoleId(event.to)) {
          errors.push(`events[${index}] 引用了未知宠物角色`)
        } else if (event.from === event.to) {
          errors.push(`events[${index}] 切换前后是同一只`)
        }
        break
      }
    }
  })
}

function validateSettings(value: unknown, errors: string[]): void {
  if (!isRecord(value)) {
    errors.push('settings 字段缺失或格式错误')
    return
  }
  if (typeof value.reminderEnabled !== 'boolean') errors.push('settings.reminderEnabled 非法')
  if (!isValidReminderTime(value.reminderTime)) errors.push('settings.reminderTime 非法')
  if (!isNonEmptyString(value.petName)) errors.push('settings.petName 非法')
  // activeRoleId 为 v4 新增：允许缺失，存在时必须是注册表里的角色
  if (value.activeRoleId !== undefined && !isPetRoleId(value.activeRoleId)) {
    errors.push('settings.activeRoleId 非法')
  }

  if (value.theme !== 'system' && value.theme !== 'light' && value.theme !== 'dark') {
    errors.push('settings.theme 非法')
  }
  if (!isFiniteNumber(value.schemaVersion)) errors.push('settings.schemaVersion 非法')
  if (
    value.restockPromptDismissedDate !== undefined &&
    !isValidLocalDate(value.restockPromptDismissedDate)
  ) {
    errors.push('settings.restockPromptDismissedDate 非法')
  }
  if (
    value.backupPromptDismissedDate !== undefined &&
    !isValidLocalDate(value.backupPromptDismissedDate)
  ) {
    errors.push('settings.backupPromptDismissedDate 非法')
  }
  // lastExportAt 为 v3 起新增的备份时间戳：允许缺失，存在时必须是字符串时间
  if (value.lastExportAt !== undefined && !isNonEmptyString(value.lastExportAt)) {
    errors.push('settings.lastExportAt 非法')
  }
}

/** 校验和是否匹配（防截断 / 手改） */
export async function verifyEnvelopeChecksum(envelope: SnapshotEnvelope): Promise<boolean> {
  const algorithm = detectChecksumAlgorithm(envelope.checksum)
  return (await computeChecksum(envelope.data, algorithm)) === envelope.checksum
}
