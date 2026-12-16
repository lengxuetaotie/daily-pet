<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'

import { PETS_COPY } from '@/constants/copy'
import { STAGE_LABELS } from '@/constants/score'
import { ROUTE_PATHS } from '@/constants/tabs'
import { findPetRole } from '@/domain/petRoles'
import type { CompanionProfile } from '@/domain/companions'
import type { PetRoleId } from '@/domain/types'
import { useAppStore } from '@/stores/useAppStore'
import PetAvatar from '@/ui/components/PetAvatar.vue'
import SectionCard from '@/ui/components/SectionCard.vue'
import { useFeedback } from '@/ui/composables/useFeedback'

/**
 * 伙伴页：列出全部角色与解锁状态。
 * 切换免费、无限次、无二次确认；用可撤销 toast 兜底，切回不重播进阶动效。
 */
const app = useAppStore()
const router = useRouter()
const { show } = useFeedback()

const renameOpen = ref(false)
const renameDraft = ref('')
const saving = ref(false)

const profiles = computed(() => app.companionProfiles)
const activeProfile = computed(
  () => profiles.value.find((profile) => profile.current) ?? profiles.value[0] ?? null,
)
const unlockedCount = computed(() => profiles.value.filter((profile) => profile.unlocked).length)
const activeStageLabel = computed(
  () => STAGE_LABELS[app.projection.stageIndex] ?? STAGE_LABELS[0],
)

function goBack() {
  void router.push(ROUTE_PATHS.pet)
}

function openRename() {
  renameDraft.value = activeProfile.value?.name ?? ''
  renameOpen.value = true
}

async function confirmRename() {
  const target = activeProfile.value
  if (!target) return
  const name = renameDraft.value.trim()
  if (!name || name.length > 8) {
    show(PETS_COPY.renameInvalid, 'error')
    return
  }
  saving.value = true
  const ok = await app.renameCompanion(target.id, name)
  saving.value = false
  if (!ok) {
    show(PETS_COPY.renameInvalid, 'error')
    return
  }
  renameOpen.value = false
  show(PETS_COPY.renameSaved(name))
}

async function choose(profile: CompanionProfile) {
  if (profile.current) {
    show(PETS_COPY.switchSame, 'info')
    return
  }
  if (!profile.unlocked) {
    const role = findPetRole(profile.roleId)
    show(PETS_COPY.switchLocked(profile.name, role?.unlockDays ?? 0), 'info')
    return
  }

  const fromRole = app.activeRole
  const plan = await app.switchCompanion(profile.roleId)
  if (!plan.ok) return
  // 不写二次确认：直接切，给 4 秒撤销口
  show(PETS_COPY.switchToast(profile.name), 'success', {
    action: {
      label: PETS_COPY.switchUndo,
      handler: () => {
        void undoSwitch(fromRole)
      },
    },
  })
}

async function undoSwitch(roleId: PetRoleId) {
  const plan = await app.switchCompanion(roleId)
  if (!plan.ok) return
  const name = profiles.value.find((profile) => profile.roleId === roleId)?.name ?? ''
  show(PETS_COPY.switchUndone(name), 'info')
}
</script>

<template>
  <section class="page pets-page">
    <header class="pets-header">
      <button class="pets-header__back" type="button" aria-label="返回养成" @click="goBack">
        <van-icon name="arrow-left" />
      </button>
      <div class="pets-header__titles">
        <h1 class="pets-header__title">{{ PETS_COPY.title }}</h1>
        <p class="pets-header__subtitle">
          {{ PETS_COPY.entryMeta(unlockedCount, profiles.length) }}
        </p>
      </div>
    </header>

    <SectionCard :padded="false">
      <div class="pets-hero">
        <PetAvatar
          v-if="activeProfile"
          :role="activeProfile.roleId"
          :mood="app.projection.mood"
          :stage-index="app.projection.stageIndex"
          :decoration="app.projection.equippedDecoration"
          size="lg"
        />
        <div class="pets-hero__body">
          <p class="pets-hero__name">
            {{ activeProfile?.name }}
            <span class="pets-hero__badge">{{ PETS_COPY.current }}</span>
          </p>
          <p class="pets-hero__stage">
            阶段 {{ app.projection.stageIndex + 1 }} · {{ activeStageLabel }}
          </p>
          <p class="pets-hero__meta">
            {{ PETS_COPY.togetherDays(activeProfile?.togetherDays ?? 0) }} ·
            {{ PETS_COPY.feedCount(activeProfile?.feedCount ?? 0) }}
          </p>
          <p class="pets-hero__meta">
            {{ PETS_COPY.maxStage(activeProfile?.maxStageSeen ?? 0) }}
          </p>
          <button class="pets-hero__rename" type="button" @click="openRename">
            改名
          </button>
        </div>
      </div>
      <p class="pets-hero__note">{{ PETS_COPY.moodSame }}</p>
    </SectionCard>

    <SectionCard :title="PETS_COPY.entry" :subtitle="PETS_COPY.subtitle">
      <ul class="pets-grid">
        <li
          v-for="profile in profiles"
          :key="profile.roleId"
          class="pets-card"
          :class="{
            'pets-card--locked': !profile.unlocked,
            'pets-card--current': profile.current,
          }"
        >
          <button
            class="pets-card__tap"
            type="button"
            :aria-label="`选择${profile.name}`"
            :aria-pressed="profile.current"
            @click="choose(profile)"
          >
            <span class="pets-card__art">
              <PetAvatar
                class="pets-card__avatar"
                :role="profile.roleId"
                mood="normal"
                :stage-index="profile.unlocked ? app.projection.stageIndex : 0"
                size="md"
              />
              <span v-if="profile.current" class="pets-card__tag">
                {{ PETS_COPY.current }}
              </span>
            </span>
            <span class="pets-card__name">{{ profile.name }}</span>
            <span v-if="profile.unlocked" class="pets-card__meta">
              {{ PETS_COPY.togetherDays(profile.togetherDays) }}
            </span>
            <span v-else class="pets-card__meta pets-card__meta--locked">
              <van-icon name="lock" /> {{ PETS_COPY.codexLocked(
                findPetRole(profile.roleId)?.unlockDays ?? 0,
              ) }}
            </span>
          </button>
        </li>
      </ul>
      <p class="pets-note">{{ PETS_COPY.shareHint }}</p>
    </SectionCard>

    <van-popup v-model:show="renameOpen" position="bottom" round>
      <div class="pets-rename">
        <p class="pets-rename__title">{{ PETS_COPY.renameTitle }}</p>
        <van-field
          v-model="renameDraft"
          :label="PETS_COPY.renameLabel"
          :placeholder="PETS_COPY.renamePlaceholder"
          maxlength="8"
          show-word-limit
          clearable
        />
        <div class="pets-rename__actions">
          <van-button block plain type="default" @click="renameOpen = false">取消</van-button>
          <van-button block type="primary" :loading="saving" @click="confirmRename">
            保存
          </van-button>
        </div>
      </div>
    </van-popup>
  </section>
</template>

<style scoped>
.pets-page {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pets-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 4px 2px 0;
}

.pets-header__back {
  width: 34px;
  height: 34px;
  border: none;
  border-radius: 50%;
  background: #f2f3f5;
  color: #323233;
  font-size: 18px;
}

.pets-header__titles {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pets-header__title {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
}

.pets-header__subtitle {
  margin: 0;
  color: #696b6f;
  font-size: 12px;
}

.pets-hero {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 16px 6px;
}

.pets-hero :deep(.pet-avatar) {
  width: 112px;
  height: 112px;
  flex: none;
}

.pets-hero__body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.pets-hero__name {
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-size: 17px;
  font-weight: 700;
}

.pets-hero__badge,
.pets-card__tag {
  padding: 1px 8px;
  border-radius: 999px;
  background: rgba(7, 193, 96, 0.12);
  color: #07c160;
  font-size: 11px;
  font-weight: 500;
}

.pets-hero__stage,
.pets-hero__meta {
  margin: 0;
  color: #696b6f;
  font-size: 12px;
}

.pets-hero__rename {
  align-self: flex-start;
  margin-top: 2px;
  padding: 4px 12px;
  border: 1px solid #e4e6eb;
  border-radius: 999px;
  background: transparent;
  color: #323233;
  font-size: 12px;
}

.pets-hero__note,
.pets-note {
  margin: 0;
  padding: 0 16px 12px;
  color: #696b6f;
  font-size: 11px;
  line-height: 1.5;
}

.pets-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.pets-card {
  border: 1px solid #e4e6eb;
  border-radius: 14px;
  background: #fff;
  transition: border-color 0.2s ease;
}

.pets-card--current {
  border-color: #07c160;
}

.pets-card__tap {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  padding: 10px 8px 12px;
  border: none;
  background: transparent;
  color: inherit;
  gap: 2px;
}

.pets-card__art {
  position: relative;
  width: 88px;
  height: 88px;
}

.pets-card :deep(.pet-avatar) {
  width: 88px;
  height: 88px;
}

/* 未解锁只留浅淡剪影：不用 filter，避免与「动画层 filter 恒为 none」冲突 */
.pets-card--locked .pets-card__art {
  opacity: 0.22;
}

.pets-card__tag {
  position: absolute;
  right: -2px;
  bottom: 4px;
}

.pets-card__name {
  font-size: 14px;
  font-weight: 600;
}

.pets-card__meta {
  color: #696b6f;
  font-size: 11px;
}

.pets-card__meta--locked {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.pets-rename {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px 16px calc(18px + env(safe-area-inset-bottom));
}

.pets-rename__title {
  margin: 0;
  text-align: center;
  font-size: 16px;
  font-weight: 600;
}

.pets-rename__actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
</style>
