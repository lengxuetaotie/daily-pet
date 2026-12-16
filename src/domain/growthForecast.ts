import { addDays, diffDays } from './calendar'
import type { StageProgress } from './projection'
import type { AppEvent, LocalDate } from './types'

/** 预测统一取最近 7 天；不足 7 天按已有数据折算 */
export const FORECAST_WINDOW_DAYS = 7

export interface GrowthForecast {
  /** 是否已解锁全部阶段 */
  maxed: boolean
  /** 统计窗口长度（天） */
  windowDays: number
  /** 窗口内实际有数据的天数；0 表示还没有任何打卡 / 喂养记录 */
  sampledDays: number
  /** 最近节奏：平均每天新增的累计打卡天数 */
  daysPerDay: number
  /** 最近节奏：平均每天新增的亲密度 */
  intimacyPerDay: number
  /** 距天数门槛还需几天；null 表示按当前节奏算不出来 */
  daysEta: number | null
  /** 距亲密度门槛还需几天；null 表示按当前节奏算不出来 */
  intimacyEta: number | null
  /** 进化预计天数：取两个门槛里更慢的那个；null 表示算不出来 */
  etaDays: number | null
  /** 更慢的那一项 */
  bottleneck: 'days' | 'intimacy' | 'both' | 'done' | 'unknown'
  /** 更慢那一项还差多少 */
  bottleneckRemaining: number
}

interface ForecastInput {
  events: readonly AppEvent[]
  today: LocalDate
  progress: StageProgress
}

/** 达成剩余量需要几天：0 天已达标；速率为 0 或负数时无法估算 */
function daysToCover(remaining: number, rate: number): number | null {
  if (remaining <= 0) return 0
  if (!(rate > 0)) return null
  return Math.ceil(remaining / rate - 1e-9)
}

/**
 * 养成进度预测：只读事件日志，不改任何规则与数值。
 * 口径：最近 7 天（不足按已有数据）累计天数增速与亲密度增速，
 * 分别推算两个门槛的到达时间，取更慢的一项作为进化预估。
 */
export function forecastStageGrowth(input: ForecastInput): GrowthForecast {
  const { events, today, progress } = input
  const windowStart = addDays(today, -FORECAST_WINDOW_DAYS + 1)

  const dayKeys = new Set<LocalDate>()
  let intimacyGain = 0
  let firstDate: LocalDate | null = null

  for (const event of events) {
    if (event.kind === 'checkin' || event.kind === 'makeup' || event.kind === 'feed') {
      if (firstDate === null || event.date < firstDate) firstDate = event.date
    }
    if (event.date < windowStart || event.date > today) continue
    if (event.kind === 'checkin') {
      dayKeys.add(event.date)
      intimacyGain += event.intimacy
    } else if (event.kind === 'makeup') {
      // 补签只增加累计天数，不加亲密度
      dayKeys.add(event.date)
    } else if (event.kind === 'feed') {
      intimacyGain += event.intimacy
    }
  }

  const sampledDays =
    firstDate === null
      ? 0
      : Math.min(
          FORECAST_WINDOW_DAYS,
          diffDays(firstDate > windowStart ? firstDate : windowStart, today) + 1,
        )

  const daysPerDay = sampledDays > 0 ? dayKeys.size / sampledDays : 0
  const intimacyPerDay = sampledDays > 0 ? intimacyGain / sampledDays : 0

  if (progress.nextStageIndex === null || !progress.days || !progress.intimacy) {
    return {
      maxed: progress.nextStageIndex === null,
      windowDays: FORECAST_WINDOW_DAYS,
      sampledDays,
      daysPerDay,
      intimacyPerDay,
      daysEta: null,
      intimacyEta: null,
      etaDays: null,
      bottleneck: 'done',
      bottleneckRemaining: 0,
    }
  }

  const daysEta = daysToCover(progress.days.remaining, daysPerDay)
  const intimacyEta = daysToCover(progress.intimacy.remaining, intimacyPerDay)

  let bottleneck: GrowthForecast['bottleneck'] = 'unknown'
  if (daysEta === null && intimacyEta === null) {
    bottleneck = 'unknown'
  } else if (daysEta === null) {
    bottleneck = 'days'
  } else if (intimacyEta === null) {
    bottleneck = 'intimacy'
  } else if (daysEta > intimacyEta) {
    bottleneck = 'days'
  } else if (intimacyEta > daysEta) {
    bottleneck = 'intimacy'
  } else {
    bottleneck = 'both'
  }

  const etaDays = daysEta === null || intimacyEta === null ? null : Math.max(daysEta, intimacyEta)

  const bottleneckRemaining =
    bottleneck === 'days'
      ? progress.days.remaining
      : bottleneck === 'intimacy'
        ? progress.intimacy.remaining
        : bottleneck === 'both'
          ? Math.max(progress.days.remaining, progress.intimacy.remaining)
          : 0

  return {
    maxed: false,
    windowDays: FORECAST_WINDOW_DAYS,
    sampledDays,
    daysPerDay,
    intimacyPerDay,
    daysEta,
    intimacyEta,
    etaDays,
    bottleneck,
    bottleneckRemaining,
  }
}
