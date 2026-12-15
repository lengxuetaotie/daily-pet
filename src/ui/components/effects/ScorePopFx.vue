<script setup lang="ts">
import type { ScoreFxLine } from '@/ui/effects/feedback'

defineProps<{
  /** 每次触发 +1，用于重放动画 */
  nonce: number
  lines: ScoreFxLine[]
}>()
</script>

<template>
  <span class="score-pop" aria-hidden="true">
    <span
      v-for="line in lines"
      :key="`${nonce}-${line.key}`"
      class="score-pop__line"
      :style="{ animationDelay: `${line.delay}ms` }"
    >
      {{ line.text }}
    </span>
  </span>
</template>

<style scoped>
.score-pop {
  position: absolute;
  top: 8px;
  left: 76px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  pointer-events: none;
}

.score-pop__line {
  color: #f2662f;
  font-size: 15px;
  font-weight: 700;
  line-height: 1.3;
  opacity: 0;
  text-shadow: 0 1px 6px rgba(255, 255, 255, 0.9);
  transform: translate3d(0, 6px, 0) scale(0.9);
  animation: score-pop-rise 1.2s cubic-bezier(0.22, 0.61, 0.36, 1) both;
  will-change: transform, opacity;
}

@keyframes score-pop-rise {
  0% {
    opacity: 0;
    transform: translate3d(0, 6px, 0) scale(0.9);
  }
  18% {
    opacity: 1;
    transform: translate3d(0, -4px, 0) scale(1.08);
  }
  70% {
    opacity: 1;
    transform: translate3d(0, -22px, 0) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate3d(0, -34px, 0) scale(0.96);
  }
}

@media (prefers-reduced-motion: reduce) {
  .score-pop__line {
    animation: none;
    opacity: 0;
  }
}
</style>
