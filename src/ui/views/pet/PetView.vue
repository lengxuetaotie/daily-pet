<script setup lang="ts">
import { computed } from 'vue'

import { MOOD_HINTS, MOOD_LABELS, STAGE_LABELS } from '@/constants/score'
import { useAppStore } from '@/stores/useAppStore'
import FeatureTeaser from '@/ui/components/FeatureTeaser.vue'
import PetAvatar from '@/ui/components/PetAvatar.vue'
import SectionCard from '@/ui/components/SectionCard.vue'
import StageProgress from '@/ui/components/StageProgress.vue'
import StatTile from '@/ui/components/StatTile.vue'

const app = useAppStore()
const projection = computed(() => app.projection)
const petName = computed(() => app.pet?.name ?? app.settings.petName)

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

    <SectionCard title="喂养与商城" subtitle="入口占位，商城方案确认后接入">
      <FeatureTeaser
        title="喂养"
        icon="gift-o"
        description="每日最多 3 次；消耗方式改为积分在商城兑换食物，食物价格与库存待商城方案确认，这里不写死数值。"
      />
      <FeatureTeaser
        title="商城"
        icon="shop-o"
        description="后续提供食物与装饰兑换；本轮仅保留入口，不产生任何积分消耗。"
      />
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
</style>
