import { describe, expect, it } from 'vitest'

import type { AllHabitsStatus } from '@/domain/allHabits'
import { SCORE_ITEM_HINTS, describeAllHabits, describeWeeklyHabits } from '@/constants/score'

function status(overrides: Partial<AllHabitsStatus> = {}): AllHabitsStatus {
  return {
    required: 1,
    completed: 1,
    gaps: [],
    weekly: [],
    satisfied: true,
    noDailyHabits: false,
    ...overrides,
  }
}

describe('今日全勤明细文案', () => {
  it('每日类习惯全部完成时说明完成比例', () => {
    expect(describeAllHabits(status({ required: 2, completed: 2 }))).toBe(
      '每日类习惯 2 / 2 已全部完成。',
    )
  })

  it('没有每日类习惯时说明全勤不设门槛', () => {
    const noDaily = status({ required: 0, completed: 0, satisfied: true, noDailyHabits: true })

    expect(describeAllHabits(noDaily)).toBe(
      '今天没有每日类习惯，全勤不设门槛（当天有打卡即发放）。',
    )
  })

  it('未达成时列出差哪条习惯、还差几次', () => {
    const missing = status({
      required: 3,
      completed: 1,
      satisfied: false,
      gaps: [
        { habitId: 'read', name: '读书', type: 'daily', remaining: 1 },
        { habitId: 'water', name: '喝水', type: 'count', remaining: 2 },
      ],
    })

    expect(describeAllHabits(missing)).toBe(
      '还差「读书」1 次、「喝水」2 次，完成后即可拿到今日全勤。',
    )
  })

  it('周目标习惯说明不计入全勤，并给出本周进度', () => {
    const withWeekly = status({
      weekly: [
        {
          habitId: 'run',
          name: '健身',
          weekCurrent: 1,
          weekTarget: 3,
          satisfied: false,
          remaining: 2,
        },
        {
          habitId: 'stretch',
          name: '拉伸',
          weekCurrent: 2,
          weekTarget: 2,
          satisfied: true,
          remaining: 0,
        },
      ],
    })

    expect(describeWeeklyHabits(withWeekly)).toBe(
      '周目标习惯不计入今日全勤：健身 本周 1 / 3，还差 2 次、拉伸 本周 2 / 2 已达标。',
    )
  })

  it('没有周目标习惯时不输出额外说明', () => {
    expect(describeWeeklyHabits(status())).toBe('')
  })

  it('全勤条目提示写明周目标不计入', () => {
    expect(SCORE_ITEM_HINTS.allHabits).toContain('每日类习惯')
    expect(SCORE_ITEM_HINTS.allHabits).toContain('周目标')
  })
})
