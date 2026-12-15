<script setup lang="ts">
import { HABIT_GROWTH_STAGES, INTIMACY_THRESHOLDS } from '@/domain'

const stages = HABIT_GROWTH_STAGES
const thresholds = INTIMACY_THRESHOLDS
</script>

<template>
  <section class="page">
    <header class="page__header">
      <p class="page__eyebrow">Habit Growth</p>
      <h1 class="page__title">养成</h1>
      <p class="page__subtitle">M0 占位页，形象与互动表现将在后续里程碑接入。</p>
    </header>

    <van-cell-group inset title="养成阶段">
      <van-cell
        v-for="stage in stages"
        :key="stage.stage"
        :title="`第 ${stage.stage} 阶段`"
        :value="`累计 ${stage.requiredDays} 天`"
        label="阶段目标"
      />
    </van-cell-group>

    <van-cell-group inset title="亲密度门槛">
      <van-cell
        v-for="(threshold, index) in thresholds"
        :key="threshold"
        :title="`等级 ${index + 1} → ${index + 2}`"
        :value="`${threshold} 点`"
      />
    </van-cell-group>
  </section>
</template>
