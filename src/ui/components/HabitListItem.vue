<script setup lang="ts">
import type { Habit } from '@/domain/types'

const props = defineProps<{
  habit: Habit
  checked: boolean
  pending?: boolean
}>()

const emit = defineEmits<{ check: [habitId: string] }>()

function onCheck() {
  if (props.checked || props.pending) return
  emit('check', props.habit.id)
}
</script>

<template>
  <button
    class="habit-item"
    :class="{ 'habit-item--checked': checked }"
    type="button"
    :disabled="checked || pending"
    @click="onCheck"
  >
    <span
      class="habit-item__icon"
      :style="{ backgroundColor: `${habit.color}1f`, color: habit.color }"
    >
      <van-icon :name="habit.icon" size="18" />
    </span>
    <span class="habit-item__main">
      <span class="habit-item__name">{{ habit.name }}</span>
      <span class="habit-item__meta">{{ checked ? '今日已完成' : '点击完成打卡' }}</span>
    </span>
    <span class="habit-item__action">
      <van-icon v-if="checked" name="checked" size="20" class="habit-item__checked-icon" />
      <span v-else-if="pending" class="habit-item__pending">…</span>
      <span v-else class="habit-item__pill">打卡</span>
    </span>
  </button>
</template>

<style scoped>
.habit-item {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 1px solid transparent;
  border-radius: 14px;
  background: #f7f8fa;
  color: inherit;
  font: inherit;
  text-align: left;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    transform 0.12s ease;
}

.habit-item + .habit-item {
  margin-top: 10px;
}

.habit-item:active:not(:disabled) {
  transform: scale(0.985);
}

.habit-item--checked {
  border-color: rgba(7, 193, 96, 0.24);
  background: rgba(7, 193, 96, 0.08);
}

.habit-item__icon {
  display: flex;
  width: 38px;
  height: 38px;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
}

.habit-item__main {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 3px;
}

.habit-item__name {
  overflow: hidden;
  color: #323233;
  font-size: 15px;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.habit-item__meta {
  color: #969799;
  font-size: 11px;
}

.habit-item__action {
  flex: none;
}

.habit-item__pill {
  display: inline-flex;
  align-items: center;
  padding: 6px 14px;
  border-radius: 999px;
  background: #07c160;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
}

.habit-item__checked-icon {
  color: #07c160;
}

.habit-item__pending {
  color: #969799;
  font-size: 18px;
}
</style>
