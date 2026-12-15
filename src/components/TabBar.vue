<script setup lang="ts">
const tabs = [
  { name: 'today', path: '/today', title: '今日', icon: 'home-o' },
  { name: 'habit', path: '/habit', title: '养成', icon: 'flower-o' },
  { name: 'stats', path: '/stats', title: '数据', icon: 'bar-chart-o' },
  { name: 'profile', path: '/profile', title: '我的', icon: 'user-o' },
]
</script>

<template>
  <van-tabbar route fixed safe-area-inset-bottom placeholder>
    <van-tabbar-item v-for="tab in tabs" :key="tab.name" :to="tab.path" :icon="tab.icon">
      {{ tab.title }}
    </van-tabbar-item>
  </van-tabbar>
</template>
