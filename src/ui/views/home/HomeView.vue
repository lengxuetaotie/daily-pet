<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import type { Habit } from '@/domain/types'
import { useAppStore } from '@/stores/useAppStore'
import HabitEditorPopup, { type HabitDraft } from '@/ui/components/HabitEditorPopup.vue'
import HabitListItem from '@/ui/components/HabitListItem.vue'
import PetAvatar from '@/ui/components/PetAvatar.vue'
import ScoreBreakdownList from '@/ui/components/ScoreBreakdownList.vue'
import SectionCard from '@/ui/components/SectionCard.vue'
import FeatureTeaser from '@/ui/components/FeatureTeaser.vue'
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
const completedIds = computed(() => new Set(projection.value.todayCompletedHabitIds))
const petName = computed(() => app.pet?.name ?? app.settings.petName)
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
      result.reason === 'invalid_name' ? '习惯名称需为 1-12 个字' : '最多只能创建 3 个习惯',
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

  const { delta, completedHabits, activeHabits: activeCount, breakdown } = result.settlement
  if (delta > 0 && completedHabits >= activeCount) {
    show(`+${delta} 分 · 今日全勤，共 ${breakdown.total} 分`)
  } else if (delta > 0) {
    show(`+${delta} 分 · 今日已得 ${breakdown.total} 分`)
  } else {
    show(`打卡成功 · 今日积分已结算 ${breakdown.total} 分`)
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
      <PetAvatar :mood="projection.mood" :stage-index="projection.stageIndex" size="sm" />
      <span class="hero-card__main">
        <span class="hero-card__name">{{ petName }}</span>
        <span class="hero-card__meta">{{ MOOD_LABELS[projection.mood] }} · {{ stageText }}</span>
        <span class="hero-card__points">
          可用积分 {{ projection.balance }} · 亲密度 {{ projection.intimacy }}
        </span>
      </span>
      <van-icon name="arrow" class="hero-card__arrow" />
    </button>

    <SectionCard title="今日打卡" subtitle="每天结算一次，单日上限 35 分">
      <template #extra>
        <span class="progress-chip">
          {{ projection.todayCompletedHabitIds.length }} / {{ activeHabits.length }}
        </span>
      </template>

      <template v-if="activeHabits.length > 0">
        <HabitListItem
          v-for="habit in activeHabits"
          :key="habit.id"
          :habit="habit"
          :checked="completedIds.has(habit.id)"
          @check="handleCheck"
        />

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

    <SectionCard title="更多玩法" subtitle="商城方案确认后接入，当前仅保留入口">
      <FeatureTeaser
        title="喂养"
        icon="gift-o"
        description="用积分在商城兑换食物后喂养宠物，每日上限 3 次；食物定价待商城方案确认。"
      />
      <FeatureTeaser
        title="商城"
        icon="shop-o"
        description="积分兑换食物与装饰的入口占位，本轮不写入食物价格。"
      />
    </SectionCard>

    <HabitEditorPopup v-model:show="editorVisible" :habit="editingHabit" @submit="handleSubmit" />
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
</style>
