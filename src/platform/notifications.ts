import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

import { REMINDER_NOTIFICATION_ID, buildDailyReminderPlan } from '@/domain/reminder'

/**
 * 本地通知能力适配。
 * 业务层只能调用这里，不直接依赖 @capacitor/local-notifications。
 * Web 端不支持每日定时通知，统一降级为页面内提示，不抛错。
 */

export type ReminderCapability = 'native' | 'web' | 'unsupported'

export type ReminderSyncStatus = 'scheduled' | 'disabled' | 'denied' | 'unsupported' | 'error'

export interface ReminderSyncResult {
  status: ReminderSyncStatus
  reason?: string
}

const CHANNEL_ID = 'daily-reminder'

export function getReminderCapability(): ReminderCapability {
  if (Capacitor.isNativePlatform()) return 'native'
  if (typeof window !== 'undefined' && 'Notification' in window) return 'web'
  return 'unsupported'
}

async function ensurePermission(): Promise<'granted' | 'denied'> {
  const current = await LocalNotifications.checkPermissions()
  if (current.display === 'granted') return 'granted'
  if (current.display === 'denied') return 'denied'

  const requested = await LocalNotifications.requestPermissions()
  return requested.display === 'granted' ? 'granted' : 'denied'
}

async function ensureChannel(): Promise<void> {
  try {
    await LocalNotifications.createChannel({
      id: CHANNEL_ID,
      name: '每日提醒',
      description: '每天一次的习惯提醒',
      importance: 3,
      visibility: 1,
    })
  } catch {
    // iOS 等没有渠道概念，创建失败不影响排期
  }
}

async function cancelScheduled(): Promise<void> {
  try {
    await LocalNotifications.cancel({
      notifications: [{ id: REMINDER_NOTIFICATION_ID }],
    })
  } catch {
    // 没有已排期的通知时取消会失败，忽略即可
  }
}

/**
 * 按设置同步每日提醒：关闭则取消；开启则申请权限并重排（幂等）。
 * Web 端返回 unsupported，由页面展示降级提示。
 */
export async function syncDailyReminder(input: {
  enabled: boolean
  time: string
}): Promise<ReminderSyncResult> {
  const capability = getReminderCapability()

  if (!input.enabled) {
    if (capability === 'native') await cancelScheduled()
    return { status: 'disabled' }
  }

  const plan = buildDailyReminderPlan(input.time)
  if (!plan) return { status: 'error', reason: 'invalid_time' }

  if (capability !== 'native') {
    return { status: 'unsupported', reason: 'web_or_unsupported' }
  }

  try {
    const permission = await ensurePermission()
    if (permission !== 'granted') return { status: 'denied' }

    await ensureChannel()
    await cancelScheduled()
    await LocalNotifications.schedule({
      notifications: [
        {
          id: plan.id,
          title: plan.title,
          body: plan.body,
          channelId: CHANNEL_ID,
          schedule: {
            on: { hour: plan.hour, minute: plan.minute },
            repeats: true,
            allowWhileIdle: true,
          },
          extra: { route: '/home' },
        },
      ],
    })

    return { status: 'scheduled' }
  } catch (cause) {
    return {
      status: 'error',
      reason: cause instanceof Error ? cause.message : 'schedule_failed',
    }
  }
}

/** 点击通知后回到今日页；返回取消监听的函数 */
export function onReminderTap(handler: () => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => {}

  const listener = LocalNotifications.addListener(
    'localNotificationActionPerformed',
    (action) => {
      if (action.notification?.extra?.route === '/home') handler()
    },
  )

  return () => {
    void listener.then((handle) => handle.remove())
  }
}
