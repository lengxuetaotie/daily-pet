import { defineStore } from 'pinia'
import { computed } from 'vue'

import { useAppStore } from './useAppStore'

/**
 * 启动流程：载入数据 → 派生状态 → 同步每日提醒。
 * 提醒排期失败不会阻断启动。
 */
export const useBootstrapStore = defineStore('bootstrap', () => {
  const app = useAppStore()

  const ready = computed(() => app.ready)
  const loading = computed(() => app.loading)
  const error = computed(() => app.error)
  /** 供启动阶段判断是否需要进入首次引导 */
  const projection = computed(() => app.projection)

  async function init(): Promise<void> {
    await app.init()
  }

  function refreshToday(): boolean {
    return app.refreshToday()
  }

  function syncReminder() {
    return app.syncReminder()
  }

  return { ready, loading, error, projection, init, refreshToday, syncReminder }
})
