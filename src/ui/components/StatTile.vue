<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string
    value: string | number
    unit?: string
    tone?: 'primary' | 'warm' | 'plain'
  }>(),
  { unit: '', tone: 'plain' },
)
</script>

<template>
  <div class="stat-tile" :class="`stat-tile--${tone}`">
    <span class="stat-tile__value">
      {{ value }}<small v-if="unit" class="stat-tile__unit">{{ unit }}</small>
    </span>
    <span class="stat-tile__label">{{ label }}</span>
  </div>
</template>

<style scoped>
.stat-tile {
  display: flex;
  flex: 1;
  min-width: 0;
  flex-direction: column;
  gap: 4px;
  padding: 12px 10px;
  border-radius: 12px;
  background: #f7f8fa;
  text-align: center;
}

.stat-tile__value {
  color: #323233;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.2;
}

.stat-tile__unit {
  margin-left: 2px;
  font-size: 11px;
  font-weight: 500;
}

.stat-tile__label {
  color: #969799;
  font-size: 11px;
  white-space: nowrap;
}

.stat-tile--primary {
  background: rgba(7, 193, 96, 0.1);
}

.stat-tile--primary .stat-tile__value {
  color: #07a854;
}

.stat-tile--warm {
  background: rgba(255, 151, 106, 0.14);
}

.stat-tile--warm .stat-tile__value {
  color: #f2662f;
}
</style>
