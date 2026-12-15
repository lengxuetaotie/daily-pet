import { defineStore } from 'pinia'
import { ref } from 'vue'

/**
 * 启动流程占位：M0 只暴露应用就绪状态。
 * 后续在 bootstrap 中串起迁移 → 备份 → 载入 → 派生 → 注册提醒。
 */
export const useBootstrapStore = defineStore('bootstrap', () => {
  const ready = ref(false)

  function markReady() {
    ready.value = true
  }

  return { ready, markReady }
})
