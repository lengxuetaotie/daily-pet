<script setup lang="ts">
import { computed } from 'vue'

import type { HabitDayProgress } from '@/domain/habitProgress'
import type { Habit } from '@/domain/types'

const props = defineProps<{
  habit: Habit
  progress: HabitDayProgress
  checked: boolean
  pending?: boolean
}>()

const emit = defineEmits<{ check: [habitId: string] }>()

const isCount = computed(() => props.progress.type === 'count')
const isWeekly = computed(() => props.progress.type === 'weekly')

/** 计数看今天、周目标看本周，进度条只做展示 */
const percent = computed(() => {
  const { type, current, target, weekCurrent, weekTarget } = props.progress
  if (type === 'count') return Math.min(100, Math.round((current / target) * 100))
  if (type === 'weekly') {
    const total = weekTarget ?? target
    return total <= 0 ? 0 : Math.min(100, Math.round(((weekCurrent ?? 0) / total) * 100))
  }
  return props.checked ? 100 : 0
})

const meta = computed(() => {
  const progress = props.progress
  if (progress.type === 'count') {
    return progress.completedToday
      ? `今天 ${progress.target} / ${progress.target} 次 · 已完成`
      : `今天 ${progress.current} / ${progress.target} 次`
  }
  if (progress.type === 'weekly') {
    const base = `本周 ${progress.weekCurrent ?? 0} / ${progress.weekTarget ?? progress.target} 次`
    if (progress.completedToday) return `${base} · 今天已完成`
    if (!progress.requiredToday) return `${base} · 本周目标已完成`
    return base
  }
  return props.checked ? '今日已完成' : '点击完成打卡'
})

const actionLabel = computed(() => {
  if (!isCount.value) return '打卡'
  // 目标被调低后当前次数可能已接近目标，最后一次提示「完成」更直观
  return props.progress.current + 1 >= props.progress.target ? '完成' : '+1'
})
const doneForNow = computed(() => props.checked || !props.progress.requiredToday)

function onCheck() {
  if (doneForNow.value || props.pending) return
  emit('check', props.habit.id)
}
</script>

<template>
  <button
    class="habit-item"
    :class="{ 'habit-item--checked': checked, 'habit-item--rested': !progress.requiredToday }"
    type="button"
    :disabled="doneForNow || pending"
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
      <span class="habit-item__meta">{{ meta }}</span>
      <span v-if="isCount || isWeekly" class="habit-item__bar">
        <span class="habit-item__bar-fill" :style="{ width: `${percent}%` }" />
      </span>
    </span>
    <span class="habit-item__action">
      <van-icon v-if="checked" name="checked" size="20" class="habit-item__checked-icon" />
      <van-icon
        v-else-if="!progress.requiredToday"
        name="passed"
        size="20"
        class="habit-item__rested-icon"
      />
      <span v-else-if="pending" class="habit-item__pending">…</span>
      <span v-else class="habit-item__pill">{{ actionLabel }}</span>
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

.habit-item--rested {
  background: #fbfcfd;
}

.habit-item__bar {
  display: block;
  width: 100%;
  height: 4px;
  margin-top: 2px;
  overflow: hidden;
  border-radius: 999px;
  background: #ebedf0;
}

.habit-item__bar-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: #07c160;
  transition: width 0.2s ease;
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
  color: #696B6F;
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
  animation: habit-check-pop 0.42s cubic-bezier(0.22, 0.61, 0.36, 1) both;
}

@keyframes habit-check-pop {
  0% {
    opacity: 0;
    transform: scale(0.4) rotate(-12deg);
  }
  55% {
    opacity: 1;
    transform: scale(1.18) rotate(4deg);
  }
  100% {
    opacity: 1;
    transform: scale(1) rotate(0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .habit-item__checked-icon {
    animation: none;
  }
}

.habit-item__rested-icon {
  color: #696B6F;
}

.habit-item__pending {
  color: #696B6F;
  font-size: 18px;
}
</style>
