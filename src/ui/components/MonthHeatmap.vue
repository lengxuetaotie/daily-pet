<script setup lang="ts">
import { computed } from 'vue'

import { formatMonthLabel } from '@/domain/calendar'
import type { MonthHeatmap as MonthHeatmapData } from '@/domain/stats'

const props = defineProps<{
  heatmap: MonthHeatmapData
  today: string
  canGoNext?: boolean
  /** 可补签的漏卡日期 */
  makeupDates?: string[]
}>()

const emit = defineEmits<{ prev: []; next: []; select: [string] }>()

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

const makeupSet = computed(() => new Set(props.makeupDates ?? []))

function dayNumber(date: string): string {
  return String(Number(date.slice(8)))
}

function openMakeup(date: string) {
  if (makeupSet.value.has(date)) emit('select', date)
}
</script>

<template>
  <div class="month-heatmap">
    <div class="month-heatmap__head">
      <button class="month-heatmap__nav" type="button" aria-label="上个月" @click="emit('prev')">
        <van-icon name="arrow-left" size="14" />
      </button>
      <span class="month-heatmap__label">{{ formatMonthLabel(props.heatmap.monthKey) }}</span>
      <button
        class="month-heatmap__nav"
        type="button"
        aria-label="下个月"
        :disabled="canGoNext === false"
        @click="emit('next')"
      >
        <van-icon name="arrow" size="14" />
      </button>
    </div>

    <div class="month-heatmap__weekdays">
      <span v-for="weekday in WEEKDAYS" :key="weekday">{{ weekday }}</span>
    </div>

    <div class="month-heatmap__grid">
      <template v-for="(week, weekIndex) in heatmap.weeks" :key="weekIndex">
        <span
          v-for="cell in week"
          :key="cell.date"
          class="month-heatmap__cell"
          :class="[
            `month-heatmap__cell--level-${cell.level}`,
            {
              'month-heatmap__cell--out': !cell.inMonth,
              'month-heatmap__cell--today': cell.date === today,
              'month-heatmap__cell--makeup': makeupSet.has(cell.date),
            },
          ]"
          :title="`${cell.date}${cell.checked ? ` · ${cell.points} 分` : ''}${
            makeupSet.has(cell.date) ? ' · 可补签' : ''
          }`"
          :role="makeupSet.has(cell.date) ? 'button' : undefined"
          :tabindex="makeupSet.has(cell.date) ? 0 : undefined"
          @click="openMakeup(cell.date)"
          @keydown.enter="openMakeup(cell.date)"
        >
          {{ dayNumber(cell.date) }}
          <i v-if="makeupSet.has(cell.date)" class="month-heatmap__dot" />
        </span>
      </template>
    </div>

    <div class="month-heatmap__foot">
      <span>本月打卡 {{ heatmap.checkinDays }} 天 · {{ heatmap.points }} 分</span>
      <span class="month-heatmap__legend">
        少
        <i class="month-heatmap__swatch month-heatmap__swatch--level-1" />
        <i class="month-heatmap__swatch month-heatmap__swatch--level-2" />
        <i class="month-heatmap__swatch month-heatmap__swatch--level-3" />
        <i class="month-heatmap__swatch month-heatmap__swatch--level-4" />
        多
      </span>
    </div>
  </div>
</template>

<style scoped>
.month-heatmap__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.month-heatmap__label {
  font-size: 14px;
  font-weight: 600;
}

.month-heatmap__nav {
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

.month-heatmap__nav:disabled {
  opacity: 0.4;
}

.month-heatmap__weekdays,
.month-heatmap__grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 4px;
}

.month-heatmap__weekdays {
  margin-bottom: 6px;
  color: #969799;
  font-size: 10px;
  text-align: center;
}

.month-heatmap__cell {
  display: flex;
  aspect-ratio: 1 / 1;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  background: #f7f8fa;
  color: #969799;
  font-size: 10px;
}

.month-heatmap__cell--out {
  opacity: 0.35;
}

.month-heatmap__cell--level-1 {
  background: rgba(7, 193, 96, 0.16);
  color: #07a854;
}

.month-heatmap__cell--level-2 {
  background: rgba(7, 193, 96, 0.34);
  color: #056c37;
}

.month-heatmap__cell--level-3 {
  background: rgba(7, 193, 96, 0.58);
  color: #fff;
}

.month-heatmap__cell--level-4 {
  background: #07a854;
  color: #fff;
}

.month-heatmap__cell--today {
  box-shadow: 0 0 0 2px rgba(255, 151, 106, 0.85);
}

.month-heatmap__cell--makeup {
  position: relative;
  box-shadow: inset 0 0 0 1px rgba(238, 162, 54, 0.65);
  cursor: pointer;
}

.month-heatmap__dot {
  position: absolute;
  right: 3px;
  bottom: 3px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: #eea236;
}

.month-heatmap__cell--makeup:focus-visible {
  outline: 2px solid #eea236;
  outline-offset: 1px;
}

.month-heatmap__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 12px;
  color: #969799;
  font-size: 11px;
}

.month-heatmap__legend {
  display: flex;
  align-items: center;
  gap: 3px;
}

.month-heatmap__swatch {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 3px;
}

.month-heatmap__swatch--level-1 {
  background: rgba(7, 193, 96, 0.16);
}

.month-heatmap__swatch--level-2 {
  background: rgba(7, 193, 96, 0.34);
}

.month-heatmap__swatch--level-3 {
  background: rgba(7, 193, 96, 0.58);
}

.month-heatmap__swatch--level-4 {
  background: #07a854;
}
</style>
