<script setup lang="ts">
import { computed } from 'vue'

import type { Mood } from '@/domain/types'
import PetStageArt from '@/ui/components/PetStageArt.vue'

const props = withDefaults(
  defineProps<{
    mood: Mood
    stageIndex: number
    size?: 'sm' | 'md' | 'lg'
    /** 当前佩戴的装饰 id */
    decoration?: string | null
  }>(),
  { size: 'md', decoration: null },
)

const classes = computed(() => [
  `pet-avatar--${props.mood}`,
  `pet-avatar--${props.size}`,
  `pet-avatar--stage-${Math.min(Math.max(props.stageIndex, 0), 3)}`,
])
</script>

<template>
  <div
    class="pet-avatar"
    :class="classes"
    role="img"
    :aria-label="`宠物外观状态：${mood}${decoration ? '，已佩戴装饰' : ''}`"
  >
    <span class="pet-avatar__aura" />
    <PetStageArt class="pet-avatar__art" :stage-index="stageIndex" :mood="mood" :decoration="decoration" />
    <span v-if="stageIndex > 0" class="pet-avatar__badge">{{ stageIndex }}</span>
  </div>
</template>

<style scoped>
.pet-avatar {
  --pet-size: 88px;
  position: relative;
  display: flex;
  width: var(--pet-size);
  height: var(--pet-size);
  flex: none;
  align-items: center;
  justify-content: center;
}

.pet-avatar--sm {
  --pet-size: 60px;
}

.pet-avatar--lg {
  --pet-size: 140px;
}

.pet-avatar__aura {
  position: absolute;
  inset: 6%;
  border-radius: 50%;
  background: radial-gradient(circle at 50% 35%, rgba(7, 193, 96, 0.22), rgba(7, 193, 96, 0));
  transition: opacity 0.3s ease;
}

.pet-avatar__art {
  position: relative;
  width: 92%;
  height: 92%;
}

.pet-avatar__badge {
  position: absolute;
  right: 2%;
  bottom: 4%;
  display: flex;
  width: 22px;
  height: 22px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12);
  color: #f2662f;
  font-size: 11px;
  font-weight: 700;
}

/* 漏卡只影响外观，不扣数值 */
.pet-avatar--down .pet-avatar__aura {
  opacity: 0.4;
}

.pet-avatar--sad .pet-avatar__aura {
  opacity: 0.2;
}

.pet-avatar--stage-1 .pet-avatar__aura {
  background: radial-gradient(circle at 50% 35%, rgba(25, 137, 250, 0.22), rgba(25, 137, 250, 0));
}

.pet-avatar--stage-2 .pet-avatar__aura {
  background: radial-gradient(circle at 50% 35%, rgba(255, 151, 106, 0.28), rgba(255, 151, 106, 0));
}

.pet-avatar--stage-3 .pet-avatar__aura {
  background: radial-gradient(circle at 50% 35%, rgba(114, 50, 221, 0.24), rgba(114, 50, 221, 0));
}
</style>
