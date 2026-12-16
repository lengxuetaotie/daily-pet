<script setup lang="ts">
import { computed, useId } from 'vue'

import {
  type PetEyeGeometry,
  type PetMood,
  type PetStageLook,
  petEyeGeometry,
} from '@/ui/theme/petLook'
import { PET_COLORS, PET_CRAFT } from '@/ui/theme/tokens'

/**
 * 单只眼睛：3 层（虹膜主体 / 下半渐变 / limbal 环）+ 3 个高光 + 下缘月牙。
 * 视线位移只作用于「瞳孔 + 高光」组（T0：仅 transform）。
 */
const props = defineProps<{
  stage: PetStageLook
  mood: PetMood
  side: 'left' | 'right'
}>()

const uid = useId()
const irisLowerId = computed(() => `pet-eye-${uid}-lower`)
const eye = computed<PetEyeGeometry>(() => petEyeGeometry(props.stage, props.mood, props.side))
const shape = computed(() => {
  if (props.mood === 'sad') return 'closed'
  if (props.mood === 'down') return 'half'
  return 'open'
})
const blinkPeriod = computed(() => PET_CRAFT.face[props.mood].blinkPeriod)
const blinkStyle = computed(() =>
  blinkPeriod.value > 0 ? { animationDuration: `${blinkPeriod.value}ms` } : { animation: 'none' },
)
const limbal = PET_CRAFT.eye.limbal

const closedPath = computed(() => {
  const { cx, cy, rx, ry } = eye.value
  const half = rx * 1.15
  return `M ${round(cx - half)} ${round(cy + 0.6)} Q ${round(cx)} ${round(cy - ry * 0.4)} ${round(cx + half)} ${round(cy + 0.6)}`
})

const halfEye = computed(() => {
  const { cx, cy, rx, ry } = eye.value
  return { cx, cy: round(cy + ry * 0.18), rx, ry: round(ry * 0.56) }
})

function round(value: number): number {
  return Math.round(value * 100) / 100
}
</script>

<template>
  <g class="pet-eye" :class="`pet-eye--${shape}`">
    <template v-if="shape === 'open'">
      <g class="pet-eye__lid-blink" :style="blinkStyle">
        <ellipse :cx="eye.cx" :cy="eye.cy" :rx="eye.rx" :ry="eye.ry" :fill="PET_CRAFT.eye.iris" />
        <ellipse
          :cx="eye.cx"
          :cy="eye.cy"
          :rx="eye.rx"
          :ry="eye.ry"
          :fill="`url(#${irisLowerId})`"
        />
        <path
          :d="eye.limbal"
          fill="none"
          :stroke="limbal.color"
          :stroke-width="limbal.width"
          stroke-linecap="round"
        />
        <g class="pet-eye__gaze">
          <circle
            :cx="eye.pupil.cx"
            :cy="eye.pupil.cy"
            :r="eye.pupil.r"
            :fill="PET_CRAFT.eye.pupil"
          />
          <circle
            v-for="(hi, index) in eye.highlights"
            :key="index"
            class="pet-eye__hi"
            :cx="hi.cx"
            :cy="hi.cy"
            :r="hi.r"
            :fill="PET_COLORS.highlight"
            :opacity="hi.opacity"
          />
          <ellipse
            :cx="eye.lowerCrescent.cx"
            :cy="eye.lowerCrescent.cy"
            :rx="eye.lowerCrescent.rx"
            :ry="eye.lowerCrescent.ry"
            :fill="PET_COLORS.highlight"
            :opacity="eye.lowerCrescent.opacity"
          />
        </g>
      </g>
      <ellipse
        class="pet-eye__lower-lid"
        :cx="eye.lowerLid.cx"
        :cy="eye.lowerLid.cy"
        :rx="eye.lowerLid.rx"
        :ry="eye.lowerLid.ry"
        :fill="PET_COLORS.highlight"
        :opacity="eye.lowerLid.opacity"
      />
    </template>

    <template v-else-if="shape === 'half'">
      <g class="pet-eye__lid-blink" :style="blinkStyle">
        <ellipse
          :cx="halfEye.cx"
          :cy="halfEye.cy"
          :rx="halfEye.rx"
          :ry="halfEye.ry"
          :fill="PET_CRAFT.eye.iris"
        />
        <circle
          :cx="round(eye.cx - eye.rx * 0.28)"
          :cy="round(eye.cy + eye.ry * 0.14)"
          :r="round(eye.rx * 0.3)"
          :fill="PET_COLORS.highlight"
          opacity="0.55"
        />
      </g>
      <ellipse
        :cx="eye.lowerLid.cx"
        :cy="eye.lowerLid.cy"
        :rx="eye.lowerLid.rx"
        :ry="eye.lowerLid.ry"
        :fill="PET_COLORS.highlight"
        :opacity="eye.lowerLid.opacity"
      />
    </template>

    <path
      v-else
      :d="closedPath"
      fill="none"
      :stroke="PET_COLORS.ink"
      stroke-width="2.4"
      stroke-linecap="round"
    />
  </g>

  <defs v-if="shape === 'open'">
    <linearGradient :id="irisLowerId" x1="0" y1="0.45" x2="0" y2="1">
      <stop offset="0" :stop-color="PET_CRAFT.eye.irisLower" stop-opacity="0" />
      <stop offset="1" :stop-color="PET_CRAFT.eye.irisLower" stop-opacity="0.9" />
    </linearGradient>
  </defs>
</template>

<style scoped>
.pet-eye__lid-blink {
  transform-box: fill-box;
  transform-origin: center;
}

.pet-eye--open .pet-eye__lid-blink,
.pet-eye--half .pet-eye__lid-blink {
  animation: pet-eye-blink ease-in-out infinite;
}

.pet-eye__gaze {
  transform: translate(var(--gaze-x, 0px), var(--gaze-y, 0px));
  transition: transform 240ms ease-out;
}

/* 挤压时高光轻微收缩，避免“死眼”（轴心 = 各自圆心） */
.pet-art--chew .pet-eye__hi {
  transform-box: fill-box;
  transform-origin: center;
  animation: pet-eye-hi-squash 260ms cubic-bezier(0.22, 0.61, 0.36, 1) 50ms 1;
}

@keyframes pet-eye-blink {
  0%,
  92%,
  96%,
  100% {
    transform: scaleY(1);
  }
  94% {
    transform: scaleY(0.06);
  }
}

@keyframes pet-eye-hi-squash {
  0%,
  100% {
    transform: scale(1);
  }
  45% {
    transform: scale(0.96);
  }
}

@media (prefers-reduced-motion: reduce) {
  .pet-eye--open .pet-eye__lid-blink,
  .pet-eye--half .pet-eye__lid-blink,
  .pet-art--chew .pet-eye__hi {
    animation: none;
  }

  .pet-eye__gaze {
    transition: none;
  }
}
</style>
