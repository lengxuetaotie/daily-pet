<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'

import { ROUTE_PATHS } from '@/constants/tabs'
import { onReminderTap } from '@/platform'
import { useBootstrapStore } from '@/stores/useBootstrap'
import AppFeedback from '@/ui/components/AppFeedback.vue'
import TabBar from '@/ui/layout/TabBar.vue'
import { useDayWatcher } from '@/ui/composables/useToday'

const bootstrap = useBootstrapStore()
const router = useRouter()

let disposeTap: (() => void) | null = null

/** 真正的新用户（无完成记录且无使用痕迹）强制进入引导；老用户保持原路由 */
watch(
  () => [bootstrap.ready, bootstrap.projection.onboardingRequired] as const,
  ([ready, required]) => {
    if (!ready) return
    if (required && router.currentRoute.value.path !== ROUTE_PATHS.onboarding) {
      void router.replace(ROUTE_PATHS.onboarding)
    }
  },
)

function handleVisibilityChange() {
  if (document.visibilityState === 'visible') {
    bootstrap.refreshToday()
    void bootstrap.syncReminder()
  }
}

onMounted(() => {
  void bootstrap.init()
  // 点击通知回到今日页；应用在后台时也会重新落到今日
  disposeTap = onReminderTap(() => {
    void router.replace('/home')
  })
  document.addEventListener('visibilitychange', handleVisibilityChange)
})

onBeforeUnmount(() => {
  disposeTap?.()
  document.removeEventListener('visibilitychange', handleVisibilityChange)
})

useDayWatcher(() => {
  bootstrap.refreshToday()
})
</script>

<template>
  <div class="app-shell">
    <main class="app-shell__content">
      <div v-if="!bootstrap.ready" class="app-loading">
        <template v-if="bootstrap.error">
          <van-empty :description="bootstrap.error" image-size="70" />
          <van-button type="primary" round @click="bootstrap.init()">重试</van-button>
        </template>
        <van-loading v-else size="24" vertical>正在加载本机数据…</van-loading>
      </div>
      <RouterView v-else />
    </main>
    <TabBar v-if="bootstrap.ready" />
    <AppFeedback />
  </div>
</template>
