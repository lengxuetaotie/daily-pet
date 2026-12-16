<script setup lang="ts">
import { computed } from 'vue'

import type { Mood, PetRoleId } from '@/domain/types'
import PetArt from '@/ui/components/PetArt.vue'
import { PET_CRAFT } from '@/ui/theme/tokens'

const props = withDefaults(
  defineProps<{
    mood: Mood
    stageIndex: number
    /** 角色 id：默认糯米，切换后由调用方传入在场主宠 */
    role?: PetRoleId
    size?: 'sm' | 'md' | 'lg'
    /** 当前佩戴的装饰 id */
    decoration?: string | null
    /** 一次性动作：咀嚼 / 满足（由喂食动效触发，不参与规则） */
    effect?: 'none' | 'chew' | 'satisfied'
    /** 传说装饰的专属入场动作 */
    entrance?: boolean
  }>(),
  { size: 'md', role: 'mochi', decoration: null, effect: 'none', entrance: false },
)

const classes = computed(() => [
  `pet-avatar--${props.mood}`,
  `pet-avatar--${props.size}`,
  `pet-avatar--stage-${Math.min(Math.max(props.stageIndex, 0), 3)}`,
  props.effect !== 'none' ? `pet-avatar--${props.effect}` : '',
])

/** 一次性动作由 PetStageArt 的分层 keyframes 承接，这里只传 class（不整只缩放） */
const artClasses = computed(() => (props.effect !== 'none' ? `pet-art--${props.effect}` : ''))

/** 呼吸是唯一主时钟：3600ms，幅度按心情系数收敛（down .6 / sad .4） */
const breathStyle = computed<Record<string, string>>(() => {
  const breath = PET_CRAFT.motion.breath
  const factor = PET_CRAFT.face[props.mood].breath
  return {
    '--breath-period': `${breath.period}ms`,
    '--breath-x': `${breath.scaleX * factor}`,
    '--breath-y': `${breath.scaleY * factor}`,
    '--breath-lift': `${breath.translateY * factor}px`,
  }
})
</script>

<template>
  <div
    class="pet-avatar"
    :class="classes"
    role="img"
    :aria-label="`宠物外观状态：${mood}${decoration ? '，已佩戴装饰' : ''}`"
  >
    <span class="pet-avatar__aura" />
    <span class="pet-avatar__breath" :style="breathStyle">
      <PetArt
        class="pet-avatar__art"
        :class="artClasses"
        :role="role"
        :stage-index="stageIndex"
        :mood="mood"
        :decoration="decoration"
        :entrance="entrance"
      />
    </span>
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

.pet-avatar__breath {
  position: relative;
  display: flex;
  width: 92%;
  height: 92%;
  align-items: center;
  justify-content: center;
  transform-origin: 50% 92%;
  animation: pet-breathe var(--breath-period, 3600ms) ease-in-out infinite;
}

.pet-avatar__art {
  position: relative;
  width: 100%;
  height: 100%;
}

.pet-avatar--satisfied .pet-avatar__aura {
  opacity: 1;
  animation: pet-aura 0.9s ease-out 1;
}

/* 呼吸曲线：吸气短（45%）+ 停顿（5%）、呼气长，不做正圆正弦 */
@keyframes pet-breathe {
  0%,
  100% {
    transform: translate3d(0, 0, 0) scale(1, 1);
  }
  45%,
  50% {
    transform: translate3d(0, var(--breath-lift, -1px), 0)
      scale(calc(1 + var(--breath-x, -0.011)), calc(1 + var(--breath-y, 0.022)));
  }
}

@keyframes pet-aura {
  0% {
    opacity: 0.55;
    transform: scale(0.9);
  }
  60% {
    opacity: 1;
    transform: scale(1.06);
  }
  100% {
    opacity: 0.55;
    transform: scale(1);
  }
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
  color: #B23A18;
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

@media (prefers-reduced-motion: reduce) {
  .pet-avatar__breath,
  .pet-avatar--satisfied .pet-avatar__aura {
    animation: none;
  }

  .pet-avatar__aura {
    transition: none;
  }
}
</style>
