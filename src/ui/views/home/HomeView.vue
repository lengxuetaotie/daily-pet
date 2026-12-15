<script setup lang="ts">
import { ECONOMY } from '@/domain/economy'
import { now, todayKey } from '@/platform'

const today = todayKey()
const weekday = new Intl.DateTimeFormat('zh-CN', { weekday: 'long' }).format(now())
</script>

<template>
  <section class="page">
    <header class="page__header">
      <p class="page__eyebrow">{{ today }} · {{ weekday }}</p>
      <h1 class="page__title">今日</h1>
      <p class="page__subtitle">M0 占位页，打卡主流程将在 M1 接入。</p>
    </header>

    <div class="placeholder-card">
      <div class="placeholder-card__title">今日打卡</div>
      <p class="placeholder-card__text">
        基础 {{ ECONOMY.checkinBase }} 分 · 全勤 {{ ECONOMY.allHabitsBonus }} 分 · 连续 7 天以上
        {{ ECONOMY.streak7Bonus }} 分，单日上限 {{ ECONOMY.checkinDailyCap }} 分
      </p>
      <van-button type="primary" block disabled>打卡（待接入）</van-button>
    </div>

    <van-cell-group inset title="即将上线">
      <van-cell title="每日打卡结算" label="每天只结算一次，跨天自动重置" />
      <van-cell title="连续打卡与全勤" label="连续天数、全勤加成与每日上限" />
    </van-cell-group>
  </section>
</template>
