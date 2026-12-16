import { diffDays } from './calendar'
import type { LocalDate, Mood } from './types'

/**
 * 漏卡只改外观、不改数值（已定稿）。
 * 无任何打卡记录时保持 normal，避免首启就"难过"。
 */
export function resolveMood(lastCheckinDate: LocalDate | null, today: LocalDate): Mood {
  if (!lastCheckinDate) return 'normal'

  const gap = diffDays(lastCheckinDate, today)
  if (gap <= 1) return 'happy'
  if (gap <= 3) return 'normal'
  if (gap <= 7) return 'down'
  return 'sad'
}
