<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { ACHIEVEMENT_DECORATIONS } from '@/config/achievements'
import { DECORATIONS, FEAST_GRANTS, findFood } from '@/config/commerce'
import { PETS_COPY } from '@/constants/copy'
import { STAGE_FORMS, STAGE_LABELS } from '@/constants/score'
import { ROUTE_PATHS } from '@/constants/tabs'
import {
  ACHIEVEMENT_CATEGORY_LABELS,
  ACHIEVEMENT_RARITY_LABELS,
  type AchievementCategory,
  type AchievementView,
} from '@/domain/achievements'
import { ECONOMY } from '@/domain/economy'
import { findPetRole } from '@/domain/petRoles'
import { useAppStore } from '@/stores/useAppStore'
import PetAvatar from '@/ui/components/PetAvatar.vue'
import SectionCard from '@/ui/components/SectionCard.vue'
import { useFeedback } from '@/ui/composables/useFeedback'

const app = useAppStore()
const router = useRouter()
const { show } = useFeedback()
const projection = computed(() => app.projection)

/** 伙伴分区：解锁状态与累计天数门槛，切换只换外观 */
const roleCards = computed(() =>
  app.companionProfiles.map((profile) => ({
    ...profile,
    unlockDays: findPetRole(profile.roleId)?.unlockDays ?? 0,
  })),
)

/** 阶段形态在首屏下方：滚到附近再挂载 4 只宠物，避免首次进入图鉴时集中生成 SVG */
const stagesSentinel = ref<HTMLElement | null>(null)
const stagesVisible = ref(false)
let stagesObserver: IntersectionObserver | null = null

onMounted(() => {
  if (!stagesSentinel.value || typeof IntersectionObserver === 'undefined') {
    stagesVisible.value = true
    return
  }
  stagesObserver = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return
      stagesVisible.value = true
      stagesObserver?.disconnect()
    },
    { rootMargin: '240px 0px' },
  )
  stagesObserver.observe(stagesSentinel.value)
})

onBeforeUnmount(() => stagesObserver?.disconnect())

const EQUIP_ERRORS: Record<string, string> = {
  unknown_decoration: '装饰不存在',
  not_owned: '还没有这个装饰，先去商城兑换',
}

const ACHIEVEMENT_FILTERS: { key: 'all' | AchievementCategory; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'streak', label: ACHIEVEMENT_CATEGORY_LABELS.streak },
  { key: 'interaction', label: ACHIEVEMENT_CATEGORY_LABELS.interaction },
  { key: 'collection', label: ACHIEVEMENT_CATEGORY_LABELS.collection },
]

const activeCategory = ref<'all' | AchievementCategory>('all')
const detailVisible = ref(false)
const detail = ref<AchievementView | null>(null)

const achievementSummary = computed(() => app.achievementSummary)
const achievementPercent = computed(() =>
  achievementSummary.value.total === 0
    ? 0
    : Math.round((achievementSummary.value.unlocked / achievementSummary.value.total) * 100),
)
const visibleAchievements = computed(() =>
  activeCategory.value === 'all'
    ? app.achievements
    : app.achievements.filter((achievement) => achievement.category === activeCategory.value),
)

const EVENT_LABELS: Record<string, string> = {
  checkin: '打卡',
  feed: '喂养',
  foodGrant: '获得食物',
  foodPurchase: '兑换食物',
  makeup: '补签',
  decorationPurchase: '兑换装饰',
  decorationEquip: '更换装饰',
  interaction: '互动',
}

function evidenceText(eventId: string): string {
  const event = app.events.find((item) => item.id === eventId)
  if (!event) return eventId
  const label = EVENT_LABELS[event.kind] ?? event.kind
  if (event.kind === 'interaction') return `${event.date} · 互动（${event.action}）`
  return `${event.date} · ${label}`
}

function openAchievement(achievement: AchievementView) {
  detail.value = achievement
  detailVisible.value = true
}

function conditionText(achievement: AchievementView): string {
  if (achievement.hidden && !achievement.unlocked) return '???'
  return achievement.condition
}

onMounted(() => {
  void app.markAchievementsSeen()
})

const stageCards = computed(() =>
  STAGE_FORMS.map((form, index) => ({
    ...form,
    index,
    label: STAGE_LABELS[index] ?? '',
    unlocked: index === 0 || projection.value.reachedStageCount > index,
    current: Math.max(projection.value.stageIndex, 0) === index,
    days: ECONOMY.stageDays[index] ?? 0,
    intimacy: ECONOMY.stageIntimacy[index] ?? 0,
  })),
)

const ownedSet = computed(() => new Set(app.ownedDecorations))
const decorationCards = computed(() =>
  [...DECORATIONS, ...ACHIEVEMENT_DECORATIONS].map((decoration) => ({
    ...decoration,
    owned: ownedSet.value.has(decoration.id),
    equipped: projection.value.equippedDecoration === decoration.id,
    exclusive: 'achievementId' in decoration,
  })),
)

const feast = computed(() => findFood('feast'))
const feastGrants = computed(() => {
  let evolution = 0
  let milestone = 0
  for (const event of app.events) {
    if (event.kind !== 'foodGrant' || event.foodId !== 'feast') continue
    if (event.source === 'evolution') evolution += event.quantity
    if (event.source === 'milestone') milestone += event.quantity
  }
  return { evolution, milestone, total: evolution + milestone }
})
const feastStock = computed(() => projection.value.inventoryQuantities.feast ?? 0)
const milestones = computed(() =>
  FEAST_GRANTS.milestoneDays.map((days) => ({
    days,
    reached: projection.value.totalCheckinDays >= days,
  })),
)

const collectedStages = computed(() => stageCards.value.filter((stage) => stage.unlocked).length)

function goBack() {
  void router.push(ROUTE_PATHS.pet)
}

function goShop() {
  void router.push(ROUTE_PATHS.shop)
}

async function toggleEquip(decorationId: string) {
  const isEquipped = projection.value.equippedDecoration === decorationId
  const result = await app.equipDecoration(isEquipped ? null : decorationId)
  if (!result.ok) {
    show(EQUIP_ERRORS[result.reason] ?? '操作失败，请重试', 'error')
    return
  }
  show(isEquipped ? '已摘下装饰' : '已佩戴装饰，只改外观')
}
</script>

<template>
  <section class="page codex-page">
    <header class="codex-header">
      <button class="codex-header__back" type="button" aria-label="返回养成" @click="goBack">
        <van-icon name="arrow-left" />
      </button>
      <div class="codex-header__titles">
        <h1 class="codex-header__title">图鉴</h1>
        <p class="codex-header__subtitle">
          已解锁 {{ achievementSummary.unlocked }}/{{ achievementSummary.total }} · 阶段形态
          {{ collectedStages }}/4 · 装饰 {{ app.ownedDecorations.length }}/{{
            DECORATIONS.length + ACHIEVEMENT_DECORATIONS.length
          }}
        </p>
      </div>
    </header>

    <SectionCard
      title="成就"
      :subtitle="`已解锁 ${achievementSummary.unlocked} / ${achievementSummary.total}`"
    >
      <div class="ach-progress">
        <van-progress
          :percentage="achievementPercent"
          stroke-width="6"
          :show-pivot="false"
          color="#07c160"
          track-color="#eef0f2"
        />
        <span class="ach-progress__text"
          >{{ achievementSummary.unlocked }}/{{ achievementSummary.total }}</span
        >
      </div>

      <div class="ach-filters" role="tablist" aria-label="成就分类">
        <button
          v-for="filter in ACHIEVEMENT_FILTERS"
          :key="filter.key"
          type="button"
          class="ach-filter"
          :class="{ 'ach-filter--active': activeCategory === filter.key }"
          role="tab"
          :aria-selected="activeCategory === filter.key"
          @click="activeCategory = filter.key"
        >
          {{ filter.label }}
        </button>
      </div>

      <ul class="ach-grid">
        <li
          v-for="achievement in visibleAchievements"
          :key="achievement.id"
          class="ach-card"
          :class="[
            `ach-card--${achievement.rarity}`,
            { 'ach-card--locked': !achievement.unlocked },
          ]"
          @click="openAchievement(achievement)"
        >
          <span
            class="ach-badge"
            :class="[
              `ach-badge--${achievement.rarity}`,
              { 'ach-badge--locked': !achievement.unlocked },
            ]"
          >
            <van-icon :name="achievement.unlocked ? 'medal' : 'medal-o'" />
          </span>
          <p class="ach-name">
            {{ achievement.hidden && !achievement.unlocked ? '???' : achievement.name }}
          </p>
          <p class="ach-rarity">{{ ACHIEVEMENT_RARITY_LABELS[achievement.rarity] }}</p>
          <p class="ach-condition">{{ conditionText(achievement) }}</p>
          <p v-if="!achievement.unlocked" class="ach-progress-text">
            {{ achievement.progress.current }} / {{ achievement.progress.target }}
          </p>
        </li>
      </ul>

      <p class="ach-note">成就只做记录，不发放积分、星星或料理；达成即生效，没有领取按钮。</p>
    </SectionCard>

    <SectionCard title="阶段形态" subtitle="3 / 10 / 30 / 100 天解锁，只换外观不改数值">
      <div ref="stagesSentinel" class="stage-sentinel" aria-hidden="true" />
      <ul class="stage-grid">
        <li
          v-for="stage in stageCards"
          :key="stage.index"
          class="stage-card"
          :class="{ 'stage-card--locked': !stage.unlocked, 'stage-card--current': stage.current }"
        >
          <div class="stage-card__art">
            <PetAvatar
              v-if="stagesVisible"
              :role="app.activeRole"
              :mood="stage.unlocked ? projection.mood : 'normal'"
              :stage-index="stage.index"
              size="md"
            />
            <div v-else class="stage-card__art-skeleton" aria-hidden="true" />
            <span v-if="!stage.unlocked" class="stage-card__lock">
              <van-icon name="lock" /> 未解锁
            </span>
          </div>
          <p class="stage-card__name">
            阶段 {{ stage.index + 1 }} · {{ stage.name }}
            <span v-if="stage.current" class="stage-card__badge">当前</span>
          </p>
          <p class="stage-card__meta">
            {{ stage.label }} · {{ stage.days }} 天 · 亲密度 {{ stage.intimacy }}
          </p>
          <p class="stage-card__desc">{{ stage.summary }}</p>
        </li>
      </ul>
    </SectionCard>

    <SectionCard :title="PETS_COPY.codexTitle" :subtitle="PETS_COPY.codexHint">
      <ul class="role-grid">
        <li
          v-for="role in roleCards"
          :key="role.roleId"
          class="role-card"
          :class="{ 'role-card--locked': !role.unlocked, 'role-card--current': role.current }"
        >
          <PetAvatar
            v-if="stagesVisible"
            :role="role.roleId"
            mood="normal"
            :stage-index="projection.stageIndex"
            size="md"
          />
          <div v-else class="stage-card__art-skeleton" aria-hidden="true" />
          <p class="role-card__name">
            {{ role.name }}
            <span v-if="role.current" class="stage-card__badge">在场</span>
          </p>
          <p class="role-card__meta">
            <template v-if="role.unlocked">
              {{ PETS_COPY.codexOwned }} ·
              {{ PETS_COPY.togetherDays(role.togetherDays) }}
            </template>
            <template v-else>{{ PETS_COPY.codexLocked(role.unlockDays) }}</template>
          </p>
        </li>
      </ul>
    </SectionCard>

    <SectionCard title="装饰收集" subtitle="星星兑换，纯外观，不影响成长数值">
      <ul class="codex-deco-list">
        <li v-for="decoration in decorationCards" :key="decoration.id" class="codex-deco">
          <span class="codex-deco__icon"><van-icon :name="decoration.icon" /></span>
          <div class="codex-deco__main">
            <p class="codex-deco__name">
              {{ decoration.name }}
              <span v-if="decoration.equipped" class="codex-deco__tag">佩戴中</span>
              <span v-else-if="decoration.owned" class="codex-deco__tag codex-deco__tag--plain"
                >已拥有</span
              >
              <span v-else-if="decoration.exclusive" class="codex-deco__tag codex-deco__tag--plain"
                >成就限定</span
              >
            </p>
            <p class="codex-deco__desc">{{ decoration.description }}</p>
          </div>
          <div class="codex-deco__actions">
            <van-button
              v-if="decoration.owned"
              size="small"
              round
              :plain="!decoration.equipped"
              :type="decoration.equipped ? 'default' : 'primary'"
              @click="toggleEquip(decoration.id)"
            >
              {{ decoration.equipped ? '摘下' : '佩戴' }}
            </van-button>
            <van-button
              v-else-if="!decoration.exclusive"
              size="small"
              round
              plain
              type="warning"
              @click="goShop"
            >
              {{ decoration.costStars }} 星
            </van-button>
            <span v-else class="codex-deco__locked">未解锁</span>
          </div>
        </li>
      </ul>
    </SectionCard>

    <SectionCard title="特别料理" subtitle="不售卖，只由进化与里程碑赠送">
      <div v-if="feast" class="feast-card">
        <span class="feast-card__icon"><van-icon :name="feast.icon" /></span>
        <div class="feast-card__main">
          <p class="feast-card__name">
            {{ feast.name }} <span>+{{ feast.intimacy }} 亲密度</span>
          </p>
          <p class="feast-card__meta">
            已获得 {{ feastGrants.total }} 份 · 进化 {{ feastGrants.evolution }} · 里程碑
            {{ feastGrants.milestone }} · 当前库存 {{ feastStock }}
          </p>
        </div>
      </div>

      <ul class="milestone-list">
        <li v-for="milestone in milestones" :key="milestone.days" class="milestone-item">
          <van-icon :name="milestone.reached ? 'checked' : 'lock'" />
          累计打卡 {{ milestone.days }} 天
          <span>{{ milestone.reached ? '已赠送' : '未达成' }}</span>
        </li>
        <li class="milestone-item">
          <van-icon :name="projection.reachedStageCount > 0 ? 'checked' : 'lock'" />
          每解锁一个阶段（进化）
          <span>已解锁 {{ projection.reachedStageCount }}/4</span>
        </li>
      </ul>
    </SectionCard>

    <p class="codex-footer">图鉴只做收集展示；形态与装饰都不会影响天数、亲密度、积分和阶段。</p>

    <van-popup v-model:show="detailVisible" position="bottom" round safe-area-inset-bottom>
      <div v-if="detail" class="ach-detail">
        <div class="ach-detail__head">
          <span class="ach-badge" :class="[`ach-badge--${detail.rarity}`]">
            <van-icon :name="detail.unlocked ? 'medal' : 'medal-o'" />
          </span>
          <div>
            <h2 class="ach-detail__title">
              {{ detail.hidden && !detail.unlocked ? '???' : detail.name }}
            </h2>
            <p class="ach-detail__meta">
              {{ ACHIEVEMENT_RARITY_LABELS[detail.rarity] }} ·
              {{ ACHIEVEMENT_CATEGORY_LABELS[detail.category] }} · {{ detail.rewardLabel }}
            </p>
          </div>
        </div>

        <p class="ach-detail__condition">条件：{{ conditionText(detail) }}</p>

        <div class="ach-progress">
          <van-progress
            :percentage="Math.round((detail.progress.current / detail.progress.target) * 100)"
            stroke-width="6"
            :show-pivot="false"
            color="#07c160"
            track-color="#eef0f2"
          />
          <span class="ach-progress__text">
            {{ detail.progress.current }} / {{ detail.progress.target }}
          </span>
        </div>

        <p class="ach-detail__time">
          {{
            detail.unlocked && detail.unlockedAt
              ? `达成时间：${detail.unlockedAt.slice(0, 10)}`
              : '还没达成，继续就好。'
          }}
        </p>

        <div v-if="detail.unlocked && detail.evidence.length > 0" class="ach-evidence">
          <p class="ach-evidence__title">你是怎么拿到的</p>
          <ul class="ach-evidence__list">
            <li v-for="eventId in detail.evidence" :key="eventId">
              {{ evidenceText(eventId) }}
            </li>
          </ul>
        </div>

        <p class="ach-detail__note">奖励为限定展示内容，达成即生效，无需领取。</p>
        <van-button block round plain @click="detailVisible = false">知道了</van-button>
      </div>
    </van-popup>
  </section>
</template>

<style scoped>
.codex-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 16px 16px;
}

.codex-header__back {
  display: flex;
  width: 34px;
  height: 34px;
  flex: none;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 4px 12px rgba(100, 101, 102, 0.08);
  color: #323233;
  font-size: 16px;
}

.codex-header__titles {
  min-width: 0;
}

.codex-header__title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
}

.codex-header__subtitle {
  margin: 4px 0 0;
  color: #696b6f;
  font-size: 12px;
}

.stage-grid {
  display: grid;
  margin: 0;
  padding: 0;
  gap: 12px;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  list-style: none;
}

.stage-card {
  display: flex;
  padding: 12px;
  flex-direction: column;
  gap: 4px;
  border-radius: 14px;
  background: #fafcfb;
  text-align: center;
}

.stage-card--current {
  background: #eef8f2;
  box-shadow: inset 0 0 0 1px rgba(7, 193, 96, 0.25);
}

.stage-card--locked {
  background: #f7f8fa;
}

.stage-card__art {
  position: relative;
  display: flex;
  justify-content: center;
}

.stage-sentinel {
  height: 1px;
}

.stage-card__art-skeleton {
  width: 100%;
  height: 120px;
  border-radius: 14px;
  background: #f7f8fa;
}

.stage-card--locked :deep(.pet-avatar) {
  opacity: 0.45;
  filter: grayscale(0.6);
}

.stage-card__lock {
  position: absolute;
  right: 0;
  bottom: 2px;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  color: #696b6f;
  font-size: 10px;
}

.stage-card__name {
  margin: 4px 0 0;
  font-size: 13px;
  font-weight: 600;
}

.stage-card__badge {
  margin-left: 4px;
  padding: 1px 6px;
  border-radius: 999px;
  background: #056c37;
  color: #fff;
  font-size: 10px;
  font-weight: 500;
}

.stage-card__meta {
  margin: 0;
  color: #696b6f;
  font-size: 11px;
}

.stage-card__desc {
  margin: 2px 0 0;
  color: #646566;
  font-size: 11px;
  line-height: 1.6;
}

.codex-deco-list,
.milestone-list {
  display: flex;
  margin: 0;
  padding: 0;
  flex-direction: column;
  gap: 10px;
  list-style: none;
}

.codex-deco {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px;
  border-radius: 14px;
  background: #fffaf2;
}

.codex-deco__icon {
  display: flex;
  width: 34px;
  height: 34px;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  background: #fff1d9;
  color: #8a5a14;
  font-size: 17px;
}

.codex-deco__main {
  min-width: 0;
  flex: 1;
}

.codex-deco__name {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 13px;
  font-weight: 600;
}

.codex-deco__tag {
  padding: 1px 7px;
  border-radius: 999px;
  background: #07c160;
  color: #fff;
  font-size: 10px;
  font-weight: 500;
}

.codex-deco__tag--plain {
  background: #fff1d9;
  color: #8a5a14;
}

.codex-deco__desc {
  margin: 3px 0 0;
  color: #696b6f;
  font-size: 11px;
}

.codex-deco__actions {
  flex: none;
}

.feast-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 14px;
  background: #fdf6ff;
}

.feast-card__icon {
  display: flex;
  width: 38px;
  height: 38px;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  background: #f4e8ff;
  color: #6d28d9;
  font-size: 19px;
}

.feast-card__main {
  min-width: 0;
}

.feast-card__name {
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.feast-card__name span {
  color: #6d28d9;
  font-size: 11px;
  font-weight: 500;
}

.feast-card__meta {
  margin: 4px 0 0;
  color: #696b6f;
  font-size: 11px;
  line-height: 1.6;
}

.milestone-list {
  margin-top: 12px;
}

.milestone-item {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #323233;
  font-size: 12px;
}

.milestone-item span {
  margin-left: auto;
  color: #696b6f;
  font-size: 11px;
}

.codex-footer {
  margin: 4px 20px 16px;
  color: #696b6f;
  font-size: 11px;
  line-height: 1.6;
  text-align: center;
}

.ach-progress {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ach-progress :deep(.van-progress) {
  flex: 1;
}

.ach-progress__text {
  flex: none;
  color: #646566;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
}

.ach-filters {
  display: flex;
  gap: 8px;
  margin: 14px 0 12px;
}

.ach-filter {
  padding: 5px 12px;
  border: 1px solid #ebedf0;
  border-radius: 999px;
  background: #fff;
  color: #646566;
  font-size: 12px;
}

.ach-filter--active {
  border-color: rgba(7, 193, 96, 0.35);
  background: #eef8f2;
  color: #056c37;
  font-weight: 600;
}

.ach-grid {
  display: grid;
  margin: 0;
  padding: 0;
  gap: 10px;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  list-style: none;
}

.ach-card {
  display: flex;
  min-height: 132px;
  padding: 10px 8px;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  border-radius: 14px;
  background: #fafcfb;
  /* 28 张卡超出一屏：跳过屏外卡片的布局与绘制，首次进入图鉴更快 */
  content-visibility: auto;
  contain-intrinsic-size: 132px;
  text-align: center;
}

.ach-card--locked {
  background: #f7f8fa;
}

.ach-badge {
  display: flex;
  width: 40px;
  height: 40px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #eef8f2;
  color: #07c160;
  font-size: 22px;
}

.ach-badge--rare {
  background: #eef5fe;
  color: #0a63b8;
}

.ach-badge--epic {
  background: #fff3ec;
  color: #a85e1c;
}

.ach-badge--legendary {
  background: #f3ecff;
  box-shadow: 0 0 0 1px rgba(242, 193, 78, 0.55);
  color: #7232dd;
}

.ach-badge--locked {
  background: #ebedf0;
  box-shadow: none;
  color: #696b6f;
}

.ach-name {
  margin: 2px 0 0;
  color: #323233;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.4;
}

.ach-card--locked .ach-name {
  color: #696b6f;
}

.ach-rarity {
  margin: 0;
  color: #696b6f;
  font-size: 10px;
}

.ach-condition {
  margin: 0;
  color: #696b6f;
  font-size: 10px;
  line-height: 1.5;
}

.ach-progress-text {
  margin: 0;
  color: #696b6f;
  font-size: 10px;
  font-variant-numeric: tabular-nums;
}

.ach-note {
  margin: 12px 0 0;
  color: #696b6f;
  font-size: 10px;
  line-height: 1.6;
  text-align: center;
}

.codex-deco__locked {
  color: #696b6f;
  font-size: 11px;
}

.ach-detail {
  padding: 20px 20px calc(16px + env(safe-area-inset-bottom));
}

.ach-detail__head {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ach-detail__title {
  margin: 0;
  font-size: 18px;
}

.ach-detail__meta {
  margin: 4px 0 0;
  color: #696b6f;
  font-size: 11px;
}

.ach-detail__condition {
  margin: 14px 0 10px;
  color: #646566;
  font-size: 12px;
  line-height: 1.6;
}

.ach-detail__time {
  margin: 10px 0 0;
  color: #646566;
  font-size: 12px;
}

.ach-evidence {
  margin-top: 14px;
  padding: 12px;
  border-radius: 12px;
  background: #f7f8fa;
}

.ach-evidence__title {
  margin: 0 0 6px;
  color: #323233;
  font-size: 12px;
  font-weight: 600;
}

.ach-evidence__list {
  margin: 0;
  padding-left: 16px;
  color: #646566;
  font-size: 11px;
  line-height: 1.8;
}

.ach-detail__note {
  margin: 16px 0 12px;
  color: #696b6f;
  font-size: 11px;
  line-height: 1.6;
}

.role-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.role-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 8px;
  border: 1px solid #e4e6eb;
  border-radius: 14px;
  background: #fff;
}

.role-card--current {
  border-color: #07c160;
}

.role-card--locked :deep(.pet-avatar) {
  opacity: 0.22;
}

.role-card__name {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  color: #323233;
  font-size: 13px;
  font-weight: 600;
}

.role-card__meta {
  margin: 0;
  color: #696b6f;
  font-size: 11px;
}
</style>
