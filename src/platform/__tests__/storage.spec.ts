import { afterEach, describe, expect, it, vi } from 'vitest'

import { requestPersistentStorage } from '@/platform/storage'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('存储持久化申请', () => {
  it('没有 navigator 时静默返回 unsupported，不抛错', async () => {
    vi.stubGlobal('navigator', undefined)
    await expect(requestPersistentStorage()).resolves.toBe('unsupported')
  })

  it('环境没有 storage.persist 时返回 unsupported', async () => {
    vi.stubGlobal('navigator', {})
    await expect(requestPersistentStorage()).resolves.toBe('unsupported')
  })

  it('已经持久化时直接返回 persisted，不再重复申请', async () => {
    const persist = vi.fn(async () => true)
    vi.stubGlobal('navigator', {
      storage: { persisted: async () => true, persist },
    })

    await expect(requestPersistentStorage()).resolves.toBe('persisted')
    expect(persist).not.toHaveBeenCalled()
  })

  it('申请成功返回 granted，被拒绝返回 denied', async () => {
    vi.stubGlobal('navigator', {
      storage: { persisted: async () => false, persist: async () => true },
    })
    await expect(requestPersistentStorage()).resolves.toBe('granted')

    vi.stubGlobal('navigator', {
      storage: { persisted: async () => false, persist: async () => false },
    })
    await expect(requestPersistentStorage()).resolves.toBe('denied')
  })

  it('查询或申请抛错时返回 error，不影响启动流程', async () => {
    vi.stubGlobal('navigator', {
      storage: {
        persisted: async () => {
          throw new Error('blocked')
        },
        persist: async () => {
          throw new Error('blocked')
        },
      },
    })
    await expect(requestPersistentStorage()).resolves.toBe('error')
  })
})
