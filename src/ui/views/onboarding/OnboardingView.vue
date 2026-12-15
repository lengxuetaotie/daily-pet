<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'

import { HABIT_TEMPLATES, type HabitTemplate } from '@/config/onboarding'
import { APP_VERSION } from '@/constants/app'
import { ROUTE_PATHS } from '@/constants/tabs'
import { useAppStore } from '@/stores/useAppStore'
import HabitEditorPopup, { type HabitDraft } from '@/ui/components/HabitEditorPopup.vue'
import PetAvatar from '@/ui/components/PetAvatar.vue'
import { useFeedback } from '@/ui/composables/useFeedback'

const app = useAppStore()
const router = useRouter()
const { show } = useFeedback()

const STEP_LABELS = ['欢迎', '宠物', '习惯', '提醒', '完成'] as const

const stepIndex = ref(0)
const isDone = computed(() => stepIndex.value === STEP_LABELS.length - 1)

const petName = ref(app.pet?.name ?? app.settings.petName)
const selectedTemplateId = ref<string | null>(null)
const onboardingHabitId = ref<string | null>(null)
const habitEditorVisible = ref(false)
const submitting = ref(false)

const currentTime = app.settings.reminderTime.split(':')
const timeDraft = ref<string[]>([currentTime[0] ?? '21', currentTime[1] ?? '00'])

const activeHabits = computed(() => app.activeHabits)
const canContinueHabit = computed(() => activeHabits.value.length > 0)
const reminderTimeText = computed(() => app.settings.reminderTime)
const isWebPreview = computed(() => app.reminderCapability === 'web')
const reminderSummary = computed(() => {
  if (!app.settings.reminderEnabled) return '未开启，可随时开启'
  if (isWebPreview.value) return '已保存，安装 Android 版后生效'
  if (app.reminderStatus === 'denied') return '系统权限被拒绝，可到设置里开启'
  if (app.reminderStatus === 'scheduled') return '已开启'
  return '已开启'
})

onMounted(() => {
  // 已完成引导，或已有使用痕迹的老用户，不应再看到引导
  if (!app.projection.onboardingRequired) void router.replace(ROUTE_PATHS.home)
})

async function goNext() {
  if (stepIndex.value === 1) {
    const trimmed = petName.value.trim()
    if (!trimmed) {
      show('先给团子起个名字', 'error')
      return
    }
    const ok = await app.updatePetName(trimmed)
    if (!ok) {
      show('名字不能为空', 'error')
      return
    }
  }

  if (stepIndex.value === 2 && !canContinueHabit.value) {
    show('先选一个模板，或自己填一个习惯', 'error')
    return
  }

  stepIndex.value += 1
}

function goBack() {
  if (stepIndex.value > 0) stepIndex.value -= 1
}

function toHabitInput(template: HabitTemplate) {
  return {
    name: template.name,
    icon: template.icon,
    color: template.color,
    type: template.type,
    target: template.target,
  }
}

async function saveHabit(draft: HabitDraft): Promise<boolean> {
  if (onboardingHabitId.value) {
    const updated = await app.updateHabit(onboardingHabitId.value, draft)
    if (updated.ok) return true
    show(updated.reason === 'invalid_target' ? '目标次数不在允许范围内' : '保存失败，请重试', 'error')
    return false
  }

  const added = await app.addHabit(draft)
  if (!added.ok) {
    show(added.reason === 'limit_reached' ? '已有 3 个习惯，可先归档再添加' : '保存失败，请重试', 'error')
    return false
  }
  onboardingHabitId.value = added.habit.id
  return true
}

async function chooseTemplate(template: HabitTemplate) {
  selectedTemplateId.value = template.id
  if (await saveHabit(toHabitInput(template))) {
    show(`已添加「${template.name}」`)
  }
}

async function handleHabitSubmit(draft: HabitDraft) {
  habitEditorVisible.value = false
  selectedTemplateId.value = null
  if (await saveHabit(draft)) show('已添加自定义习惯')
}

async function enableReminderAndNext() {
  const [hour, minute] = timeDraft.value
  const ok = await app.updateSettings({
    reminderEnabled: true,
    reminderTime: `${hour}:${minute}`,
  })
  if (!ok) {
    show('提醒时间不合法', 'error')
    return
  }
  stepIndex.value += 1
}

function skipReminderStep() {
  stepIndex.value += 1
}

async function finishOnboarding(target: string) {
  if (submitting.value) return
  submitting.value = true
  try {
    await app.completeOnboarding({ skipped: false })
    void router.replace(target)
  } finally {
    submitting.value = false
  }
}

async function skipOnboarding() {
  if (submitting.value) return
  submitting.value = true
  try {
    // 跳过时也保留已经填好的名字，避免用户白填
    const trimmed = petName.value.trim()
    if (trimmed && trimmed !== app.pet?.name) await app.updatePetName(trimmed)
    await app.completeOnboarding({ skipped: true })
    void router.replace(ROUTE_PATHS.home)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <section class="onboarding">
    <header class="onboarding__top">
      <button v-if="stepIndex > 0 && !isDone" class="onboarding__link" type="button" @click="goBack">
        <van-icon name="arrow-left" size="12" />
        上一步
      </button>
      <span v-else />
      <button v-if="!isDone" class="onboarding__link onboarding__link--muted" type="button" @click="skipOnboarding">
        跳过引导
      </button>
    </header>

    <div class="onboarding__progress" :aria-label="`第 ${stepIndex + 1} 步，共 ${STEP_LABELS.length} 步`">
      <span
        v-for="(label, index) in STEP_LABELS"
        :key="label"
        class="onboarding__dot"
        :class="{ 'onboarding__dot--active': index <= stepIndex }"
      />
    </div>

    <main class="onboarding__body">
      <template v-if="stepIndex === 0">
        <p class="onboarding__eyebrow">每天一点点</p>
        <h1 class="onboarding__title">欢迎来到宠物打卡</h1>
        <p class="onboarding__text">完成今天的习惯，攒下积分与亲密度，团子会慢慢长大。</p>
        <div class="onboarding__hero">
          <PetAvatar mood="happy" :stage-index="0" size="lg" />
          <span class="onboarding__hero-name">团子</span>
        </div>
        <ul class="onboarding__list">
          <li>不追求一次做完，先从一个习惯开始。</li>
          <li>打卡每天结算一次，20 秒就能完成。</li>
          <li>数据只存在本机，可随时导出备份。</li>
        </ul>
      </template>

      <template v-else-if="stepIndex === 1">
        <p class="onboarding__eyebrow">第 2 步</p>
        <h1 class="onboarding__title">给团子起个名字</h1>
        <p class="onboarding__text">它会一直记得你叫它的名字，之后也能在「我的」里修改。</p>
        <div class="onboarding__hero">
          <PetAvatar mood="happy" :stage-index="0" size="md" />
        </div>
        <div class="onboarding__card">
          <van-field
            v-model="petName"
            label="名字"
            placeholder="例如：团子、豆包"
            maxlength="8"
            show-word-limit
            clearable
          />
        </div>
      </template>

      <template v-else-if="stepIndex === 2">
        <p class="onboarding__eyebrow">第 3 步</p>
        <h1 class="onboarding__title">创建第一个习惯</h1>
        <p class="onboarding__text">选一个常见模板，或者自己填一个。计数型与周目标也算同一个习惯，不会额外发分。</p>

        <div class="onboarding__templates">
          <button
            v-for="template in HABIT_TEMPLATES"
            :key="template.id"
            class="onboarding__template"
            :class="{ 'onboarding__template--active': selectedTemplateId === template.id }"
            type="button"
            @click="chooseTemplate(template)"
          >
            <span
              class="onboarding__template-icon"
              :style="{ backgroundColor: `${template.color}1f`, color: template.color }"
            >
              <van-icon :name="template.icon" size="18" />
            </span>
            <span class="onboarding__template-main">
              <span class="onboarding__template-name">{{ template.name }}</span>
              <span class="onboarding__template-hint">{{ template.hint }}</span>
            </span>
            <van-icon
              v-if="selectedTemplateId === template.id"
              name="checked"
              size="16"
              class="onboarding__template-check"
            />
          </button>
        </div>

        <van-button class="onboarding__custom" size="small" plain round icon="edit" @click="habitEditorVisible = true">
          自己填一个
        </van-button>

        <div v-if="activeHabits.length > 0" class="onboarding__card">
          <p class="onboarding__card-title">已创建的习惯</p>
          <div v-for="habit in activeHabits" :key="habit.id" class="onboarding__habit">
            <van-icon :name="habit.icon" :color="habit.color" />
            <span>{{ habit.name }}</span>
          </div>
        </div>
        <p v-else class="onboarding__hint">先选一个模板，或点「自己填一个」。</p>
      </template>

      <template v-else-if="stepIndex === 3">
        <p class="onboarding__eyebrow">第 4 步</p>
        <h1 class="onboarding__title">设一个提醒时间</h1>
        <p class="onboarding__text">每天一次温和提示，不催不逼。之后可以在「我的」里随时修改或关闭。</p>

        <div class="onboarding__card onboarding__card--picker">
          <van-time-picker v-model="timeDraft" title="提醒时间" />
        </div>

        <p class="onboarding__hint">
          <template v-if="isWebPreview">当前是网页预览，只会保存时间配置；安装 Android 版后会按时弹出系统通知。</template>
          <template v-else>开启后会请求一次通知权限，拒绝也不影响打卡。</template>
        </p>
      </template>

      <template v-else>
        <p class="onboarding__eyebrow">准备就绪</p>
        <h1 class="onboarding__title">开始吧</h1>
        <div class="onboarding__hero">
          <PetAvatar mood="happy" :stage-index="0" size="md" />
        </div>
        <div class="onboarding__card onboarding__card--gift">
          <p class="onboarding__gift-title">
            <van-icon name="gift-o" />
            已赠送 2 份基础干粮
          </p>
          <p class="onboarding__gift-text">它们已经在你的存粮里，不用先花积分。</p>
        </div>
        <ul class="onboarding__list">
          <li><strong>怎么喂养：</strong>今日页下方的「喂养」卡片，有存粮时点一下就能喂团子，亲密度 +10。</li>
          <li><strong>去哪里看商城：</strong>养成页 →「商城」，也能从今日页的「进入商城」直达；可一键补货、兑换食物和装饰。</li>
        </ul>
        <p class="onboarding__hint">
          提醒：每天 {{ reminderTimeText }} · {{ reminderSummary }} · 版本 {{ APP_VERSION }}
        </p>
      </template>
    </main>

    <footer class="onboarding__footer">
      <template v-if="stepIndex === 0">
        <van-button block round type="primary" @click="stepIndex = 1">开始设置</van-button>
      </template>
      <template v-else-if="stepIndex === 1 || stepIndex === 2">
        <van-button block round type="primary" @click="goNext">下一步</van-button>
      </template>
      <template v-else-if="stepIndex === 3">
        <van-button block round plain @click="skipReminderStep">暂时跳过</van-button>
        <van-button block round type="primary" @click="enableReminderAndNext">开启提醒</van-button>
      </template>
      <template v-else>
        <van-button block round type="primary" :loading="submitting" @click="finishOnboarding(ROUTE_PATHS.home)">
          去今日页开始打卡
        </van-button>
        <van-button block round plain :loading="submitting" @click="finishOnboarding(ROUTE_PATHS.shop)">
          先去商城看看
        </van-button>
      </template>
    </footer>

    <HabitEditorPopup
      v-model:show="habitEditorVisible"
      :habit="null"
      @submit="handleHabitSubmit"
    />
  </section>
</template>

<style scoped>
.onboarding {
  box-sizing: border-box;
  display: flex;
  min-height: 100vh;
  flex-direction: column;
  padding: calc(10px + env(safe-area-inset-top)) 20px calc(16px + env(safe-area-inset-bottom));
  background: linear-gradient(180deg, #f4fbf7 0%, #f7f8fa 32%);
}

.onboarding__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 32px;
}

.onboarding__link {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px;
  border: none;
  background: none;
  color: #646566;
  font: inherit;
  font-size: 13px;
}

.onboarding__link--muted {
  color: #969799;
}

.onboarding__progress {
  display: flex;
  justify-content: center;
  gap: 6px;
  margin: 10px 0 18px;
}

.onboarding__dot {
  width: 18px;
  height: 4px;
  border-radius: 999px;
  background: #e6e8eb;
  transition: background 0.2s ease;
}

.onboarding__dot--active {
  background: #07c160;
}

.onboarding__body {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 12px;
  padding-bottom: 20px;
}

.onboarding__eyebrow {
  margin: 0;
  color: #07a854;
  font-size: 12px;
  letter-spacing: 0.04em;
}

.onboarding__title {
  margin: 0;
  font-size: 26px;
  font-weight: 700;
  line-height: 1.25;
}

.onboarding__text {
  margin: 0;
  color: #646566;
  font-size: 13px;
  line-height: 1.7;
}

.onboarding__hero {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 0 4px;
}

.onboarding__hero-name {
  color: #646566;
  font-size: 13px;
}

.onboarding__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding-left: 18px;
  color: #646566;
  font-size: 13px;
  line-height: 1.7;
}

.onboarding__list strong {
  color: #323233;
}

.onboarding__card {
  padding: 12px 14px;
  border-radius: 16px;
  background: #fff;
  box-shadow: 0 4px 16px rgba(100, 101, 102, 0.06);
}

.onboarding__card--picker {
  padding: 4px 0 0;
}

.onboarding__card--gift {
  background: #f0fbf5;
}

.onboarding__card-title {
  margin: 0 0 8px;
  color: #969799;
  font-size: 12px;
}

.onboarding__gift-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0 0 6px;
  color: #07a854;
  font-size: 14px;
  font-weight: 600;
}

.onboarding__gift-text {
  margin: 0;
  color: #646566;
  font-size: 12px;
  line-height: 1.6;
}

.onboarding__templates {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.onboarding__template {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border: 1px solid #ebedf0;
  border-radius: 14px;
  background: #fff;
  color: inherit;
  font: inherit;
  text-align: left;
}

.onboarding__template--active {
  border-color: rgba(7, 193, 96, 0.5);
  background: rgba(7, 193, 96, 0.06);
}

.onboarding__template-icon {
  display: flex;
  width: 34px;
  height: 34px;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
}

.onboarding__template-main {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 2px;
}

.onboarding__template-name {
  font-size: 14px;
  font-weight: 600;
}

.onboarding__template-hint {
  color: #969799;
  font-size: 11px;
}

.onboarding__template-check {
  color: #07c160;
}

.onboarding__custom {
  align-self: flex-start;
}

.onboarding__habit {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  color: #323233;
  font-size: 14px;
}

.onboarding__hint {
  margin: 0;
  color: #969799;
  font-size: 12px;
  line-height: 1.7;
}

.onboarding__footer {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-top: 8px;
}
</style>
