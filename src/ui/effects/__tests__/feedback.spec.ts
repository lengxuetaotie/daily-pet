import { describe, expect, it } from 'vitest'

import { buildFeedFx, buildScoreFx, type ScoreFxItem } from '@/ui/effects/feedback'

const items: ScoreFxItem[] = [
  { key: 'base', label: '完成打卡', points: 15, applied: true },
  { key: 'allHabits', label: '今日全勤', points: 10, applied: true },
  { key: 'streak7', label: '连续 7 天', points: 10, applied: true },
]

describe('打卡得分飘字', () => {
  it('基础分先出现，全勤与连续加成按 140ms 递进', () => {
    const lines = buildScoreFx({ items, delta: 35, reduced: false })

    expect(lines.map((line) => line.text)).toEqual(['+15', '+10 今日全勤', '+10 连续 7 天'])
    expect(lines.map((line) => line.delay)).toEqual([0, 140, 280])
  })

  it('只飘已生效的项目；没有新增积分时不飘字', () => {
    const partial = buildScoreFx({
      items: [items[0]!, { ...items[1]!, applied: false }, items[2]!],
      delta: 25,
      reduced: false,
    })

    expect(partial.map((line) => line.text)).toEqual(['+15', '+10 连续 7 天'])
    expect(buildScoreFx({ items, delta: 0, reduced: false })).toEqual([])
  })

  it('减少动态效果时完全不生成飘字节点', () => {
    expect(buildScoreFx({ items, delta: 35, reduced: true })).toEqual([])
  })
})

describe('喂养粒子', () => {
  it('多份连喂按 110ms 递进，最多同时 3 个粒子', () => {
    expect(buildFeedFx({ fed: 2, reduced: false }).map((particle) => particle.delay)).toEqual([
      0, 110,
    ])
    expect(buildFeedFx({ fed: 5, reduced: false })).toHaveLength(3)
  })

  it('没有喂食或减少动态效果时不生成粒子', () => {
    expect(buildFeedFx({ fed: 0, reduced: false })).toEqual([])
    expect(buildFeedFx({ fed: 3, reduced: true })).toEqual([])
  })
})
