<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import { DECORATIONS } from '@/config/commerce'
import { MOOD_HINTS, MOOD_LABELS, STAGE_LABELS } from '@/constants/score'
import { ROUTE_PATHS } from '@/constants/tabs'
import { useAppStore } from '@/stores/useAppStore'
import PetAvatar from '@/ui/components/PetAvatar.vue'
import SectionCard from '@/ui/components/SectionCard.vue'
import StageProgress from '@/ui/components/StageProgress.vue'
import StatTile from '@/ui/components/StatTile.vue'

const app = useAppStore()
const router = useRouter()
const projection = computed(() => app.projection)
const petName = computed(() => app.pet?.name ?? app.settings.petName)

const ownedDecorations = computed(() =>
  DECORATIONS.filter((decoration) => projection.value.ownedDecorations.includes(decoration.id)),
)

const stageText = computed(() => {
  if (projection.value.reachedStageCount === 0) {
    return `阶段 1 · ${STAGE_LABELS[0]}（未解锁）`
  }
  return `阶段 ${projection.value.stageIndex + 1} · ${STAGE_LABELS[projection.value.stageIndex]}`
})

const lastCheckinText = computed(() =>
  projection.value.lastCheckinDate
    ? `最后打卡：${projection.value.lastCheckinDate}`
    : '还没有打卡记录',
)

function goShop() {
  void router.push(ROUTE_PATHS.shop)
}
</script>

<template>
  <section class="page">
    <header class="page__header">
      <p class="page__eyebrow">养成</p>
      <h1 class="page__title">{{ petName }}</h1>
      <p class="page__subtitle">{{ stageText }} · {{ lastCheckinText }}</p>
    </header>

    <SectionCard :padded="false">
      <div class="pet-hero">
        <PetAvatar :mood="projection.mood" :stage-index="projection.stageIndex" size="lg" />
        <div class="pet-hero__status">
          <span class="pet-hero__mood">{{ MOOD_LABELS[projection.mood] }}</span>
          <p class="pet-hero__hint">{{ MOOD_HINTS[projection.mood] }}</p>
        </div>
      </div>
    </SectionCard>

    <div class="stat-row">
      <StatTile label="累计打卡" :value="projection.totalCheckinDays" unit="天" tone="primary" />
      <StatTile label="当前连续" :value="projection.currentStreak" unit="天" />
      <StatTile label="亲密度" :value="projection.intimacy" tone="warm" />
    </div>

    <SectionCard title="成长进度" subtitle="天数与亲密度双门槛，漏卡不会掉阶">
      <StageProgress
        :total-days="projection.totalCheckinDays"
        :intimacy="projection.intimacy"
        :reached-stage-count="projection.reachedStageCount"
        :stage-index="projection.stageIndex"
        :progress="projection.stageProgress"
      />
    </SectionCard>

    <SectionCard title="外观状态" subtitle="漏卡只影响外观，不扣亲密度">
      <div class="mood-card" :class="`mood-card--${projection.mood}`">
        <span class="mood-card__label">{{ MOOD_LABELS[projection.mood] }}</span>
        <p class="mood-card__text">{{ MOOD_HINTS[projection.mood] }}</p>
        <p class="mood-card__note">
          连续 2 天以上未打卡会逐渐黯淡（4 天以上明显变暗），当天恢复打卡即可回到好心情。
        </p>
      </div>
    </SectionCard>

    <SectionCard title="商城" subtitle="食物用积分兑换，装饰用星星兑换">
      <div class="shop-entry">
        <div class="shop-entry__main">
          <span class="shop-entry__title">库存 {{ projection.inventoryTotal }} 份</span>
          <span class="shop-entry__meta">
            今日已喂 {{ projection.fedCountToday }} / {{ app.feeding.dailyLimit }} 次 · 积分
            {{ projection.balance }} · 星星 {{ projection.stars }}
          </span>
        </div>
        <van-button type="primary" size="small" round @click="goShop">进入商城</van-button>
      </div>

      <div class="deco-block">
        <p class="deco-block__title">已拥有装饰</p>
        <div v-if="ownedDecorations.length > 0" class="deco-list">
          <span v-for="decoration in ownedDecorations" :key="decoration.id" class="deco-chip">
            <van-icon :name="decoration.icon" />
            {{ decoration.name }}
          </span>
        </div>
        <p v-else class="deco-block__empty">还没有装饰，商城里有 3 个基础款，只花星星不影响成长。</p>
      </div>
    </SectionCard>
  </section>
</template>

<style scoped>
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
  color: #969799;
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
  font-size: 15px;
  font-weight: 600;
}

.shop-entry__meta {
  color: #969799;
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
  color: #969799;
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
</style>
