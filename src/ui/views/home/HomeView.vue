<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import type { Habit } from '@/domain/types'
import { defaultHabitProgress } from '@/domain/habitProgress'
import { monthKeyOf } from '@/domain/calendar'
import { FOODS } from '@/config/commerce'
import { MAKEUP_CONFIG } from '@/config/makeup'
import { useAppStore } from '@/stores/useAppStore'
import HabitEditorPopup, { type HabitDraft } from '@/ui/components/HabitEditorPopup.vue'
import HabitListItem from '@/ui/components/HabitListItem.vue'
import MakeupPopup from '@/ui/components/MakeupPopup.vue'
import PetAvatar from '@/ui/components/PetAvatar.vue'
import ScoreBreakdownList from '@/ui/components/ScoreBreakdownList.vue'
import SectionCard from '@/ui/components/SectionCard.vue'
import { useFeedback } from '@/ui/composables/useFeedback'
import { useTodayLabel } from '@/ui/composables/useToday'
import { MOOD_LABELS, STAGE_LABELS } from '@/constants/score'
import { ROUTE_PATHS } from '@/constants/tabs'

const app = useAppStore()
const router = useRouter()
const { label } = useTodayLabel()
const { show } = useFeedback()

const editorVisible = ref(false)
const editingHabit = ref<Habit | null>(null)

const projection = computed(() => app.projection)
const activeHabits = computed(() => app.activeHabits)
const requiredCount = computed(() => projection.value.todayRequiredHabitIds.length)
const completedCount = computed(() => {
  const required = new Set(projection.value.todayRequiredHabitIds)
  return projection.value.todayCompletedHabitIds.filter((id) => required.has(id)).length
})
const restedCount = computed(
  () =>
    activeHabits.value.filter((habit) => !projection.value.habitProgressById[habit.id]?.requiredToday)
      .length,
)
const progressLabel = computed(() =>
  requiredCount.value === 0 ? '今日无需打卡' : `${completedCount.value} / ${requiredCount.value}`,
)
const petName = computed(() => app.pet?.name ?? app.settings.petName)

function progressFor(habit: Habit) {
  return projection.value.habitProgressById[habit.id] ?? defaultHabitProgress(habit)
}
const stageText = computed(() => {
  if (projection.value.reachedStageCount === 0) return '成长中 · 阶段 1'
  return `${STAGE_LABELS[projection.value.stageIndex]} · 阶段 ${projection.value.stageIndex + 1}`
})

const CHECKIN_ERRORS: Record<string, string> = {
  not_today: '日期已变化，请重试',
  habit_not_found: '习惯不存在',
  habit_archived: '该习惯已归档',
  already_checked: '今天已经打过卡了',
  no_active_habits: '先创建一个习惯再打卡',
  weekly_goal_met: '本周目标已完成，本周不用再打卡',
}

const FEED_ERRORS: Record<string, string> = {
  daily_limit_reached: '今天已经喂满 3 次啦',
  out_of_stock: '这份食物没有库存了',
  unknown_food: '食物不存在，去商城看看',
}

const feeding = computed(() => app.feeding)
const stockChips = computed(() =>
  FOODS.map((food) => ({
    ...food,
    quantity: projection.value.inventoryQuantities[food.id] ?? 0,
  })).filter((food) => food.quantity > 0),
)
const feedTimes = computed(() => Math.min(feeding.value.remaining, feeding.value.inventoryTotal))
const feedButtonLabel = computed(() => {
  if (feedTimes.value > 1) return `原地喂满 ${feedTimes.value} 次`
  return feeding.value.nextFood ? `喂一份${feeding.value.nextFood.name}` : '喂一份'
})
const restockDismissedToday = computed(
  () => app.settings.restockPromptDismissedDate === app.today,
)

const makeupVisible = ref(false)
const missedDates = computed(() =>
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

function goShop() {
  void router.push(ROUTE_PATHS.shop)
}

async function dismissRestock() {
  await app.dismissRestockPrompt()
  show('今天不再提示补货', 'info')
}

async function handleFeed() {
  const times = feedTimes.value
  let fed = 0
  let gained = 0
  let foodName = ''

  for (let index = 0; index < times; index += 1) {
    const result = await app.feed()
    if (!result.ok) {
      if (fed === 0) show(FEED_ERRORS[result.reason] ?? '喂养失败，请重试', 'error')
      break
    }
    fed += 1
    gained += result.intimacy
    foodName = result.foodName
  }

  if (fed > 0) show(`喂养 ${fed} 次 · ${foodName} · 亲密度 +${gained}`)
}

function openCreate() {
  editingHabit.value = null
  editorVisible.value = true
}

async function handleSubmit(draft: HabitDraft) {
  const result = editingHabit.value
    ? await app.updateHabit(editingHabit.value.id, draft)
    : await app.addHabit(draft)

  if (!result.ok) {
    show(
      result.reason === 'invalid_name'
        ? '习惯名称需为 1-12 个字'
        : result.reason === 'invalid_target'
          ? '目标次数不在允许范围内'
          : '最多只能创建 3 个习惯',
      'error',
    )
    return
  }

  editorVisible.value = false
  show(editingHabit.value ? '已更新习惯' : '已添加习惯，去打卡吧')
  editingHabit.value = null
}

async function handleCheck(habitId: string) {
  const result = await app.checkin(habitId)
  if (!result.ok) {
    show(CHECKIN_ERRORS[result.reason] ?? '打卡失败，请重试', 'error')
    return
  }

  const { delta, completedHabits, activeHabits: activeCount, breakdown, habitProgress } =
    result.settlement

  // 计数型未达标：只推进次数，不发分
  if (!habitProgress.completedToday) {
    show(`已记 ${habitProgress.current} / ${habitProgress.target} 次，继续就好`, 'info')
    return
  }

  const goalNote =
    habitProgress.type === 'count'
      ? `今天 ${habitProgress.current} / ${habitProgress.target} 次 · `
      : habitProgress.type === 'weekly'
        ? `本周 ${habitProgress.weekCurrent} / ${habitProgress.weekTarget} 次 · `
        : ''

  if (delta > 0 && completedHabits >= activeCount) {
    show(`${goalNote}+${delta} 分 · 今日全勤，共 ${breakdown.total} 分`)
  } else if (delta > 0) {
    show(`${goalNote}+${delta} 分 · 今日已得 ${breakdown.total} 分`)
  } else {
    show(`${goalNote}今日积分已结算 ${breakdown.total} 分`)
  }
}
</script>

<template>
  <section class="page">
    <header class="page__header">
      <p class="page__eyebrow">{{ label }}</p>
      <h1 class="page__title">今日</h1>
      <p class="page__subtitle">完成今天的习惯，团子会更有精神。</p>
    </header>

    <button class="hero-card" type="button" @click="router.push(ROUTE_PATHS.pet)">
      <PetAvatar
        :mood="projection.mood"
        :stage-index="projection.stageIndex"
        :decoration="projection.equippedDecoration"
        size="sm"
      />
      <span class="hero-card__main">
        <span class="hero-card__name">{{ petName }}</span>
        <span class="hero-card__meta">{{ MOOD_LABELS[projection.mood] }} · {{ stageText }}</span>
        <span class="hero-card__points">
          可用积分 {{ projection.balance }} · 亲密度 {{ projection.intimacy }}
        </span>
      </span>
      <van-icon name="arrow" class="hero-card__arrow" />
    </button>

    <SectionCard
      v-if="missedDates.length > 0"
      title="漏卡补救"
      :subtitle="`最近有 ${missedDates.length} 天没有打卡记录`"
    >
      <div class="makeup-banner">
        <div class="makeup-banner__main">
          <span class="makeup-banner__text">
            补签只增加累计天数，不计入连续，也不改变亲密度。
          </span>
          <span class="makeup-banner__meta">
            补签卡 {{ projection.makeupCards }} 张 · 本月还可补
            {{ app.makeupLeftThisMonth }} 天
          </span>
        </div>
        <van-button size="small" type="warning" round @click="makeupVisible = true">
          去补签
        </van-button>
      </div>
    </SectionCard>

    <SectionCard title="今日打卡" subtitle="每天结算一次，单日上限 35 分">
      <template #extra>
        <span class="progress-chip">{{ progressLabel }}</span>
      </template>

      <template v-if="activeHabits.length > 0">
        <HabitListItem
          v-for="habit in activeHabits"
          :key="habit.id"
          :habit="habit"
          :progress="progressFor(habit)"
          :checked="projection.todayCompletedHabitIds.includes(habit.id)"
          @check="handleCheck"
        />

        <p v-if="restedCount > 0" class="habit-rested-hint">
          有 {{ restedCount }} 个周目标习惯本周已达标，本周内不再计入待办。
        </p>

        <div class="habit-actions">
          <van-button
            v-if="app.canCreateHabit"
            size="small"
            plain
            round
            icon="plus"
            @click="openCreate"
          >
            添加习惯
          </van-button>
          <span v-else class="habit-actions__hint">已达 3 个习惯上限，可在「我的」中归档</span>
        </div>
      </template>

      <div v-else class="habit-empty">
        <van-empty description="还没有习惯，先创建 1 个开始打卡" image-size="70" />
        <van-button type="primary" round icon="plus" @click="openCreate">创建第一个习惯</van-button>
      </div>
    </SectionCard>

    <SectionCard title="今日得分明细" subtitle="每一分的来源都可以解释">
      <ScoreBreakdownList
        :breakdown="projection.todayBreakdown"
        :earned-today="projection.todayPoints"
      />
    </SectionCard>

    <SectionCard
      title="喂养"
      :subtitle="`每日 ${feeding.dailyLimit} 次，今天已喂 ${feeding.fedCountToday} 次`"
    >
      <template #extra>
        <span class="progress-chip">{{ feeding.inventoryTotal }} 份存粮</span>
      </template>

      <div v-if="stockChips.length > 0" class="feed-stock">
        <span v-for="food in stockChips" :key="food.id" class="feed-stock__chip">
          <van-icon :name="food.icon" />
          {{ food.name }} ×{{ food.quantity }}
        </span>
      </div>

      <p v-if="feeding.remaining === 0" class="feed-hint">今天已经喂饱啦，明天再来。</p>

      <template v-else-if="feeding.inventoryTotal > 0">
        <van-button type="primary" round block @click="handleFeed">
          {{ feedButtonLabel }}
        </van-button>
        <p class="feed-hint">库存有粮时直接在今日页喂完，不用进商城。</p>
      </template>

      <div v-else-if="app.shouldPromptRestock" class="feed-prompt">
        <p class="feed-prompt__text">库存吃完了，顺手补个货？</p>
        <div class="feed-prompt__actions">
          <van-button size="small" plain round @click="dismissRestock">今天不用</van-button>
          <van-button size="small" type="primary" round @click="goShop">去补货</van-button>
        </div>
      </div>

      <p v-else-if="restockDismissedToday" class="feed-hint">
        今天就先不补货了，明天再提醒你。
      </p>
      <p v-else class="feed-hint">库存为 0，去商城补货后就能继续喂。</p>

      <button type="button" class="feed-link" @click="goShop">
        进入商城 <van-icon name="arrow" />
      </button>
    </SectionCard>

    <HabitEditorPopup v-model:show="editorVisible" :habit="editingHabit" @submit="handleSubmit" />

    <MakeupPopup
      v-model:show="makeupVisible"
      :dates="missedDates"
      :cards="projection.makeupCards"
      :balance="projection.balance"
      :used-by-month="projection.makeupUsedByMonth"
      @submit="handleMakeup"
    />
  </section>
</template>

<style scoped>
.hero-card {
  display: flex;
  width: calc(100% - 32px);
  align-items: center;
  gap: 14px;
  margin: 0 16px 14px;
  padding: 16px;
  border: none;
  border-radius: 18px;
  background: linear-gradient(135deg, #ffffff, #f0fbf5);
  box-shadow: 0 6px 20px rgba(100, 101, 102, 0.07);
  color: inherit;
  font: inherit;
  text-align: left;
}

.hero-card__main {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4px;
}

.hero-card__name {
  font-size: 17px;
  font-weight: 700;
}

.hero-card__meta {
  color: #646566;
  font-size: 12px;
}

.hero-card__points {
  color: #969799;
  font-size: 11px;
}

.hero-card__arrow {
  color: #c8c9cc;
}

.progress-chip {
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(7, 193, 96, 0.12);
  color: #07a854;
  font-size: 12px;
  font-weight: 600;
}

.habit-actions {
  display: flex;
  justify-content: center;
  margin-top: 14px;
}

.habit-rested-hint {
  margin: 12px 0 0;
  color: #969799;
  font-size: 11px;
  line-height: 1.6;
}

.habit-actions__hint {
  color: #969799;
  font-size: 11px;
}

.habit-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding-bottom: 8px;
}

.habit-empty :deep(.van-empty) {
  padding: 12px 0;
}

.feed-stock {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.feed-stock__chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border-radius: 999px;
  background: #f2f9f4;
  color: #3f7d5a;
  font-size: 12px;
}

.feed-hint {
  margin: 10px 0 0;
  color: #969799;
  font-size: 12px;
  line-height: 1.6;
}

.feed-prompt {
  padding: 12px;
  border-radius: 14px;
  background: #fff8ec;
}

.feed-prompt__text {
  margin: 0 0 10px;
  color: #8a5a14;
  font-size: 13px;
}

.feed-prompt__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.feed-link {
  display: block;
  margin: 12px auto 0;
  padding: 4px 8px;
  border: none;
  background: none;
  color: #969799;
  font: inherit;
  font-size: 12px;
}

.makeup-banner {
  display: flex;
  align-items: center;
  gap: 12px;
}

.makeup-banner__main {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4px;
}

.makeup-banner__text {
  color: #646566;
  font-size: 12px;
  line-height: 1.6;
}

.makeup-banner__meta {
  color: #969799;
  font-size: 11px;
}
</style>
