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
import { petStarPath } from '@/ui/theme/petMaterial'
import { resolveSealFrame, sealDecorAnchors, sealParts, sealPaths } from '@/ui/theme/petLookSeal'
import {
  roleMoodLook,
  roleShadows,
  round2,
  toStageLook,
} from '@/ui/theme/petRoleLook'
import { PET_COLORS, PET_CRAFT, PET_MOOD_FADE_MS } from '@/ui/theme/tokens'

/**
 * C1「糯米海豹」绘制：四阶段 × 四心情。
 * 复用 S1 二十层材质（PetSurface），只新增 13 个图元：鳍肢 ×2、尾鳍 ×2、
 * 吻部亮斑、鼻、肚皮、胡须点 ×6；新增滤镜 0、新增渐变 0。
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
const faceClipId = computed(() => `pet-seal-${uid}-clip`)

const frame = computed(() => resolveSealFrame(props.stageIndex))
const stage = computed(() => toStageLook(frame.value))
const paths = computed(() => sealPaths(frame.value))
const parts = computed(() => sealParts(frame.value, props.mood))
const anchors = computed(() => sealDecorAnchors(frame.value))
const moodLook = computed(() => roleMoodLook(props.mood))
const poseCss = computed(() => petPoseCss(moodLook.value))
const shadows = computed(() => roleShadows(frame.value, widthPx.value))
const decoArt = computed(() => decorationArt(props.decoration))
const large = computed(() => widthPx.value >= 88)
const showWhiskers = computed(() => large.value && frame.value.index >= 1)

const leftCheek = computed(() => petCheek(stage.value, props.mood, 'left'))
const rightCheek = computed(() => petCheek(stage.value, props.mood, 'right'))

/** 嘴缩到 78%：吻部亮斑只有 0.42eyeRy 高，原宽度会顶到斑外 */
const mouthPath = computed(() => {
  const face = PET_CRAFT.face[props.mood]
  const half = 0.78 * (face.mouthW / 2)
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

/** 眉心弧：down / sad 共用团子的同一套参数，不新增表情维度 */
const brow = computed(() => {
  const face = PET_CRAFT.face[props.mood]
  if (face.brow <= 0) return null
  const y = frame.value.eyeY - frame.value.eyeRy - 1.2
  const width = frame.value.eyeRx * 1.4
  const tilt = props.mood === 'sad' ? 3 : 0
  const leftX = PET_CENTER_X - frame.value.eyeGap / 2
  const rightX = PET_CENTER_X + frame.value.eyeGap / 2
  const left = `M ${round2(leftX - width / 2)} ${round2(y + tilt)} Q ${round2(leftX)} ${round2(y - 1.2)} ${round2(leftX + width / 2)} ${round2(y - tilt)}`
  const right = `M ${round2(rightX - width / 2)} ${round2(y - tilt)} Q ${round2(rightX)} ${round2(y - 1.2)} ${round2(rightX + width / 2)} ${round2(y + tilt)}`
  return { d: `${left} ${right}`, opacity: face.brow }
})

const lid = computed(() => {
  const face = PET_CRAFT.face[props.mood]
  if (face.lid <= 0) return null
  const y = frame.value.eyeY - frame.value.eyeRy * 0.35
  const half = frame.value.eyeRx * 0.95
  const leftX = PET_CENTER_X - frame.value.eyeGap / 2
  const rightX = PET_CENTER_X + frame.value.eyeGap / 2
  return {
    d: `M ${round2(leftX - half)} ${round2(y)} L ${round2(leftX + half)} ${round2(y)} M ${round2(rightX - half)} ${round2(y)} L ${round2(rightX + half)} ${round2(y)}`,
    opacity: face.lid,
  }
})

const stars = computed(() =>
  [
    { cx: 38, cy: frame.value.cy - 26, r: 4.2, fill: PET_COLORS.highlight, opacity: 0.95 },
    { cx: 82, cy: frame.value.cy - 20, r: 3.4, fill: PET_COLORS.highlight, opacity: 0.85 },
    { cx: 60, cy: frame.value.cy - 36, r: 3, fill: PET_COLORS.star, opacity: 0.9 },
  ].map((item) => ({ ...item, d: petStarPath(item.cx, item.cy, item.r) })),
)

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
    '--sq-cheek-op': `${squash.cheek.opacity}`,
    '--lift-y': `${satisfied.lift * 120}px`,
    '--lift-scale': `${satisfied.scale}`,
    '--lift-dur': `${satisfied.duration}ms`,
    '--body-origin': `${PET_CENTER_X}px ${PET_BOTTOM}px`,
    '--pose-origin': `${PET_CENTER_X}px ${PET_BOTTOM}px`,
    '--face-origin': `${PET_CENTER_X}px ${round2(frame.value.eyeY)}px`,
    '--mood-fade': `${PET_MOOD_FADE_MS}ms`,
    '--tone-opacity': '0',
  }
})
</script>

<template>
  <svg
    :ref="setRoot"
    class="pet-art pet-art--seal"
    :class="[`pet-art--mood-${props.mood}`, { 'pet-art--entrance': props.entrance }]"
    :style="craftStyle"
    viewBox="0 0 120 120"
    role="presentation"
    aria-hidden="true"
  >
    <defs>
      <clipPath :id="faceClipId">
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

    <!-- 地面倒影：弥散暖米色，只随地面线固定 -->
    <g class="pet-art__reflection" opacity="0.16" transform="translate(0,208) scale(1,-1)">
      <path :d="paths.body" fill="#FFF3E0" />
    </g>

    <g class="pet-art__lift">
      <g
        class="pet-art__pose"
        :style="{ transform: poseCss, transformOrigin: 'var(--pose-origin)' }"
      >
        <g v-if="frame.index === 3" class="pet-art__aura">
          <circle
            :cx="PET_CENTER_X"
            :cy="round2(frame.cy)"
            :r="round2(frame.rx + 15)"
            fill="#FFFFFF"
            opacity="0.16"
          />
          <path
            v-for="star in stars"
            :key="`${star.cx}-${star.cy}`"
            :d="star.d"
            :fill="star.fill"
            :opacity="star.opacity"
          />
        </g>

        <g class="pet-art__body" :style="{ transformOrigin: 'var(--body-origin)' }">
          <PetSurface
            :frame="stage"
            :mood="mood"
            :width-px="widthPx"
            :body-path="paths.body"
            :scallop-path="paths.scallop"
            :fuzz-outer-path="paths.outerFuzz"
            :fuzz-middle-path="paths.middleFuzz"
          >
            <!-- 尾鳍：在扇贝之前，读作「尾巴从身后探出」 -->
            <template #under>
              <g
                class="pet-art__tail"
                :transform="`rotate(${parts.fluke.angle} ${parts.fluke.x} ${parts.fluke.y})`"
              >
                <path :d="parts.fluke.d" :transform="`translate(${parts.fluke.x} ${parts.fluke.y})`" fill="#F2DCBE" />
                <path
                  v-if="large"
                  :d="parts.flukeInner.d"
                  :transform="`translate(${parts.flukeInner.x} ${parts.flukeInner.y})`"
                  fill="#FFF3DE"
                />
              </g>
            </template>

            <!-- 肚皮 + 吻部亮斑：在材质层之下，让 AO / SSS 也能压到 -->
            <template #overlay>
              <ellipse
                v-if="parts.belly"
                :cx="parts.belly.cx"
                :cy="parts.belly.cy"
                :rx="parts.belly.rx"
                :ry="parts.belly.ry"
                fill="#FFFDF8"
                opacity="0.55"
              />
              <ellipse
                :cx="parts.muzzle.cx"
                :cy="parts.muzzle.cy"
                :rx="parts.muzzle.rx"
                :ry="parts.muzzle.ry"
                fill="#FFFFFF"
                opacity="0.5"
              />
            </template>

            <!-- 鳍肢：在本体之后、脸之前 -->
            <template #front>
              <g class="pet-art__fins">
                <ellipse
                  v-for="(flipper, index) in parts.flippers"
                  :key="index"
                  :cx="flipper.cx"
                  :cy="flipper.cy"
                  :rx="flipper.rx"
                  :ry="flipper.ry"
                  fill="#FFF0DA"
                  :transform="`rotate(${flipper.angle} ${flipper.cx} ${flipper.cy})`"
                />
              </g>
            </template>
          </PetSurface>
        </g>

        <g class="pet-art__face" :style="{ transformOrigin: 'var(--face-origin)' }">
          <g :clip-path="`url(#${faceClipId})`">
            <ellipse
              v-for="cheek in [leftCheek, rightCheek]"
              :key="cheek.cx"
              class="pet-art__cheek"
              :cx="cheek.cx"
              :cy="cheek.cy"
              :rx="cheek.rx"
              :ry="cheek.ry"
              :fill="PET_COLORS.blush"
              :opacity="cheek.opacity * 0.55"
              :style="{ '--cheek-op': cheek.opacity * 0.55 }"
            />
          </g>

          <PetEye :stage="stage" :mood="mood" side="left" />
          <PetEye :stage="stage" :mood="mood" side="right" />

          <path
            v-if="lid"
            :d="lid.d"
            fill="none"
            :stroke="PET_COLORS.ink"
            stroke-width="0.9"
            stroke-linecap="round"
            :opacity="lid.opacity"
          />
          <path
            v-if="brow"
            :d="brow.d"
            fill="none"
            :stroke="PET_COLORS.ink"
            stroke-width="1.6"
            stroke-linecap="round"
            :opacity="brow.opacity"
          />
          <path
            :d="mouthPath"
            fill="none"
            :stroke="PET_COLORS.ink"
            :stroke-width="PET_MOUTH_STROKE"
            stroke-linecap="round"
          />
          <!-- 鼻（嘴之后） -->
          <path :d="parts.nose" :fill="PET_COLORS.ink" opacity="0.88" />
        </g>

        <!-- 胡须点：≥88px 且阶段 2 起，48px 下 r 0.55 ≈ 0.44px 直接关闭 -->
        <g v-if="showWhiskers" class="pet-art__whiskers" :opacity="parts.whiskerOpacity">
          <circle
            v-for="(whisker, index) in parts.whiskers"
            :key="index"
            :cx="whisker.cx"
            :cy="whisker.cy"
            r="0.55"
            :fill="PET_COLORS.ink"
          />
        </g>

        <PetDecor
          v-if="decoArt"
          :art="decoArt"
          :decoration-id="props.decoration"
          :anchors="anchors"
          :rx="frame.rx"
          :ry="frame.ry"
          :cy="frame.cy"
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

/* T0：动画层 filter 恒为 none，材质全在静态层 */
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
.pet-art__fins,
.pet-art__whiskers {
  pointer-events: none;
}

.pet-art__shadow {
  transform-box: view-box;
  transform-origin: var(--body-origin);
}

.pet-art--chew .pet-art__body {
  animation: pet-role-squash var(--sq-dur) cubic-bezier(0.22, 0.61, 0.36, 1) 1;
}

.pet-art--chew .pet-art__face {
  animation: pet-role-squash-face calc(var(--sq-dur) * 0.6) cubic-bezier(0.22, 0.61, 0.36, 1)
    calc(var(--sq-dur) * 0.1) 1;
}

.pet-art--chew .pet-art__cheek {
  animation: pet-role-squash-cheek calc(var(--sq-dur) * 0.5) cubic-bezier(0.22, 0.61, 0.36, 1)
    calc(var(--sq-dur) * 0.117) 1;
}

.pet-art--satisfied .pet-art__lift {
  animation: pet-role-lift var(--lift-dur) cubic-bezier(0.22, 0.61, 0.36, 1) 1;
}

.pet-art__cheek {
  transform-box: fill-box;
  transform-origin: center;
}

@keyframes pet-role-squash {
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

@keyframes pet-role-squash-face {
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

@keyframes pet-role-squash-cheek {
  0%,
  100% {
    transform: scale(1);
  }
  30% {
    transform: scale(var(--sq-cheek-scale));
  }
}

@keyframes pet-role-lift {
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
  .pet-art--chew .pet-art__cheek,
  .pet-art--satisfied .pet-art__lift {
    animation: none;
  }
}
</style>
