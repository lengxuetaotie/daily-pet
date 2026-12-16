<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { findFood } from '@/config/commerce'
import { APP_TITLE } from '@/constants/app'
import { REVIEW_COPY } from '@/constants/copy'
import { STAGE_LABELS } from '@/constants/score'
import { ROUTE_PATHS } from '@/constants/tabs'
import type { ShareCardData } from '@/domain/shareCard'
import { savePngFile } from '@/platform'
import { useAppStore } from '@/stores/useAppStore'
import PetArt from '@/ui/components/PetArt.vue'
import ShareCard from '@/ui/components/ShareCard.vue'
import { useFeedback } from '@/ui/composables/useFeedback'
import { renderShareCard, shareCardFileName } from '@/ui/share/renderShareCard'

const route = useRoute()
const router = useRouter()
const app = useAppStore()
const { show } = useFeedback()

const monthKey = computed(() => {
  const raw = route.params.month
  return typeof raw === 'string' && /^\d{4}-\d{2}$/.test(raw) ? raw : ''
})
const available = computed(() => monthKey.value !== '' && app.reviewMonths.includes(monthKey.value))
const review = computed(() => (available.value ? app.getMonthlyReview(monthKey.value) : null))
const fullReview = computed(() => (review.value?.kind === 'full' ? review.value : null))
const isAuto = computed(() => route.query.auto === '1')

/** 月报归属：当月在场最久的伙伴，不是当前在场那只 */
const monthlyCompanion = computed(() =>
  monthKey.value ? app.getMonthlyCompanion(monthKey.value) : null,
)
const coverRole = computed(() => monthlyCompanion.value?.roleId ?? app.activeRole)
const petName = computed(() => {
  const roleId = monthlyCompanion.value?.roleId
  return (
    app.companions.find((companion) => companion.roleId === roleId)?.name ?? app.petName
  )
})
const tagline = computed(() => REVIEW_COPY.taglines[app.projection.mood])
const topFoodName = computed(() => findFood(fullReview.value?.topFoodId)?.name ?? null)

const includePetName = ref(false)
const shareVisible = ref(false)
const shareData = ref<ShareCardData | null>(null)
const saving = ref(false)

function openShare() {
  const value = fullReview.value
  if (!value) return
  shareData.value = app.getShareCardData(value, {
    includePetName: includePetName.value,
    tagline: tagline.value,
    product: APP_TITLE,
    slogan: REVIEW_COPY.slogan,
  })
  shareVisible.value = true
}

watch(includePetName, () => {
  if (shareVisible.value) openShare()
})

async function saveShare() {
  const data = shareData.value
  if (!data) return

  saving.value = true
  try {
    const dataUrl = renderShareCard(data, coverRole.value).toDataURL('image/png')
    const result = await savePngFile(shareCardFileName(data.month), dataUrl)
    if (result === 'saved') show('分享图已保存')
    else if (result === 'failed') show('保存失败，请重试', 'error')
  } finally {
    saving.value = false
  }
}

function close() {
  if (isAuto.value || window.history.length <= 1) void router.replace(ROUTE_PATHS.stats)
  else router.back()
}

function startToday() {
  void router.replace(ROUTE_PATHS.home)
}
</script>

<template>
  <section class="review">
    <header class="review__bar">
      <span class="review__eyebrow">{{ REVIEW_COPY.title }}</span>
      <button class="review__close" type="button" @click="close">
        {{ isAuto ? REVIEW_COPY.skip : REVIEW_COPY.close }}
      </button>
    </header>

    <div v-if="!review" class="review__empty">
      <van-empty :description="available ? REVIEW_COPY.noData : REVIEW_COPY.invalidMonth" />
      <van-button round type="primary" @click="close">{{ REVIEW_COPY.close }}</van-button>
    </div>

    <div v-else-if="fullReview" class="review__screens">
      <section class="screen screen--cover">
        <p class="screen__eyebrow">{{ fullReview.label }}</p>
        <h1 class="screen__title">
          {{ petName }}现在是「{{ STAGE_LABELS[fullReview.stageEnd] }}」
        </h1>
        <PetArt
          class="screen__pet"
          :role="coverRole"
          :stage-index="fullReview.stageEnd"
          :mood="app.projection.mood"
          :decoration="app.projection.equippedDecoration"
        />
        <p class="screen__hint">
          月初「{{ STAGE_LABELS[fullReview.stageStart] }}」→ 月末「{{
            STAGE_LABELS[fullReview.stageEnd]
          }}」
        </p>
      </section>

      <section class="screen">
        <p class="screen__eyebrow">在场</p>
        <div class="screen__numbers">
          <div>
            <strong>{{ fullReview.checkinDays }}</strong><span>天打卡</span>
          </div>
          <div>
            <strong>{{ fullReview.longestStreak }}</strong><span>天最长连续</span>
          </div>
          <div>
            <strong>{{ fullReview.feedCount }}</strong><span>顿喂食</span>
          </div>
        </div>
        <ul class="screen__list">
          <li>
            <span>应打卡</span><strong>{{ fullReview.expectedDays }} 天</strong>
          </li>
          <li>
            <span>中断次数</span><strong>{{ fullReview.breaks }} 次</strong>
          </li>
          <li>
            <span>月末连续</span><strong>{{ fullReview.endStreak }} 天</strong>
          </li>
          <li v-if="topFoodName">
            <span>最常喂的食物</span><strong>{{ topFoodName }}</strong>
          </li>
        </ul>
      </section>

      <section class="screen">
        <p class="screen__eyebrow">习惯</p>
        <p v-if="fullReview.mostImproved" class="screen__line">
          {{ REVIEW_COPY.improved(fullReview.mostImproved.name, fullReview.mostImprovedDelta) }}
        </p>
        <p v-else class="screen__line screen__line--muted">
          {{ fullReview.hasPreviousMonth ? REVIEW_COPY.noImproved : REVIEW_COPY.firstMonth }}
        </p>
        <p v-if="fullReview.needsCare" class="screen__line">
          {{ REVIEW_COPY.needsCare(fullReview.needsCare.name, fullReview.needsCare.rate) }}
        </p>
        <p v-else class="screen__line screen__line--muted">{{ REVIEW_COPY.noNeedsCare }}</p>
        <p v-if="fullReview.peakHourRange" class="screen__line screen__line--muted">
          {{ REVIEW_COPY.peakHour(fullReview.peakHourRange) }}
        </p>
        <p v-if="fullReview.makeupCount > 0" class="screen__line screen__line--muted">
          这个月补签了 {{ fullReview.makeupCount }} 天，记录都留着。
        </p>
      </section>

      <section class="screen">
        <p class="screen__eyebrow">收获</p>
        <div v-if="fullReview.unlockedAchievements.length > 0" class="screen__badges">
          <span
            v-for="badge in fullReview.unlockedAchievements"
            :key="badge.id"
            class="screen__badge"
          >
            {{ badge.name }}
          </span>
        </div>
        <p v-else class="screen__line screen__line--muted">{{ REVIEW_COPY.noAchievements }}</p>
        <p class="screen__line">
          {{ REVIEW_COPY.achievements(fullReview.unlockedAchievements.length) }}
        </p>
        <ul class="screen__list">
          <li>
            <span>积分</span>
            <strong>
              {{
                REVIEW_COPY.points(
                  fullReview.pointsEarned,
                  fullReview.pointsSpent,
                  fullReview.endBalance,
                )
              }}
            </strong>
          </li>
          <li>
            <span>星星</span>
            <strong>
              {{
                REVIEW_COPY.stars(
                  fullReview.starsEarned,
                  fullReview.starsSpent,
                  fullReview.endStars,
                )
              }}
            </strong>
          </li>
          <li>
            <span>亲密度</span>
            <strong>{{ REVIEW_COPY.intimacy(fullReview.intimacyDelta) }}</strong>
          </li>
        </ul>
        <p class="screen__tagline">{{ tagline }}</p>
        <van-button block round type="primary" @click="openShare">
          {{ REVIEW_COPY.saveImage }}
        </van-button>
      </section>
    </div>

    <div v-if="review?.kind === 'light'" class="review__light">
      <PetArt
        class="screen__pet"
        :role="app.activeRole"
        :stage-index="app.projection.stageIndex"
        :mood="app.projection.mood"
        :decoration="app.projection.equippedDecoration"
      />
      <h1 class="screen__title">{{ REVIEW_COPY.lightTitle }}</h1>
      <p class="screen__line">{{ REVIEW_COPY.lightBody }}</p>
      <van-button block round type="primary" @click="startToday">
        {{ REVIEW_COPY.lightAction }}
      </van-button>
    </div>

    <van-popup v-model:show="shareVisible" position="bottom" round safe-area-inset-bottom>
      <div class="share-panel">
        <h2 class="share-panel__title">{{ REVIEW_COPY.shareTitle }}</h2>
        <p class="share-panel__hint">{{ REVIEW_COPY.shareHint }}</p>
        <ShareCard v-if="shareData" :data="shareData" :role="coverRole" />
        <van-cell center :title="REVIEW_COPY.petNameToggle" :label="REVIEW_COPY.petNameOff">
          <template #right-icon>
            <van-switch v-model="includePetName" size="20" />
          </template>
        </van-cell>
        <div class="share-panel__actions">
          <van-button block round plain @click="shareVisible = false">关闭</van-button>
          <van-button block round type="primary" :loading="saving" @click="saveShare">
            {{ REVIEW_COPY.saveImage }}
          </van-button>
        </div>
      </div>
    </van-popup>
  </section>
</template>

<style scoped>
.review {
  min-height: 100vh;
  background: #f7f8fa;
}

.review__bar {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: max(12px, env(safe-area-inset-top)) 16px 10px;
  background: rgba(247, 248, 250, 0.92);
  backdrop-filter: blur(12px);
}

.review__eyebrow {
  color: #696B6F;
  font-size: 12px;
  letter-spacing: 0.6px;
}

.review__close {
  border: none;
  background: none;
  color: #646566;
  font-size: 13px;
}

.review__screens {
  height: calc(100vh - 56px);
  overflow-y: auto;
  scroll-snap-type: y mandatory;
  padding-bottom: env(safe-area-inset-bottom);
}

.screen {
  display: flex;
  min-height: calc(100vh - 56px);
  flex-direction: column;
  justify-content: center;
  gap: 14px;
  padding: 28px 24px 48px;
  box-sizing: border-box;
  scroll-snap-align: start;
}

.screen--cover {
  align-items: center;
  text-align: center;
}

.screen__eyebrow {
  margin: 0;
  color: #056C37;
  font-size: 12px;
  letter-spacing: 1px;
}

.screen__title {
  margin: 4px 0 0;
  color: #1f2329;
  font-size: 22px;
  font-weight: 700;
  line-height: 1.45;
}

.screen__pet {
  width: 180px;
  height: 180px;
  margin: 0 auto;
}

.screen__hint,
.screen__line {
  margin: 0;
  color: #323233;
  font-size: 14px;
  line-height: 1.7;
}

.screen__line--muted,
.screen__hint {
  color: #696B6F;
  font-size: 12px;
}

.screen__numbers {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
  text-align: center;
}

.screen__numbers strong {
  display: block;
  color: #1f2329;
  font-size: 32px;
  font-weight: 700;
}

.screen__numbers span {
  color: #696B6F;
  font-size: 11px;
}

.screen__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.screen__list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 0;
  color: #646566;
  font-size: 13px;
}

.screen__list li + li {
  border-top: 1px dashed #ebedf0;
}

.screen__list strong {
  color: #323233;
  font-weight: 500;
}

.screen__badges {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.screen__badge {
  padding: 5px 12px;
  border-radius: 999px;
  background: #f2f9f4;
  color: #3f7d5a;
  font-size: 12px;
}

.screen__tagline {
  margin: 8px 0 0;
  color: #3f7d5a;
  font-size: 14px;
  line-height: 1.7;
}

.review__light {
  display: flex;
  min-height: calc(100vh - 56px);
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 24px;
  box-sizing: border-box;
  text-align: center;
}

.review__light .van-button {
  max-width: 280px;
}

.review__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  padding-top: 80px;
}

.share-panel {
  padding: 20px 20px calc(16px + env(safe-area-inset-bottom));
}

.share-panel__title {
  margin: 0 0 6px;
  font-size: 18px;
}

.share-panel__hint {
  margin: 0 0 12px;
  color: #696B6F;
  font-size: 11px;
  line-height: 1.6;
}

.share-panel__actions {
  display: flex;
  gap: 12px;
  margin-top: 16px;
}
</style>
