<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'

import { DECORATIONS, FEAST_GRANTS, findFood } from '@/config/commerce'
import { STAGE_FORMS, STAGE_LABELS } from '@/constants/score'
import { ROUTE_PATHS } from '@/constants/tabs'
import { ECONOMY } from '@/domain/economy'
import { useAppStore } from '@/stores/useAppStore'
import PetAvatar from '@/ui/components/PetAvatar.vue'
import SectionCard from '@/ui/components/SectionCard.vue'
import { useFeedback } from '@/ui/composables/useFeedback'

const app = useAppStore()
const router = useRouter()
const { show } = useFeedback()
const projection = computed(() => app.projection)

const EQUIP_ERRORS: Record<string, string> = {
  unknown_decoration: '装饰不存在',
  not_owned: '还没有这个装饰，先去商城兑换',
}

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

const ownedSet = computed(() => new Set(projection.value.ownedDecorations))
const decorationCards = computed(() =>
  DECORATIONS.map((decoration) => ({
    ...decoration,
    owned: ownedSet.value.has(decoration.id),
    equipped: projection.value.equippedDecoration === decoration.id,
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

const collectedStages = computed(
  () => stageCards.value.filter((stage) => stage.unlocked).length,
)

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
          阶段形态 {{ collectedStages }}/4 · 装饰
          {{ projection.ownedDecorations.length }}/{{ DECORATIONS.length }} · 特别料理
          {{ feastGrants.total }}
        </p>
      </div>
    </header>

    <SectionCard title="阶段形态" subtitle="3 / 10 / 30 / 100 天解锁，只换外观不改数值">
      <ul class="stage-grid">
        <li
          v-for="stage in stageCards"
          :key="stage.index"
          class="stage-card"
          :class="{ 'stage-card--locked': !stage.unlocked, 'stage-card--current': stage.current }"
        >
          <div class="stage-card__art">
            <PetAvatar
              :mood="stage.unlocked ? projection.mood : 'normal'"
              :stage-index="stage.index"
              size="md"
            />
            <span v-if="!stage.unlocked" class="stage-card__lock">
              <van-icon name="lock" /> 未解锁
            </span>
          </div>
          <p class="stage-card__name">
            阶段 {{ stage.index + 1 }} · {{ stage.name }}
            <span v-if="stage.current" class="stage-card__badge">当前</span>
          </p>
          <p class="stage-card__meta">{{ stage.label }} · {{ stage.days }} 天 · 亲密度 {{ stage.intimacy }}</p>
          <p class="stage-card__desc">{{ stage.summary }}</p>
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
              <span v-else-if="decoration.owned" class="codex-deco__tag codex-deco__tag--plain">已拥有</span>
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
            <van-button v-else size="small" round plain type="warning" @click="goShop">
              {{ decoration.costStars }} 星
            </van-button>
          </div>
        </li>
      </ul>
    </SectionCard>

    <SectionCard title="特别料理" subtitle="不售卖，只由进化与里程碑赠送">
      <div v-if="feast" class="feast-card">
        <span class="feast-card__icon"><van-icon :name="feast.icon" /></span>
        <div class="feast-card__main">
          <p class="feast-card__name">{{ feast.name }} <span>+{{ feast.intimacy }} 亲密度</span></p>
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
  color: #969799;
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
  color: #969799;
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
  background: #07c160;
  color: #fff;
  font-size: 10px;
  font-weight: 500;
}

.stage-card__meta {
  margin: 0;
  color: #969799;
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
  color: #e09a2d;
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
  color: #b4741c;
}

.codex-deco__desc {
  margin: 3px 0 0;
  color: #969799;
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
  color: #8b5cf6;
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
  color: #8b5cf6;
  font-size: 11px;
  font-weight: 500;
}

.feast-card__meta {
  margin: 4px 0 0;
  color: #969799;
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
  color: #969799;
  font-size: 11px;
}

.codex-footer {
  margin: 4px 20px 16px;
  color: #969799;
  font-size: 11px;
  line-height: 1.6;
  text-align: center;
}
</style>
