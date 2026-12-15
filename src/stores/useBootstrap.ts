import { defineStore } from 'pinia'
import { computed } from 'vue'

import { useAppStore } from './useAppStore'

/**
 * 启动流程：迁移 → 载入 → 派生 → （原生外壳阶段）注册提醒。
 * M1 中通知不接入，提醒只做配置持久化。
 */
export const useBootstrapStore = defineStore('bootstrap', () => {
  const app = useAppStore()

  const ready = computed(() => app.ready)
  const loading = computed(() => app.loading)
  const error = computed(() => app.error)

  async function init(): Promise<void> {
    await app.init()
  }

  function refreshToday(): boolean {
    return app.refreshToday()
  }

  return { ready, loading, error, init, refreshToday }
})
