<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import { ACHIEVEMENT_DECORATIONS, decorationHasEntrance, findAnyDecoration } from '@/config/achievements'
import { DECORATIONS } from '@/config/commerce'
import { resolveMoodCopy, PET_COPY, PETS_COPY } from '@/constants/copy'
import { MOOD_LABELS, STAGE_LABELS } from '@/constants/score'
import { ROUTE_PATHS } from '@/constants/tabs'
import { diffDays } from '@/domain/calendar'
import { forecastStageGrowth } from '@/domain/growthForecast'
import { useAppStore } from '@/stores/useAppStore'
import PetAvatar from '@/ui/components/PetAvatar.vue'
import SectionCard from '@/ui/components/SectionCard.vue'
import StageProgress from '@/ui/components/StageProgress.vue'
import StatTile from '@/ui/components/StatTile.vue'

const app = useAppStore()
const router = useRouter()
const projection = computed(() => app.projection)
const petName = computed(() => app.petName)

const allDecorations = [...DECORATIONS, ...ACHIEVEMENT_DECORATIONS]
const ownedDecorations = computed(() =>
  allDecorations.filter((decoration) => app.ownedDecorations.includes(decoration.id)),
)
const equippedDecoration = computed(() =>
  findAnyDecoration(projection.value.equippedDecoration),
)
const hasEntrance = computed(() => decorationHasEntrance(projection.value.equippedDecoration))
const strokeCount = computed(
  () => app.achievements.find((achievement) => achievement.id === 'I09')?.progress.current ?? 0,
)
const feastStock = computed(() => projection.value.inventoryQuantities.feast ?? 0)

const stageText = computed(() => {
  if (projection.value.reachedStageCount === 0) {
    return PET_COPY.stageLocked(STAGE_LABELS[0])
  }
  const label = STAGE_LABELS[projection.value.stageIndex] ?? STAGE_LABELS[0]
  return PET_COPY.stage(projection.value.stageIndex, label)
})

const lastCheckinText = computed(() =>
  projection.value.lastCheckinDate
    ? PET_COPY.lastCheckin(projection.value.lastCheckinDate)
    : PET_COPY.noCheckin,
)

/** 心情文案按「距上次打卡的天数」选：一两天撒娇，断签与久别切温柔档 */
const moodHint = computed(() => {
  const last = projection.value.lastCheckinDate
  return resolveMoodCopy({
    mood: projection.value.mood,
    gap: last ? diffDays(last, app.today) : null,
  })
})

function formatRate(value: number): string {
  if (!Number.isFinite(value)) return '0'
  return Number.isInteger(value) ? String(value) : value.toFixed(1)
}

/** 进化预测：按最近 7 天实际节奏取更慢的门槛，口径见 growthForecast.ts */
const forecast = computed(() =>
  forecastStageGrowth({
    events: app.events,
    today: app.today,
    progress: projection.value.stageProgress,
  }),
)

const forecastText = computed(() => {
  const value = forecast.value
  if (value.maxed) return PET_COPY.forecastMaxed
  if (value.etaDays === 0) return PET_COPY.forecastReady
  if (value.etaDays === null) {
    return value.sampledDays === 0 ? PET_COPY.forecastUnknown : PET_COPY.forecastStalled
  }
  const bottleneck =
    value.bottleneck === 'days' || value.bottleneck === 'intimacy' ? value.bottleneck : 'both'
  return PET_COPY.forecastEta(
    value.etaDays,
    PET_COPY.forecastBottleneck(bottleneck),
    value.bottleneckRemaining,
  )
})

const forecastBasis = computed(() =>
  forecast.value.sampledDays > 0
    ? PET_COPY.forecastBasis(
        formatRate(forecast.value.daysPerDay),
        formatRate(forecast.value.intimacyPerDay),
        forecast.value.sampledDays,
      )
    : '',
)

function goShop() {
  void router.push(ROUTE_PATHS.shop)
}

function goCodex() {
  void router.push(ROUTE_PATHS.codex)
}

function goPets() {
  void router.push(ROUTE_PATHS.pets)
}

const ownedCompanions = computed(
  () => app.companionProfiles.filter((profile) => profile.unlocked).length,
)

async function handleStroke() {
  await app.strokePet()
}
</script>

<template>
  <section class="page">
    <header class="page__header">
      <p class="page__eyebrow">{{ PET_COPY.eyebrow }}</p>
      <h1 class="page__title">{{ petName }}</h1>
      <p class="page__subtitle">{{ stageText }} · {{ lastCheckinText }}</p>
      <button class="pet-switch" type="button" @click="goPets">
        <van-icon name="friends-o" />
        <span>{{ PETS_COPY.entry }}</span>
        <span class="pet-switch__meta">
          {{ PETS_COPY.entryMeta(ownedCompanions, app.companionProfiles.length) }}
        </span>
      </button>
    </header>

    <SectionCard :padded="false">
      <div class="pet-hero">
        <button class="pet-hero__tap" type="button" aria-label="摸摸它" @click="handleStroke">
          <PetAvatar
            :role="app.activeRole"
            :mood="projection.mood"
            :stage-index="projection.stageIndex"
            :decoration="projection.equippedDecoration"
            :entrance="hasEntrance"
            size="lg"
          />
        </button>
        <div class="pet-hero__status">
          <span class="pet-hero__mood">{{ MOOD_LABELS[projection.mood] }}</span>
          <p class="pet-hero__hint">{{ moodHint }}</p>
          <p class="pet-hero__stroke">点一下摸摸它 · 已摸 {{ strokeCount }} 次</p>
          <p v-if="equippedDecoration" class="pet-hero__deco">
            {{ PET_COPY.equipped(equippedDecoration.name) }}
          </p>
        </div>
      </div>
    </SectionCard>

    <div class="stat-row">
      <StatTile
        :label="PET_COPY.statTotalDays"
        :value="projection.totalCheckinDays"
        :unit="PET_COPY.dayUnit"
        tone="primary"
      />
      <StatTile
        :label="PET_COPY.statStreak"
        :value="projection.currentStreak"
        :unit="PET_COPY.dayUnit"
      />
      <StatTile :label="PET_COPY.statIntimacy" :value="projection.intimacy" tone="warm" />
    </div>

    <SectionCard :title="PET_COPY.growthTitle" :subtitle="PET_COPY.growthHint">
      <div class="growth-forecast">
        <span class="growth-forecast__label">{{ PET_COPY.forecastLabel }}</span>
        <p class="growth-forecast__text">{{ forecastText }}</p>
        <p v-if="forecastBasis" class="growth-forecast__basis">{{ forecastBasis }}</p>
      </div>

      <StageProgress
        :total-days="projection.totalCheckinDays"
        :intimacy="projection.intimacy"
        :reached-stage-count="projection.reachedStageCount"
        :stage-index="projection.stageIndex"
        :progress="projection.stageProgress"
      />
    </SectionCard>

    <SectionCard :title="PET_COPY.appearanceTitle" :subtitle="PET_COPY.appearanceHint">
      <div class="mood-card" :class="`mood-card--${projection.mood}`">
        <span class="mood-card__label">{{ MOOD_LABELS[projection.mood] }}</span>
        <p class="mood-card__text">{{ moodHint }}</p>
        <p class="mood-card__note">{{ PET_COPY.appearanceNote }}</p>
      </div>
    </SectionCard>

    <SectionCard :title="PET_COPY.codexTitle" :subtitle="PET_COPY.codexHint">
      <div class="shop-entry">
        <div class="shop-entry__main">
          <span class="shop-entry__title">
            {{ PET_COPY.codexUnlocked(projection.reachedStageCount) }}
            <i v-if="app.hasNewAchievements" class="shop-entry__dot" />
          </span>
          <span class="shop-entry__meta">
            {{ PET_COPY.codexMeta(ownedDecorations.length, allDecorations.length, feastStock) }}
          </span>
        </div>
        <van-button size="small" round plain type="primary" @click="goCodex">
          {{ PET_COPY.codexAction }}
        </van-button>
      </div>
    </SectionCard>

    <SectionCard :title="PET_COPY.shopTitle" :subtitle="PET_COPY.shopHint">
      <div class="shop-entry">
        <div class="shop-entry__main">
          <span class="shop-entry__title">{{ PET_COPY.shopStock(projection.inventoryTotal) }}</span>
          <span class="shop-entry__meta">
            {{
              PET_COPY.shopMeta(
                projection.fedCountToday,
                app.feeding.dailyLimit,
                projection.balance,
                projection.stars,
              )
            }}
          </span>
        </div>
        <van-button type="primary" size="small" round @click="goShop">
          {{ PET_COPY.shopAction }}
        </van-button>
      </div>

      <div class="deco-block">
        <p class="deco-block__title">{{ PET_COPY.ownedTitle }}</p>
        <div v-if="ownedDecorations.length > 0" class="deco-list">
          <span
            v-for="decoration in ownedDecorations"
            :key="decoration.id"
            class="deco-chip"
            :class="{ 'deco-chip--equipped': decoration.id === projection.equippedDecoration }"
          >
            <van-icon :name="decoration.icon" />
            {{ decoration.name }}
            <em v-if="decoration.id === projection.equippedDecoration">
              {{ PET_COPY.equippedTag }}
            </em>
          </span>
        </div>
        <p v-else class="deco-block__empty">{{ PET_COPY.ownedEmpty }}</p>
      </div>
    </SectionCard>
  </section>
</template>

<style scoped>
.growth-forecast {
  margin-bottom: 16px;
  padding: 12px 14px;
  border-radius: 14px;
  background: linear-gradient(135deg, #f0fbf5, #f7fcfa);
}

.growth-forecast__label {
  color: #056C37;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.4px;
}

.growth-forecast__text {
  margin: 6px 0 0;
  color: #323233;
  font-size: 13px;
  line-height: 1.7;
}

.growth-forecast__basis {
  margin: 4px 0 0;
  color: #696B6F;
  font-size: 11px;
  line-height: 1.6;
}

.pet-hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 26px 20px 22px;
  background: linear-gradient(160deg, #f0fbf5, #ffffff 70%);
  text-align: center;
}

.pet-hero__status {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.pet-hero__tap {
  display: flex;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
}

.pet-hero__tap:active {
  transform: scale(0.98);
}

.pet-hero__stroke {
  margin: 0;
  color: #696B6F;
  font-size: 11px;
}

.pet-hero__mood {
  font-size: 17px;
  font-weight: 700;
}

.pet-hero__hint {
  max-width: 280px;
  margin: 0 auto;
  color: #646566;
  font-size: 12px;
  line-height: 1.7;
}

.pet-hero__deco {
  margin: 0;
  color: #8A5A14;
  font-size: 11px;
}

.stat-row {
  display: flex;
  gap: 10px;
  margin: 0 16px 14px;
}

.mood-card {
  padding: 14px;
  border-radius: 14px;
  background: rgba(7, 193, 96, 0.08);
}

.mood-card--down,
.mood-card--sad {
  background: #f7f8fa;
}

.mood-card__label {
  font-size: 14px;
  font-weight: 600;
}

.mood-card__text {
  margin: 6px 0 0;
  color: #646566;
  font-size: 12px;
  line-height: 1.7;
}

.mood-card__note {
  margin: 8px 0 0;
  color: #696B6F;
  font-size: 11px;
  line-height: 1.6;
}

.shop-entry {
  display: flex;
  align-items: center;
  gap: 12px;
}

.shop-entry__main {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 4px;
}

.shop-entry__title {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 15px;
  font-weight: 600;
}

.shop-entry__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ee0a24;
}

.shop-entry__meta {
  color: #696B6F;
  font-size: 12px;
}

.deco-block {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid #f2f3f5;
}

.deco-block__title {
  margin: 0 0 8px;
  color: #646566;
  font-size: 12px;
}

.deco-block__empty {
  margin: 0;
  color: #696B6F;
  font-size: 12px;
  line-height: 1.6;
}

.deco-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.deco-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border-radius: 999px;
  background: #fff8ec;
  color: #8a5a14;
  font-size: 12px;
}

.deco-chip em {
  padding: 0 6px;
  border-radius: 999px;
  background: #056c37;
  color: #fff;
  font-size: 10px;
  font-style: normal;
}

.deco-chip--equipped {
  box-shadow: inset 0 0 0 1px rgba(7, 193, 96, 0.35);
}

.pet-switch {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-top: 8px;
  padding: 6px 12px;
  border: 1px solid #e4e6eb;
  border-radius: 999px;
  background: #fff;
  color: #323233;
  font-size: 12px;
}

.pet-switch__meta {
  color: #696b6f;
  font-size: 11px;
}
</style>
