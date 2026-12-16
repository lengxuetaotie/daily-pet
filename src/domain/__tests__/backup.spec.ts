import { describe, expect, it } from 'vitest'

import { BACKUP_REMINDER_CONFIG, resolveBackupStatus } from '@/domain/backup'

const lastExportAt = '2026-11-01T21:00:00+08:00'

describe('备份提醒节奏', () => {
  it('从未导出：开始使用的前 7 天完全不提', () => {
    for (const today of ['2026-12-01', '2026-12-02', '2026-12-07']) {
      const status = resolveBackupStatus({ today, firstUseDate: '2026-12-01' })
      expect(status.neverExported).toBe(true)
      expect(status.tone).toBe('none')
      expect(status.showReminder).toBe(false)
    }
  })

  it('从未导出：满 7 天温和提醒，满 30 天换成更轻的口气', () => {
    const gentle = resolveBackupStatus({ today: '2026-12-08', firstUseDate: '2026-12-01' })
    expect(gentle.daysSince).toBe(7)
    expect(gentle.tone).toBe('gentle')
    expect(gentle.showReminder).toBe(true)

    const softer = resolveBackupStatus({ today: '2026-12-31', firstUseDate: '2026-12-01' })
    expect(softer.daysSince).toBe(30)
    expect(softer.tone).toBe('softer')
    expect(softer.showReminder).toBe(true)
  })

  it('有导出记录：14 天才第一次提醒，30 天降为更轻档', () => {
    const quiet = resolveBackupStatus({
      today: '2026-11-13',
      lastExportAt,
      firstUseDate: '2026-10-01',
    })
    expect(quiet.tone).toBe('none')
    expect(quiet.showReminder).toBe(false)

    const gentle = resolveBackupStatus({
      today: '2026-11-15',
      lastExportAt,
      firstUseDate: '2026-10-01',
    })
    expect(gentle.daysSince).toBe(14)
    expect(gentle.tone).toBe('gentle')

    const softer = resolveBackupStatus({
      today: '2026-12-01',
      lastExportAt,
      firstUseDate: '2026-10-01',
    })
    expect(softer.daysSince).toBe(30)
    expect(softer.tone).toBe('softer')
  })

  it('点过「以后再说」后 7 天内不再出现，之后可以再提醒一次', () => {
    const dismissedDate = '2026-11-16'
    const cooling = resolveBackupStatus({
      today: '2026-11-22',
      lastExportAt,
      dismissedDate,
    })
    expect(cooling.tone).toBe('gentle')
    expect(cooling.showReminder).toBe(false)

    const again = resolveBackupStatus({
      today: '2026-11-23',
      lastExportAt,
      dismissedDate,
    })
    expect(again.showReminder).toBe(true)
  })

  it('缺少起始日期时不做任何推断，也不提醒', () => {
    const status = resolveBackupStatus({ today: '2026-12-15' })
    expect(status.daysSince).toBeNull()
    expect(status.tone).toBe('none')
    expect(status.showReminder).toBe(false)
  })

  it('导出时间晚于今天（时钟回拨）按 0 天处理，不出现负数', () => {
    const status = resolveBackupStatus({
      today: '2026-11-01',
      lastExportAt: '2026-11-05T09:00:00+08:00',
    })
    expect(status.daysSince).toBe(0)
    expect(status.tone).toBe('none')
  })

  it('阈值可通过配置覆盖，规则本身不写死文案', () => {
    const status = resolveBackupStatus({
      today: '2026-11-10',
      lastExportAt,
      config: { remindAfterDays: 3 },
    })
    expect(status.tone).toBe('gentle')
    expect(status.daysSince).toBe(9)
    expect(BACKUP_REMINDER_CONFIG.remindAfterDays).toBe(14)
  })

  it('导出时间戳损坏时保持安静，不按错误天数提醒', () => {
    const status = resolveBackupStatus({
      today: '2026-12-15',
      lastExportAt: 'not-a-date',
      firstUseDate: '2026-01-01',
    })
    expect(status.daysSince).toBeNull()
    expect(status.tone).toBe('none')
    expect(status.showReminder).toBe(false)
  })
})
