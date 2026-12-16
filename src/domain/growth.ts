import { ECONOMY } from './economy'

/**
 * 成长双门槛判定：累计天数与亲密度同时达标才进入对应阶段。
 * 返回 0..3，对应第 1..4 阶段；从未达标回落为 0。
 */
export function resolveStage(totalDays: number, intimacy: number): number {
  let stageIndex = 0

  for (let index = 0; index < ECONOMY.stageDays.length; index += 1) {
    const requiredDays = ECONOMY.stageDays[index]
    const requiredIntimacy = ECONOMY.stageIntimacy[index]

    if (
      requiredDays !== undefined &&
      requiredIntimacy !== undefined &&
      totalDays >= requiredDays &&
      intimacy >= requiredIntimacy
    ) {
      stageIndex = index
    }
  }

  return stageIndex
}
