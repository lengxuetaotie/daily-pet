<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'

import { APP_TITLE } from '@/constants/app'
import { ROUTE_PATHS, reviewPath } from '@/constants/tabs'
import { onReminderTap } from '@/platform'
import { useAppStore } from '@/stores/useAppStore'
import { useBootstrapStore } from '@/stores/useBootstrap'
import AppFeedback from '@/ui/components/AppFeedback.vue'
import TabBar from '@/ui/layout/TabBar.vue'
import { useDayWatcher } from '@/ui/composables/useToday'

const bootstrap = useBootstrapStore()
const app = useAppStore()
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

function prefetchViews() {
  const warm = () => {
    // 首次切页的懒加载与编译成本挪到空闲期，交互时只做渲染
    void import('@/ui/views/stats/StatsView.vue')
    void import('@/ui/views/pet/PetView.vue')
    void import('@/ui/views/shop/ShopView.vue')
    void import('@/ui/views/codex/CodexView.vue')
    void import('@/ui/views/settings/SettingsView.vue')
    void import('@/ui/views/review/MonthlyReviewView.vue')
  }
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(warm, { timeout: 600 })
  } else {
    window.setTimeout(warm, 1200)
  }
}

onMounted(() => {
  // 月初 1 日 06:00 之后首次打开：自动展示上一个自然月的回顾一次
  void bootstrap
    .init()
    .then(async () => {
      if (bootstrap.projection.onboardingRequired) return
      const month = await app.claimAutoReviewMonth()
      if (month) void router.replace({ path: reviewPath(month), query: { auto: '1' } })
    })
    .then(prefetchViews)
    .catch(() => undefined)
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
        <div v-else class="app-loading__skeleton" aria-live="polite">
          <header class="app-loading__header">
            <p class="app-loading__eyebrow">今日</p>
            <h1 class="app-loading__title">{{ APP_TITLE }}</h1>
            <p class="app-loading__hint">正在把今天的习惯和糯米一起抱出来…</p>
          </header>
          <div class="app-loading__hero shimmer" />
          <div class="app-loading__rows">
            <span v-for="row in 3" :key="row" class="app-loading__row shimmer" />
          </div>
          <p class="app-loading__note">数据只在本机读取，通常一秒内就好。</p>
        </div>
      </div>
      <RouterView v-else />
    </main>
    <TabBar v-if="bootstrap.ready" />
    <AppFeedback />
  </div>
</template>

<style scoped>
.app-loading {
  padding: max(18px, env(safe-area-inset-top)) 16px 24px;
}

.app-loading__skeleton {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.app-loading__eyebrow {
  margin: 0;
  color: #696b6f;
  font-size: 12px;
  letter-spacing: 0.6px;
}

.app-loading__title {
  margin: 4px 0 0;
  color: #1f2329;
  font-size: 24px;
  font-weight: 700;
}

.app-loading__hint {
  margin: 6px 0 0;
  color: #646566;
  font-size: 12px;
  line-height: 1.7;
}

.app-loading__hero {
  height: 96px;
  border-radius: 18px;
}

.app-loading__rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.app-loading__row {
  height: 56px;
  border-radius: 14px;
}

.app-loading__note {
  margin: 4px 0 0;
  color: #696b6f;
  font-size: 11px;
  text-align: center;
}

.shimmer {
  background: linear-gradient(100deg, #f2f3f5 30%, #fafafa 50%, #f2f3f5 70%);
  background-size: 200% 100%;
  animation: app-loading-shimmer 1.4s ease-in-out infinite;
}

@keyframes app-loading-shimmer {
  0% {
    background-position: 160% 0;
  }
  100% {
    background-position: -60% 0;
  }
}

@media (prefers-reduced-motion: reduce) {
  .shimmer {
    animation: none;
  }
}
</style>
