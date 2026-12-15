<script setup lang="ts">
import { onMounted } from 'vue'

import TabBar from '@/components/TabBar.vue'
import { useAppStore } from '@/stores/app'

const appStore = useAppStore()

onMounted(() => {
  appStore.markReady()
})
</script>

<template>
  <div class="app-shell">
    <main class="app-shell__content">
      <RouterView />
    </main>
    <TabBar />
  </div>
</template>
