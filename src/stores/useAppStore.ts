import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { appRepo } from '@/data/repositories/appRepo'
import { META_KEYS } from '@/data/repositories/metaRepo'
import { prepareImport, type ImportPlan, type ImportPlanResult } from '@/data/transfer/importPlan'
import { snapshotFileName } from '@/data/transfer/serialize'
import type { AllHabitsStatus } from '@/domain/allHabits'
import {
  achievementDecorationIds,
  deriveAchievements,
  summarizeAchievements,
  type AchievementSummary,
  type AchievementView,
} from '@/domain/achievements'
import { resolveBackupStatus } from '@/domain/backup'
import { toLocalDateKey, toLocalISODateTime } from '@/domain/calendar'
import {
  buildCompanionProfiles,
  markActiveCompanion,
  planCompanionSwitch,
  resolveActiveRole,
  resolveMonthlyCompanion,
  type CompanionProfile,
  type MonthlyCompanion,
  type SwitchPlan,
} from '@/domain/companions'
import {
  buildMonthlyReview,
  listReviewMonths,
  resolveAutoReviewMonth,
  type FullMonthlyReview,
  type MonthlyReview,
} from '@/domain/monthlyReview'
import { toShareCardData, type ShareCardData } from '@/domain/shareCard'
import {
  settleCheckin,
  type CheckinSettlement,
  type CheckinSettlementResult,
} from '@/domain/checkin'
import {
  planDecorationEquip,
  planDecorationPurchase,
  planFeastGrants,
  planFoodPurchase,
  planRestock,
  planStarRewards,
  settleFeed,
  type DecorationEquipResult,
  type DecorationPurchaseResult,
  type FeedSettlementResult,
  type FoodPurchaseResult,
  type RestockPlan,
} from '@/domain/commerce'
import { ECONOMY } from '@/domain/economy'
import {
  DEFAULT_HABIT_TARGET,
  canAddHabit,
  isHabitType,
  isValidHabitName,
  isValidHabitTarget,
  nextHabitOrder,
  normalizeHabitName,
  normalizeHabitTarget,
} from '@/domain/habits'
import {
  countMakeupCards,
  listMissedDates,
  planMakeupCardGrant,
  settleMakeup,
  type MakeupPayment,
  type MakeupSettlementResult,
} from '@/domain/makeup'
import { projectAppState } from '@/domain/projection'
import {
  DEFAULT_PET_ROLE,
  normalizeRoleId,
  unlockedPetRoles,
} from '@/domain/petRoles'
import { createDefaultSettings, isValidReminderTime } from '@/domain/settings'
import { buildMonthHeatmap, type MonthHeatmap } from '@/domain/stats'
import { collectManualCheckinDates } from '@/domain/streak'
import type {
  AppEvent,
  Companion,
  Habit,
  HabitType,
  LocalDate,
  PetRoleId,
  PetState,
  Settings,
  StarReason,
} from '@/domain/types'
import { createId, getReminderCapability, now, syncDailyReminder, todayKey } from '@/platform'
import {
  requestPersistentStorage,
  type ReminderCapability,
  type ReminderSyncResult,
  type ReminderSyncStatus,
  type StoragePersistenceState,
} from '@/platform'

import { DEFAULT_PET_NAME } from '@/constants/app'
import { ALL_DECORATION_IDS } from '@/config/achievements'
import {
  DECORATION_IDS,
  FEAST_GRANTS,
  FOODS,
  INVENTORY_LIMIT,
  ONBOARDING_GRANT,
  PURCHASABLE_FOODS,
  STAR_REWARDS,
  findDecoration,
  findFood,
} from '@/config/commerce'
import { MAKEUP_CONFIG } from '@/config/makeup'

export type { ImportPlan, ImportPlanResult } from '@/data/transfer/importPlan'

export interface HabitInput {
  name: string
  icon: string
  color: string
  /** 缺省按每日布尔型，兼容旧调用方 */
  type?: HabitType
  target?: number
}

export type HabitMutationResult =
  | { ok: true; habit: Habit }
  | { ok: false; reason: 'invalid_name' | 'invalid_target' | 'limit_reached' | 'not_found' }

export interface ExportResult {
  filename: string
  content: string
}

/** 一键完成时被跳过的习惯；原因会写进提示，不静默吞掉 */
export interface BulkCheckinSkip {
  habitId: string
  name: string
  reason: 'weekly_goal_met' | 'already_checked' | 'blocked'
}

export interface BulkCheckinResult {
  ok: boolean
  /** busy = 上一次点击还在写库；nothing_pending = 今天已经没有待办 */
  reason: 'busy' | 'nothing_pending' | null
  /** 今天被完整完成的习惯（含被补满次数的计数型） */
  completedHabitIds: string[]
  /** 计数型习惯补满过程中额外写入的次数 */
  filledProgress: { habitId: string; name: string; steps: number }[]
  skipped: BulkCheckinSkip[]
  /** 本次新增积分（= 今日总分 - 操作前总分） */
  delta: number
  /** 操作后的今日总分 */
  total: number
  allHabits: AllHabitsStatus | null
  stageUp: boolean
}

/** 导入后的完整性核对：重新投影的结果要与导入预览一致 */
export interface ImportVerification {
  ok: boolean
  checkinDays: number
  intimacy: number
  stageCount: number
  mismatches: string[]
}

/**
 * 应用状态唯一容器：只做编排（调用 data 仓储 + 触发 projection 重算），
 * 积分、连续、阶段等规则全部在 domain 纯函数中计算。
 */
export const useAppStore = defineStore('app', () => {
  const pet = ref<PetState | null>(null)
  /** 伙伴列表：伙伴 #1 与 pet 同一身份，其余为补发 / 解锁得到 */
  const companions = ref<Companion[]>([])
  const habits = ref<Habit[]>([])
  const settings = ref<Settings>(createDefaultSettings())
  const events = ref<AppEvent[]>([])
  const maxStageReached = ref(0)
  const today = ref<LocalDate>(todayKey())
  const ready = ref(false)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pendingHabitId = ref<string | null>(null)
  const reminderCapability = ref<ReminderCapability>(getReminderCapability())
  const reminderStatus = ref<ReminderSyncStatus | 'unknown'>('unknown')
  /** 持久化存储的申请结果，仅用于排查；失败不提示、不阻断 */
  const storagePersistence = ref<StoragePersistenceState | 'unknown'>('unknown')

  const projection = computed(() =>
    projectAppState({
      events: events.value,
      habits: habits.value,
      today: today.value,
      maxStageReached: maxStageReached.value,
    }),
  )

  /** 成就状态只由事件流派生：不写事件、不落库、重放结果完全一致 */
  const achievements = computed<AchievementView[]>(() =>
    deriveAchievements(events.value, {
      habits: habits.value,
      foodIds: FOODS.map((food) => food.id),
      decorationIds: DECORATION_IDS,
      inventoryLimit: INVENTORY_LIMIT,
    }),
  )

  /** 在场主宠：以切换留痕为唯一真相，没有留痕时回落到设置里的选择 */
  const activeRole = computed<PetRoleId>(() => {
    const fallback = normalizeRoleId(settings.value.activeRoleId)
    const resolved = resolveActiveRole(companions.value, events.value, fallback)
    if (companions.value.some((companion) => companion.roleId === resolved)) return resolved
    return companions.value[0]?.roleId ?? DEFAULT_PET_ROLE
  })

  const activeCompanion = computed<Companion | null>(
    () => companions.value.find((companion) => companion.roleId === activeRole.value) ?? null,
  )

  /** 对外展示的名字：在场主宠优先，其次设置里的名字，最后默认糯米 */
  const petName = computed(
    () => activeCompanion.value?.name ?? pet.value?.name ?? settings.value.petName,
  )

  /** 伙伴页视图：已拥有 + 未解锁角色一起给出，切换不改任何数值 */
  const companionProfiles = computed<CompanionProfile[]>(() =>
    buildCompanionProfiles({
      companions: companions.value,
      events: events.value,
      totalCheckinDays: projection.value.totalCheckinDays,
      activeRoleId: activeRole.value,
      reachedStageCount: projection.value.reachedStageCount,
    }),
  )

  const achievementSummary = computed<AchievementSummary>(() =>
    summarizeAchievements(achievements.value),
  )
  /** 成就限定装饰并入可佩戴列表：奖励是投影结果，不需要发放路径 */
  const ownedDecorations = computed(() => {
    const owned = new Set(projection.value.ownedDecorations)
    for (const id of achievementDecorationIds(achievements.value)) owned.add(id)
    return [...owned]
  })
  const achievementSeenCount = ref(0)
  const hasNewAchievements = computed(
    () => achievementSummary.value.unlocked > achievementSeenCount.value,
  )
  /** 已经自动弹过月报的回顾月份；只做「本月不再自动出现」，不存月报数据 */
  const reviewAutoShownMonth = ref<string | null>(null)
  /** 数据页可回看的历史月份，最近在前 */
  const reviewMonths = computed(() => {
    if (!pet.value) return []
    return listReviewMonths({ firstUseDate: pet.value.createdAt.slice(0, 10), today: today.value })
  })

  const activeHabits = computed(() =>
    habits.value.filter((habit) => habit.archivedAt === null).sort((a, b) => a.order - b.order),
  )
  const canCreateHabit = computed(() => canAddHabit(habits.value))
  const isReady = computed(() => ready.value)

  /** 今日还能喂几次 */
  const feedsRemaining = computed(() =>
    Math.max(0, ECONOMY.feedDailyLimit - projection.value.fedCountToday),
  )

  /** 今日页原地喂养：有库存时自动吃最老批次 */
  const feeding = computed(() => ({
    dailyLimit: ECONOMY.feedDailyLimit,
    fedCountToday: projection.value.fedCountToday,
    remaining: feedsRemaining.value,
    inventoryTotal: projection.value.inventoryTotal,
    nextFood: findFood(projection.value.oldestFoodId),
  }))

  /** 库存为空且今日未拒绝时才提示一次「顺手补个货」 */
  const shouldPromptRestock = computed(
    () =>
      projection.value.inventoryTotal === 0 &&
      feedsRemaining.value > 0 &&
      settings.value.restockPromptDismissedDate !== today.value,
  )

  const restockPlan = computed<RestockPlan>(() =>
    planRestock({
      feedsRemaining: feedsRemaining.value,
      balance: projection.value.balance,
      inventoryTotal: projection.value.inventoryTotal,
      inventoryLimit: INVENTORY_LIMIT,
      foods: PURCHASABLE_FOODS,
      unlockStageCount: projection.value.reachedStageCount,
      todayPurchases: projection.value.todayPurchases,
    }),
  )

  /** 可补签的漏卡日期（最近在前），用于月历与漏卡提示条 */
  const makeupCandidates = computed(() =>
    listMissedDates({
      events: events.value,
      today: today.value,
      maxBackfillDays: MAKEUP_CONFIG.maxBackfillDays,
    }),
  )

  /** 备份提醒状态：只读派生，不含任何弹窗或阻断 */
  const backupStatus = computed(() =>
    resolveBackupStatus({
      today: today.value,
      lastExportAt: settings.value.lastExportAt ?? null,
      firstUseDate: pet.value ? toLocalDateKey(new Date(pet.value.createdAt)) : null,
      dismissedDate: settings.value.backupPromptDismissedDate ?? null,
    }),
  )

  const makeupLeftThisMonth = computed(() =>
    Math.max(0, MAKEUP_CONFIG.monthlyLimit - projection.value.makeupUsedThisMonth),
  )

  async function ensureDeviceId(): Promise<string> {
    const existing = await appRepo.getMeta<string>(META_KEYS.deviceId)
    if (existing) return existing

    const deviceId = createId()
    await appRepo.setMeta(META_KEYS.deviceId, deviceId)
    return deviceId
  }

  async function createInitialPet(currentSettings: Settings): Promise<PetState> {
    const created: PetState = {
      id: createId(),
      name: currentSettings.petName || DEFAULT_PET_NAME,
      createdAt: nextCreatedAt(),
    }
    await appRepo.savePet(created)
    return created
  }

  /**
   * 老用户迁移：单条 pet 映射为伙伴 #1，id / 名字 / 见面日原样保留。
   * 只在快照里没有伙伴列表时执行一次，不写事件、不弹引导、不动成就与红点。
   */
  async function migrateLegacyCompanion(currentPet: PetState): Promise<Companion[]> {
    const migrated: Companion[] = [
      {
        id: currentPet.id,
        roleId: DEFAULT_PET_ROLE,
        name: currentPet.name,
        metAt: currentPet.createdAt,
        active: true,
      },
    ]
    await appRepo.saveCompanions(migrated)
    return migrated
  }

  /**
   * 按累计天数补齐已解锁的伙伴（初始赠送 + 3/30/100 天门槛）。
   * 幂等：已拥有不重复发，不发放星星 / 积分 / 料理，也不写成就。
   */
  async function ensureCompanions(): Promise<void> {
    const owned = new Set(companions.value.map((companion) => companion.roleId))
    const added: Companion[] = []
    for (const role of unlockedPetRoles(projection.value.totalCheckinDays)) {
      if (owned.has(role.id)) continue
      added.push({
        id: createId(),
        roleId: role.id,
        name: role.name,
        metAt: nextCreatedAt(),
        active: false,
      })
    }
    if (added.length === 0) {
      // 仍需保证至少一只是「在场」，否则首屏没有形象
      if (companions.value.length > 0 && !companions.value.some((item) => item.active)) {
        const normalized = markActiveCompanion(companions.value, activeRole.value)
        await appRepo.saveCompanions(normalized)
        companions.value = normalized
      }
      return
    }

    const merged = [...companions.value, ...added]
    const normalized = markActiveCompanion(merged, activeRole.value)
    await appRepo.saveCompanions(normalized)
    companions.value = normalized
  }

  async function persistStageIfNeeded(): Promise<void> {    const nextStageCount = projection.value.reachedStageCount
    if (nextStageCount > maxStageReached.value) {
      maxStageReached.value = nextStageCount
      await appRepo.setMaxStageReached(nextStageCount)
    }
  }

  /** 创建时间：毫秒精度 + 单调递增，避免同一秒内的事件在重开后顺序颠倒 */
  let lastCreatedMs = 0
  function nextCreatedAt(): string {
    const ms = Math.max(now().getTime(), lastCreatedMs + 1)
    lastCreatedMs = ms
    return toLocalISODateTime(new Date(ms))
  }

  /** 读取已有数据后同步时间游标，保证新事件一定排在旧事件之后 */
  function syncCreatedCursor(loaded: readonly AppEvent[]): void {
    const loadedMax = loaded.reduce(
      (max, event) => Math.max(max, Date.parse(event.createdAt) || 0),
      0,
    )
    lastCreatedMs = Math.max(lastCreatedMs, loadedMax)
  }

  /** 所有写入都走事件表，写完立即同步内存副本触发投影重算 */
  async function appendEvent(event: AppEvent): Promise<void> {
    await appRepo.appendEvent(event)
    events.value = [...events.value, event]
  }

  /** 首次引导赠送 2 份基础干粮；已赠送过（含导入的备份）不再重复 */
  async function ensureOnboardingGrant(): Promise<void> {
    const alreadyGranted = events.value.some(
      (event) => event.kind === 'foodGrant' && event.source === 'onboarding',
    )
    if (alreadyGranted) return

    await appendEvent({
      id: createId(),
      kind: 'foodGrant',
      date: today.value,
      foodId: ONBOARDING_GRANT.foodId,
      quantity: ONBOARDING_GRANT.quantity,
      source: 'onboarding',
      createdAt: nextCreatedAt(),
    })
  }

  async function grantStarRewards(): Promise<void> {
    const grantedStars: Partial<Record<StarReason, number>> = {}
    for (const event of events.value) {
      if (event.kind !== 'star') continue
      grantedStars[event.reason] = (grantedStars[event.reason] ?? 0) + event.stars
    }

    const awards = planStarRewards({
      rewards: STAR_REWARDS,
      reachedStageCount: projection.value.reachedStageCount,
      grantedStars,
      currentStreak: projection.value.currentStreak,
      longestStreak: projection.value.longestStreak,
      totalCheckinDays: projection.value.totalCheckinDays,
    })

    for (const award of awards) {
      await appendEvent({
        id: createId(),
        kind: 'star',
        date: today.value,
        stars: award.stars,
        reason: award.reason,
        createdAt: nextCreatedAt(),
      })
    }
  }

  /** 累计真实打卡每满 7 天补发 1 张补签卡；幂等，重开不会重复发 */
  async function grantMakeupCards(): Promise<void> {
    const manualDays = collectManualCheckinDates(events.value).size
    const granted = countMakeupCards(events.value).granted
    const quantity = planMakeupCardGrant({
      manualCheckinDays: manualDays,
      granted,
      config: MAKEUP_CONFIG,
    })
    if (quantity <= 0) return

    await appendEvent({
      id: createId(),
      kind: 'makeupCardGrant',
      date: today.value,
      quantity,
      source: 'milestone',
      createdAt: nextCreatedAt(),
    })
  }

  /** 特别料理：进化（解锁阶段）与累计天数里程碑赠送，按差额补发 */
  async function grantFeastRewards(): Promise<void> {
    let grantedEvolution = 0
    let grantedMilestone = 0
    for (const event of events.value) {
      if (event.kind !== 'foodGrant' || event.foodId !== 'feast') continue
      if (event.source === 'evolution') grantedEvolution += event.quantity
      if (event.source === 'milestone') grantedMilestone += event.quantity
    }

    const plan = planFeastGrants({
      reachedStageCount: projection.value.reachedStageCount,
      totalCheckinDays: projection.value.totalCheckinDays,
      grantedEvolution,
      grantedMilestone,
      config: FEAST_GRANTS,
    })

    const grants: { quantity: number; source: 'evolution' | 'milestone' }[] = []
    if (plan.evolution > 0) grants.push({ quantity: plan.evolution, source: 'evolution' })
    if (plan.milestone > 0) grants.push({ quantity: plan.milestone, source: 'milestone' })

    for (const grant of grants) {
      await appendEvent({
        id: createId(),
        kind: 'foodGrant',
        date: today.value,
        foodId: 'feast',
        quantity: grant.quantity,
        source: grant.source,
        createdAt: nextCreatedAt(),
      })
    }
  }

  /** 依据当前设置重排每日提醒；失败只记录状态，不阻断业务流程 */
  async function syncReminder(): Promise<ReminderSyncResult> {
    reminderCapability.value = getReminderCapability()
    try {
      const result = await syncDailyReminder({
        enabled: settings.value.reminderEnabled,
        time: settings.value.reminderTime,
      })
      reminderStatus.value = result.status
      return result
    } catch (cause) {
      reminderStatus.value = 'error'
      return {
        status: 'error',
        reason: cause instanceof Error ? cause.message : 'schedule_failed',
      }
    }
  }

  async function init(force = false): Promise<void> {
    if (loading.value || (ready.value && !force)) return

    loading.value = true
    error.value = null
    // 启动即申请持久化存储；不支持或未授权都静默，不影响任何功能
    void requestPersistentStorage().then((state) => {
      storagePersistence.value = state
    })
    try {
      today.value = todayKey()
      const snapshot = await appRepo.load()

      habits.value = snapshot.habits
      settings.value = snapshot.settings
      events.value = snapshot.events
      syncCreatedCursor(snapshot.events)
      maxStageReached.value = snapshot.maxStageReached
      pet.value = snapshot.pet ?? (await createInitialPet(snapshot.settings))
      companions.value =
        snapshot.companions.length > 0
          ? snapshot.companions
          : await migrateLegacyCompanion(pet.value)
      achievementSeenCount.value =
        (await appRepo.getMeta<number>(META_KEYS.achievementSeenCount)) ?? 0
      reviewAutoShownMonth.value =
        (await appRepo.getMeta<string>(META_KEYS.reviewAutoShownMonth)) ?? null
      ready.value = true

      await persistStageIfNeeded()
      // 伙伴补发只新增档案：不动账本、不写事件、不改变成就与红点
      await ensureCompanions()
      await ensureOnboardingGrant()
      await grantMakeupCards()
      await grantFeastRewards()
      await syncReminder()
    } catch (cause) {
      error.value = cause instanceof Error ? cause.message : '数据加载失败'
      throw cause
    } finally {
      loading.value = false
    }
  }

  /** 跨天检查：应用回到前台或定时器触发时刷新今日口径 */
  function refreshToday(): boolean {
    const current = todayKey()
    if (current === today.value) return false
    today.value = current
    return true
  }

  async function addHabit(input: HabitInput): Promise<HabitMutationResult> {
    if (!isValidHabitName(input.name)) return { ok: false, reason: 'invalid_name' }
    if (!canAddHabit(habits.value)) return { ok: false, reason: 'limit_reached' }

    const type = isHabitType(input.type) ? input.type : 'daily'
    const rawTarget = input.target ?? DEFAULT_HABIT_TARGET[type]
    if (!isValidHabitTarget(type, rawTarget)) return { ok: false, reason: 'invalid_target' }

    const habit: Habit = {
      id: createId(),
      name: normalizeHabitName(input.name),
      icon: input.icon,
      color: input.color,
      order: nextHabitOrder(habits.value),
      type,
      target: normalizeHabitTarget(type, rawTarget),
      createdAt: nextCreatedAt(),
      archivedAt: null,
    }
    const next = [...habits.value, habit]
    await appRepo.saveHabits(next)
    habits.value = next
    return { ok: true, habit }
  }

  async function updateHabit(habitId: string, input: HabitInput): Promise<HabitMutationResult> {
    if (!isValidHabitName(input.name)) return { ok: false, reason: 'invalid_name' }

    const target = habits.value.find((habit) => habit.id === habitId)
    if (!target) return { ok: false, reason: 'not_found' }

    const type = isHabitType(input.type) ? input.type : 'daily'
    const rawTarget = input.target ?? DEFAULT_HABIT_TARGET[type]
    if (!isValidHabitTarget(type, rawTarget)) return { ok: false, reason: 'invalid_target' }

    const updated: Habit = {
      ...target,
      name: normalizeHabitName(input.name),
      icon: input.icon,
      color: input.color,
      type,
      target: normalizeHabitTarget(type, rawTarget),
    }
    const next = habits.value.map((habit) => (habit.id === habitId ? updated : habit))
    await appRepo.saveHabits(next)
    habits.value = next
    return { ok: true, habit: updated }
  }

  async function archiveHabit(habitId: string): Promise<HabitMutationResult> {
    const target = habits.value.find((habit) => habit.id === habitId)
    if (!target) return { ok: false, reason: 'not_found' }

    const updated: Habit = { ...target, archivedAt: toLocalISODateTime(now()) }
    const next = habits.value.map((habit) => (habit.id === habitId ? updated : habit))
    await appRepo.saveHabits(next)
    habits.value = next
    return { ok: true, habit: updated }
  }

  async function checkin(habitId: string): Promise<CheckinSettlementResult> {
    if (pendingHabitId.value) return { ok: false, reason: 'already_checked' }
    refreshToday()

    const result = settleCheckin({
      habitId,
      date: today.value,
      today: today.value,
      habits: habits.value,
      events: events.value,
    })
    if (!result.ok) return result

    const settlement: CheckinSettlement = result.settlement

    // 计数型未达标：只推进次数，不写 checkin、不发分、不触发任何奖励
    if (!settlement.habitProgress.completedToday) {
      pendingHabitId.value = habitId
      try {
        await appendEvent({
          id: createId(),
          kind: 'habitProgress',
          date: today.value,
          habitId,
          delta: 1,
          createdAt: nextCreatedAt(),
        })
      } finally {
        pendingHabitId.value = null
      }
      return { ok: true, settlement }
    }

    const event: AppEvent = {
      id: createId(),
      kind: 'checkin',
      date: today.value,
      habitId,
      intimacy: settlement.delta,
      balance: settlement.delta,
      createdAt: nextCreatedAt(),
      source: 'manual',
    }

    pendingHabitId.value = habitId
    try {
      await appRepo.appendEvent(event)
      events.value = [...events.value, event]
      await persistStageIfNeeded()
      await grantStarRewards()
      await grantMakeupCards()
      await grantFeastRewards()
      await ensureCompanions()

    } finally {
      pendingHabitId.value = null
    }

    return { ok: true, settlement }
  }

  /**
   * 一键完成今天所有待办：逐条复用 checkin 的原有结算路径，
   * 计数型习惯按次补满（每次仍写 habitProgress），周目标已达标的不在待办列表里。
   * 不直接写事件、不绕过积分校验。
   */
  async function completeAllToday(): Promise<BulkCheckinResult> {
    if (pendingHabitId.value) return emptyBulkResult('busy')
    refreshToday()

    const beforeStage = projection.value.reachedStageCount
    const beforePoints = projection.value.todayPoints
    const completedToday = new Set(projection.value.todayCompletedHabitIds)
    const pendingHabits = projection.value.todayRequiredHabitIds
      .filter((habitId) => !completedToday.has(habitId))
      .map((habitId) => habits.value.find((habit) => habit.id === habitId))
      .filter((habit): habit is Habit => habit !== undefined)

    if (pendingHabits.length === 0) return emptyBulkResult('nothing_pending')

    const completedHabitIds: string[] = []
    const filledProgress: { habitId: string; name: string; steps: number }[] = []
    const skipped: BulkCheckinSkip[] = []
    let delta = 0
    let total = beforePoints
    let allHabits: AllHabitsStatus = projection.value.todayAllHabits

    for (const habit of pendingHabits) {
      let steps = 0
      // 计数型最多补 target 次；这里留足余量，正常不会被触发
      for (let guard = 0; guard < 64; guard += 1) {
        const result = await checkin(habit.id)
        if (!result.ok) {
          skipped.push({
            habitId: habit.id,
            name: habit.name,
            reason:
              result.reason === 'weekly_goal_met'
                ? 'weekly_goal_met'
                : result.reason === 'already_checked'
                  ? 'already_checked'
                  : 'blocked',
          })
          break
        }

        delta += result.settlement.delta
        total = result.settlement.breakdown.total
        allHabits = result.settlement.allHabits

        if (result.settlement.habitProgress.completedToday) {
          completedHabitIds.push(habit.id)
          if (steps > 0) filledProgress.push({ habitId: habit.id, name: habit.name, steps })
          break
        }
        steps += 1
      }
    }

    return {
      ok: true,
      reason: null,
      completedHabitIds,
      filledProgress,
      skipped,
      delta,
      total,
      allHabits,
      stageUp: projection.value.reachedStageCount > beforeStage,
    }
  }

  function emptyBulkResult(reason: 'busy' | 'nothing_pending'): BulkCheckinResult {
    return {
      ok: false,
      reason,
      completedHabitIds: [],
      filledProgress: [],
      skipped: [],
      delta: 0,
      total: projection.value.todayPoints,
      allHabits: projection.value.todayAllHabits,
      stageUp: false,
    }
  }

  /**
   * 补签：优先用补签卡，其次积分；只增加累计天数，不写 checkin、不计连续。
   * 每月额度按被补日期所在月计算，卡片与积分共用。
   */
  async function makeup(date: LocalDate, payment: MakeupPayment): Promise<MakeupSettlementResult> {
    refreshToday()

    const habitId = activeHabits.value[0]?.id ?? habits.value[0]?.id ?? null
    const result = settleMakeup({
      date,
      today: today.value,
      habitId,
      payment,
      events: events.value,
      balance: projection.value.balance,
      config: MAKEUP_CONFIG,
    })
    if (!result.ok) return result

    await appendEvent({
      id: createId(),
      kind: 'makeup',
      date: result.settlement.date,
      habitId: result.settlement.habitId,
      cost: result.settlement.cost,
      payment: result.settlement.payment,
      createdAt: nextCreatedAt(),
    })

    // 补签增加累计天数，可能跨过 30 / 100 天的伙伴门槛
    await ensureCompanions()

    return result
  }

  /** 今日页原地喂养：不传 foodId 时自动消耗最老批次 */
  async function feed(foodId?: string): Promise<FeedSettlementResult> {
    refreshToday()

    const result = settleFeed({
      food: findFood(foodId ?? projection.value.oldestFoodId),
      fedCountToday: projection.value.fedCountToday,
      dailyLimit: ECONOMY.feedDailyLimit,
      inventory: projection.value.inventoryQuantities,
    })
    if (!result.ok) return result

    await appendEvent({
      id: createId(),
      kind: 'feed',
      date: today.value,
      foodId: result.foodId,
      intimacy: result.intimacy,
      balance: 0,
      createdAt: nextCreatedAt(),
    })

    return result
  }

  async function buyFood(foodId: string, quantity = 1): Promise<FoodPurchaseResult> {
    refreshToday()

    const result = planFoodPurchase({
      food: findFood(foodId),
      quantity,
      balance: projection.value.balance,
      inventoryTotal: projection.value.inventoryTotal,
      inventoryLimit: INVENTORY_LIMIT,
      unlockStageCount: projection.value.reachedStageCount,
      purchasedToday: projection.value.todayPurchases[foodId] ?? 0,
    })
    if (!result.ok) return result

    await appendEvent({
      id: createId(),
      kind: 'foodPurchase',
      date: today.value,
      foodId: result.plan.foodId,
      quantity: result.plan.quantity,
      unitCost: result.plan.unitCost,
      totalCost: result.plan.totalCost,
      createdAt: nextCreatedAt(),
    })

    return result
  }

  /** 一键补货：按今日剩余喂养次数自动组合，逐条落 foodPurchase */
  async function restock(): Promise<RestockPlan> {
    refreshToday()

    const plan = restockPlan.value
    for (const line of plan.lines) {
      await appendEvent({
        id: createId(),
        kind: 'foodPurchase',
        date: today.value,
        foodId: line.foodId,
        quantity: line.quantity,
        unitCost: line.unitCost,
        totalCost: line.subtotal,
        createdAt: nextCreatedAt(),
      })
    }

    // 一次补货只记一条互动，避免按购买行数重复计数
    if (plan.servings > 0) {
      await appendEvent({
        id: createId(),
        kind: 'interaction',
        date: today.value,
        action: 'restock',
        createdAt: nextCreatedAt(),
      })
    }

    return plan
  }

  async function buyDecoration(decorationId: string): Promise<DecorationPurchaseResult> {
    refreshToday()

    const result = planDecorationPurchase({
      decoration: findDecoration(decorationId),
      stars: projection.value.stars,
      owned: projection.value.ownedDecorations,
    })
    if (!result.ok) return result

    await appendEvent({
      id: createId(),
      kind: 'decorationPurchase',
      date: today.value,
      decorationId: result.decorationId,
      costStars: result.costStars,
      createdAt: nextCreatedAt(),
    })

    return result
  }

  /** 佩戴 / 摘下装饰：同时只戴一件，纯外观 */
  async function equipDecoration(decorationId: string | null): Promise<DecorationEquipResult> {
    refreshToday()

    const result = planDecorationEquip({
      decorationId,
      owned: ownedDecorations.value,
      knownIds: ALL_DECORATION_IDS,
    })
    if (!result.ok) return result

    await appendEvent({
      id: createId(),
      kind: 'decorationEquip',
      date: today.value,
      decorationId: result.decorationId,
      createdAt: nextCreatedAt(),
    })

    return result
  }

  /** 拒绝「顺手补个货」：写入当天日期，当天不再打扰 */
  async function dismissRestockPrompt(): Promise<boolean> {
    refreshToday()
    return updateSettings({ restockPromptDismissedDate: today.value })
  }

  /** 「以后再说」：7 天内不再出现备份提示 */
  async function dismissBackupPrompt(): Promise<boolean> {
    refreshToday()
    return updateSettings({ backupPromptDismissedDate: today.value })
  }

  /** 记录进入图鉴查看成就：只写已读数，不写解锁列表 */
  async function markAchievementsSeen(): Promise<void> {
    const unlocked = achievementSummary.value.unlocked
    if (unlocked <= achievementSeenCount.value) return
    achievementSeenCount.value = unlocked
    await appRepo.setMeta(META_KEYS.achievementSeenCount, unlocked)
  }

  /**
   * 切换在场主宠：免费、无限次、无二次确认，只写一条 petSwitch 留痕。
   * 账本一行不改——投影忽略 petSwitch，切换前后所有数值一致。
   */
  async function switchCompanion(targetRoleId: PetRoleId): Promise<SwitchPlan> {
    refreshToday()
    const plan = planCompanionSwitch({
      companions: companions.value,
      activeRoleId: activeRole.value,
      targetRoleId,
      totalCheckinDays: projection.value.totalCheckinDays,
    })
    if (!plan.ok) return plan

    await appendEvent({
      id: createId(),
      kind: 'petSwitch',
      date: today.value,
      from: plan.from,
      to: plan.to,
      createdAt: nextCreatedAt(),
    })

    const normalized = markActiveCompanion(companions.value, plan.to)
    await appRepo.saveCompanions(normalized)
    companions.value = normalized

    const nextName = normalized.find((item) => item.roleId === plan.to)?.name
    const nextSettings: Settings = {
      ...settings.value,
      activeRoleId: plan.to,
      petName: nextName ?? settings.value.petName,
    }
    await appRepo.saveSettings(nextSettings)
    settings.value = nextSettings

    return plan
  }

  /**
   * 改名：只改当前伙伴的展示名，不碰任何数值。
   * countAsRename=false 用于首次引导命名，避免把「第一次起名」算成改名成就。
   */
  async function renameCompanion(
    companionId: string,
    name: string,
    options: { countAsRename?: boolean } = {},
  ): Promise<boolean> {
    const trimmed = name.trim()
    if (!trimmed) return false

    const target = companions.value.find((companion) => companion.id === companionId)
    if (!target) return false
    const changed = trimmed !== target.name

    const nextCompanions = companions.value.map((companion) =>
      companion.id === companionId ? { ...companion, name: trimmed } : companion,
    )
    await appRepo.saveCompanions(nextCompanions)
    companions.value = nextCompanions

    // 伙伴 #1 与 pet 同一身份：保持镜像一致，历史天数与见面日不受影响
    if (pet.value && pet.value.id === companionId) {
      const nextPet: PetState = { ...pet.value, name: trimmed }
      await appRepo.savePet(nextPet)
      pet.value = nextPet
    }

    if (target.roleId === activeRole.value) {
      const nextSettings: Settings = { ...settings.value, petName: trimmed }
      await appRepo.saveSettings(nextSettings)
      settings.value = nextSettings
    }

    if (changed && options.countAsRename !== false) {
      refreshToday()
      await appendEvent({
        id: createId(),
        kind: 'interaction',
        date: today.value,
        action: 'rename',
        createdAt: nextCreatedAt(),
      })
    }
    return true
  }

  /** 兼容旧调用：改名落在当前在场主宠上 */
  async function updatePetName(
    name: string,
    options: { countAsRename?: boolean } = {},
  ): Promise<boolean> {
    const target = activeCompanion.value ?? companions.value[0]
    if (!target) return false
    return renameCompanion(target.id, name, options)
  }

  /** 摸一下宠物：零经济价值，只留一条可审计的互动记录 */
  async function strokePet(): Promise<void> {
    refreshToday()
    await appendEvent({
      id: createId(),
      kind: 'interaction',
      date: today.value,
      action: 'stroke',
      createdAt: nextCreatedAt(),
    })
  }

  async function updateSettings(patch: Partial<Settings>): Promise<boolean> {
    if (patch.reminderTime !== undefined && !isValidReminderTime(patch.reminderTime)) return false

    const next: Settings = { ...settings.value, ...patch }
    await appRepo.saveSettings(next)
    settings.value = next

    if (patch.reminderEnabled !== undefined || patch.reminderTime !== undefined) {
      await syncReminder()
    }
    return true
  }

  /** 记录首次引导完成（或中途跳过）；幂等，重复调用不会重复写事件 */
  async function completeOnboarding(options: { skipped?: boolean } = {}): Promise<boolean> {
    if (projection.value.onboardingCompleted) return true
    refreshToday()

    await appendEvent({
      id: createId(),
      kind: 'onboardingComplete',
      date: today.value,
      skipped: options.skipped === true,
      createdAt: nextCreatedAt(),
    })
    return true
  }

  async function exportSnapshot(): Promise<ExportResult | null> {
    if (!pet.value) return null

    refreshToday()
    const deviceId = await ensureDeviceId()
    const exportedAt = toLocalISODateTime(now())
    const envelope = await appRepo.exportEnvelope({ deviceId, exportedAt })

    // 文件已经生成后记录时间；写设置失败不影响导出结果
    await updateSettings({ lastExportAt: exportedAt })

    return {
      filename: snapshotFileName(exportedAt),
      content: JSON.stringify(envelope, null, 2),
    }
  }

  function prepareImportText(raw: string): Promise<ImportPlanResult> {
    refreshToday()
    return prepareImport(raw, today.value)
  }

  async function applyImport(plan: ImportPlan): Promise<ImportVerification> {
    await appRepo.replaceAll(
      {
        pet: plan.data.pet,
        companions: plan.data.companions,
        habits: plan.data.habits,
        settings: plan.data.settings,
        events: plan.data.events,
      },
      toLocalISODateTime(now()),
    )

    const snapshot = await appRepo.load()
    pet.value = snapshot.pet
    companions.value = snapshot.companions
    habits.value = snapshot.habits
    settings.value = snapshot.settings
    events.value = snapshot.events
    syncCreatedCursor(snapshot.events)
    maxStageReached.value = 0
    await persistStageIfNeeded()
    await ensureCompanions()

    // 完整性核对：导入后重新投影的结果必须与预览一致
    const mismatches: string[] = []
    if (events.value.length !== plan.data.events.length) mismatches.push('事件条数')
    if (projection.value.totalCheckinDays !== plan.preview.checkinDays) mismatches.push('累计天数')
    if (projection.value.intimacy !== plan.preview.intimacy) mismatches.push('亲密度')
    if (projection.value.reachedStageCount !== plan.preview.stageCount) mismatches.push('阶段')

    return {
      ok: mismatches.length === 0,
      checkinDays: projection.value.totalCheckinDays,
      intimacy: projection.value.intimacy,
      stageCount: projection.value.reachedStageCount,
      mismatches,
    }
  }

  function getMonthHeatmap(monthKey: string): MonthHeatmap {
    return buildMonthHeatmap(monthKey, events.value)
  }

  /** 月报：全部从事件流派生，不写事件、不新增存储 */
  function getMonthlyReview(monthKey: string): MonthlyReview {
    return buildMonthlyReview({
      monthKey,
      events: events.value,
      habits: habits.value,
      achievements: achievements.value,
    })
  }

  /** 月报 / 分享图归属：当月在场最久的伙伴，平手取月末在场者 */
  function getMonthlyCompanion(monthKey: string): MonthlyCompanion | null {
    return resolveMonthlyCompanion({
      monthKey,
      events: events.value,
      companions: companions.value,
      today: today.value,
    })
  }

  /** 分享图白名单 DTO：只从月报里挑允许字段，宠物名默认不填；形象随当月在场最久的伙伴 */
  function getShareCardData(
    review: FullMonthlyReview,
    options: {
      includePetName: boolean
      tagline: string
      product: string
      slogan: string
    },
  ): ShareCardData {
    const monthly = getMonthlyCompanion(review.monthKey)
    const companionName =
      companions.value.find((item) => item.roleId === monthly?.roleId)?.name ??
      pet.value?.name
    return toShareCardData({
      review,
      badges: review.unlockedAchievements,
      tagline: options.tagline,
      product: options.product,
      slogan: options.slogan,
      includePetName: options.includePetName,
      petName: companionName,
    })
  }

  /**
   * 月初自动回顾：1 日 06:00 后首次打开时返回上一个自然月，并立即记为已自动展示，
   * 保证本月不再自动出现；返回 null 则不弹。
   */
  async function claimAutoReviewMonth(): Promise<string | null> {
    if (!pet.value) return null
    const month = resolveAutoReviewMonth({
      today: today.value,
      hour: now().getHours(),
      createdAt: pet.value.createdAt,
      shownMonth: reviewAutoShownMonth.value,
    })
    if (!month) return null

    reviewAutoShownMonth.value = month
    await appRepo.setMeta(META_KEYS.reviewAutoShownMonth, month)
    return month
  }

  return {
    pet,
    companions,
    activeRole,
    activeCompanion,
    petName,
    companionProfiles,
    habits,
    settings,
    events,
    today,
    ready,
    loading,
    error,
    reminderCapability,
    reminderStatus,
    storagePersistence,
    projection,
    achievements,
    achievementSummary,
    ownedDecorations,
    hasNewAchievements,
    backupStatus,
    activeHabits,
    canCreateHabit,
    isReady,
    feedsRemaining,
    feeding,
    shouldPromptRestock,
    restockPlan,
    makeupCandidates,
    makeupLeftThisMonth,
    init,
    refreshToday,
    syncReminder,
    addHabit,
    updateHabit,
    archiveHabit,
    checkin,
    completeAllToday,
    feed,
    buyFood,
    restock,
    buyDecoration,
    equipDecoration,
    dismissRestockPrompt,
    dismissBackupPrompt,
    makeup,
    updatePetName,
    renameCompanion,
    switchCompanion,
    strokePet,
    markAchievementsSeen,
    updateSettings,
    completeOnboarding,
    exportSnapshot,
    prepareImportText,
    applyImport,
    getMonthHeatmap,
    getMonthlyReview,
    getMonthlyCompanion,
    getShareCardData,
    claimAutoReviewMonth,
    reviewMonths,
  }
})
