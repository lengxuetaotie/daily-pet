<script setup lang="ts">
import type { FeedFxParticle } from '@/ui/effects/feedback'

withDefaults(
  defineProps<{
    nonce: number
    particles: FeedFxParticle[]
    /** 食物图标 key，来自配置而不是硬编码 emoji */
    icon?: string
  }>(),
  { icon: 'smile-o' },
)
</script>

<template>
  <span class="feed-fly" aria-hidden="true">
    <span
      v-for="particle in particles"
      :key="`${nonce}-${particle.key}`"
      class="feed-fly__item"
      :style="{ animationDelay: `${particle.delay}ms` }"
    >
      <van-icon :name="icon" size="12" />
    </span>
  </span>
</template>

<style scoped>
.feed-fly {
  position: absolute;
  top: 34px;
  left: 38px;
  width: 0;
  height: 0;
  pointer-events: none;
}

.feed-fly__item {
  position: absolute;
  display: flex;
  width: 24px;
  height: 24px;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: #fff7e8;
  box-shadow: 0 2px 8px rgba(242, 102, 47, 0.28);
  color: #B23A18;
  opacity: 0;
  transform: translate3d(116px, 62px, 0) scale(0.85);
  animation: feed-fly-in 0.72s cubic-bezier(0.3, 0.7, 0.3, 1) both;
  will-change: transform, opacity;
}

@keyframes feed-fly-in {
  0% {
    opacity: 0;
    transform: translate3d(116px, 62px, 0) scale(0.85);
  }
  20% {
    opacity: 1;
  }
  65% {
    opacity: 1;
    transform: translate3d(8px, -2px, 0) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate3d(0, 0, 0) scale(0.6);
  }
}

@media (prefers-reduced-motion: reduce) {
  .feed-fly__item {
    animation: none;
    opacity: 0;
  }
}
</style>
