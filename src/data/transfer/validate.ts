import { isValidLocalDate } from '@/domain/calendar'
import { ECONOMY } from '@/domain/economy'
import { isValidReminderTime, SCHEMA_VERSION } from '@/domain/settings'
import type { Mood } from '@/domain/types'

import { APP_NAME } from '@/constants/app'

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

const KNOWN_EVENT_KINDS = new Set(['checkin', 'feed', 'makeup', 'star', 'appearanceSeen'])
const MOODS = new Set<Mood>(['happy', 'normal', 'down', 'sad'])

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
  const habitIds = validateHabits(data.habits, errors)
  validateEvents(data.events, habitIds, errors)
  validateSettings(data.settings, errors)

  return { ok: errors.length === 0, errors }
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
        const count = (feedPerDay.get(event.date) ?? 0) + 1
        feedPerDay.set(event.date, count)
        if (count > ECONOMY.feedDailyLimit) {
          errors.push(`${event.date} 的喂养次数超过上限 ${ECONOMY.feedDailyLimit}`)
        }
        break
      }
      case 'makeup': {
        if (!isNonEmptyString(event.habitId) || !habitIds.has(event.habitId)) {
          errors.push(`events[${index}] 引用了不存在的习惯`)
        }
        if (!isCount(event.cost)) errors.push(`events[${index}].cost 非法`)
        const month = event.date.slice(0, 7)
        const count = (makeupPerMonth.get(month) ?? 0) + 1
        makeupPerMonth.set(month, count)
        if (count > 2) errors.push(`${month} 的补签次数超过上限 2 次`)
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
  if (value.theme !== 'system' && value.theme !== 'light' && value.theme !== 'dark') {
    errors.push('settings.theme 非法')
  }
  if (!isFiniteNumber(value.schemaVersion)) errors.push('settings.schemaVersion 非法')
}

/** 校验和是否匹配（防截断 / 手改） */
export async function verifyEnvelopeChecksum(envelope: SnapshotEnvelope): Promise<boolean> {
  const algorithm = detectChecksumAlgorithm(envelope.checksum)
  return (await computeChecksum(envelope.data, algorithm)) === envelope.checksum
}
