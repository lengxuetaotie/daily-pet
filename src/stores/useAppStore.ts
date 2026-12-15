import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

import { appRepo } from '@/data/repositories/appRepo'
import { META_KEYS } from '@/data/repositories/metaRepo'
import { prepareImport, type ImportPlan, type ImportPlanResult } from '@/data/transfer/importPlan'
import { snapshotFileName } from '@/data/transfer/serialize'
import { toLocalISODateTime } from '@/domain/calendar'
import {
  settleCheckin,
  type CheckinSettlement,
  type CheckinSettlementResult,
} from '@/domain/checkin'
import { canAddHabit, isValidHabitName, nextHabitOrder, normalizeHabitName } from '@/domain/habits'
import { projectAppState } from '@/domain/projection'
import { createDefaultSettings, isValidReminderTime } from '@/domain/settings'
import { buildMonthHeatmap, type MonthHeatmap } from '@/domain/stats'
import type { AppEvent, Habit, LocalDate, PetState, Settings } from '@/domain/types'
import { createId, now, todayKey } from '@/platform'

export type { ImportPlan, ImportPlanResult } from '@/data/transfer/importPlan'

export interface HabitInput {
  name: string
  icon: string
  color: string
}

export type HabitMutationResult =
  { ok: true; habit: Habit } | { ok: false; reason: 'invalid_name' | 'limit_reached' | 'not_found' }

export interface ExportResult {
  filename: string
  content: string
}

/**
 * 应用状态唯一容器：只做编排（调用 data 仓储 + 触发 projection 重算），
 * 积分、连续、阶段等规则全部在 domain 纯函数中计算。
 */
export const useAppStore = defineStore('app', () => {
  const pet = ref<PetState | null>(null)
  const habits = ref<Habit[]>([])
  const settings = ref<Settings>(createDefaultSettings())
  const events = ref<AppEvent[]>([])
  const maxStageReached = ref(0)
  const today = ref<LocalDate>(todayKey())
  const ready = ref(false)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const pendingHabitId = ref<string | null>(null)

  const projection = computed(() =>
    projectAppState({
      events: events.value,
      habits: habits.value,
      today: today.value,
      maxStageReached: maxStageReached.value,
    }),
  )

  const activeHabits = computed(() =>
    habits.value.filter((habit) => habit.archivedAt === null).sort((a, b) => a.order - b.order),
  )
  const canCreateHabit = computed(() => canAddHabit(habits.value))
  const isReady = computed(() => ready.value)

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
      name: currentSettings.petName || '团子',
      createdAt: toLocalISODateTime(now()),
    }
    await appRepo.savePet(created)
    return created
  }

  async function persistStageIfNeeded(): Promise<void> {
    const nextStageCount = projection.value.reachedStageCount
    if (nextStageCount > maxStageReached.value) {
      maxStageReached.value = nextStageCount
      await appRepo.setMaxStageReached(nextStageCount)
    }
  }

  async function init(force = false): Promise<void> {
    if (loading.value || (ready.value && !force)) return

    loading.value = true
    error.value = null
    try {
      today.value = todayKey()
      const snapshot = await appRepo.load()

      habits.value = snapshot.habits
      settings.value = snapshot.settings
      events.value = snapshot.events
      maxStageReached.value = snapshot.maxStageReached
      pet.value = snapshot.pet ?? (await createInitialPet(snapshot.settings))
      ready.value = true

      await persistStageIfNeeded()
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

    const habit: Habit = {
      id: createId(),
      name: normalizeHabitName(input.name),
      icon: input.icon,
      color: input.color,
      order: nextHabitOrder(habits.value),
      createdAt: toLocalISODateTime(now()),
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

    const updated: Habit = {
      ...target,
      name: normalizeHabitName(input.name),
      icon: input.icon,
      color: input.color,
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
    const event: AppEvent = {
      id: createId(),
      kind: 'checkin',
      date: today.value,
      habitId,
      intimacy: settlement.delta,
      balance: settlement.delta,
      createdAt: toLocalISODateTime(now()),
      source: 'manual',
    }

    pendingHabitId.value = habitId
    try {
      await appRepo.appendEvent(event)
      events.value = [...events.value, event]
      await persistStageIfNeeded()
    } finally {
      pendingHabitId.value = null
    }

    return { ok: true, settlement }
  }

  async function updatePetName(name: string): Promise<boolean> {
    const trimmed = name.trim()
    if (!trimmed) return false

    const nextSettings: Settings = { ...settings.value, petName: trimmed }
    await appRepo.saveSettings(nextSettings)
    settings.value = nextSettings

    if (pet.value) {
      const nextPet: PetState = { ...pet.value, name: trimmed }
      await appRepo.savePet(nextPet)
      pet.value = nextPet
    }
    return true
  }

  async function updateSettings(patch: Partial<Settings>): Promise<boolean> {
    if (patch.reminderTime !== undefined && !isValidReminderTime(patch.reminderTime)) return false

    const next: Settings = { ...settings.value, ...patch }
    await appRepo.saveSettings(next)
    settings.value = next
    return true
  }

  async function exportSnapshot(): Promise<ExportResult | null> {
    if (!pet.value) return null

    refreshToday()
    const deviceId = await ensureDeviceId()
    const exportedAt = toLocalISODateTime(now())
    const envelope = await appRepo.exportEnvelope({ deviceId, exportedAt })

    return {
      filename: snapshotFileName(exportedAt),
      content: JSON.stringify(envelope, null, 2),
    }
  }

  function prepareImportText(raw: string): Promise<ImportPlanResult> {
    refreshToday()
    return prepareImport(raw, today.value)
  }

  async function applyImport(plan: ImportPlan): Promise<void> {
    await appRepo.replaceAll(
      {
        pet: plan.data.pet,
        habits: plan.data.habits,
        settings: plan.data.settings,
        events: plan.data.events,
      },
      toLocalISODateTime(now()),
    )

    const snapshot = await appRepo.load()
    pet.value = snapshot.pet
    habits.value = snapshot.habits
    settings.value = snapshot.settings
    events.value = snapshot.events
    maxStageReached.value = 0
    await persistStageIfNeeded()
  }

  function getMonthHeatmap(monthKey: string): MonthHeatmap {
    return buildMonthHeatmap(monthKey, events.value)
  }

  return {
    pet,
    habits,
    settings,
    events,
    today,
    ready,
    loading,
    error,
    projection,
    activeHabits,
    canCreateHabit,
    isReady,
    init,
    refreshToday,
    addHabit,
    updateHabit,
    archiveHabit,
    checkin,
    updatePetName,
    updateSettings,
    exportSnapshot,
    prepareImportText,
    applyImport,
    getMonthHeatmap,
  }
})
