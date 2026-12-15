<script setup lang="ts">
import { onMounted } from 'vue'

import { useBootstrapStore } from '@/stores/useBootstrap'
import AppFeedback from '@/ui/components/AppFeedback.vue'
import TabBar from '@/ui/layout/TabBar.vue'
import { useDayWatcher } from '@/ui/composables/useToday'

const bootstrap = useBootstrapStore()

onMounted(() => {
  void bootstrap.init()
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
