<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { TAB_ITEMS } from '@/constants/tabs'

const route = useRoute()
const hidden = computed(() => route.meta.hideTabBar === true)
</script>

<template>
  <van-tabbar v-if="!hidden" route fixed safe-area-inset-bottom placeholder>
    <van-tabbar-item
      v-for="tab in TAB_ITEMS"
      :key="String(tab.name)"
      :to="tab.path"
      :icon="tab.icon"
    >
      {{ tab.title }}
    </van-tabbar-item>
  </van-tabbar>
</template>
