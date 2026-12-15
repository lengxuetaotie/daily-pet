import { INTIMACY_THRESHOLDS } from '@/domain/constants/economy'

/**
 * 按亲密度数值计算等级。
 * 初始为 1 级，每跨过一个门槛提升 1 级，最高为 thresholds.length + 1 级。
 */
export function getIntimacyLevel(
  points: number,
  thresholds: readonly number[] = INTIMACY_THRESHOLDS,
): number {
  return thresholds.filter((threshold) => points >= threshold).length + 1
}

/** 返回下一个亲密度门槛，已达到最高级时返回 null */
export function getNextIntimacyThreshold(
  points: number,
  thresholds: readonly number[] = INTIMACY_THRESHOLDS,
): number | null {
  return thresholds.find((threshold) => points < threshold) ?? null
}
