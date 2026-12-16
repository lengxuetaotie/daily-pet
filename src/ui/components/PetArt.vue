<script setup lang="ts">
import type { Mood, PetRoleId } from '@/domain/types'
import PetBirdArt from '@/ui/components/PetBirdArt.vue'
import PetSealArt from '@/ui/components/PetSealArt.vue'
import PetSnakeArt from '@/ui/components/PetSnakeArt.vue'
import PetStageArt from '@/ui/components/PetStageArt.vue'
import { petArtBranch } from '@/domain/petRoles'

/**
 * 角色绘制分发：外部只依赖 role / stageIndex / mood / decoration，
 * 角色多的那一天只加一个分支，调用方不需要改。
 * 麻薯团子仍用 PetStageArt（0.7.0 的 S1 实现不动），其余三个角色共用 PetSurface 材质栈。
 */
const props = withDefaults(
  defineProps<{
    role: PetRoleId
    stageIndex: number
    mood: Mood
    decoration?: string | null
    entrance?: boolean
  }>(),
  { decoration: null, entrance: false },
)

const branch = () => petArtBranch(props.role)
</script>

<template>
  <PetStageArt
    v-if="branch() === 'mochi'"
    :stage-index="stageIndex"
    :mood="mood"
    :decoration="decoration"
    :entrance="entrance"
  />
  <PetSealArt
    v-else-if="branch() === 'seal'"
    :stage-index="stageIndex"
    :mood="mood"
    :decoration="decoration"
    :entrance="entrance"
  />
  <PetBirdArt
    v-else-if="branch() === 'bird'"
    :stage-index="stageIndex"
    :mood="mood"
    :decoration="decoration"
    :entrance="entrance"
  />
  <PetSnakeArt
    v-else
    :stage-index="stageIndex"
    :mood="mood"
    :decoration="decoration"
    :entrance="entrance"
  />
</template>
