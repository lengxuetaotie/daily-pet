import { HABIT_GROWTH_STAGES, type GrowthStage } from '@/domain/constants/economy'

export interface GrowthProgress {
  /** 当前阶段，0 表示尚未进入第一阶段 */
  stage: number
  /** 累计打卡天数（向下取整且不小于 0） */
  totalDays: number
  /** 下一阶段，已满级时为 null */
  nextStage: GrowthStage | null
  /** 距离下一阶段还差多少天，已满级时为 null */
  daysToNextStage: number | null
  /** 当前阶段到下一阶段的进度，范围 0 ~ 1，已满级为 1 */
  progressToNextStage: number
}

export function getGrowthProgress(
  totalDays: number,
  stages: readonly GrowthStage[] = HABIT_GROWTH_STAGES,
): GrowthProgress {
  const days = Math.max(0, Math.floor(totalDays))

  let reachedIndex = -1
  for (let index = 0; index < stages.length; index += 1) {
    const stage = stages[index]
    if (stage && days >= stage.requiredDays) {
      reachedIndex = index
    }
  }

  const currentStage = reachedIndex >= 0 ? stages[reachedIndex] : undefined
  const nextStage = stages[reachedIndex + 1] ?? null
  const currentRequiredDays = currentStage?.requiredDays ?? 0

  let progressToNextStage = 1
  if (nextStage) {
    const span = nextStage.requiredDays - currentRequiredDays
    const elapsed = days - currentRequiredDays
    progressToNextStage = span > 0 ? Math.min(1, Math.max(0, elapsed / span)) : 1
  }

  return {
    stage: reachedIndex + 1,
    totalDays: days,
    nextStage,
    daysToNextStage: nextStage ? nextStage.requiredDays - days : null,
    progressToNextStage,
  }
}
