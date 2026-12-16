import { describe, expect, it } from 'vitest'

import { getReminderCapability, syncDailyReminder } from '@/platform/notifications'

describe('notifications 平台降级', () => {
  it('非原生环境返回 web / unsupported，且不抛错', async () => {
    expect(['web', 'unsupported']).toContain(getReminderCapability())

    await expect(syncDailyReminder({ enabled: true, time: '21:00' })).resolves.toEqual({
      status: 'unsupported',
      reason: 'web_or_unsupported',
    })
  })

  it('关闭提醒时直接返回 disabled，不申请权限', async () => {
    await expect(syncDailyReminder({ enabled: false, time: '21:00' })).resolves.toEqual({
      status: 'disabled',
    })
  })

  it('时间非法时即使开启也返回 error', async () => {
    await expect(syncDailyReminder({ enabled: true, time: '25:00' })).resolves.toEqual({
      status: 'error',
      reason: 'invalid_time',
    })
  })
})
