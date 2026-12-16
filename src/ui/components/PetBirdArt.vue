<script setup lang="ts">
import { computed, useId } from 'vue'

import { decorationArt } from '@/config/achievements'
import type { Mood } from '@/domain/types'
import { usePetArtSize } from '@/ui/composables/usePetArtSize'
import PetDecor from '@/ui/components/PetDecor.vue'
import PetEye from '@/ui/components/PetEye.vue'
import PetSurface from '@/ui/components/PetSurface.vue'
import {
  PET_BOTTOM,
  PET_CENTER_X,
  petCheek,
  petPoseCss,
} from '@/ui/theme/petLook'
import {
  birdBodyMaterialFrame,
  birdDecorAnchors,
  birdParts,
  birdPaths,
  resolveBirdFrame,
} from '@/ui/theme/petLookBird'
import {
  roleMoodLook,
  roleShadows,
  round2,
  toStageLook,
} from '@/ui/theme/petRoleLook'
import { PET_COLORS, PET_CRAFT, PET_MOOD_FADE_MS } from '@/ui/theme/tokens'

/**
 * C2「豆豆雀」绘制：头身分离，一套材质。
 * 新增 15 个图元：身体三件套（路径 / AO / 边缘光）、胸羽、喙 + 喙缝、
 * 羽冠 1–3、翅 ×2、尾羽 1–3、腿爪 ×2；新增滤镜 0、新增渐变 0。
 */
const props = withDefaults(
  defineProps<{
    stageIndex: number
    mood: Mood
    decoration?: string | null
    entrance?: boolean
  }>(),
  { decoration: null, entrance: false },
)

const { setRoot, widthPx } = usePetArtSize()
const uid = useId()
const headClipId = computed(() => `pet-bird-${uid}-head-clip`)
const bodyClipId = computed(() => `pet-bird-${uid}-body-clip`)

const frame = computed(() => resolveBirdFrame(props.stageIndex))
const headStage = computed(() => toStageLook(frame.value))
const bodyStage = computed(() => birdBodyMaterialFrame(frame.value))
const paths = computed(() => birdPaths(frame.value))
const parts = computed(() => birdParts(frame.value, props.mood, widthPx.value))
const anchors = computed(() => birdDecorAnchors(frame.value))
const moodLook = computed(() => roleMoodLook(props.mood))
const poseCss = computed(() => petPoseCss(moodLook.value))
const shadows = computed(() =>
  roleShadows({ ...frame.value, rx: frame.value.bodyRx }, widthPx.value, 1.02),
)
const decoArt = computed(() => decorationArt(props.decoration))

const leftCheek = computed(() => petCheek(headStage.value, props.mood, 'left'))
const rightCheek = computed(() => petCheek(headStage.value, props.mood, 'right'))

/** 不画弧形嘴：喙缝线随 corner 抬 / 压，sad 略窄 */
const beakSeam = computed(() => parts.value.beakSeam)

function rotation(angle: number, x: number, y: number): string {
  return `translate(${x} ${y}) rotate(${angle})`
}

const craftStyle = computed<Record<string, string>>(() => {
  const squash = PET_CRAFT.motion.squash
  const chew = PET_CRAFT.motion.chew
  const satisfied = PET_CRAFT.motion.satisfied
  return {
    '--sq-dur': `${chew.duration}ms`,
    '--sq-body-x': `${1 + chew.x}`,
    '--sq-body-y': `${1 + chew.y}`,
    '--sq-face-x': `${1 + squash.face.x}`,
    '--sq-face-y': `${1 + squash.face.y}`,
    '--sq-cheek-scale': `${squash.cheek.scale}`,
    '--lift-y': `${satisfied.lift * 120}px`,
    '--lift-scale': `${satisfied.scale}`,
    '--lift-dur': `${satisfied.duration}ms`,
    '--body-origin': `${PET_CENTER_X}px ${PET_BOTTOM}px`,
    '--pose-origin': `${PET_CENTER_X}px ${PET_BOTTOM}px`,
    '--face-origin': `${PET_CENTER_X}px ${round2(frame.value.eyeY)}px`,
    '--mood-fade': `${PET_MOOD_FADE_MS}ms`,
  }
})
</script>

<template>
  <svg
    :ref="setRoot"
    class="pet-art pet-art--bird"
    :class="[`pet-art--mood-${props.mood}`, { 'pet-art--entrance': props.entrance }]"
    :style="craftStyle"
    viewBox="0 0 120 120"
    role="presentation"
    aria-hidden="true"
  >
    <defs>
      <clipPath :id="headClipId">
        <path :d="paths.head" />
      </clipPath>
      <clipPath :id="bodyClipId">
        <path :d="paths.body" />
      </clipPath>
    </defs>

    <g class="pet-art__shadow">
      <ellipse
        v-for="shadow in shadows"
        :key="shadow.layer"
        :class="`pet-art__shadow-${shadow.layer}`"
        :cx="shadow.cx"
        :cy="shadow.cy"
        :rx="round2(shadow.rx)"
        :ry="shadow.ry"
        :fill="PET_CRAFT.shadow.color"
        :opacity="shadow.opacity"
      />
    </g>

    <!-- 倒影只镜像身体：头不参与，否则会变成「两个倒影」 -->
    <g class="pet-art__reflection" opacity="0.16" transform="translate(0,208) scale(1,-1)">
      <path :d="paths.body" fill="#FFF3E0" />
    </g>

    <g class="pet-art__lift">
      <g
        class="pet-art__pose"
        :style="{ transform: poseCss, transformOrigin: 'var(--pose-origin)' }"
      >
        <g class="pet-art__body" :style="{ transformOrigin: 'var(--body-origin)' }">
          <!-- 尾羽：在身体之前，被身体压住根部 -->
          <g v-for="(feather, index) in parts.tailLeaves" :key="`tail-${index}`">
            <path
              :d="feather.d"
              :transform="rotation(feather.angle, feather.x, feather.y)"
              fill="#EFD3AE"
            />
          </g>

          <!-- 身体：只吃渐变 + AO + 边缘光 + 胸羽 -->
          <PetSurface
            :frame="bodyStage"
            :mood="mood"
            :width-px="widthPx"
            :body-path="paths.body"
            variant="plain"
          >
            <template #overlay>
              <ellipse
                :cx="parts.chest.cx"
                :cy="parts.chest.cy"
                :rx="parts.chest.rx"
                :ry="parts.chest.ry"
                fill="#FFFDF8"
                opacity="0.5"
              />
            </template>
          </PetSurface>

          <!-- 腿爪：压住身体下缘 1 单位 -->
          <g class="pet-art__legs" fill="none" stroke="#F0D5B0" stroke-width="2.4" stroke-linecap="round">
            <path v-for="(leg, index) in parts.legs" :key="`leg-${index}`" :d="leg" />
          </g>

          <!-- 翅：腿之后、头之前 -->
          <g class="pet-art__wings">
            <path
              v-for="(wing, index) in parts.wings"
              :key="`wing-${index}`"
              :d="wing.d"
              :transform="rotation(wing.angle, wing.x, wing.y)"
              fill="#F0D8B8"
              opacity="0.95"
            />
          </g>

          <!-- 头：主帧，二十层材质完整挂在这里 -->
          <PetSurface
            :frame="headStage"
            :mood="mood"
            :width-px="widthPx"
            :body-path="paths.head"
            :scallop-path="paths.headScallop"
            :fuzz-outer-path="paths.headOuterFuzz"
            :fuzz-middle-path="paths.headMiddleFuzz"
          />

          <!-- 喙：唯一新增的饱和色，面积 ≤ 26 单位² -->
          <path :d="parts.beak" fill="#F6A45C" />
          <path
            :d="beakSeam"
            fill="none"
            stroke="#DF8A44"
            stroke-width="1.2"
            stroke-linecap="round"
          />

          <!-- 羽冠：最后画，保证「帽在后、冠在前」 -->
          <g class="pet-art__crest">
            <path
              v-for="(leaf, index) in parts.crestLeaves"
              :key="`crest-${index}`"
              :d="leaf.d"
              :transform="rotation(leaf.angle, leaf.x, leaf.y)"
              fill="#FFEFD3"
            />
          </g>
        </g>

        <g class="pet-art__face" :style="{ transformOrigin: 'var(--face-origin)' }">
          <g :clip-path="`url(#${headClipId})`">
            <ellipse
              v-for="cheek in [leftCheek, rightCheek]"
              :key="cheek.cx"
              class="pet-art__cheek"
              :cx="cheek.cx"
              :cy="cheek.cy"
              rx="6.8"
              ry="3.8"
              :fill="PET_COLORS.blush"
              :opacity="cheek.opacity * 0.55"
              :style="{ '--cheek-op': cheek.opacity * 0.55 }"
            />
          </g>

          <PetEye :stage="headStage" :mood="mood" side="left" />
          <PetEye :stage="headStage" :mood="mood" side="right" />

          <path
            v-if="PET_CRAFT.face[mood].lid > 0"
            :d="`M ${round2(PET_CENTER_X - frame.eyeGap / 2 - frame.eyeRx * 0.95)} ${round2(frame.eyeY - frame.eyeRy * 0.35)} L ${round2(PET_CENTER_X - frame.eyeGap / 2 + frame.eyeRx * 0.95)} ${round2(frame.eyeY - frame.eyeRy * 0.35)} M ${round2(PET_CENTER_X + frame.eyeGap / 2 - frame.eyeRx * 0.95)} ${round2(frame.eyeY - frame.eyeRy * 0.35)} L ${round2(PET_CENTER_X + frame.eyeGap / 2 + frame.eyeRx * 0.95)} ${round2(frame.eyeY - frame.eyeRy * 0.35)}`"
            fill="none"
            :stroke="PET_COLORS.ink"
            stroke-width="0.9"
            stroke-linecap="round"
            :opacity="PET_CRAFT.face[mood].lid"
          />
          <path
            v-if="PET_CRAFT.face[mood].brow > 0"
            :d="`M ${round2(PET_CENTER_X - frame.eyeGap / 2 - frame.eyeRx * 0.7)} ${round2(frame.eyeY - frame.eyeRy - 1.2 + (mood === 'sad' ? 3 : 0))} Q ${round2(PET_CENTER_X - frame.eyeGap / 2)} ${round2(frame.eyeY - frame.eyeRy - 2.4)} ${round2(PET_CENTER_X - frame.eyeGap / 2 + frame.eyeRx * 0.7)} ${round2(frame.eyeY - frame.eyeRy - 1.2 - (mood === 'sad' ? 3 : 0))} M ${round2(PET_CENTER_X + frame.eyeGap / 2 - frame.eyeRx * 0.7)} ${round2(frame.eyeY - frame.eyeRy - 1.2 - (mood === 'sad' ? 3 : 0))} Q ${round2(PET_CENTER_X + frame.eyeGap / 2)} ${round2(frame.eyeY - frame.eyeRy - 2.4)} ${round2(PET_CENTER_X + frame.eyeGap / 2 + frame.eyeRx * 0.7)} ${round2(frame.eyeY - frame.eyeRy - 1.2 + (mood === 'sad' ? 3 : 0))}`"
            fill="none"
            :stroke="PET_COLORS.ink"
            stroke-width="1.6"
            stroke-linecap="round"
            :opacity="PET_CRAFT.face[mood].brow"
          />
        </g>

        <PetDecor
          v-if="decoArt"
          :art="decoArt"
          :decoration-id="props.decoration"
          :anchors="anchors"
          :rx="frame.headRx"
          :ry="frame.headRy"
          :cy="frame.headCy"
        />
      </g>
    </g>
  </svg>
</template>

<style scoped>
.pet-art {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}

.pet-art__lift,
.pet-art__pose,
.pet-art__body,
.pet-art__face {
  filter: none;
  transform-box: view-box;
}

.pet-art__pose {
  transition: transform var(--mood-fade) cubic-bezier(0.22, 0.61, 0.36, 1);
}

.pet-art__shadow,
.pet-art__reflection,
.pet-art__wings,
.pet-art__legs,
.pet-art__crest {
  pointer-events: none;
}

.pet-art__shadow {
  transform-box: view-box;
  transform-origin: var(--body-origin);
}

.pet-art--chew .pet-art__body {
  animation: pet-bird-squash var(--sq-dur) cubic-bezier(0.22, 0.61, 0.36, 1) 1;
}

.pet-art--chew .pet-art__face {
  animation: pet-bird-squash-face calc(var(--sq-dur) * 0.6) cubic-bezier(0.22, 0.61, 0.36, 1)
    calc(var(--sq-dur) * 0.1) 1;
}

.pet-art--satisfied .pet-art__lift {
  animation: pet-bird-lift var(--lift-dur) cubic-bezier(0.22, 0.61, 0.36, 1) 1;
}

.pet-art__cheek {
  transform-box: fill-box;
  transform-origin: center;
}

@keyframes pet-bird-squash {
  0%,
  100% {
    transform: scale(1, 1);
  }
  18% {
    transform: scale(var(--sq-body-x), var(--sq-body-y));
  }
  50% {
    transform: scale(0.99, 1.01);
  }
}

@keyframes pet-bird-squash-face {
  0%,
  100% {
    transform: scale(1, 1);
  }
  18% {
    transform: scale(var(--sq-face-x), var(--sq-face-y));
  }
  60% {
    transform: scale(1.001, 0.999);
  }
}

@keyframes pet-bird-lift {
  0%,
  100% {
    transform: translate(0, 0) scale(1);
  }
  24% {
    transform: translate(0, var(--lift-y)) scale(var(--lift-scale));
  }
  60% {
    transform: translate(0, calc(var(--lift-y) * 0.2)) scale(1.01);
  }
}

.pet-art__lift {
  transform-origin: var(--pose-origin);
}

@media (prefers-reduced-motion: reduce) {
  .pet-art__pose {
    transition: none;
  }

  .pet-art--chew .pet-art__body,
  .pet-art--chew .pet-art__face,
  .pet-art--satisfied .pet-art__lift {
    animation: none;
  }
}
</style>
