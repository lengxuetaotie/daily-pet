import type { HabitType } from '@/domain/types'

/** 首次引导里可直接选的常见习惯模板 */
export interface HabitTemplate {
  id: string
  name: string
  icon: string
  color: string
  type: HabitType
  target: number
  /** 一句话说明目标，帮助新用户理解计数 / 周目标的含义 */
  hint: string
}

export const HABIT_TEMPLATES: readonly HabitTemplate[] = [
  {
    id: 'water',
    name: '喝水',
    icon: 'smile-o',
    color: '#1989fa',
    type: 'count',
    target: 8,
    hint: '每天 8 次',
  },
  {
    id: 'sleep',
    name: '早睡',
    icon: 'clock-o',
    color: '#07c160',
    type: 'daily',
    target: 1,
    hint: '每天一次',
  },
  {
    id: 'read',
    name: '读书',
    icon: 'bookmark-o',
    color: '#ff976a',
    type: 'daily',
    target: 1,
    hint: '每天一次',
  },
  {
    id: 'workout',
    name: '运动',
    icon: 'fire-o',
    color: '#ee0a24',
    type: 'weekly',
    target: 3,
    hint: '每周 3 次',
  },
]
