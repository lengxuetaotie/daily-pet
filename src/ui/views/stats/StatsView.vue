<script setup lang="ts">
import { computed, ref } from 'vue'

import { monthKeyOf, toLocalDateKey } from '@/domain/calendar'
import { useAppStore } from '@/stores/useAppStore'
import MonthHeatmap from '@/ui/components/MonthHeatmap.vue'
import SectionCard from '@/ui/components/SectionCard.vue'
import StatTile from '@/ui/components/StatTile.vue'

const app = useAppStore()
const projection = computed(() => app.projection)

const monthKey = ref(monthKeyOf(app.today))
const heatmap = computed(() => app.getMonthHeatmap(monthKey.value))
const canGoNext = computed(() => monthKey.value < monthKeyOf(app.today))

function shiftMonth(offset: number) {
  const [yearPart, monthPart] = monthKey.value.split('-')
  const date = new Date(Number(yearPart), Number(monthPart) - 1 + offset, 1)
  monthKey.value = monthKeyOf(toLocalDateKey(date))
}
</script>

<template>
  <section class="page">
    <header class="page__header">
      <p class="page__eyebrow">数据</p>
      <h1 class="page__title">坚持记录</h1>
      <p class="page__subtitle">全部来自本机事件日志，按日结算、可回看。</p>
    </header>

    <div class="stat-grid">
      <StatTile label="累计打卡" :value="projection.totalCheckinDays" unit="天" tone="primary" />
      <StatTile label="当前连续" :value="projection.currentStreak" unit="天" />
      <StatTile label="最长连续" :value="projection.longestStreak" unit="天" />
      <StatTile label="本月打卡" :value="heatmap.checkinDays" unit="天" tone="warm" />
    </div>

    <SectionCard title="基础统计">
      <ul class="stat-list">
        <li>
          <span>累计打卡次数</span>
          <strong>{{ projection.totalCheckinEvents }} 次</strong>
        </li>
        <li>
          <span>累计亲密度</span>
          <strong>{{ projection.intimacy }}</strong>
        </li>
        <li>
          <span>可用积分</span>
          <strong>{{ projection.balance }}</strong>
        </li>
        <li>
          <span>星星</span>
          <strong>{{ projection.stars }}</strong>
        </li>
        <li>
          <span>最后打卡</span>
          <strong>{{ projection.lastCheckinDate ?? '暂无' }}</strong>
        </li>
      </ul>
    </SectionCard>

    <SectionCard title="月历热力" subtitle="颜色越深，当日结算积分越高">
      <MonthHeatmap
        :heatmap="heatmap"
        :today="app.today"
        :can-go-next="canGoNext"
        @prev="shiftMonth(-1)"
        @next="shiftMonth(1)"
      />
    </SectionCard>

    <SectionCard title="说明" :padded="true">
      <p class="note">
        连续天数只统计真实当天打卡，补签（后续版本）只增加累计天数；漏卡不会扣减亲密度，不影响已解锁阶段。
      </p>
    </SectionCard>
  </section>
</template>

<style scoped>
.stat-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
  margin: 0 16px 14px;
}

.stat-list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.stat-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
  color: #646566;
  font-size: 13px;
}

.stat-list li + li {
  border-top: 1px dashed #ebedf0;
}

.stat-list strong {
  color: #323233;
  font-size: 14px;
}

.note {
  margin: 0;
  color: #969799;
  font-size: 12px;
  line-height: 1.7;
}
</style>
