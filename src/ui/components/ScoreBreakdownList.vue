<script setup lang="ts">
import { computed } from 'vue'

import type { AllHabitsStatus } from '@/domain/allHabits'
import { ECONOMY, type ScoreBreakdown } from '@/domain/economy'
import {
  SCORE_ITEM_HINTS,
  SCORE_ITEM_LABELS,
  describeAllHabits,
  describeWeeklyHabits,
} from '@/constants/score'

const props = defineProps<{
  breakdown: ScoreBreakdown
  earnedToday?: number
  /** 今日全勤状态：有值时在明细里解释缺口与周目标口径 */
  allHabits?: AllHabitsStatus
}>()

const allHabitsReason = computed(() =>
  props.allHabits ? describeAllHabits(props.allHabits) : '',
)
const weeklyReason = computed(() =>
  props.allHabits ? describeWeeklyHabits(props.allHabits) : '',
)
</script>

<template>
  <div class="score-breakdown">
    <ul class="score-breakdown__list">
      <li
        v-for="item in breakdown.items"
        :key="item.key"
        class="score-breakdown__row"
        :class="{ 'score-breakdown__row--off': !item.applied }"
      >
        <span class="score-breakdown__mark">
          <van-icon :name="item.applied ? 'checked' : 'minus'" size="14" />
        </span>
        <span class="score-breakdown__text">
          <span class="score-breakdown__label">{{ SCORE_ITEM_LABELS[item.key] }}</span>
          <span class="score-breakdown__hint">{{ SCORE_ITEM_HINTS[item.key] }}</span>
        </span>
        <span class="score-breakdown__points">
          {{ item.applied ? `+${item.points}` : `${item.points}` }}
        </span>
      </li>
    </ul>

    <div v-if="allHabits" class="score-breakdown__explain">
      <p class="score-breakdown__reason">{{ allHabitsReason }}</p>
      <p v-if="weeklyReason" class="score-breakdown__weekly">{{ weeklyReason }}</p>
    </div>

    <div class="score-breakdown__footer">
      <span class="score-breakdown__total">
        今日结算 <strong>{{ breakdown.total }}</strong> 分
      </span>
      <span class="score-breakdown__earned">
        已获得 {{ earnedToday ?? 0 }} / {{ breakdown.total }}
      </span>
    </div>
    <p class="score-breakdown__cap">
      每日结算一次，单日上限 {{ ECONOMY.checkinDailyCap }} 分；后续打卡只补齐差额。
    </p>
  </div>
</template>

<style scoped>
.score-breakdown__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.score-breakdown__row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 0;
}

.score-breakdown__row + .score-breakdown__row {
  border-top: 1px dashed #ebedf0;
}

.score-breakdown__mark {
  display: flex;
  width: 22px;
  height: 22px;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(7, 193, 96, 0.12);
  color: #07c160;
}

.score-breakdown__row--off .score-breakdown__mark {
  background: #f2f3f5;
  color: #696B6F;
}

.score-breakdown__row--off .score-breakdown__label {
  color: #696B6F;
}

.score-breakdown__text {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 2px;
}

.score-breakdown__label {
  font-size: 14px;
}

.score-breakdown__hint {
  color: #696B6F;
  font-size: 11px;
}

.score-breakdown__points {
  color: #056C37;
  font-size: 15px;
  font-weight: 700;
}

.score-breakdown__row--off .score-breakdown__points {
  color: #696B6F;
}

.score-breakdown__explain {
  margin-top: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  background: #f7f8fa;
}

.score-breakdown__reason {
  margin: 0;
  color: #646566;
  font-size: 12px;
  line-height: 1.5;
}

.score-breakdown__weekly {
  margin: 4px 0 0;
  color: #696B6F;
  font-size: 11px;
  line-height: 1.5;
}

.score-breakdown__footer {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-top: 8px;
  padding-top: 12px;
  border-top: 1px solid #ebedf0;
}

.score-breakdown__total {
  color: #323233;
  font-size: 13px;
}

.score-breakdown__total strong {
  margin: 0 2px;
  color: #056C37;
  font-size: 20px;
}

.score-breakdown__earned {
  color: #696B6F;
  font-size: 11px;
}

.score-breakdown__cap {
  margin: 8px 0 0;
  color: #696B6F;
  font-size: 11px;
  line-height: 1.6;
}
</style>
