<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { MAKEUP_CONFIG } from '@/config/makeup'
import { formatMonthLabel, monthKeyOf } from '@/domain/calendar'

const props = defineProps<{
  show: boolean
  /** 可补签日期，最近在前 */
  dates: string[]
  cards: number
  balance: number
  usedByMonth: Record<string, number>
}>()

const emit = defineEmits<{
  'update:show': [boolean]
  submit: [string, 'card' | 'points']
}>()

const selected = ref<string>('')

watch(
  () => props.show,
  (visible) => {
    if (visible) selected.value = props.dates[0] ?? ''
  },
  { immediate: true },
)

const usedInMonth = computed(
  () => (selected.value ? (props.usedByMonth[monthKeyOf(selected.value)] ?? 0) : 0),
)
const monthLeft = computed(() =>
  Math.max(0, MAKEUP_CONFIG.monthlyLimit - usedInMonth.value),
)
const canUseCard = computed(() => monthLeft.value > 0 && props.cards > 0)
const canUsePoints = computed(
  () => monthLeft.value > 0 && props.balance >= MAKEUP_CONFIG.pointsCost,
)

function close() {
  emit('update:show', false)
}

function submit(payment: 'card' | 'points') {
  if (!selected.value) return
  emit('submit', selected.value, payment)
}
</script>

<template>
  <van-popup
    :show="show"
    position="bottom"
    round
    closeable
    @update:show="emit('update:show', $event)"
  >
    <div class="makeup-popup">
      <header class="makeup-popup__header">
        <h2 class="makeup-popup__title">补签</h2>
        <p class="makeup-popup__subtitle">
          只增加累计打卡天数，不计入连续天数，也不改变亲密度与阶段口径。
        </p>
      </header>

      <div class="makeup-popup__dates">
        <button
          v-for="date in dates"
          :key="date"
          type="button"
          class="makeup-popup__date"
          :class="{ 'makeup-popup__date--active': date === selected }"
          @click="selected = date"
        >
          {{ date.slice(5) }}
        </button>
      </div>

      <div class="makeup-popup__meta">
        <span>{{ formatMonthLabel(monthKeyOf(selected)) }} 已补 {{ usedInMonth }}/{{ MAKEUP_CONFIG.monthlyLimit }} 天</span>
        <span>补签卡剩余 {{ cards }} 张</span>
      </div>

      <p v-if="monthLeft === 0" class="makeup-popup__hint makeup-popup__hint--warn">
        该月补签额度已用完，下个月再来吧。
      </p>
      <p v-else class="makeup-popup__hint">
        补签卡优先；用完后可按 {{ MAKEUP_CONFIG.pointsCost }} 积分补签，当前可用积分 {{ balance }}。
      </p>

      <div class="makeup-popup__actions">
        <van-button plain round :disabled="!canUseCard" @click="submit('card')">
          用补签卡（剩 {{ cards }}）
        </van-button>
        <van-button type="primary" round :disabled="!canUsePoints" @click="submit('points')">
          {{ MAKEUP_CONFIG.pointsCost }} 积分补签
        </van-button>
      </div>

      <button type="button" class="makeup-popup__cancel" @click="close">再想想</button>
    </div>
  </van-popup>
</template>

<style scoped>
.makeup-popup {
  padding: 20px 20px calc(16px + env(safe-area-inset-bottom));
}

.makeup-popup__header {
  padding-right: 24px;
}

.makeup-popup__title {
  margin: 0;
  font-size: 18px;
  font-weight: 700;
}

.makeup-popup__subtitle {
  margin: 6px 0 0;
  color: #969799;
  font-size: 12px;
  line-height: 1.6;
}

.makeup-popup__dates {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 14px 0 10px;
}

.makeup-popup__date {
  padding: 6px 12px;
  border: 1px solid #ebedf0;
  border-radius: 999px;
  background: #fff;
  color: #646566;
  font: inherit;
  font-size: 13px;
}

.makeup-popup__date--active {
  border-color: #eea236;
  background: #fff8ec;
  color: #8a5a14;
  font-weight: 600;
}

.makeup-popup__meta {
  display: flex;
  justify-content: space-between;
  color: #969799;
  font-size: 12px;
}

.makeup-popup__hint {
  margin: 8px 0 0;
  color: #646566;
  font-size: 12px;
  line-height: 1.6;
}

.makeup-popup__hint--warn {
  color: #ee0a24;
}

.makeup-popup__actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 16px;
}

.makeup-popup__cancel {
  display: block;
  margin: 12px auto 0;
  padding: 4px 8px;
  border: none;
  background: none;
  color: #969799;
  font: inherit;
  font-size: 12px;
}
</style>
