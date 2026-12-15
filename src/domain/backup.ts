import { diffDays, toLocalDateKey } from './calendar'
import type { ISODateTime, LocalDate } from './types'

/**
 * 备份提醒的推荐节奏（纯规则，不含文案）。
 *
 * 设计原则是「不催命」：
 * - 开始使用的前 7 天完全不提备份，先让用户把打卡跑起来；
 * - 有导出记录后，14 天才第一次温和提醒；
 * - 超过 30 天换成更轻的口气，但依然只是一条可关掉的提示，不弹窗、不拦截操作；
 * - 用户点过「以后再说」后 7 天内不再出现。
 */
export interface BackupReminderConfig {
  /** 有导出记录后，超过多少天开始提醒 */
  remindAfterDays: number
  /** 从未导出过：使用满多少天后开始提醒 */
  neverExportedAfterDays: number
  /** 超过多少天改为更轻的口气 */
  softerAfterDays: number
  /** 点「以后再说」后多少天内不再展示 */
  dismissCooldownDays: number
}

export const BACKUP_REMINDER_CONFIG: BackupReminderConfig = {
  remindAfterDays: 14,
  neverExportedAfterDays: 7,
  softerAfterDays: 30,
  dismissCooldownDays: 7,
}

export type BackupTone = 'none' | 'gentle' | 'softer'

export interface BackupStatusInput {
  today: LocalDate
  /** 上次导出时间（ISO 时间，带本地偏移） */
  lastExportAt?: ISODateTime | null
  /** 首次使用日期：宠物创建当天；缺失时不做「从未导出」的计时 */
  firstUseDate?: LocalDate | null
  /** 用户最近一次点「以后再说」的日期 */
  dismissedDate?: LocalDate | null
  config?: Partial<BackupReminderConfig>
}

export interface BackupStatus {
  neverExported: boolean
  /** 距上次导出（未导出过则为距开始使用）的天数；无法计算时为 null */
  daysSince: number | null
  tone: BackupTone
  /** 今日页是否展示那条温和提示 */
  showReminder: boolean
}

function resolveConfig(overrides?: Partial<BackupReminderConfig>): BackupReminderConfig {
  return { ...BACKUP_REMINDER_CONFIG, ...overrides }
}

/**
 * 计算备份提醒状态。只读输入，不依赖系统时间，方便单测与跨天刷新。
 */
export function resolveBackupStatus(input: BackupStatusInput): BackupStatus {
  const config = resolveConfig(input.config)
  const neverExported = !input.lastExportAt
  const exportDate = input.lastExportAt ? new Date(input.lastExportAt) : null
  const exportDateValid = exportDate !== null && !Number.isNaN(exportDate.getTime())

  // 时间戳损坏时宁可安静，也不要按错误天数提醒或渲染出 NaN
  if (input.lastExportAt && !exportDateValid) {
    return { neverExported, daysSince: null, tone: 'none', showReminder: false }
  }

  const baseDate =
    exportDateValid && exportDate ? toLocalDateKey(exportDate) : (input.firstUseDate ?? null)

  if (!baseDate) {
    return { neverExported, daysSince: null, tone: 'none', showReminder: false }
  }

  const daysSince = Math.max(0, diffDays(baseDate, input.today))
  const threshold = neverExported ? config.neverExportedAfterDays : config.remindAfterDays

  let tone: BackupTone = 'none'
  if (daysSince >= config.softerAfterDays) tone = 'softer'
  else if (daysSince >= threshold) tone = 'gentle'

  const coolingDown =
    input.dismissedDate !== undefined &&
    input.dismissedDate !== null &&
    diffDays(input.dismissedDate, input.today) < config.dismissCooldownDays

  return {
    neverExported,
    daysSince,
    tone,
    showReminder: tone !== 'none' && !coolingDown,
  }
}
