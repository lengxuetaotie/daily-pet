<script setup lang="ts">
import { computed, ref } from 'vue'

import { describeHabitGoal } from '@/domain/habits'
import type { Habit } from '@/domain/types'
import { APP_VERSION } from '@/constants/app'
import { useAppStore, type ImportPlan } from '@/stores/useAppStore'
import HabitEditorPopup, { type HabitDraft } from '@/ui/components/HabitEditorPopup.vue'
import SectionCard from '@/ui/components/SectionCard.vue'
import { useFeedback } from '@/ui/composables/useFeedback'
import { pickTextFile, saveTextFile } from '@/platform'

const app = useAppStore()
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
    show('名字不能为空', 'error')
    return
  }
  nameDialogVisible.value = false
  show('已更新宠物名字')
}

async function toggleReminder(value: boolean) {
  await app.updateSettings({ reminderEnabled: value })

  if (!value) {
    show('已关闭每日提醒', 'info')
    return
  }

  if (app.reminderStatus === 'scheduled') {
    show(`已开启，每天 ${app.settings.reminderTime} 提醒`, 'success')
  } else if (app.reminderStatus === 'denied') {
    show('通知权限被拒绝，请到系统设置中允许', 'error')
  } else if (app.reminderStatus === 'unsupported') {
    show('当前环境不支持系统通知，配置已保存', 'info')
  } else {
    show('已开启提醒配置', 'info')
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
    show('提醒时间不合法', 'error')
    return
  }
  if (app.settings.reminderEnabled && app.reminderStatus === 'scheduled') {
    show(`已改为每天 ${hour}:${minute} 提醒`)
  } else {
    show('提醒时间已保存')
  }
}

const reminderNote = computed(() => {
  const time = app.settings.reminderTime
  if (app.reminderCapability === 'web') {
    return `网页预览只在应用打开时提示，无法定时弹系统通知；配置已保存，安装 Android 版后每天 ${time} 生效。`
  }

  if (!app.settings.reminderEnabled) {
    return '提醒已关闭；打开后可每天收到一次温和提示，随时可以再关。'
  }

  switch (app.reminderStatus) {
    case 'scheduled':
      return `已安排每天 ${time} 的本地通知，点击通知会回到今日页。`
    case 'denied':
      return '系统通知权限被拒绝：请到手机「设置 → 应用 → 宠物打卡 → 通知」允许通知，再回来重新打开提醒。'
    case 'unsupported':
      return `当前环境不支持系统通知，配置已保存（每天 ${time}）。`
    case 'error':
      return '提醒排期失败，可重新打开提醒或重启应用后再试。'
    default:
      return `正在检查通知权限…（每天 ${time}）`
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
    show('导出失败，请稍后重试', 'error')
    return
  }
  saveTextFile(result.filename, result.content)
  show('已导出 JSON 备份')
}

async function handleImportFile() {
  const raw = await pickTextFile()
  if (!raw) return

  const result = await app.prepareImportText(raw)
  if (!result.ok) {
    show(result.errors[0] ?? '导入失败', 'error')
    return
  }

  importPlan.value = result.plan
  importPreviewVisible.value = true
}

async function confirmImport() {
  if (!importPlan.value) return

  importing.value = true
  try {
    await app.applyImport(importPlan.value)
    importPreviewVisible.value = false
    importPlan.value = null
    show('导入完成，已按新数据重算')
  } catch {
    show('导入失败，原有数据未受影响', 'error')
  } finally {
    importing.value = false
  }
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
    </van-cell-group>

    <SectionCard title="提醒" subtitle="每天一次本地通知，时间与开关即时生效">
      <van-cell center title="每日提醒" label="固定单个全局时间，避免打扰">
        <template #right-icon>
          <van-switch
            :model-value="app.settings.reminderEnabled"
            size="20"
            @update:model-value="toggleReminder"
          />
        </template>
      </van-cell>
      <van-cell
        title="提醒时间"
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

    <SectionCard title="数据备份" subtitle="导出原始事件，导入后重新计算所有聚合值">
      <div class="data-actions">
        <van-button block round type="primary" icon="down" @click="handleExport">
          导出 JSON
        </van-button>
        <van-button block round plain icon="upgrade" @click="handleImportFile">
          导入 JSON
        </van-button>
      </div>
      <p class="settings-note">
        导入会覆盖当前数据，覆盖前自动在本地保留一份备份（最多 3
        份）；文件校验和不匹配或结构非法会被拒绝。
      </p>
    </SectionCard>

    <SectionCard title="关于">
      <van-cell title="版本" :value="APP_VERSION" />
      <van-cell title="数据存储" value="本机 IndexedDB" />
      <van-cell title="账号与网络" value="无账号 · 完全离线" />
    </SectionCard>

    <van-dialog
      v-model:show="nameDialogVisible"
      title="宠物名字"
      show-cancel-button
      confirm-button-text="保存"
      @confirm="saveName"
    >
      <div class="dialog-field">
        <van-field v-model="petNameDraft" maxlength="8" placeholder="给宠物起个名字" />
      </div>
    </van-dialog>

    <van-popup v-model:show="timePickerVisible" position="bottom" round safe-area-inset-bottom>
      <van-time-picker
        v-model="timeDraft"
        title="提醒时间"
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
        <h2 class="import-preview__title">导入预览</h2>
        <p class="import-preview__warn">将覆盖当前数据，覆盖前会自动备份。</p>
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
          <van-button block round plain @click="importPreviewVisible = false">取消</van-button>
          <van-button block round type="primary" :loading="importing" @click="confirmImport">
            确认导入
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
