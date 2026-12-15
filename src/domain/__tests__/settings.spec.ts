import { describe, expect, it } from 'vitest'

import {
  createDefaultSettings,
  isValidReminderTime,
  normalizeSettings,
  SCHEMA_VERSION,
} from '@/domain/settings'

describe('设置', () => {
  it('默认设置只保存提醒配置，默认关闭', () => {
    const settings = createDefaultSettings()

    expect(settings.reminderEnabled).toBe(false)
    expect(settings.reminderTime).toBe('21:00')
    expect(settings.schemaVersion).toBe(SCHEMA_VERSION)
  })

  it('提醒时间必须是合法 HH:mm', () => {
    expect(isValidReminderTime('21:30')).toBe(true)
    expect(isValidReminderTime('00:00')).toBe(true)
    expect(isValidReminderTime('23:59')).toBe(true)
    expect(isValidReminderTime('24:00')).toBe(false)
    expect(isValidReminderTime('9:30')).toBe(false)
    expect(isValidReminderTime('21:60')).toBe(false)
    expect(isValidReminderTime(undefined)).toBe(false)
  })

  it('导入异常设置时回退默认值', () => {
    const settings = normalizeSettings({
      reminderTime: '99:99',
      petName: '   ',
      theme: 'blue' as never,
    })

    expect(settings.reminderTime).toBe('21:00')
    expect(settings.petName).toBe('糯米')
    expect(settings.theme).toBe('system')
  })

  it('合法字段保留', () => {
    const settings = normalizeSettings({
      reminderEnabled: true,
      reminderTime: '07:05',
      petName: '豆子',
      theme: 'dark',
    })

    expect(settings.reminderEnabled).toBe(true)
    expect(settings.reminderTime).toBe('07:05')
    expect(settings.petName).toBe('豆子')
    expect(settings.theme).toBe('dark')
  })
})
