import { DEFAULT_PET_NAME } from '@/constants/app'

import { normalizeRoleId } from './petRoles'
import type { Settings } from './types'

/**
 * 导入导出文件的 schema 版本，单调递增。
 * v2 起习惯带 type / target 与 habitProgress，v3 起带引导完成事件，
 * v4 起带伙伴列表（companions）与 petSwitch 切换留痕；v1–v3 导入时补成单伙伴。
 */
export const SCHEMA_VERSION = 4

export const DEFAULT_REMINDER_TIME = '21:00'

const REMINDER_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/

export function isValidReminderTime(value: unknown): value is string {
  return typeof value === 'string' && REMINDER_TIME_PATTERN.test(value)
}

/** 默认设置；提醒只存配置，通知能力在原生外壳阶段接入 */
export function createDefaultSettings(): Settings {
  return {
    reminderEnabled: false,
    reminderTime: DEFAULT_REMINDER_TIME,
    petName: DEFAULT_PET_NAME,
    activeRoleId: 'mochi',
    theme: 'system',
    schemaVersion: SCHEMA_VERSION,
  }
}

/** 容错读取：未知/缺失字段回退默认值 */
export function normalizeSettings(value: Partial<Settings> | undefined): Settings {
  const defaults = createDefaultSettings()
  if (!value) return defaults

  return {
    ...defaults,
    ...value,
    reminderTime: isValidReminderTime(value.reminderTime)
      ? value.reminderTime
      : defaults.reminderTime,
    petName:
      typeof value.petName === 'string' && value.petName.trim() ? value.petName : defaults.petName,
    activeRoleId: normalizeRoleId(value.activeRoleId),

    theme:
      value.theme === 'light' || value.theme === 'dark' || value.theme === 'system'
        ? value.theme
        : defaults.theme,
    schemaVersion: SCHEMA_VERSION,
  }
}
