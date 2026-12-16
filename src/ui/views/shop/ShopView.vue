<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import { DECORATIONS, FOODS, INVENTORY_LIMIT } from '@/config/commerce'
import { ROUTE_PATHS } from '@/constants/tabs'
import { useAppStore } from '@/stores/useAppStore'
import SectionCard from '@/ui/components/SectionCard.vue'
import { useFeedback } from '@/ui/composables/useFeedback'

const app = useAppStore()
const router = useRouter()
const { show } = useFeedback()
const busy = ref(false)

const projection = computed(() => app.projection)
const restockPlan = computed(() => app.restockPlan)
const ownedSet = computed(() => new Set(projection.value.ownedDecorations))

const PURCHASE_ERRORS: Record<string, string> = {
  unknown_food: '食物不存在',
  not_purchasable: '这份食物不售卖',
  locked: '达到 Lv.2 后解锁',
  daily_limit_reached: '今天的限购已用完',
  inventory_full: `库存上限 ${INVENTORY_LIMIT} 份，先喂掉一些`,
  insufficient_balance: '积分不够，先去打卡',
  invalid_quantity: '购买份数不合法',
  unknown_decoration: '装饰不存在',
  already_owned: '已经拥有这个装饰',
  insufficient_stars: '星星不够，先攒一攒',
}

const foodCards = computed(() =>
  FOODS.map((food) => {
    const purchasedToday = projection.value.todayPurchases[food.id] ?? 0
    const stock = projection.value.inventoryQuantities[food.id] ?? 0
    const locked = projection.value.reachedStageCount < food.unlockStageCount
    const dailyReached = food.dailyLimit !== null && purchasedToday >= food.dailyLimit
    return {
      ...food,
      purchasedToday,
      stock,
      locked,
      dailyReached,
      canBuy:
        food.purchasable &&
        !locked &&
        !dailyReached &&
        !busy.value &&
        projection.value.balance >= food.points &&
        projection.value.inventoryTotal < INVENTORY_LIMIT,
    }
  }),
)

const decorationCards = computed(() =>
  DECORATIONS.map((decoration) => ({
    ...decoration,
    owned: ownedSet.value.has(decoration.id),
    equipped: projection.value.equippedDecoration === decoration.id,
    canBuy: !ownedSet.value.has(decoration.id) && projection.value.stars >= decoration.costStars,
  })),
)

function goBack() {
  void router.push(ROUTE_PATHS.pet)
}

async function handleRestock() {
  if (busy.value) return
  busy.value = true
  try {
    const plan = await app.restock()
    if (plan.servings === 0) {
      show(plan.needed === 0 ? '今日已喂满，不用补货' : '积分不足，先攒点分', 'error')
      return
    }
    show(`已补 ${plan.servings} 份 · 花费 ${plan.totalCost} 积分`)
  } finally {
    busy.value = false
  }
}

async function handleBuyFood(foodId: string) {
  if (busy.value) return
  busy.value = true
  try {
    const result = await app.buyFood(foodId, 1)
    if (!result.ok) {
      show(PURCHASE_ERRORS[result.reason] ?? '兑换失败，请重试', 'error')
      return
    }
    show(`已兑换 ${result.plan.foodName} ×${result.plan.quantity} · -${result.plan.totalCost} 分`)
  } finally {
    busy.value = false
  }
}

async function handleBuyDecoration(decorationId: string) {
  if (busy.value) return
  busy.value = true
  try {
    const result = await app.buyDecoration(decorationId)
    if (!result.ok) {
      show(PURCHASE_ERRORS[result.reason] ?? '兑换失败，请重试', 'error')
      return
    }
    show(`已拥有 ${result.decorationName} · -${result.costStars} 星`)
  } finally {
    busy.value = false
  }
}

async function handleEquip(decorationId: string) {
  if (busy.value) return
  busy.value = true
  try {
    const isEquipped = projection.value.equippedDecoration === decorationId
    const result = await app.equipDecoration(isEquipped ? null : decorationId)
    if (!result.ok) {
      show(isEquipped ? '摘下失败，请重试' : '佩戴失败，请重试', 'error')
      return
    }
    show(isEquipped ? '已摘下装饰' : '已佩戴装饰，只改外观')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="page shop-page">
    <header class="shop-header">
      <button class="shop-header__back" type="button" aria-label="返回养成" @click="goBack">
        <van-icon name="arrow-left" />
      </button>
      <div class="shop-header__titles">
        <h1 class="shop-header__title">商城</h1>
        <p class="shop-header__subtitle">食物用积分，装饰用星星，装饰不影响成长数值</p>
      </div>
    </header>

    <div class="wallet">
      <div class="wallet__item">
        <span class="wallet__label">积分</span>
        <span class="wallet__value">{{ projection.balance }}</span>
      </div>
      <div class="wallet__item">
        <span class="wallet__label">星星</span>
        <span class="wallet__value wallet__value--star">{{ projection.stars }}</span>
      </div>
      <div class="wallet__item">
        <span class="wallet__label">库存</span>
        <span class="wallet__value">{{ projection.inventoryTotal }}/{{ INVENTORY_LIMIT }}</span>
      </div>
    </div>

    <SectionCard
      title="一键补货"
      :subtitle="`按今日还能喂 ${app.feedsRemaining} 次自动组合，喂不完的留着明天`"
    >
      <template #extra>
        <span class="restock-cost">
          {{ restockPlan.servings > 0 ? `-${restockPlan.totalCost} 分` : '—' }}
        </span>
      </template>

      <ul v-if="restockPlan.lines.length > 0" class="restock-list">
        <li v-for="line in restockPlan.lines" :key="line.foodId" class="restock-list__item">
          <span>{{ line.foodName }} ×{{ line.quantity }}</span>
          <span class="restock-list__cost">{{ line.subtotal }} 分</span>
        </li>
      </ul>
      <p v-else class="shop-hint">
        {{
          restockPlan.needed === 0
            ? '今天已经喂满 3 次，或者库存已到上限，不需要补货。'
            : '积分不足，攒够积分再来补货吧。'
        }}
      </p>

      <p v-if="restockPlan.shortfall > 0 && restockPlan.servings > 0" class="shop-hint">
        受积分 / 限购 / 库存上限限制，还差 {{ restockPlan.shortfall }} 份没补上。
      </p>

      <van-button
        type="primary"
        round
        block
        :disabled="restockPlan.servings === 0 || busy"
        @click="handleRestock"
      >
        {{ restockPlan.servings > 0 ? `一键补货 ${restockPlan.servings} 份` : '暂无可补货组合' }}
      </van-button>
    </SectionCard>

    <SectionCard title="食物" subtitle="每日 3 次喂养，库存不过期，先进先出消耗">
      <ul class="food-list">
        <li v-for="food in foodCards" :key="food.id" class="food-card">
          <div class="food-card__head">
            <span class="food-card__icon"><van-icon :name="food.icon" /></span>
            <div class="food-card__main">
              <p class="food-card__name">
                {{ food.name }}
                <span v-if="food.stock > 0" class="food-card__stock">库存 {{ food.stock }}</span>
              </p>
              <p class="food-card__meta">
                {{ food.purchasable ? `${food.points} 分 · 亲密度 +${food.intimacy}` : '不售卖' }}
                <template v-if="food.dailyLimit !== null">
                  · 今日已购 {{ food.purchasedToday }}/{{ food.dailyLimit }}
                </template>
              </p>
              <p class="food-card__desc">{{ food.description }}</p>
            </div>
          </div>
          <div class="food-card__actions">
            <span v-if="food.locked" class="food-card__tag">Lv.2 解锁</span>
            <span v-else-if="!food.purchasable" class="food-card__tag">里程碑 / 进化赠送</span>
            <span v-else-if="food.dailyReached" class="food-card__tag">今日已限购</span>
            <van-button
              v-else
              size="small"
              type="primary"
              round
              plain
              :disabled="!food.canBuy"
              @click="handleBuyFood(food.id)"
            >
              兑换 1 份
            </van-button>
          </div>
        </li>
      </ul>
    </SectionCard>

    <SectionCard title="装饰" subtitle="只用星星兑换，不影响天数 / 亲密度 / 积分">
      <ul class="deco-list">
        <li v-for="decoration in decorationCards" :key="decoration.id" class="deco-card">
          <span class="deco-card__icon"><van-icon :name="decoration.icon" /></span>
          <div class="deco-card__main">
            <p class="deco-card__name">
              {{ decoration.name }}
              <span v-if="decoration.equipped" class="deco-card__equipped">佩戴中</span>
            </p>
            <p class="deco-card__desc">{{ decoration.description }}</p>
          </div>
          <div class="deco-card__actions">
            <van-button
              v-if="decoration.owned"
              size="small"
              round
              :plain="!decoration.equipped"
              :type="decoration.equipped ? 'default' : 'primary'"
              :disabled="busy"
              @click="handleEquip(decoration.id)"
            >
              {{ decoration.equipped ? '摘下' : '佩戴' }}
            </van-button>
            <van-button
              v-else
              size="small"
              round
              type="warning"
              :disabled="!decoration.canBuy || busy"
              @click="handleBuyDecoration(decoration.id)"
            >
              {{ decoration.costStars }} 星
            </van-button>
          </div>
        </li>
      </ul>
    </SectionCard>

    <p class="shop-footer">食物与装饰的兑换、库存、喂养都会写入事件表，重开应用后一致。</p>
  </section>
</template>

<style scoped>
.shop-header {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 16px 16px;
}

.shop-header__back {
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

.shop-header__titles {
  min-width: 0;
}

.shop-header__title {
  margin: 0;
  font-size: 22px;
  font-weight: 700;
}

.shop-header__subtitle {
  margin: 4px 0 0;
  color: #696B6F;
  font-size: 12px;
}

.wallet {
  display: flex;
  gap: 10px;
  margin: 0 16px 14px;
}

.wallet__item {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
  padding: 12px;
  border-radius: 14px;
  background: #fff;
  box-shadow: 0 6px 20px rgba(100, 101, 102, 0.06);
}

.wallet__label {
  color: #696B6F;
  font-size: 11px;
}

.wallet__value {
  font-size: 18px;
  font-weight: 700;
}

.wallet__value--star {
  color: #8A5A14;
}

.restock-cost {
  color: #C6001A;
  font-size: 12px;
  font-weight: 600;
}

.restock-list {
  margin: 0 0 10px;
  padding: 0;
  list-style: none;
}

.restock-list__item {
  display: flex;
  justify-content: space-between;
  padding: 6px 0;
  border-bottom: 1px dashed #f2f3f5;
  font-size: 13px;
}

.restock-list__cost {
  color: #696B6F;
}

.shop-hint {
  margin: 0 0 12px;
  color: #696B6F;
  font-size: 12px;
  line-height: 1.6;
}

.food-list,
.deco-list {
  display: flex;
  margin: 0;
  padding: 0;
  flex-direction: column;
  gap: 12px;
  list-style: none;
}

.food-card {
  padding: 12px;
  border-radius: 14px;
  background: #fafcfb;
}

.food-card__head {
  display: flex;
  gap: 10px;
}

.food-card__icon,
.deco-card__icon {
  display: flex;
  width: 36px;
  height: 36px;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  background: #eef8f2;
  color: #056C37;
  font-size: 18px;
}

.deco-card__icon {
  background: #fff8ec;
  color: #8A5A14;
}

.food-card__main,
.deco-card__main {
  min-width: 0;
  flex: 1;
}

.food-card__name,
.deco-card__name {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 14px;
  font-weight: 600;
}

.food-card__stock {
  padding: 1px 7px;
  border-radius: 999px;
  background: #eef8f2;
  color: #056C37;
  font-size: 11px;
  font-weight: 500;
}

.food-card__meta {
  margin: 4px 0 0;
  color: #646566;
  font-size: 12px;
}

.food-card__desc,
.deco-card__desc {
  margin: 4px 0 0;
  color: #696B6F;
  font-size: 11px;
  line-height: 1.6;
}

.food-card__actions {
  display: flex;
  justify-content: flex-end;
  margin-top: 8px;
}

.food-card__tag {
  color: #696B6F;
  font-size: 12px;
}

.deco-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 14px;
  background: #fffaf2;
}

.deco-card__actions {
  flex: none;
}

.deco-card__equipped {
  padding: 1px 7px;
  border-radius: 999px;
  background: #07c160;
  color: #fff;
  font-size: 10px;
  font-weight: 500;
}

.shop-footer {
  margin: 4px 20px 16px;
  color: #696B6F;
  font-size: 11px;
  line-height: 1.6;
  text-align: center;
}
</style>
