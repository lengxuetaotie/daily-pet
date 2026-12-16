<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'

import type { Habit } from '@/domain/types'
import { HABIT_TEMPLATES, type HabitTemplate } from '@/config/onboarding'
import { decorationHasEntrance } from '@/config/achievements'
import { defaultHabitProgress } from '@/domain/habitProgress'
import { diffDays, monthKeyOf } from '@/domain/calendar'
import { FOODS } from '@/config/commerce'
import { MAKEUP_CONFIG } from '@/config/makeup'
import {
  BACKUP_COPY,
  CHECKIN_ERROR_COPY,
  CHECKIN_ERROR_UNKNOWN,
  EMOTION_COPY,
  FEEDBACK_COPY,
  HABIT_ERROR_COPY,
  HABIT_FEEDBACK_COPY,
  HOME_COPY,
  MAKEUP_SUCCESS_COPY,
  describeBackupReminder,
  makeupErrorCopy,
} from '@/constants/copy'
import { useAppStore } from '@/stores/useAppStore'
import HabitEditorPopup, { type HabitDraft } from '@/ui/components/HabitEditorPopup.vue'
import HabitListItem from '@/ui/components/HabitListItem.vue'
import MakeupPopup from '@/ui/components/MakeupPopup.vue'
import PetAvatar from '@/ui/components/PetAvatar.vue'
import ScoreBreakdownList from '@/ui/components/ScoreBreakdownList.vue'
import SectionCard from '@/ui/components/SectionCard.vue'
import FeedFlyFx from '@/ui/components/effects/FeedFlyFx.vue'
import ScorePopFx from '@/ui/components/effects/ScorePopFx.vue'
import StageUpFx from '@/ui/components/effects/StageUpFx.vue'
import { useFeedback } from '@/ui/composables/useFeedback'
import { useReducedMotion } from '@/ui/composables/useReducedMotion'
import { useTodayLabel } from '@/ui/composables/useToday'
import {
  buildFeedFx,
  buildScoreFx,
  type FeedFxParticle,
  type ScoreFxLine,
} from '@/ui/effects/feedback'
import { haptic } from '@/platform'
import type { ScoreBreakdownItem } from '@/domain/economy'
import { MOOD_LABELS, SCORE_ITEM_LABELS, STAGE_LABELS } from '@/constants/score'
import { ROUTE_PATHS } from '@/constants/tabs'

const app = useAppStore()
const router = useRouter()
const { label } = useTodayLabel()
const { show } = useFeedback()

const editorVisible = ref(false)
const editingHabit = ref<Habit | null>(null)
const bulkRunning = ref(false)
const quickBusy = ref(false)
const quickTemplates = HABIT_TEMPLATES

const projection = computed(() => app.projection)
const hasEntrance = computed(() => decorationHasEntrance(projection.value.equippedDecoration))
const activeHabits = computed(() => app.activeHabits)
const requiredCount = computed(() => projection.value.todayRequiredHabitIds.length)
const completedCount = computed(() => {
  const required = new Set(projection.value.todayRequiredHabitIds)
  return projection.value.todayCompletedHabitIds.filter((id) => required.has(id)).length
})
const restedCount = computed(
  () =>
    activeHabits.value.filter(
      (habit) => !projection.value.habitProgressById[habit.id]?.requiredToday,
    ).length,
)
const pendingCheckinCount = computed(() => Math.max(0, requiredCount.value - completedCount.value))
const progressLabel = computed(() =>
  requiredCount.value === 0 ? HOME_COPY.noTodo : `${completedCount.value} / ${requiredCount.value}`,
)
const petName = computed(() => app.petName)
const subtitle = computed(() => HOME_COPY.subtitle(petName.value))

const reducedMotion = useReducedMotion()
const scoreFxLines = ref<ScoreFxLine[]>([])
const scoreFxNonce = ref(0)
const feedParticles = ref<FeedFxParticle[]>([])
const feedFxNonce = ref(0)
const feedIcon = ref('smile-o')
const petEffect = ref<'none' | 'chew' | 'satisfied'>('none')
const stageFxVisible = ref(false)
const stageFxLabel = ref('')

const intimacyPercent = computed(() => {
  const progress = projection.value.stageProgress.intimacy
  if (!progress || progress.target <= 0) return 100
  return Math.max(0, Math.min(100, Math.round((progress.current / progress.target) * 100)))
})

const effectTimers: number[] = []
function schedule(fn: () => void, ms: number) {
  effectTimers.push(window.setTimeout(fn, ms))
}
onBeforeUnmount(() => {
  effectTimers.forEach((id) => window.clearTimeout(id))
  effectTimers.length = 0
})

/** 得分飘字：基础分 → 全勤 → 连续加成，逐行递进 */
function playScoreFx(items: readonly ScoreBreakdownItem[], delta: number) {
  if (reducedMotion.value) return
  const lines = buildScoreFx({
    items: items.map((item) => ({
      key: item.key,
      label: SCORE_ITEM_LABELS[item.key],
      points: item.points,
      applied: item.applied,
    })),
    delta,
    reduced: false,
  })
  if (lines.length === 0) return
  scoreFxLines.value = lines
  scoreFxNonce.value += 1
  schedule(() => {
    scoreFxLines.value = []
  }, 1500)
}

/** 喂食动效：食物飞入 → 咀嚼 → 满足，全程不阻塞下一次点击 */
function playFeedFx(fed: number, icon: string) {
  if (reducedMotion.value || fed <= 0) return
  feedIcon.value = icon
  feedParticles.value = buildFeedFx({ fed, reduced: false })
  feedFxNonce.value += 1
  petEffect.value = 'chew'
  schedule(() => {
    petEffect.value = 'satisfied'
  }, 480)
  schedule(() => {
    petEffect.value = 'none'
  }, 1500)
  schedule(() => {
    feedParticles.value = []
  }, 1000)
}

/** 进阶仪式：全屏光效只播一次，不接管指针事件 */
function playStageUp() {
  if (reducedMotion.value) return
  stageFxLabel.value = STAGE_LABELS[projection.value.stageIndex] ?? STAGE_LABELS[0]
  stageFxVisible.value = true
  schedule(() => {
    stageFxVisible.value = false
  }, 1900)
}

function progressFor(habit: Habit) {
  return projection.value.habitProgressById[habit.id] ?? defaultHabitProgress(habit)
}
const stageText = computed(() => {
  if (projection.value.reachedStageCount === 0) return '成长中 · 阶段 1'
  return `${STAGE_LABELS[projection.value.stageIndex]} · 阶段 ${projection.value.stageIndex + 1}`
})

const FEED_ERRORS: Record<string, string> = {
  daily_limit_reached: FEEDBACK_COPY.feedLimitReached,
  out_of_stock: FEEDBACK_COPY.feedNoStock,
  unknown_food: FEEDBACK_COPY.feedUnknownFood,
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
  if (feedTimes.value > 1) return FEEDBACK_COPY.feedButtonFull(feedTimes.value)
  return feeding.value.nextFood
    ? FEEDBACK_COPY.feedButtonOne(feeding.value.nextFood.name)
    : FEEDBACK_COPY.feedButtonGeneric
})
const restockDismissedToday = computed(() => app.settings.restockPromptDismissedDate === app.today)

/** 备份提醒：没到档位时完全不出现，到了也只是一条可关掉的轻提示 */
const backupReminder = computed(() =>
  app.backupStatus.showReminder ? describeBackupReminder(app.backupStatus) : '',
)

async function dismissBackup() {
  await app.dismissBackupPrompt()
  show(BACKUP_COPY.dismissed, 'info')
}

function goSettings() {
  void router.push(ROUTE_PATHS.settings)
}

const makeupVisible = ref(false)
const missedDates = computed(() =>
  app.makeupCandidates.filter(
    (date) =>
      (projection.value.makeupUsedByMonth[monthKeyOf(date)] ?? 0) < MAKEUP_CONFIG.monthlyLimit,
  ),
)

async function handleMakeup(date: string, payment: 'card' | 'points') {
  const result = await app.makeup(date, payment)
  if (!result.ok) {
    show(makeupErrorCopy(result.reason, MAKEUP_CONFIG), 'error')
    return
  }
  makeupVisible.value = false
  show(
    payment === 'card'
      ? MAKEUP_SUCCESS_COPY.card(result.settlement.date)
      : MAKEUP_SUCCESS_COPY.points(result.settlement.date, result.settlement.cost),
  )
}

function goShop() {
  void router.push(ROUTE_PATHS.shop)
}

async function dismissRestock() {
  await app.dismissRestockPrompt()
  show(FEEDBACK_COPY.restockDismissToast, 'info')
}

async function handleFeed() {
  const times = feedTimes.value
  const foodIcon = app.feeding.nextFood?.icon ?? 'smile-o'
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

  if (fed > 0) {
    void haptic(fed > 1 ? 'medium' : 'light')
    playFeedFx(fed, foodIcon)
    show(FEEDBACK_COPY.feed(fed, foodName, gained))
  }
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
        ? HABIT_ERROR_COPY.invalid_name
        : result.reason === 'invalid_target'
          ? HABIT_ERROR_COPY.invalid_target
          : HABIT_ERROR_COPY.limit_reached,
      'error',
    )
    return
  }

  editorVisible.value = false
  show(editingHabit.value ? HABIT_FEEDBACK_COPY.updated : HABIT_FEEDBACK_COPY.added)
  editingHabit.value = null
}

/** 一键收工：逐条复用原有结算路径，计数型补满次数，周目标已达标的不在待办里 */
async function handleCompleteAll() {
  if (bulkRunning.value) return
  bulkRunning.value = true
  try {
    const result = await app.completeAllToday()
    if (!result.ok) {
      show(result.reason === 'busy' ? FEEDBACK_COPY.bulkBusy : FEEDBACK_COPY.bulkNothing, 'info')
      return
    }

    const done = FEEDBACK_COPY.bulkDone(
      result.completedHabitIds.length,
      result.filledProgress.length,
      result.delta,
      result.total,
    )
    const weeklySkipped = result.skipped.filter((item) => item.reason === 'weekly_goal_met').length
    const otherSkipped = result.skipped.length - weeklySkipped
    const notes: string[] = []
    if (weeklySkipped > 0) notes.push(FEEDBACK_COPY.bulkSkipped(weeklySkipped))
    if (otherSkipped > 0) notes.push(FEEDBACK_COPY.bulkPartial(otherSkipped))
    const message = [done, ...notes].join(' ')

    playScoreFx(projection.value.todayBreakdown.items, result.delta)
    void haptic(result.stageUp || result.delta > 0 ? 'medium' : 'light')
    if (result.stageUp) playStageUp()
    show(result.stageUp ? `${EMOTION_COPY.evolution}${message}` : message)
  } finally {
    bulkRunning.value = false
  }
}

/** 空态快捷模板：点一下直接建好，少一步表单 */
async function quickAdd(template: HabitTemplate) {
  if (quickBusy.value) return
  quickBusy.value = true
  try {
    const result = await app.addHabit({
      name: template.name,
      icon: template.icon,
      color: template.color,
      type: template.type,
      target: template.target,
    })
    if (!result.ok) {
      show(
        result.reason === 'limit_reached'
          ? HABIT_ERROR_COPY.limit_reached
          : HABIT_ERROR_COPY.invalid_target,
        'error',
      )
      return
    }
    show(HABIT_FEEDBACK_COPY.added)
  } finally {
    quickBusy.value = false
  }
}

async function handleCheck(habitId: string) {
  const lastCheckin = projection.value.lastCheckinDate
  const gapBefore = lastCheckin ? diffDays(lastCheckin, app.today) : null
  const stageBefore = projection.value.reachedStageCount

  const result = await app.checkin(habitId)
  if (!result.ok) {
    show(CHECKIN_ERROR_COPY[result.reason] ?? CHECKIN_ERROR_UNKNOWN, 'error')
    return
  }

  const { delta, breakdown, allHabits, habitProgress } = result.settlement

  // 计数型未达标：只推进次数，不发分
  if (!habitProgress.completedToday) {
    void haptic('light')
    show(FEEDBACK_COPY.countProgress(habitProgress.current, habitProgress.target), 'info')
    return
  }

  const pointsNote =
    delta > 0
      ? ` +${delta} 分，今日共 ${breakdown.total} 分。`
      : ` 今日 ${breakdown.total} 分已结算。`

  const stageUp = projection.value.reachedStageCount > stageBefore
  playScoreFx(breakdown.items, delta)
  void haptic(stageUp || delta > 0 ? 'medium' : 'light')
  if (stageUp) playStageUp()

  // 情绪节点优先：进阶 / 回归切到温柔档，其余保持轻搞怪
  if (stageUp) {
    show(`${EMOTION_COPY.evolution}${pointsNote}`)
    return
  }
  if (gapBefore !== null && gapBefore >= 2) {
    show(`${EMOTION_COPY.comeback}${pointsNote}`)
    return
  }

  if (delta > 0 && allHabits.satisfied) {
    show(FEEDBACK_COPY.checkinAll(delta, breakdown.total))
  } else if (delta > 0) {
    show(FEEDBACK_COPY.checkinPoints(delta, breakdown.total))
  } else {
    show(FEEDBACK_COPY.checkinSettled(breakdown.total))
  }
}
</script>

<template>
  <section class="page">
    <header class="page__header">
      <p class="page__eyebrow">{{ label }}</p>
      <h1 class="page__title">{{ HOME_COPY.title }}</h1>
      <p class="page__subtitle">{{ subtitle }}</p>
    </header>

    <button class="hero-card" type="button" @click="router.push(ROUTE_PATHS.pet)">
      <PetAvatar
        :role="app.activeRole"
        :mood="projection.mood"
        :stage-index="projection.stageIndex"
        :decoration="projection.equippedDecoration"
        :entrance="hasEntrance"
        :effect="petEffect"
        size="sm"
      />
      <FeedFlyFx :nonce="feedFxNonce" :particles="feedParticles" :icon="feedIcon" />
      <ScorePopFx :nonce="scoreFxNonce" :lines="scoreFxLines" />
      <span class="hero-card__main">
        <span class="hero-card__name">{{ petName }}</span>
        <span class="hero-card__meta">{{ MOOD_LABELS[projection.mood] }} · {{ stageText }}</span>
        <span class="hero-card__points">
          {{ HOME_COPY.pointsChip(projection.balance, projection.intimacy) }}
        </span>
      </span>
      <van-icon name="arrow" class="hero-card__arrow" />
    </button>

    <SectionCard
      v-if="backupReminder"
      :title="BACKUP_COPY.sectionTitle"
      :subtitle="BACKUP_COPY.sectionSubtitle"
    >
      <p class="backup-tip">{{ backupReminder }}</p>
      <div class="backup-actions">
        <van-button size="small" plain round @click="dismissBackup">
          {{ BACKUP_COPY.dismiss }}
        </van-button>
        <van-button size="small" type="primary" round @click="goSettings">
          {{ BACKUP_COPY.exportAction }}
        </van-button>
      </div>
    </SectionCard>

    <SectionCard
      v-if="missedDates.length > 0"
      :title="HOME_COPY.makeupSectionTitle"
      :subtitle="HOME_COPY.makeupSectionHint(missedDates.length)"
    >
      <div class="makeup-banner">
        <div class="makeup-banner__main">
          <span class="makeup-banner__text">{{ HOME_COPY.makeupBanner }}</span>
          <span class="makeup-banner__meta">
            {{ HOME_COPY.makeupMeta(projection.makeupCards, app.makeupLeftThisMonth) }}
          </span>
        </div>
        <van-button size="small" type="warning" round @click="makeupVisible = true">
          {{ HOME_COPY.makeupAction }}
        </van-button>
      </div>
    </SectionCard>

    <SectionCard :title="HOME_COPY.checkinSectionTitle" :subtitle="HOME_COPY.checkinSectionHint">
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

        <van-button
          v-if="pendingCheckinCount > 0"
          class="bulk-button"
          type="primary"
          round
          block
          icon="passed"
          :loading="bulkRunning"
          @click="handleCompleteAll"
        >
          {{ bulkRunning ? HOME_COPY.bulkRunning : HOME_COPY.bulkAction(pendingCheckinCount) }}
        </van-button>

        <p v-if="restedCount > 0" class="habit-rested-hint">
          {{ HOME_COPY.restedHint(restedCount) }}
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
            {{ HOME_COPY.createHabit }}
          </van-button>
          <span v-else class="habit-actions__hint">{{ HABIT_ERROR_COPY.max_active_hint }}</span>
        </div>
      </template>

      <div v-else class="habit-empty">
        <p class="habit-empty__title">{{ HOME_COPY.emptyTitle }}</p>
        <p class="habit-empty__hint">{{ HOME_COPY.emptyHint }}</p>
        <p class="habit-empty__quick">{{ HOME_COPY.emptyQuickTitle }}</p>
        <div class="habit-empty__grid">
          <button
            v-for="template in quickTemplates"
            :key="template.id"
            class="habit-empty__chip"
            type="button"
            :disabled="quickBusy"
            @click="quickAdd(template)"
          >
            <van-icon :name="template.icon" size="16" />
            <span class="habit-empty__chip-name">{{ template.name }}</span>
            <span class="habit-empty__chip-hint">{{ template.hint }}</span>
          </button>
        </div>
        <van-button plain round icon="plus" @click="openCreate">
          {{ HOME_COPY.emptyCustom }}
        </van-button>
      </div>
    </SectionCard>

    <SectionCard :title="HOME_COPY.scoreSectionTitle" :subtitle="HOME_COPY.scoreSectionHint">
      <ScoreBreakdownList
        :breakdown="projection.todayBreakdown"
        :all-habits="projection.todayAllHabits"
        :earned-today="projection.todayPoints"
      />
    </SectionCard>

    <SectionCard
      :title="FEEDBACK_COPY.feedSectionTitle"
      :subtitle="FEEDBACK_COPY.feedSectionSubtitle(feeding.dailyLimit, feeding.fedCountToday)"
    >
      <template #extra>
        <span class="progress-chip">{{ feeding.inventoryTotal }} 份存粮</span>
      </template>

      <div class="feed-intimacy">
        <div class="feed-intimacy__head">
          <span>{{ FEEDBACK_COPY.intimacyLabel }}</span>
          <strong>{{ projection.intimacy }}</strong>
        </div>
        <div class="feed-intimacy__track">
          <span
            class="feed-intimacy__fill"
            :style="{ transform: `scaleX(${intimacyPercent / 100})` }"
          />
        </div>
      </div>

      <div v-if="stockChips.length > 0" class="feed-stock">
        <span v-for="food in stockChips" :key="food.id" class="feed-stock__chip">
          <van-icon :name="food.icon" />
          {{ food.name }} ×{{ food.quantity }}
        </span>
      </div>

      <p v-if="feeding.remaining === 0" class="feed-hint">{{ FEEDBACK_COPY.feedFull }}</p>

      <template v-else-if="feeding.inventoryTotal > 0">
        <van-button type="primary" round block @click="handleFeed">
          {{ feedButtonLabel }}
        </van-button>
        <p class="feed-hint">{{ FEEDBACK_COPY.feedingHint }}</p>
      </template>

      <div v-else-if="app.shouldPromptRestock" class="feed-prompt">
        <p class="feed-prompt__text">{{ FEEDBACK_COPY.restockTitle }}</p>
        <div class="feed-prompt__actions">
          <van-button size="small" plain round @click="dismissRestock">
            {{ FEEDBACK_COPY.restockLater }}
          </van-button>
          <van-button size="small" type="primary" round @click="goShop">
            {{ FEEDBACK_COPY.restockGo }}
          </van-button>
        </div>
      </div>

      <p v-else-if="restockDismissedToday" class="feed-hint">
        {{ FEEDBACK_COPY.restockDismissed }}
      </p>
      <p v-else class="feed-hint">{{ FEEDBACK_COPY.stockEmpty }}</p>

      <button type="button" class="feed-link" @click="goShop">
        {{ HOME_COPY.feedLink }} <van-icon name="arrow" />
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

    <StageUpFx :show="stageFxVisible" :stage-label="stageFxLabel" />
  </section>
</template>

<style scoped>
.hero-card {
  position: relative;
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
  color: #696B6F;
  font-size: 11px;
}

.hero-card__arrow {
  color: #696B6F;
}

.backup-tip {
  margin: 0 0 10px;
  color: #646566;
  font-size: 12px;
  line-height: 1.6;
}

.backup-actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

.feed-intimacy {
  margin-bottom: 12px;
}

.feed-intimacy__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 6px;
  color: #646566;
  font-size: 12px;
}

.feed-intimacy__head strong {
  color: #B23A18;
  font-size: 14px;
}

.feed-intimacy__track {
  height: 6px;
  overflow: hidden;
  border-radius: 999px;
  background: #f2f3f5;
}

.feed-intimacy__fill {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #ffb199, #f2662f);
  transform-origin: left center;
  transition: transform 0.45s cubic-bezier(0.22, 0.61, 0.36, 1);
  will-change: transform;
}

@media (prefers-reduced-motion: reduce) {
  .feed-intimacy__fill {
    transition: none;
  }
}

.progress-chip {
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(7, 193, 96, 0.12);
  color: #056C37;
  font-size: 12px;
  font-weight: 600;
}

.bulk-button {
  margin-top: 14px;
  font-weight: 600;
}

.habit-actions {
  display: flex;
  justify-content: center;
  margin-top: 14px;
}

.habit-rested-hint {
  margin: 12px 0 0;
  color: #696B6F;
  font-size: 11px;
  line-height: 1.6;
}

.habit-actions__hint {
  color: #696B6F;
  font-size: 11px;
}

.habit-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 6px 0 8px;
  text-align: center;
}

.habit-empty__title {
  margin: 0;
  color: #323233;
  font-size: 15px;
  font-weight: 600;
}

.habit-empty__hint {
  max-width: 260px;
  margin: 0;
  color: #696B6F;
  font-size: 12px;
  line-height: 1.7;
}

.habit-empty__quick {
  margin: 10px 0 2px;
  color: #646566;
  font-size: 12px;
}

.habit-empty__grid {
  display: grid;
  width: 100%;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin-bottom: 4px;
}

.habit-empty__chip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 10px 12px;
  border: 1px solid #ebedf0;
  border-radius: 12px;
  background: #fbfcfd;
  color: #323233;
  text-align: left;
}

.habit-empty__chip:disabled {
  opacity: 0.5;
}

.habit-empty__chip-name {
  font-size: 13px;
  font-weight: 600;
}

.habit-empty__chip-hint {
  margin-left: auto;
  color: #696B6F;
  font-size: 11px;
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
  color: #696B6F;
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
  color: #696B6F;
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
  color: #696B6F;
  font-size: 11px;
}
</style>
