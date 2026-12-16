<script setup lang="ts">
import { STAGE_UP_COPY } from '@/constants/copy'

defineProps<{
  show: boolean
  stageLabel: string
}>()
</script>

<template>
  <Teleport to="body">
    <div v-if="show" class="stage-up" aria-hidden="true">
      <span class="stage-up__flash" />
      <span class="stage-up__ring stage-up__ring--1" />
      <span class="stage-up__ring stage-up__ring--2" />
      <span class="stage-up__ring stage-up__ring--3" />
      <div class="stage-up__card">
        <span class="stage-up__badge">{{ STAGE_UP_COPY.badge }}</span>
        <strong class="stage-up__stage">{{ stageLabel }}</strong>
        <p class="stage-up__subtitle">{{ STAGE_UP_COPY.subtitle }}</p>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.stage-up {
  position: fixed;
  z-index: 80;
  display: grid;
  inset: 0;
  place-items: center;
  overflow: hidden;
  pointer-events: none;
}

.stage-up__flash {
  position: absolute;
  inset: 0;
  background: radial-gradient(circle at 50% 45%, rgba(255, 236, 179, 0.6), transparent 62%);
  opacity: 0;
  animation: stage-flash 1.8s ease-out both;
}

.stage-up__ring {
  position: absolute;
  width: 120px;
  height: 120px;
  border: 2px solid rgba(242, 102, 47, 0.55);
  border-radius: 50%;
  opacity: 0;
  animation: stage-ring 1.5s cubic-bezier(0.2, 0.7, 0.3, 1) both;
  will-change: transform, opacity;
}

.stage-up__ring--2 {
  animation-delay: 0.16s;
}

.stage-up__ring--3 {
  animation-delay: 0.32s;
}

.stage-up__card {
  display: flex;
  align-items: center;
  flex-direction: column;
  gap: 4px;
  padding: 18px 22px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 18px 48px rgba(242, 102, 47, 0.22);
  opacity: 0;
  transform: translate3d(0, 10px, 0) scale(0.94);
  animation: stage-card 1.8s cubic-bezier(0.22, 0.61, 0.36, 1) both;
  will-change: transform, opacity;
}

.stage-up__badge {
  color: #B23A18;
  font-size: 12px;
  letter-spacing: 0.12em;
}

.stage-up__stage {
  color: #323233;
  font-size: 22px;
  font-weight: 700;
}

.stage-up__subtitle {
  max-width: 220px;
  margin: 0;
  color: #646566;
  font-size: 12px;
  line-height: 1.6;
  text-align: center;
}

@keyframes stage-flash {
  0% {
    opacity: 0;
  }
  18% {
    opacity: 1;
  }
  60% {
    opacity: 0.5;
  }
  100% {
    opacity: 0;
  }
}

@keyframes stage-ring {
  0% {
    opacity: 0;
    transform: scale(0.5);
  }
  25% {
    opacity: 0.9;
  }
  100% {
    opacity: 0;
    transform: scale(2.4);
  }
}

@keyframes stage-card {
  0% {
    opacity: 0;
    transform: translate3d(0, 10px, 0) scale(0.94);
  }
  22% {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1.02);
  }
  75% {
    opacity: 1;
    transform: translate3d(0, 0, 0) scale(1);
  }
  100% {
    opacity: 0;
    transform: translate3d(0, -8px, 0) scale(0.99);
  }
}

@media (prefers-reduced-motion: reduce) {
  .stage-up {
    display: none;
  }
}
</style>
