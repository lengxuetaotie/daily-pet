<script setup lang="ts">
import { ref, watch } from 'vue'

import { isValidHabitName } from '@/domain/habits'
import type { Habit } from '@/domain/types'

import {
  DEFAULT_HABIT_COLOR,
  DEFAULT_HABIT_ICON,
  HABIT_COLORS,
  HABIT_ICONS,
} from '@/constants/habits'

export interface HabitDraft {
  name: string
  icon: string
  color: string
}

const props = defineProps<{
  show: boolean
  habit: Habit | null
}>()

const emit = defineEmits<{
  'update:show': [value: boolean]
  submit: [draft: HabitDraft]
}>()

const name = ref('')
const icon = ref<string>(DEFAULT_HABIT_ICON)
const color = ref<string>(DEFAULT_HABIT_COLOR)

watch(
  () => [props.show, props.habit] as const,
  () => {
    if (!props.show) return
    name.value = props.habit?.name ?? ''
    icon.value = props.habit?.icon ?? DEFAULT_HABIT_ICON
    color.value = props.habit?.color ?? DEFAULT_HABIT_COLOR
  },
  { immediate: true },
)

function close() {
  emit('update:show', false)
}

function submit() {
  if (!isValidHabitName(name.value)) return
  emit('submit', { name: name.value, icon: icon.value, color: color.value })
}
</script>

<template>
  <van-popup
    :show="show"
    class="habit-editor"
    position="bottom"
    round
    safe-area-inset-bottom
    @update:show="emit('update:show', $event)"
  >
    <div class="habit-editor__body">
      <header class="habit-editor__header">
        <h2 class="habit-editor__title">{{ habit ? '编辑习惯' : '新建习惯' }}</h2>
        <button class="habit-editor__close" type="button" aria-label="关闭" @click="close">
          <van-icon name="cross" size="16" />
        </button>
      </header>

      <van-field
        v-model="name"
        class="habit-editor__field"
        label="名称"
        placeholder="例如：早睡、喝水、读书"
        maxlength="12"
        show-word-limit
        clearable
      />

      <div class="habit-editor__section">
        <p class="habit-editor__section-title">图标</p>
        <div class="habit-editor__icons">
          <button
            v-for="item in HABIT_ICONS"
            :key="item"
            class="habit-editor__icon"
            :class="{ 'habit-editor__icon--active': icon === item }"
            :style="icon === item ? { color, borderColor: color } : undefined"
            type="button"
            :aria-label="`选择图标 ${item}`"
            @click="icon = item"
          >
            <van-icon :name="item" size="20" />
          </button>
        </div>
      </div>

      <div class="habit-editor__section">
        <p class="habit-editor__section-title">颜色</p>
        <div class="habit-editor__colors">
          <button
            v-for="item in HABIT_COLORS"
            :key="item"
            class="habit-editor__color"
            :class="{ 'habit-editor__color--active': color === item }"
            :style="{ backgroundColor: item }"
            type="button"
            :aria-label="`选择颜色 ${item}`"
            @click="color = item"
          />
        </div>
      </div>

      <div class="habit-editor__actions">
        <van-button block plain round @click="close">取消</van-button>
        <van-button block round type="primary" :disabled="!isValidHabitName(name)" @click="submit">
          保存
        </van-button>
      </div>
    </div>
  </van-popup>
</template>

<style scoped>
.habit-editor__body {
  padding: 20px 20px calc(16px + env(safe-area-inset-bottom));
}

.habit-editor__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.habit-editor__title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
}

.habit-editor__close {
  display: flex;
  width: 30px;
  height: 30px;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: #f2f3f5;
  color: #646566;
}

.habit-editor__field {
  padding-right: 0;
  padding-left: 0;
}

.habit-editor__section {
  margin-top: 18px;
}

.habit-editor__section-title {
  margin: 0 0 10px;
  color: #646566;
  font-size: 13px;
}

.habit-editor__icons {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.habit-editor__icon {
  display: flex;
  width: 42px;
  height: 42px;
  align-items: center;
  justify-content: center;
  border: 1px solid #ebedf0;
  border-radius: 12px;
  background: #fff;
  color: #646566;
}

.habit-editor__icon--active {
  background: #f7f8fa;
}

.habit-editor__colors {
  display: flex;
  gap: 12px;
}

.habit-editor__color {
  width: 30px;
  height: 30px;
  border: 2px solid transparent;
  border-radius: 50%;
}

.habit-editor__color--active {
  box-shadow: 0 0 0 3px rgba(50, 50, 51, 0.12);
  border-color: #fff;
}

.habit-editor__actions {
  display: flex;
  gap: 12px;
  margin-top: 26px;
}
</style>
