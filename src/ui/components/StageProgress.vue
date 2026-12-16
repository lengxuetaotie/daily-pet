<script setup lang="ts">
import { computed } from 'vue'

import { ECONOMY } from '@/domain/economy'
import type { StageProgress } from '@/domain/projection'

const props = defineProps<{
  totalDays: number
  intimacy: number
  reachedStageCount: number
  stageIndex: number
  progress: StageProgress
}>()

const nodes = computed(() =>
  ECONOMY.stageDays.map((days, index) => {
    const requiredIntimacy = ECONOMY.stageIntimacy[index] ?? 0
    return {
      index,
      days,
      intimacy: requiredIntimacy,
      unlocked: index < props.reachedStageCount,
      current: props.progress.nextStageIndex === index,
    }
  }),
)

function percent(current: number, target: number): number {
  if (target <= 0) return 100
  return Math.min(100, Math.round((current / target) * 100))
}

const daysPercent = computed(() =>
  props.progress.days ? percent(props.progress.days.current, props.progress.days.target) : 100,
)
const intimacyPercent = computed(() =>
  props.progress.intimacy
    ? percent(props.progress.intimacy.current, props.progress.intimacy.target)
    : 100,
)
</script>

<template>
  <div class="stage-progress">
    <div class="stage-progress__nodes">
      <div
        v-for="node in nodes"
        :key="node.index"
        class="stage-progress__node"
        :class="{
          'stage-progress__node--unlocked': node.unlocked,
          'stage-progress__node--current': node.current,
        }"
      >
        <span class="stage-progress__dot">
          <van-icon v-if="node.unlocked" name="success" size="11" />
          <template v-else>{{ node.index + 1 }}</template>
        </span>
        <span class="stage-progress__days">{{ node.days }} 天</span>
        <span class="stage-progress__intimacy">{{ node.intimacy }}</span>
      </div>
    </div>

    <template v-if="progress.nextStageIndex !== null && progress.days && progress.intimacy">
      <div class="stage-progress__bar-row">
        <div class="stage-progress__bar-head">
          <span>累计打卡天数</span>
          <span>{{ progress.days.current }} / {{ progress.days.target }} 天</span>
        </div>
        <div class="stage-progress__track">
          <div class="stage-progress__fill" :style="{ width: `${daysPercent}%` }" />
        </div>
        <p class="stage-progress__remaining">还差 {{ progress.days.remaining }} 天</p>
      </div>

      <div class="stage-progress__bar-row">
        <div class="stage-progress__bar-head">
          <span>亲密度</span>
          <span>{{ progress.intimacy.current }} / {{ progress.intimacy.target }}</span>
        </div>
        <div class="stage-progress__track stage-progress__track--warm">
          <div class="stage-progress__fill" :style="{ width: `${intimacyPercent}%` }" />
        </div>
        <p class="stage-progress__remaining">还差 {{ progress.intimacy.remaining }} 亲密度</p>
      </div>
    </template>

    <p v-else class="stage-progress__done">
      已解锁全部 {{ ECONOMY.stageDays.length }} 个阶段（{{ stageIndex + 1 }} /
      {{ ECONOMY.stageDays.length }}）。
    </p>

    <p class="stage-progress__note">
      双门槛同时达标才能升阶；当前亲密度 {{ intimacy }}，累计 {{ totalDays }} 天。
    </p>
  </div>
</template>

<style scoped>
.stage-progress__nodes {
  display: flex;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 18px;
}

.stage-progress__node {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  color: #696B6F;
}

.stage-progress__dot {
  display: flex;
  width: 26px;
  height: 26px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #f2f3f5;
  color: #696B6F;
  font-size: 11px;
  font-weight: 600;
}

.stage-progress__days {
  font-size: 12px;
  font-weight: 600;
}

.stage-progress__intimacy {
  font-size: 10px;
}

.stage-progress__node--unlocked {
  color: #056C37;
}

.stage-progress__node--unlocked .stage-progress__dot {
  background: rgba(7, 193, 96, 0.16);
  color: #056C37;
}

.stage-progress__node--current .stage-progress__dot {
  background: #056c37;
  box-shadow: 0 0 0 4px rgba(7, 193, 96, 0.16);
  color: #fff;
}

.stage-progress__node--current .stage-progress__days {
  color: #056C37;
}

.stage-progress__bar-row + .stage-progress__bar-row {
  margin-top: 12px;
}

.stage-progress__bar-head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 6px;
  color: #646566;
  font-size: 12px;
}

.stage-progress__track {
  height: 8px;
  border-radius: 999px;
  background: #f2f3f5;
  overflow: hidden;
}

.stage-progress__fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #6fd6a1, #07c160);
  transition: width 0.4s ease;
}

.stage-progress__track--warm .stage-progress__fill {
  background: linear-gradient(90deg, #ffc39f, #ff976a);
}

.stage-progress__remaining {
  margin: 6px 0 0;
  color: #696B6F;
  font-size: 11px;
}

.stage-progress__done {
  margin: 0 0 8px;
  color: #056C37;
  font-size: 13px;
  font-weight: 600;
}

.stage-progress__note {
  margin: 12px 0 0;
  color: #696B6F;
  font-size: 11px;
  line-height: 1.6;
}
</style>
