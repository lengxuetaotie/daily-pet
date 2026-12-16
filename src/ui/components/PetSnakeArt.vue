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
  PET_MOOD_LOOKS,
  PET_MOUTH_STROKE,
  petCheek,
  petPoseCss,
} from '@/ui/theme/petLook'
import { resolveSnakeFrame, snakeDecorAnchors, snakeParts, snakePaths, snakeTorsoMaterialFrame } from '@/ui/theme/petLookSnake'
import { roleMoodLook, roleShadows, round2, toStageLook } from '@/ui/theme/petRoleLook'
import { PET_COLORS, PET_CRAFT, PET_MOOD_FADE_MS } from '@/ui/theme/tokens'

/**
 * C3「盘豆蛇」绘制：纵向三段式（头 / 躯干 / 盘圈）。
 * 新增 13 个图元：躯干三件套、盘面 ×1–2、螺线、尾尖、腹甲、鳞带 0–3、舌尖、额角；
 * 新增滤镜 0、新增渐变 0；头组带 ±9° 倾角，帽与围巾一起倾。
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
const headClipId = computed(() => `pet-snake-${uid}-head-clip`)
const torsoClipId = computed(() => `pet-snake-${uid}-torso-clip`)

const frame = computed(() => resolveSnakeFrame(props.stageIndex))
const headStage = computed(() => toStageLook(frame.value))
const torsoStage = computed(() => snakeTorsoMaterialFrame(frame.value))
const paths = computed(() => snakePaths(frame.value))
const parts = computed(() => snakeParts(frame.value, props.mood, widthPx.value))
const anchors = computed(() => snakeDecorAnchors(frame.value))
const moodLook = computed(() => roleMoodLook(props.mood))
const poseCss = computed(() => petPoseCss(moodLook.value))
const shadows = computed(() =>
  roleShadows({ ...frame.value, rx: frame.value.coilR }, widthPx.value, 0.98),
)
const decoArt = computed(() => decorationArt(props.decoration))
const showBands = computed(() => widthPx.value >= 56 && parts.value.bands.length > 0)
const showTongue = computed(() => parts.value.tongue !== null)
const showHorn = computed(() => parts.value.horn !== null)

const leftCheek = computed(() => petCheek(headStage.value, props.mood, 'left'))
const rightCheek = computed(() => petCheek(headStage.value, props.mood, 'right'))

/** 嘴缩到 86%：蛇的吻部短，原宽度会压到吻端 */
const mouthPath = computed(() => {
  const face = PET_CRAFT.face[props.mood]
  const half = 0.86 * (face.mouthW / 2)
  const y = frame.value.mouthY + face.mouthDy
  const shape = PET_MOOD_LOOKS[props.mood].mouth
  const left = round2(PET_CENTER_X - half)
  const right = round2(PET_CENTER_X + half)
  if (shape === 'line') return `M ${left} ${round2(y)} L ${right} ${round2(y)}`
  if (shape === 'smile') {
    return `M ${left} ${round2(y - face.corner)} Q ${PET_CENTER_X} ${round2(y + half * 0.85)} ${right} ${round2(y - face.corner)}`
  }
  if (shape === 'soft') {
    return `M ${left} ${round2(y - face.corner)} Q ${PET_CENTER_X} ${round2(y + 1)} ${right} ${round2(y - face.corner)}`
  }
  return `M ${left} ${round2(y - face.corner)} Q ${PET_CENTER_X} ${round2(y - 1.6)} ${right} ${round2(y - face.corner)}`
})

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
    '--lift-y': `${satisfied.lift * 120}px`,
    '--lift-scale': `${satisfied.scale}`,
    '--lift-dur': `${satisfied.duration}ms`,
    '--body-origin': `${PET_CENTER_X}px ${PET_BOTTOM}px`,
    '--pose-origin': `${PET_CENTER_X}px ${PET_BOTTOM}px`,
    '--face-origin': `${PET_CENTER_X}px ${round2(frame.value.eyeY)}px`,
    '--head-origin': `${PET_CENTER_X}px ${round2(frame.value.neckY)}px`,
    '--coil-origin': `${PET_CENTER_X}px ${PET_BOTTOM}px`,
    '--mood-fade': `${PET_MOOD_FADE_MS}ms`,
  }
})
</script>

<template>
  <svg
    :ref="setRoot"
    class="pet-art pet-art--snake"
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
      <clipPath :id="torsoClipId">
        <path :d="paths.torso" />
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

    <!-- 倒影只镜像躯干：盘圈不参与，否则底部会「双层」 -->
    <g class="pet-art__reflection" opacity="0.16" transform="translate(0,208) scale(1,-1)">
      <path :d="paths.torso" fill="#FFF3E0" />
    </g>

    <g class="pet-art__lift">
      <g
        class="pet-art__pose"
        :style="{ transform: poseCss, transformOrigin: 'var(--pose-origin)' }"
      >
        <g v-if="frame.index === 3" class="pet-art__aura">
          <circle
            :cx="PET_CENTER_X"
            :cy="round2((frame.headCy + frame.torsoBottom) / 2)"
            :r="round2(Math.max(frame.headRx, frame.torsoRx) + 15)"
            fill="#FFFFFF"
            opacity="0.16"
          />
        </g>

        <g class="pet-art__body" :style="{ transformOrigin: 'var(--body-origin)' }">
          <!-- 盘圈：全部在躯干之前，整体以地面为轴收紧 -->
          <g
            class="pet-art__coil"
            :transform="`translate(60 104) scale(${parts.coilScale}) translate(-60 -104)`"
          >
            <ellipse
              v-for="(face, index) in parts.coilFaces"
              :key="`coil-${index}`"
              :cx="face.cx"
              :cy="face.cy"
              :rx="face.rx"
              :ry="face.ry"
              fill="#F7E3C7"
            />
            <path
              :d="parts.spiral"
              fill="none"
              stroke="#EFD4AC"
              :stroke-width="parts.spiralWidth"
              stroke-linecap="round"
              opacity="0.85"
            />
            <path
              :d="parts.tailTip.d"
              :transform="`translate(${parts.tailTip.x} ${parts.tailTip.y}) rotate(${parts.tailTip.angle})`"
              fill="#F2DCBE"
            />
          </g>

          <!-- 躯干：外绒 → 本体 → 色调 → 腹甲 + 鳞带 → 边缘光 -->
          <PetSurface
            :frame="torsoStage"
            :mood="mood"
            :width-px="widthPx"
            :body-path="paths.torso"
            variant="plain"
            :fuzz-outer-path="paths.torsoOuterFuzz"
            :fuzz-outer-opacity="0.3"
            tone
            :rim-width="1.6"
          >
            <template #overlay>
              <path :d="parts.belly" fill="#FFF6E4" opacity="0.5" />
              <g v-if="showBands" :clip-path="`url(#${torsoClipId})`">
                <path
                  v-for="(band, index) in parts.bands"
                  :key="`band-${index}`"
                  :d="band.d"
                  fill="none"
                  stroke="#EBCFA6"
                  stroke-width="1.3"
                  stroke-dasharray="2.4 2"
                  :opacity="parts.bandOpacity"
                />
              </g>
            </template>
          </PetSurface>

          <!-- 头：主帧 + ±9° 倾角；帽与围巾一起倾 -->
          <g
            class="pet-art__head"
            :transform="`rotate(${parts.headTilt} ${PET_CENTER_X} ${round2(frame.neckY)})`"
          >
            <PetSurface
              :frame="headStage"
              :mood="mood"
              :width-px="widthPx"
              :body-path="paths.head"
              :scallop-path="paths.headScallop"
              :fuzz-outer-path="paths.headOuterFuzz"
              :fuzz-middle-path="paths.headMiddleFuzz"
            />

            <!-- 额角（阶段 4）：颅顶中线，随头倾 -->
            <path
              v-if="showHorn && parts.horn"
              :d="parts.horn.d"
              :transform="`translate(${parts.horn.x} ${parts.horn.y}) rotate(${parts.horn.angle})`"
              fill="#F2C14E"
              stroke="#D08A2F"
              stroke-width="0.8"
            />

            <g class="pet-art__face" :style="{ transformOrigin: 'var(--face-origin)' }">
              <g :clip-path="`url(#${headClipId})`">
                <ellipse
                  v-for="cheek in [leftCheek, rightCheek]"
                  :key="cheek.cx"
                  class="pet-art__cheek"
                  :cx="cheek.cx"
                  :cy="cheek.cy"
                  rx="6.4"
                  ry="3.6"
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
              <path
                :d="mouthPath"
                fill="none"
                :stroke="PET_COLORS.ink"
                :stroke-width="PET_MOUTH_STROKE"
                stroke-linecap="round"
              />
              <!-- 舌尖：只在 happy / normal，长度 ≤ 2.8，不用高饱和红 -->
              <path
                v-if="showTongue && parts.tongue"
                :d="parts.tongue"
                fill="none"
                stroke="#E8756B"
                stroke-width="1.2"
                stroke-linecap="round"
                opacity="0.85"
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
.pet-art__face,
.pet-art__head,
.pet-art__coil {
  filter: none;
  transform-box: view-box;
}

.pet-art__pose {
  transition: transform var(--mood-fade) cubic-bezier(0.22, 0.61, 0.36, 1);
}

.pet-art__shadow,
.pet-art__reflection {
  pointer-events: none;
}

.pet-art__shadow {
  transform-box: view-box;
  transform-origin: var(--body-origin);
}

.pet-art__head {
  transition: transform var(--mood-fade) ease;
}

.pet-art__coil {
  transition: transform var(--mood-fade) ease;
}

.pet-art--chew .pet-art__body {
  animation: pet-snake-squash var(--sq-dur) cubic-bezier(0.22, 0.61, 0.36, 1) 1;
}

.pet-art--chew .pet-art__face {
  animation: pet-snake-squash-face calc(var(--sq-dur) * 0.6) cubic-bezier(0.22, 0.61, 0.36, 1)
    calc(var(--sq-dur) * 0.1) 1;
}

.pet-art--satisfied .pet-art__lift {
  animation: pet-snake-lift var(--lift-dur) cubic-bezier(0.22, 0.61, 0.36, 1) 1;
}

.pet-art__cheek {
  transform-box: fill-box;
  transform-origin: center;
}

@keyframes pet-snake-squash {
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

@keyframes pet-snake-squash-face {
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

@keyframes pet-snake-lift {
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
  .pet-art__pose,
  .pet-art__head,
  .pet-art__coil {
    transition: none;
  }

  .pet-art--chew .pet-art__body,
  .pet-art--chew .pet-art__face,
  .pet-art--satisfied .pet-art__lift {
    animation: none;
  }
}
</style>
