/**
 * 存储持久化申请（WebView / 浏览器通用）。
 *
 * 目的是把 IndexedDB 从「best-effort」升级为「persistent」，
 * 降低系统在存储吃紧时回收本机数据的概率。
 * 未授权、环境不支持或调用异常都只返回状态，不抛错、不打断启动。
 */
export type StoragePersistenceState = 'persisted' | 'granted' | 'denied' | 'unsupported' | 'error'

export async function requestPersistentStorage(): Promise<StoragePersistenceState> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return 'unsupported'

    if (navigator.storage.persisted) {
      try {
        if (await navigator.storage.persisted()) return 'persisted'
      } catch {
        // 查询失败不影响后续继续申请
      }
    }

    const granted = await navigator.storage.persist()
    return granted ? 'granted' : 'denied'
  } catch {
    return 'error'
  }
}
