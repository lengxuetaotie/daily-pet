<script setup lang="ts">
import { computed } from 'vue'

import type { Mood } from '@/domain/types'

/**
 * 四阶段宠物形态占位插画。
 * 资源可整体替换：外部只需继续传 stageIndex / mood / decoration，
 * 形态差异不得参与任何数值或阶段规则。
 */
const props = withDefaults(
  defineProps<{
    stageIndex: number
    mood: Mood
    /** 当前佩戴的装饰 id，null 表示未佩戴 */
    decoration?: string | null
  }>(),
  { decoration: null },
)

const stage = computed(() => Math.min(Math.max(props.stageIndex, 0), 3))

const face = computed(
  () =>
    [
      { eyeY: 76, eyeGap: 10, eyeRx: 3.2, mouthY: 87, cheekY: 84, cheekGap: 17 },
      { eyeY: 69, eyeGap: 11, eyeRx: 3.5, mouthY: 80, cheekY: 77, cheekGap: 19 },
      { eyeY: 63, eyeGap: 12, eyeRx: 3.9, mouthY: 74, cheekY: 71, cheekGap: 21 },
      { eyeY: 59, eyeGap: 13, eyeRx: 4.2, mouthY: 70, cheekY: 67, cheekGap: 22 },
    ][stage.value]!,
)

const scarfY = computed(() => [90, 88, 84, 80][stage.value]!)
const hatY = computed(() => [50, 39, 31, 25][stage.value]!)
const hatBrim = computed(() => [18, 21, 23, 25][stage.value]!)
const charmY = computed(() => scarfY.value + 11)
const eyesClosed = computed(() => props.mood === 'sad' || props.mood === 'down')
</script>

<template>
  <svg
    class="pet-art"
    :class="`pet-art--mood-${mood}`"
    viewBox="0 0 120 120"
    role="presentation"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="pet-art-body" x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0" stop-color="#b6f4d0" />
        <stop offset="0.7" stop-color="#4cd98d" />
      </linearGradient>
      <linearGradient id="pet-art-fluff" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.85" />
        <stop offset="1" stop-color="#d8f7e5" stop-opacity="0.4" />
      </linearGradient>
      <linearGradient id="pet-art-wing" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#c9b6ff" stop-opacity="0.75" />
        <stop offset="1" stop-color="#8fd8ff" stop-opacity="0.15" />
      </linearGradient>
    </defs>

    <!-- 阶段 4：羁绊形态（光环 + 翼饰 + 王冠耳） -->
    <g v-if="stage === 3" class="pet-art__aura">
      <path d="M22 92 Q6 62 30 40 Q22 70 38 84 Z" fill="url(#pet-art-wing)" />
      <path d="M98 92 Q114 62 90 40 Q98 70 82 84 Z" fill="url(#pet-art-wing)" />
      <circle cx="60" cy="58" r="46" fill="none" stroke="#c9b6ff" stroke-opacity="0.35" stroke-width="2" />
      <path d="M60 8 l3 7 7 1 -5 5 1 7 -6 -4 -6 4 1 -7 -5 -5 7 -1z" fill="#f2c14e" />
    </g>

    <!-- 身体：四个阶段轮廓不同 -->
    <g>
      <!-- 阶段 1：幼崽，蛋形短身、小耳、无尾 -->
      <g v-if="stage === 0">
        <ellipse cx="60" cy="82" rx="27" ry="26" fill="url(#pet-art-body)" />
        <path d="M40 60 Q36 48 48 52 Z" fill="#7ee0a9" />
        <path d="M80 60 Q84 48 72 52 Z" fill="#7ee0a9" />
        <ellipse cx="48" cy="104" rx="7" ry="4" fill="#7ee0a9" />
        <ellipse cx="72" cy="104" rx="7" ry="4" fill="#7ee0a9" />
      </g>

      <!-- 阶段 2：熟悉，标准猫形 + 短尾 -->
      <g v-else-if="stage === 1">
        <path d="M86 88 Q104 84 100 68" stroke="#7ee0a9" stroke-width="7" fill="none" stroke-linecap="round" />
        <rect x="37" y="50" width="46" height="48" rx="23" fill="url(#pet-art-body)" />
        <path d="M45 54 L36 22 L62 44 Z" fill="#7ee0a9" />
        <path d="M75 54 L84 22 L58 44 Z" fill="#7ee0a9" />
        <ellipse cx="49" cy="99" rx="7" ry="4" fill="#7ee0a9" />
        <ellipse cx="71" cy="99" rx="7" ry="4" fill="#7ee0a9" />
      </g>

      <!-- 阶段 3：亲密，身形更大、耳簇 + 长尾 + 胸毛 -->
      <g v-else-if="stage === 2">
        <path d="M88 96 Q112 88 104 62" stroke="#7ee0a9" stroke-width="8" fill="none" stroke-linecap="round" />
        <rect x="30" y="42" width="60" height="58" rx="28" fill="url(#pet-art-body)" />
        <path d="M41 48 L30 14 L60 36 Z" fill="#7ee0a9" />
        <path d="M79 48 L90 14 L60 36 Z" fill="#7ee0a9" />
        <path d="M33 20 L38 28 L42 18 Z" fill="#b6f4d0" />
        <path d="M87 20 L82 28 L78 18 Z" fill="#b6f4d0" />
        <ellipse cx="60" cy="88" rx="17" ry="12" fill="url(#pet-art-fluff)" />
        <ellipse cx="46" cy="103" rx="8" ry="4" fill="#7ee0a9" />
        <ellipse cx="74" cy="103" rx="8" ry="4" fill="#7ee0a9" />
      </g>

      <!-- 阶段 4：羁绊，长身、王冠耳 + 胸饰 -->
      <g v-else>
        <path d="M90 100 Q118 90 108 60" stroke="#7ee0a9" stroke-width="9" fill="none" stroke-linecap="round" />
        <rect x="26" y="36" width="68" height="66" rx="32" fill="url(#pet-art-body)" />
        <path d="M37 42 L26 4 L60 30 Z" fill="#7ee0a9" />
        <path d="M83 42 L94 4 L60 30 Z" fill="#7ee0a9" />
        <path d="M29 9 L35 19 L40 7 Z" fill="#f2c14e" />
        <path d="M91 9 L85 19 L80 7 Z" fill="#f2c14e" />
        <ellipse cx="60" cy="84" rx="20" ry="14" fill="url(#pet-art-fluff)" />
        <circle cx="60" cy="92" r="5" fill="#f2c14e" />
        <ellipse cx="45" cy="106" rx="8" ry="4" fill="#7ee0a9" />
        <ellipse cx="75" cy="106" rx="8" ry="4" fill="#7ee0a9" />
      </g>
    </g>

    <!-- 五官：随心情变化，不属于阶段规则 -->
    <g>
      <template v-if="eyesClosed">
        <path
          :d="`M ${60 - face.eyeGap - 4} ${face.eyeY - 1} Q ${60 - face.eyeGap} ${face.eyeY + 3} ${60 - face.eyeGap + 4} ${face.eyeY - 1}`"
          stroke="#1f3d2c"
          stroke-width="2.6"
          stroke-linecap="round"
          fill="none"
        />
        <path
          :d="`M ${60 + face.eyeGap - 4} ${face.eyeY - 1} Q ${60 + face.eyeGap} ${face.eyeY + 3} ${60 + face.eyeGap + 4} ${face.eyeY - 1}`"
          stroke="#1f3d2c"
          stroke-width="2.6"
          stroke-linecap="round"
          fill="none"
        />
      </template>
      <template v-else>
        <g class="pet-art__eyes">
          <ellipse :cx="60 - face.eyeGap" :cy="face.eyeY" :rx="face.eyeRx" :ry="face.eyeRx * 1.25" fill="#1f3d2c" />
          <ellipse :cx="60 + face.eyeGap" :cy="face.eyeY" :rx="face.eyeRx" :ry="face.eyeRx * 1.25" fill="#1f3d2c" />
          <circle :cx="60 - face.eyeGap - 1.2" :cy="face.eyeY - 1.4" r="1" fill="#fff" />
          <circle :cx="60 + face.eyeGap - 1.2" :cy="face.eyeY - 1.4" r="1" fill="#fff" />
        </g>
      </template>

      <ellipse :cx="60 - face.cheekGap" :cy="face.cheekY" :rx="5" :ry="3" fill="#ff9d9d" opacity="0.45" />
      <ellipse :cx="60 + face.cheekGap" :cy="face.cheekY" :rx="5" :ry="3" fill="#ff9d9d" opacity="0.45" />

      <path
        v-if="mood === 'happy'"
        :d="`M ${60 - 6} ${face.mouthY - 1} Q 60 ${face.mouthY + 5} ${60 + 6} ${face.mouthY - 1}`"
        stroke="#1f3d2c"
        stroke-width="2.4"
        stroke-linecap="round"
        fill="none"
      />
      <path
        v-else-if="mood === 'normal'"
        :d="`M ${60 - 5} ${face.mouthY} L ${60 + 5} ${face.mouthY}`"
        stroke="#1f3d2c"
        stroke-width="2.2"
        stroke-linecap="round"
        fill="none"
      />
      <path
        v-else
        :d="`M ${60 - 5} ${face.mouthY + 2} Q 60 ${face.mouthY - 4} ${60 + 5} ${face.mouthY + 2}`"
        stroke="#1f3d2c"
        stroke-width="2.2"
        stroke-linecap="round"
        fill="none"
      />
      <path v-if="mood === 'sad'" :d="`M 74 ${face.eyeY + 5} q 2 4 0 6`" stroke="#7cc7f7" stroke-width="2" fill="none" />
    </g>

    <!-- 装饰：同时只显示一件，纯外观 -->
    <g v-if="decoration === 'scarf'" class="pet-art__deco">
      <path
        :d="`M ${60 - hatBrim - 2} ${scarfY} Q 60 ${scarfY + 8} ${60 + hatBrim + 2} ${scarfY}`"
        stroke="#ff8f5a"
        stroke-width="7"
        stroke-linecap="round"
        fill="none"
      />
      <circle :cx="60 + hatBrim - 2" :cy="scarfY + 4" r="4" fill="#f2703a" />
      <path
        :d="`M ${60 + hatBrim - 2} ${scarfY + 6} l 6 12 l -9 -3 z`"
        fill="#ff8f5a"
      />
    </g>

    <g v-else-if="decoration === 'straw-hat'">
      <ellipse :cx="60" :cy="hatY" :rx="hatBrim + 4" :ry="5" fill="#e9bd6a" />
      <path :d="`M ${60 - hatBrim} ${hatY} Q 60 ${hatY - 20} ${60 + hatBrim} ${hatY} Z`" fill="#f4cf86" />
      <path :d="`M ${60 - hatBrim + 2} ${hatY - 3} Q 60 ${hatY + 2} ${60 + hatBrim - 2} ${hatY - 3}`" stroke="#d08a2f" stroke-width="3" fill="none" />
    </g>

    <g v-else-if="decoration === 'star-charm'">
      <path :d="`M 60 ${scarfY + 4} L 60 ${charmY - 4}`" stroke="#d08a2f" stroke-width="1.6" />
      <path
        :d="`M 60 ${charmY - 5} l 2.2 4.6 5 .7 -3.6 3.5 .9 5 -4.5 -2.4 -4.5 2.4 .9 -5 -3.6 -3.5 5 -.7z`"
        fill="#f2c14e"
      />
    </g>
  </svg>
</template>

<style scoped>
.pet-art {
  display: block;
  width: 100%;
  height: 100%;
  transition: filter 0.3s ease;
}

.pet-art--mood-normal {
  filter: saturate(0.92);
}

.pet-art--mood-down {
  filter: saturate(0.6);
}

.pet-art--mood-sad {
  filter: grayscale(0.7) saturate(0.4);
}

/* 眨眼只做 transform，避免触发布局 */
.pet-art__eyes {
  transform-box: fill-box;
  transform-origin: center;
  animation: pet-blink 4.8s ease-in-out infinite;
}

@keyframes pet-blink {
  0%,
  92%,
  96%,
  100% {
    transform: scaleY(1);
  }
  94% {
    transform: scaleY(0.08);
  }
}

@media (prefers-reduced-motion: reduce) {
  .pet-art {
    transition: none;
  }

  .pet-art__eyes {
    animation: none;
  }
}
</style>
