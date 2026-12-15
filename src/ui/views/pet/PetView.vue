<script setup lang="ts">
import { ECONOMY } from '@/domain/economy'

const stages = ECONOMY.stageDays.map((days, index) => ({
  stage: index + 1,
  days,
  intimacy: ECONOMY.stageIntimacy[index] ?? 0,
}))
</script>

<template>
  <section class="page">
    <header class="page__header">
      <p class="page__eyebrow">Pet Growth</p>
      <h1 class="page__title">养成</h1>
      <p class="page__subtitle">M0 占位页，形象与互动表现将在 M1 接入。</p>
    </header>

    <van-cell-group inset title="养成阶段（天数 + 亲密度双门槛）">
      <van-cell
        v-for="stage in stages"
        :key="stage.stage"
        :title="`第 ${stage.stage} 阶段`"
        :value="`累计 ${stage.days} 天 / ${stage.intimacy} 点`"
        label="两项同时达标才进入该阶段"
      />
    </van-cell-group>
  </section>
</template>
