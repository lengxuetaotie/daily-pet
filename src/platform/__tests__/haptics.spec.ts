import { describe, expect, it } from 'vitest'

import { getHapticCapability, haptic } from '@/platform'

describe('触感降级', () => {
  it('非原生环境不报错，能力探测不会返回 native', () => {
    expect(getHapticCapability()).not.toBe('native')
  })

  it('Web / 桌面没有震动能力时静默返回 false', async () => {
    await expect(haptic('light')).resolves.toBe(false)
    await expect(haptic('medium')).resolves.toBe(false)
  })
})
