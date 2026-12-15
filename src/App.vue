<script setup lang="ts">
import { onMounted } from 'vue'

import { useBootstrapStore } from '@/stores/useBootstrap'
import TabBar from '@/ui/layout/TabBar.vue'

const bootstrapStore = useBootstrapStore()

onMounted(() => {
  bootstrapStore.markReady()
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
