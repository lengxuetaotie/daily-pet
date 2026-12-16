<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import { MAKEUP_CONFIG } from '@/config/makeup'
import { REVIEW_COPY } from '@/constants/copy'
import { reviewPath } from '@/constants/tabs'
import { formatMonthLabel, monthKeyOf, toLocalDateKey } from '@/domain/calendar'
import { useAppStore } from '@/stores/useAppStore'
import MakeupPopup from '@/ui/components/MakeupPopup.vue'
import MonthHeatmap from '@/ui/components/MonthHeatmap.vue'
import SectionCard from '@/ui/components/SectionCard.vue'
import StatTile from '@/ui/components/StatTile.vue'
import { useFeedback } from '@/ui/composables/useFeedback'

const app = useAppStore()
const router = useRouter()
const { show } = useFeedback()
const projection = computed(() => app.projection)

const latestReviewMonth = computed(() => app.reviewMonths[0] ?? null)
const latestReview = computed(() =>
  latestReviewMonth.value ? app.getMonthlyReview(latestReviewMonth.value) : null,
)
const latestReviewHint = computed(() => {
  const review = latestReview.value
  if (!review) return ''
  if (review.kind === 'light') return `${REVIEW_COPY.lightTitle} · ${REVIEW_COPY.lightBody}`
  return `${review.checkinDays} 天打卡 · 最长连续 ${review.longestStreak} 天 · 喂了 ${review.feedCount} 顿`
})

function openReview(month: string) {
  void router.push(reviewPath(month))
}

const monthKey = ref(monthKeyOf(app.today))
const heatmap = computed(() => app.getMonthHeatmap(monthKey.value))
const canGoNext = computed(() => monthKey.value < monthKeyOf(app.today))

const makeupVisible = ref(false)
const makeupDate = ref('')
const makeupDates = computed(() =>
  app.makeupCandidates.filter(
    (date) =>
      (projection.value.makeupUsedByMonth[monthKeyOf(date)] ?? 0) < MAKEUP_CONFIG.monthlyLimit,
  ),
)

const MAKEUP_ERRORS: Record<string, string> = {
  not_past: '只能补签过去的日期',
  too_old: `最多补签 ${MAKEUP_CONFIG.maxBackfillDays} 天内的日期`,
  already_checked: '这一天已有记录',
  monthly_limit_reached: `该月最多补签 ${MAKEUP_CONFIG.monthlyLimit} 天`,
  no_cards: '补签卡不足，可用积分补签',
  insufficient_points: '积分不够，先去打卡',
  no_habit: '先创建一个习惯再补签',
}

function shiftMonth(offset: number) {
  const [yearPart, monthPart] = monthKey.value.split('-')
  const date = new Date(Number(yearPart), Number(monthPart) - 1 + offset, 1)
  monthKey.value = monthKeyOf(toLocalDateKey(date))
}

function openMakeup(date: string) {
  makeupDate.value = date
  makeupVisible.value = true
}

async function handleMakeup(date: string, payment: 'card' | 'points') {
  const result = await app.makeup(date, payment)
  if (!result.ok) {
    show(MAKEUP_ERRORS[result.reason] ?? '补签失败，请重试', 'error')
    return
  }
  makeupVisible.value = false
  show(
    payment === 'card'
      ? `已用补签卡补回 ${date}，累计天数 +1`
      : `已花 ${result.settlement.cost} 积分补回 ${date}`,
  )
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

    <SectionCard :title="REVIEW_COPY.title" :subtitle="REVIEW_COPY.entryHint">
      <button
        v-if="latestReviewMonth"
        class="review-entry"
        type="button"
        @click="openReview(latestReviewMonth)"
      >
        <span class="review-entry__month">{{ formatMonthLabel(latestReviewMonth) }}</span>
        <span class="review-entry__hint">{{ latestReviewHint }}</span>
        <van-icon name="arrow" />
      </button>
      <p v-else class="note">{{ REVIEW_COPY.noData }}</p>

      <div v-if="app.reviewMonths.length > 1" class="review-months">
        <button
          v-for="month in app.reviewMonths"
          :key="month"
          class="review-months__item"
          :class="{ 'is-active': month === latestReviewMonth }"
          type="button"
          @click="openReview(month)"
        >
          {{ formatMonthLabel(month) }}
        </button>
      </div>
    </SectionCard>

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

    <SectionCard title="月历热力" subtitle="颜色越深分越高，橙点日期可点击补签">
      <MonthHeatmap
        :heatmap="heatmap"
        :today="app.today"
        :can-go-next="canGoNext"
        :makeup-dates="makeupDates"
        @prev="shiftMonth(-1)"
        @next="shiftMonth(1)"
        @select="openMakeup"
      />
    </SectionCard>

    <SectionCard title="说明" :padded="true">
      <p class="note">
        连续天数只统计真实当天打卡，补签只增加累计天数；漏卡不会扣减亲密度，不影响已解锁阶段。每月最多补签
        {{ MAKEUP_CONFIG.monthlyLimit }} 天，补签卡优先，也可用
        {{ MAKEUP_CONFIG.pointsCost }} 积分补签。
      </p>
    </SectionCard>

    <MakeupPopup
      v-model:show="makeupVisible"
      :dates="makeupDate ? [makeupDate] : makeupDates"
      :cards="projection.makeupCards"
      :balance="projection.balance"
      :used-by-month="projection.makeupUsedByMonth"
      @submit="handleMakeup"
    />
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
  color: #696B6F;
  font-size: 12px;
  line-height: 1.7;
}

.review-entry {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border: none;
  border-radius: 14px;
  background: #f2f9f4;
  text-align: left;
}

.review-entry__month {
  flex: none;
  color: #1f2329;
  font-size: 15px;
  font-weight: 600;
}

.review-entry__hint {
  flex: 1;
  overflow: hidden;
  color: #3f7d5a;
  font-size: 12px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-months {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.review-months__item {
  padding: 5px 10px;
  border: none;
  border-radius: 999px;
  background: #f2f3f5;
  color: #646566;
  font-size: 11px;
}

.review-months__item.is-active {
  background: #e8f7ee;
  color: #056C37;
}
</style>
