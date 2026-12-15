<script setup lang="ts">
import { TAB_ITEMS } from '@/constants/tabs'
</script>

<template>
  <van-tabbar route fixed safe-area-inset-bottom placeholder>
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
