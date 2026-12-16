<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import {
  BACKUP_COPY,
  describeBackupReminder,
  describeHabitGoal,
  SETTINGS_PET_COPY,
  SETTINGS_REMINDER_COPY,
} from '@/constants/copy'
import type { Habit } from '@/domain/types'
import { APP_VERSION } from '@/constants/app'
import { ROUTE_PATHS, reviewPath } from '@/constants/tabs'
import { formatMonthLabel } from '@/domain/calendar'
import { useAppStore, type ImportPlan } from '@/stores/useAppStore'
import HabitEditorPopup, { type HabitDraft } from '@/ui/components/HabitEditorPopup.vue'
import SectionCard from '@/ui/components/SectionCard.vue'
import { useFeedback } from '@/ui/composables/useFeedback'
import { pickTextFile, saveTextFile } from '@/platform'

const app = useAppStore()
const router = useRouter()
const { show } = useFeedback()

const petNameDraft = ref('')
const nameDialogVisible = ref(false)
const timePickerVisible = ref(false)
const timeDraft = ref<string[]>(['21', '00'])

const editorVisible = ref(false)
const editingHabit = ref<Habit | null>(null)
const archiveTarget = ref<Habit | null>(null)
const archiveDialogVisible = ref(false)

const importPlan = ref<ImportPlan | null>(null)
const importPreviewVisible = ref(false)
const importing = ref(false)

const activeHabits = computed(() => app.activeHabits)
const archivedHabits = computed(() =>
  app.habits.filter((habit) => habit.archivedAt !== null).sort((a, b) => a.order - b.order),
)

function openNameDialog() {
  petNameDraft.value = app.pet?.name ?? app.settings.petName
  nameDialogVisible.value = true
}

async function saveName() {
  const ok = await app.updatePetName(petNameDraft.value)
  if (!ok) {
    show(SETTINGS_PET_COPY.renameEmpty, 'error')
    return
  }
  nameDialogVisible.value = false
  show(SETTINGS_PET_COPY.renameSaved)
}

async function toggleReminder(value: boolean) {
  await app.updateSettings({ reminderEnabled: value })

  if (!value) {
    show(SETTINGS_REMINDER_COPY.toastOff, 'info')
    return
  }

  if (app.reminderStatus === 'scheduled') {
    show(SETTINGS_REMINDER_COPY.toastOn(app.settings.reminderTime), 'success')
  } else if (app.reminderStatus === 'denied') {
    show(SETTINGS_REMINDER_COPY.toastDenied, 'error')
  } else if (app.reminderStatus === 'unsupported') {
    show(SETTINGS_REMINDER_COPY.toastUnsupported, 'info')
  } else {
    show(SETTINGS_REMINDER_COPY.toastEnabled, 'info')
  }
}

function openTimePicker() {
  const [hour, minute] = app.settings.reminderTime.split(':')
  timeDraft.value = [hour ?? '21', minute ?? '00']
  timePickerVisible.value = true
}

async function saveReminderTime() {
  const [hour, minute] = timeDraft.value
  const ok = await app.updateSettings({ reminderTime: `${hour}:${minute}` })
  timePickerVisible.value = false

  if (!ok) {
    show(SETTINGS_REMINDER_COPY.toastInvalidTime, 'error')
    return
  }
  if (app.settings.reminderEnabled && app.reminderStatus === 'scheduled') {
    show(SETTINGS_REMINDER_COPY.toastTimeChanged(`${hour}:${minute}`))
  } else {
    show(SETTINGS_REMINDER_COPY.toastTimeSaved)
  }
}

const reminderNote = computed(() => {
  const time = app.settings.reminderTime
  if (app.reminderCapability === 'web') return SETTINGS_REMINDER_COPY.noteWeb(time)
  if (!app.settings.reminderEnabled) return SETTINGS_REMINDER_COPY.noteOff

  switch (app.reminderStatus) {
    case 'scheduled':
      return SETTINGS_REMINDER_COPY.noteScheduled(time)
    case 'denied':
      return SETTINGS_REMINDER_COPY.noteDenied
    case 'unsupported':
      return SETTINGS_REMINDER_COPY.noteUnsupported(time)
    case 'error':
      return SETTINGS_REMINDER_COPY.noteError
    default:
      return SETTINGS_REMINDER_COPY.noteChecking(time)
  }
})

function openCreateHabit() {
  if (!app.canCreateHabit) {
    show('最多 3 个启用习惯，请先归档', 'error')
    return
  }
  editingHabit.value = null
  editorVisible.value = true
}

function openEditHabit(habit: Habit) {
  editingHabit.value = habit
  editorVisible.value = true
}

async function handleHabitSubmit(draft: HabitDraft) {
  const result = editingHabit.value
    ? await app.updateHabit(editingHabit.value.id, draft)
    : await app.addHabit(draft)

  if (!result.ok) {
    show(
      result.reason === 'invalid_name'
        ? '习惯名称需为 1-12 个字'
        : result.reason === 'invalid_target'
          ? '目标次数不在允许范围内'
          : '最多只能创建 3 个习惯',
      'error',
    )
    return
  }
  editorVisible.value = false
  show(editingHabit.value ? '已更新习惯' : '已添加习惯')
  editingHabit.value = null
}

function askArchive(habit: Habit) {
  archiveTarget.value = habit
  archiveDialogVisible.value = true
}

async function confirmArchive() {
  if (!archiveTarget.value) return
  await app.archiveHabit(archiveTarget.value.id)
  archiveDialogVisible.value = false
  archiveTarget.value = null
  show('已归档，历史打卡数据保留', 'info')
}

async function handleExport() {
  const result = await app.exportSnapshot()
  if (!result) {
    show(BACKUP_COPY.exportRetry, 'error')
    return
  }

  const saved = await saveTextFile(result.filename, result.content)
  if (saved === 'saved') show(BACKUP_COPY.exportDone)
  else if (saved === 'cancelled') show(BACKUP_COPY.exportCancelled, 'info')
  else show(BACKUP_COPY.exportRetry, 'error')
}

async function handleImportFile() {
  const raw = await pickTextFile()
  if (!raw) return

  const result = await app.prepareImportText(raw)
  if (!result.ok) {
    show(result.errors[0] ?? BACKUP_COPY.importInvalid, 'error')
    return
  }

  importPlan.value = result.plan
  importPreviewVisible.value = true
}

async function confirmImport() {
  if (!importPlan.value) return

  importing.value = true
  try {
    const verification = await app.applyImport(importPlan.value)
    importPreviewVisible.value = false
    importPlan.value = null
    if (verification.ok) {
      show(
        BACKUP_COPY.importVerified(
          verification.checkinDays,
          verification.intimacy,
          verification.stageCount,
        ),
      )
    } else {
      show(BACKUP_COPY.importMismatch, 'error')
    }
  } catch {
    show(BACKUP_COPY.importError, 'error')
  } finally {
    importing.value = false
  }
}

/** 上次导出：设置页常驻展示，方便随时判断要不要备份 */
const lastExportLabel = computed(() => {
  const status = app.backupStatus
  if (status.neverExported) return BACKUP_COPY.neverExported
  if (status.daysSince === null || status.daysSince <= 0) return BACKUP_COPY.today
  return BACKUP_COPY.daysAgo(status.daysSince)
})

const backupNote = computed(() => describeBackupReminder(app.backupStatus))

function goCodex() {
  void router.push(ROUTE_PATHS.codex)
}

const latestReviewMonth = computed(() => app.reviewMonths[0] ?? null)

function goReview() {
  if (!latestReviewMonth.value) return
  void router.push(reviewPath(latestReviewMonth.value))
}

</script>

<template>
  <section class="page">
    <header class="page__header">
      <p class="page__eyebrow">我的</p>
      <h1 class="page__title">设置</h1>
      <p class="page__subtitle">数据只保存在本机，建议定期导出备份。</p>
    </header>

    <van-cell-group inset class="settings-group">
      <van-cell
        title="宠物名字"
        :value="app.pet?.name ?? app.settings.petName"
        is-link
        @click="openNameDialog"
      />
      <van-cell title="当前阶段" :value="`${app.projection.reachedStageCount} / 4 已解锁`" />
      <van-cell
        title="勋章墙"
        :value="`${app.achievementSummary.unlocked} / ${app.achievementSummary.total}`"
        is-link
        @click="goCodex"
      >
        <template #icon>
          <span class="settings-medal">
            <van-icon name="medal-o" />
            <i v-if="app.hasNewAchievements" class="settings-medal__dot" />
          </span>
        </template>
      </van-cell>
      <van-cell
        v-if="latestReviewMonth"
        title="每月回顾"
        :value="formatMonthLabel(latestReviewMonth)"
        is-link
        @click="goReview"
      />
    </van-cell-group>

    <SectionCard
      :title="SETTINGS_REMINDER_COPY.sectionTitle"
      :subtitle="SETTINGS_REMINDER_COPY.sectionSubtitle"
    >
      <van-cell center :title="SETTINGS_REMINDER_COPY.cellTitle" :label="SETTINGS_REMINDER_COPY.cellLabel">
        <template #right-icon>
          <van-switch
            :model-value="app.settings.reminderEnabled"
            size="20"
            @update:model-value="toggleReminder"
          />
        </template>
      </van-cell>
      <van-cell
        :title="SETTINGS_REMINDER_COPY.timeTitle"
        :value="app.settings.reminderTime"
        is-link
        @click="openTimePicker"
      />
      <p class="settings-note">{{ reminderNote }}</p>
    </SectionCard>

    <SectionCard title="习惯管理" subtitle="最多 3 个启用习惯，归档不删除历史">
      <div v-if="activeHabits.length > 0" class="habit-manage">
        <div v-for="habit in activeHabits" :key="habit.id" class="habit-manage__row">
          <span
            class="habit-manage__icon"
            :style="{ backgroundColor: `${habit.color}1f`, color: habit.color }"
          >
            <van-icon :name="habit.icon" size="16" />
          </span>
          <span class="habit-manage__name">
            {{ habit.name }}
            <small class="habit-manage__goal">{{ describeHabitGoal(habit) }}</small>
          </span>
          <button class="habit-manage__action" type="button" @click="openEditHabit(habit)">
            编辑
          </button>
          <button
            class="habit-manage__action habit-manage__action--danger"
            type="button"
            @click="askArchive(habit)"
          >
            归档
          </button>
        </div>
      </div>
      <p v-else class="settings-note">还没有习惯，先创建一个开始打卡。</p>

      <van-button
        class="habit-manage__add"
        size="small"
        plain
        round
        icon="plus"
        :disabled="!app.canCreateHabit"
        @click="openCreateHabit"
      >
        {{ app.canCreateHabit ? '添加习惯' : '已达 3 个上限' }}
      </van-button>

      <div v-if="archivedHabits.length > 0" class="habit-manage__archived">
        <p class="habit-manage__archived-title">已归档（历史保留）</p>
        <span v-for="habit in archivedHabits" :key="habit.id" class="habit-manage__archived-item">
          {{ habit.name }}
        </span>
      </div>
    </SectionCard>

    <SectionCard :title="BACKUP_COPY.sectionTitle" :subtitle="BACKUP_COPY.sectionSubtitle">
      <van-cell :title="BACKUP_COPY.lastExportTitle" :value="lastExportLabel" />
      <p v-if="backupNote" class="backup-note">{{ backupNote }}</p>

      <div class="data-actions">
        <van-button block round type="primary" icon="down" @click="handleExport">
          {{ BACKUP_COPY.exportAction }}
        </van-button>
        <van-button block round plain icon="upgrade" @click="handleImportFile">
          {{ BACKUP_COPY.importAction }}
        </van-button>
      </div>
      <p class="settings-note">{{ BACKUP_COPY.importNote }}</p>

      <div class="migrate">
        <p class="migrate__title">{{ BACKUP_COPY.migrateTitle }}</p>
        <p class="migrate__hint">{{ BACKUP_COPY.migrateHint }}</p>
        <ol class="migrate__steps">
          <li v-for="step in BACKUP_COPY.migrateSteps" :key="step">{{ step }}</li>
        </ol>
      </div>
    </SectionCard>

    <SectionCard title="关于">
      <van-cell title="版本" :value="APP_VERSION" />
      <van-cell title="数据存储" value="本机 IndexedDB" />
      <van-cell title="账号与网络" value="无账号 · 完全离线" />
    </SectionCard>

    <van-dialog
      v-model:show="nameDialogVisible"
      :title="SETTINGS_PET_COPY.renameTitle"
      show-cancel-button
      confirm-button-text="保存"
      @confirm="saveName"
    >
      <div class="dialog-field">
        <van-field
          v-model="petNameDraft"
          maxlength="8"
          :placeholder="SETTINGS_PET_COPY.renamePlaceholder"
        />
        <p class="dialog-field__hint">{{ SETTINGS_PET_COPY.renameHint }}</p>
      </div>
    </van-dialog>

    <van-popup v-model:show="timePickerVisible" position="bottom" round safe-area-inset-bottom>
      <van-time-picker
        v-model="timeDraft"
        :title="SETTINGS_REMINDER_COPY.pickerTitle"
        @confirm="saveReminderTime"
        @cancel="timePickerVisible = false"
      />
    </van-popup>

    <van-dialog
      v-model:show="archiveDialogVisible"
      title="归档习惯"
      message="归档后不再出现在今日打卡，历史记录会保留。"
      show-cancel-button
      confirm-button-text="归档"
      @confirm="confirmArchive"
    />

    <van-popup v-model:show="importPreviewVisible" position="bottom" round safe-area-inset-bottom>
      <div v-if="importPlan" class="import-preview">
        <h2 class="import-preview__title">{{ BACKUP_COPY.importPreviewTitle }}</h2>
        <p class="import-preview__warn">{{ BACKUP_COPY.importPreviewWarn }}</p>
        <ul class="import-preview__list">
          <li>
            <span>宠物</span><strong>{{ importPlan.preview.petName }}</strong>
          </li>
          <li>
            <span>启用习惯</span><strong>{{ importPlan.preview.habitCount }} 个</strong>
          </li>
          <li>
            <span>事件条数</span><strong>{{ importPlan.preview.eventCount }} 条</strong>
          </li>
          <li>
            <span>累计打卡</span><strong>{{ importPlan.preview.checkinDays }} 天</strong>
          </li>
          <li>
            <span>亲密度</span><strong>{{ importPlan.preview.intimacy }}</strong>
          </li>
          <li>
            <span>已解锁阶段</span><strong>{{ importPlan.preview.stageCount }} / 4</strong>
          </li>
          <li>
            <span>导出时间</span><strong>{{ importPlan.preview.exportedAt }}</strong>
          </li>
          <li>
            <span>文件版本</span><strong>v{{ importPlan.preview.schemaVersion }}</strong>
          </li>
        </ul>
        <p v-if="importPlan.warnings.length > 0" class="import-preview__warning">
          {{ importPlan.warnings.join('；') }}
        </p>
        <div class="import-preview__actions">
          <van-button block round plain @click="importPreviewVisible = false">
            {{ BACKUP_COPY.cancel }}
          </van-button>
          <van-button block round type="primary" :loading="importing" @click="confirmImport">
            {{ BACKUP_COPY.importConfirm }}
          </van-button>
        </div>
      </div>
    </van-popup>

    <HabitEditorPopup
      v-model:show="editorVisible"
      :habit="editingHabit"
      @submit="handleHabitSubmit"
    />
  </section>
</template>

<style scoped>
.settings-group {
  margin-bottom: 14px;
}

.settings-medal {
  position: relative;
  display: inline-flex;
  margin-right: 8px;
  align-items: center;
  color: #07a854;
  font-size: 17px;
}

.settings-medal__dot {
  position: absolute;
  top: -1px;
  right: -3px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ee0a24;
}

.settings-note {
  margin: 10px 0 0;
  color: #969799;
  font-size: 11px;
  line-height: 1.6;
}

.habit-manage__row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 0;
}

.habit-manage__row + .habit-manage__row {
  border-top: 1px dashed #ebedf0;
}

.habit-manage__icon {
  display: flex;
  width: 32px;
  height: 32px;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
}

.habit-manage__name {
  min-width: 0;
  flex: 1;
  overflow: hidden;
  font-size: 14px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.habit-manage__goal {
  margin-left: 6px;
  color: #969799;
  font-size: 11px;
  font-weight: 400;
}

.dialog-field__hint {
  margin: 8px 16px 0;
  color: #969799;
  font-size: 11px;
}

.habit-manage__action {
  border: none;
  background: none;
  color: #1989fa;
  font-size: 12px;
}

.habit-manage__action--danger {
  color: #ee0a24;
}

.habit-manage__add {
  width: 100%;
  margin-top: 12px;
}

.habit-manage__archived {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed #ebedf0;
}

.habit-manage__archived-title {
  margin: 0 0 8px;
  color: #969799;
  font-size: 11px;
}

.habit-manage__archived-item {
  display: inline-block;
  margin: 0 8px 8px 0;
  padding: 4px 10px;
  border-radius: 999px;
  background: #f2f3f5;
  color: #969799;
  font-size: 11px;
}

.data-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.backup-note {
  margin: 10px 0 0;
  padding: 10px 12px;
  border-radius: 12px;
  background: #f2f9f4;
  color: #3f7d5a;
  font-size: 12px;
  line-height: 1.6;
}

.migrate {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px dashed #ebedf0;
}

.migrate__title {
  margin: 0 0 4px;
  color: #323233;
  font-size: 13px;
  font-weight: 600;
}

.migrate__hint {
  margin: 0 0 8px;
  color: #969799;
  font-size: 11px;
  line-height: 1.6;
}

.migrate__steps {
  margin: 0;
  padding-left: 18px;
  color: #646566;
  font-size: 12px;
  line-height: 1.8;
}

.dialog-field {
  padding: 12px 0;
}

.import-preview {
  padding: 20px 20px calc(16px + env(safe-area-inset-bottom));
}

.import-preview__title {
  margin: 0 0 6px;
  font-size: 18px;
}

.import-preview__warn {
  margin: 0 0 12px;
  color: #ff976a;
  font-size: 12px;
}

.import-preview__list {
  margin: 0;
  padding: 0;
  list-style: none;
}

.import-preview__list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
  color: #646566;
  font-size: 13px;
}

.import-preview__list li + li {
  border-top: 1px dashed #ebedf0;
}

.import-preview__list strong {
  color: #323233;
}

.import-preview__warning {
  margin: 10px 0 0;
  color: #f2662f;
  font-size: 11px;
}

.import-preview__actions {
  display: flex;
  gap: 12px;
  margin-top: 20px;
}
</style>
