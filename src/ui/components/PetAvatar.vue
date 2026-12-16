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
    /** 一次性动作：咀嚼 / 满足（由喂食动效触发，不参与规则） */
    effect?: 'none' | 'chew' | 'satisfied'
  }>(),
  { size: 'md', decoration: null, effect: 'none' },
)

const classes = computed(() => [
  `pet-avatar--${props.mood}`,
  `pet-avatar--${props.size}`,
  `pet-avatar--stage-${Math.min(Math.max(props.stageIndex, 0), 3)}`,
  props.effect !== 'none' ? `pet-avatar--${props.effect}` : '',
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
    <span class="pet-avatar__breath">
      <PetStageArt
        class="pet-avatar__art"
        :stage-index="stageIndex"
        :mood="mood"
        :decoration="decoration"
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
  animation: pet-breathe 3.4s ease-in-out infinite;
}

.pet-avatar__art {
  position: relative;
  width: 100%;
  height: 100%;
  transition:
    transform 0.6s cubic-bezier(0.22, 0.61, 0.36, 1),
    opacity 0.6s ease;
}

/* 心情切换：蔫下去 / 恢复都走 transform + opacity */
.pet-avatar--down .pet-avatar__art {
  opacity: 0.94;
  transform: translate3d(0, 2px, 0) scale(0.97);
}

.pet-avatar--sad .pet-avatar__art {
  opacity: 0.88;
  transform: translate3d(0, 3px, 0) scale(0.93);
}

/* 喂食动作：咀嚼与满足都是一次性 transform 动画，不阻塞点击
   咀嚼 480ms 只播一轮，接满足回弹 900ms，与 HomeView 的 480 / 1500ms 切换对齐 */
.pet-avatar--chew .pet-avatar__art {
  animation: pet-chew 0.48s ease-in-out 1;
  will-change: transform;
}

.pet-avatar--satisfied .pet-avatar__art {
  animation: pet-satisfied 0.9s cubic-bezier(0.22, 0.61, 0.36, 1) 1;
  will-change: transform;
}

.pet-avatar--satisfied .pet-avatar__aura {
  opacity: 1;
  animation: pet-aura 0.9s ease-out 1;
}

@keyframes pet-breathe {
  0%,
  100% {
    transform: translate3d(0, 0, 0) scale(1);
  }
  50% {
    transform: translate3d(0, -3%, 0) scale(1.02);
  }
}

@keyframes pet-chew {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.06, 0.94);
  }
}

@keyframes pet-satisfied {
  0% {
    transform: translate3d(0, 0, 0) scale(1);
  }
  35% {
    transform: translate3d(0, -4%, 0) scale(1.03);
  }
  70% {
    transform: translate3d(0, 0, 0) scale(1.01);
  }
  100% {
    transform: translate3d(0, 0, 0) scale(1);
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

@media (prefers-reduced-motion: reduce) {
  .pet-avatar__breath,
  .pet-avatar--chew .pet-avatar__art,
  .pet-avatar--satisfied .pet-avatar__art,
  .pet-avatar--satisfied .pet-avatar__aura {
    animation: none;
  }

  .pet-avatar__art,
  .pet-avatar__aura {
    transition: none;
  }
}
</style>
