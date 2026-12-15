<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string
    description: string
    badge?: string
    icon?: string
  }>(),
  { badge: '待上线', icon: 'gift-o' },
)
</script>

<template>
  <div class="feature-teaser">
    <span class="feature-teaser__icon">
      <van-icon :name="icon" size="20" />
    </span>
    <div class="feature-teaser__main">
      <div class="feature-teaser__title-row">
        <span class="feature-teaser__title">{{ title }}</span>
        <span class="feature-teaser__badge">{{ badge }}</span>
      </div>
      <p class="feature-teaser__description">{{ description }}</p>
    </div>
  </div>
</template>

<style scoped>
.feature-teaser {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px;
  border: 1px dashed #dcdee0;
  border-radius: 14px;
  background: #fafbfc;
}

.feature-teaser + .feature-teaser {
  margin-top: 10px;
}

.feature-teaser__icon {
  display: flex;
  width: 36px;
  height: 36px;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  background: #fff;
  color: #ff976a;
  box-shadow: 0 2px 8px rgba(100, 101, 102, 0.08);
}

.feature-teaser__main {
  min-width: 0;
  flex: 1;
}

.feature-teaser__title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.feature-teaser__title {
  font-size: 14px;
  font-weight: 600;
}

.feature-teaser__badge {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(255, 151, 106, 0.16);
  color: #f2662f;
  font-size: 10px;
}

.feature-teaser__description {
  margin: 4px 0 0;
  color: #969799;
  font-size: 11px;
  line-height: 1.6;
}
</style>
