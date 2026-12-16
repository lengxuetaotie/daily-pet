import { describe, expect, it } from 'vitest'

import { resolveMood } from '@/domain/appearance'

describe('resolveMood', () => {
  it('从未打卡保持 normal', () => {
    expect(resolveMood(null, '2026-12-15')).toBe('normal')
  })

  it.each([
    ['2026-12-15', 'happy'],
    ['2026-12-14', 'happy'],
    ['2026-12-13', 'normal'],
    ['2026-12-11', 'down'],
    ['2026-12-08', 'down'],
    ['2026-12-07', 'sad'],
    ['2026-11-01', 'sad'],
  ] as const)('最后打卡 %s 时外观为 %s', (last, expected) => {
    expect(resolveMood(last, '2026-12-15')).toBe(expected)
  })
})
