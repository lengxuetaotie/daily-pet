<script setup lang="ts">
import { computed } from 'vue'

import type { Mood } from '@/domain/types'

const props = withDefaults(
  defineProps<{
    mood: Mood
    stageIndex: number
    size?: 'sm' | 'md' | 'lg'
  }>(),
  { size: 'md' },
)

const classes = computed(() => [
  `pet-avatar--${props.mood}`,
  `pet-avatar--${props.size}`,
  `pet-avatar--stage-${Math.min(Math.max(props.stageIndex, 0), 3)}`,
])
</script>

<template>
  <div class="pet-avatar" :class="classes" role="img" :aria-label="`宠物外观状态：${mood}`">
    <span class="pet-avatar__aura" />
    <span class="pet-avatar__body">
      <span class="pet-avatar__ear pet-avatar__ear--left" />
      <span class="pet-avatar__ear pet-avatar__ear--right" />
      <span class="pet-avatar__eye pet-avatar__eye--left" />
      <span class="pet-avatar__eye pet-avatar__eye--right" />
      <span class="pet-avatar__cheek pet-avatar__cheek--left" />
      <span class="pet-avatar__cheek pet-avatar__cheek--right" />
      <span class="pet-avatar__mouth" />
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

.pet-avatar__body {
  position: relative;
  display: block;
  width: 82%;
  height: 78%;
  border-radius: 48% 48% 45% 45%;
  background: linear-gradient(160deg, #a8f0c6, #4cd98d 70%);
  box-shadow: inset -4px -6px 10px rgba(0, 0, 0, 0.08);
  transition:
    filter 0.3s ease,
    background 0.3s ease;
}

.pet-avatar__ear {
  position: absolute;
  top: -6%;
  width: 30%;
  height: 30%;
  border-radius: 50% 50% 40% 40%;
  background: inherit;
}

.pet-avatar__ear--left {
  left: 4%;
  transform: rotate(-18deg);
}

.pet-avatar__ear--right {
  right: 4%;
  transform: rotate(18deg);
}

.pet-avatar__eye {
  position: absolute;
  top: 42%;
  width: 12%;
  height: 14%;
  border-radius: 50%;
  background: #1f3d2c;
  transition: height 0.3s ease;
}

.pet-avatar__eye--left {
  left: 27%;
}

.pet-avatar__eye--right {
  right: 27%;
}

.pet-avatar__cheek {
  position: absolute;
  top: 58%;
  width: 16%;
  height: 10%;
  border-radius: 50%;
  background: rgba(255, 122, 122, 0.45);
  opacity: 0.9;
}

.pet-avatar__cheek--left {
  left: 13%;
}

.pet-avatar__cheek--right {
  right: 13%;
}

.pet-avatar__mouth {
  position: absolute;
  top: 58%;
  left: 50%;
  width: 24%;
  height: 12%;
  border: 2px solid #1f3d2c;
  border-top: none;
  border-radius: 0 0 999px 999px;
  transform: translateX(-50%);
  transition: all 0.3s ease;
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

/* 外观状态：漏卡只改外观，不扣数值 */
.pet-avatar--normal .pet-avatar__mouth {
  width: 20%;
  height: 2px;
  border: none;
  border-radius: 999px;
  background: #1f3d2c;
}

.pet-avatar--normal .pet-avatar__body {
  background: linear-gradient(160deg, #b9e8cd, #6fd6a1 70%);
}

.pet-avatar--down .pet-avatar__body {
  background: linear-gradient(160deg, #c6ddd1, #8fbfa4 70%);
  filter: saturate(0.65);
}

.pet-avatar--down .pet-avatar__mouth {
  top: 66%;
  height: 2px;
  border: none;
  border-radius: 999px;
  background: #1f3d2c;
}

.pet-avatar--down .pet-avatar__aura {
  opacity: 0.4;
}

.pet-avatar--sad .pet-avatar__body {
  background: linear-gradient(160deg, #cfd8d3, #9aa8a0 70%);
  filter: grayscale(0.75) saturate(0.4);
}

.pet-avatar--sad .pet-avatar__mouth {
  top: 66%;
  width: 22%;
  height: 10%;
  border: 2px solid #1f3d2c;
  border-bottom: none;
  border-radius: 999px 999px 0 0;
}

.pet-avatar--sad .pet-avatar__aura {
  opacity: 0.2;
}

.pet-avatar--sad .pet-avatar__cheek,
.pet-avatar--down .pet-avatar__cheek {
  opacity: 0.35;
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
