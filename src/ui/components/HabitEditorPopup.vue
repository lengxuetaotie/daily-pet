<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import {
  DEFAULT_HABIT_TARGET,
  HABIT_TARGET_RANGE,
  isValidHabitName,
  isValidHabitTarget,
  resolveHabitTarget,
  resolveHabitType,
} from '@/domain/habits'
import type { Habit, HabitType } from '@/domain/types'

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
  type: HabitType
  target: number
}

const TYPE_OPTIONS: { value: HabitType; label: string; hint: string }[] = [
  { value: 'daily', label: '每日一次', hint: '打一次卡就算当天完成' },
  { value: 'count', label: '每日计数', hint: '完成 N 次才算当天完成' },
  { value: 'weekly', label: '每周目标', hint: '一周完成 N 次，达标后本周不再计入待办' },
]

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
const type = ref<HabitType>('daily')
const target = ref<number>(DEFAULT_HABIT_TARGET.daily)

const targetRange = computed(() => HABIT_TARGET_RANGE[type.value])
const typeHint = computed(
  () => TYPE_OPTIONS.find((option) => option.value === type.value)?.hint ?? '',
)

watch(
  () => [props.show, props.habit] as const,
  () => {
    if (!props.show) return
    name.value = props.habit?.name ?? ''
    icon.value = props.habit?.icon ?? DEFAULT_HABIT_ICON
    color.value = props.habit?.color ?? DEFAULT_HABIT_COLOR
    type.value = props.habit ? resolveHabitType(props.habit) : 'daily'
    target.value = props.habit ? resolveHabitTarget(props.habit) : DEFAULT_HABIT_TARGET.daily
  },
  { immediate: true },
)

function setType(next: HabitType) {
  if (next === type.value) return
  type.value = next
  target.value = DEFAULT_HABIT_TARGET[next]
}

function close() {
  emit('update:show', false)
}

function submit() {
  if (!isValidHabitName(name.value)) return
  if (!isValidHabitTarget(type.value, target.value)) return
  emit('submit', {
    name: name.value,
    icon: icon.value,
    color: color.value,
    type: type.value,
    target: type.value === 'daily' ? 1 : target.value,
  })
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
        <p class="habit-editor__section-title">类型</p>
        <div class="habit-editor__types">
          <button
            v-for="option in TYPE_OPTIONS"
            :key="option.value"
            class="habit-editor__type"
            :class="{ 'habit-editor__type--active': type === option.value }"
            type="button"
            @click="setType(option.value)"
          >
            {{ option.label }}
          </button>
        </div>
        <p class="habit-editor__hint">{{ typeHint }}</p>
        <div v-if="type !== 'daily'" class="habit-editor__target">
          <span class="habit-editor__target-label">
            {{ type === 'count' ? '每天目标' : '每周目标' }}
          </span>
          <van-stepper
            v-model="target"
            :min="targetRange.min"
            :max="targetRange.max"
            integer
            button-size="26"
            input-width="36"
          />
          <span class="habit-editor__target-unit">次</span>
        </div>
      </div>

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
        <van-button
          block
          round
          type="primary"
          :disabled="!isValidHabitName(name) || !isValidHabitTarget(type, target)"
          @click="submit"
        >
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

.habit-editor__types {
  display: flex;
  gap: 8px;
}

.habit-editor__type {
  flex: 1;
  padding: 9px 4px;
  border: 1px solid #ebedf0;
  border-radius: 12px;
  background: #fff;
  color: #646566;
  font: inherit;
  font-size: 13px;
}

.habit-editor__type--active {
  border-color: #07c160;
  background: rgba(7, 193, 96, 0.08);
  color: #07a854;
  font-weight: 600;
}

.habit-editor__hint {
  margin: 8px 0 0;
  color: #969799;
  font-size: 12px;
  line-height: 1.6;
}

.habit-editor__target {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 12px;
}

.habit-editor__target-label {
  color: #323233;
  font-size: 13px;
}

.habit-editor__target-unit {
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
