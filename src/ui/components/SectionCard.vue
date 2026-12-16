<script setup lang="ts">
withDefaults(defineProps<{ title?: string; subtitle?: string; padded?: boolean }>(), {
  title: '',
  subtitle: '',
  padded: true,
})
</script>

<template>
  <section class="section-card" :class="{ 'section-card--padded': padded }">
    <header v-if="title || subtitle || $slots.extra" class="section-card__header">
      <div class="section-card__heading">
        <h2 v-if="title" class="section-card__title">{{ title }}</h2>
        <p v-if="subtitle" class="section-card__subtitle">{{ subtitle }}</p>
      </div>
      <slot name="extra" />
    </header>
    <slot />
  </section>
</template>

<style scoped>
.section-card {
  margin: 0 16px 14px;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 6px 20px rgba(100, 101, 102, 0.06);
  overflow: hidden;
}

.section-card--padded {
  padding: 18px 16px;
}

.section-card__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.section-card__title {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
  line-height: 1.4;
}

.section-card__subtitle {
  margin: 4px 0 0;
  color: #696B6F;
  font-size: 12px;
  line-height: 1.5;
}
</style>
