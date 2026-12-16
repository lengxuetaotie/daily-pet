<script setup lang="ts">
import { computed, useId } from 'vue'

import type { Mood } from '@/domain/types'
import {
  PET_CENTER_X,
  PET_MOUTH_HALF_WIDTH,
  PET_MOOD_LOOKS,
  petBlobPath,
  petCatEarPath,
  petDecorationAnchors,
  petEarAngle,
  petPoseTransform,
  petTailPuffs,
  resolvePetStage,
} from '@/ui/theme/petLook'
import { PET_COLORS, PET_DECOR_COLORS, PET_MOOD_FILTERS } from '@/ui/theme/tokens'

/**
 * A 方向「麻薯团子」：同一只糯米团子随阶段长大。
 * 外部只依赖 stageIndex / mood / decoration 三个入参，造型参数全部来自 theme/petLook.ts。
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

/** 同页多个实例（今日 / 养成 / 图鉴）必须用各自的渐变 id，否则会互相覆盖 */
const uid = useId()
const gradientIds = computed(() => {
  const prefix = `pet-a-${uid}`
  return {
    body: `${prefix}-body`,
    shade: `${prefix}-shade`,
    highlight: `${prefix}-hi`,
    blush: `${prefix}-blush`,
  }
})

const stage = computed(() => resolvePetStage(props.stageIndex))
const mood = computed(() => PET_MOOD_LOOKS[props.mood])
const pose = computed(() => petPoseTransform(mood.value))
const anchors = computed(() => petDecorationAnchors(stage.value))
const tailPuffs = computed(() => petTailPuffs(stage.value))
const filter = computed(() => PET_MOOD_FILTERS[props.mood])

const eyeLeftX = computed(() => PET_CENTER_X - stage.value.eyeGap / 2)
const eyeRightX = computed(() => PET_CENTER_X + stage.value.eyeGap / 2)
const leftEarX = computed(() => PET_CENTER_X - stage.value.earX)
const rightEarX = computed(() => PET_CENTER_X + stage.value.earX)
const leftEarAngle = computed(() => petEarAngle(stage.value, mood.value, 'left'))
const rightEarAngle = computed(() => petEarAngle(stage.value, mood.value, 'right'))
const leftArmX = computed(() => PET_CENTER_X - stage.value.rx + 1.5)
const rightArmX = computed(() => PET_CENTER_X + stage.value.rx - 1.5)
const armY = computed(() => stage.value.cy + stage.value.ry * 0.3)
const catEarHeight = computed(() => stage.value.earSize * 1.15)

/** 阶段 4 的星屑：位置固定，仅随阶段圆心上下平移 */
const stars = computed(() => {
  const cy = stage.value.cy
  const spec = [
    { cx: 38, cy: cy - 26, r: 4.2, fill: PET_COLORS.highlight, opacity: 0.95 },
    { cx: 82, cy: cy - 20, r: 3.4, fill: PET_COLORS.highlight, opacity: 0.85 },
    { cx: 60, cy: cy - 36, r: 3, fill: PET_COLORS.star, opacity: 0.9 },
  ]
  return spec.map((item) => ({ ...item, d: starPath(item.cx, item.cy, item.r) }))
})

function starPath(cx: number, cy: number, size: number): string {
  const k = size * 0.34
  return [
    `M ${cx} ${cy - size}`,
    `Q ${cx + k} ${cy - k} ${cx + size} ${cy}`,
    `Q ${cx + k} ${cy + k} ${cx} ${cy + size}`,
    `Q ${cx - k} ${cy + k} ${cx - size} ${cy}`,
    `Q ${cx - k} ${cy - k} ${cx} ${cy - size} Z`,
  ].join(' ')
}

function round(value: number): number {
  return Math.round(value * 100) / 100
}
</script>

<template>
  <svg
    class="pet-art"
    :class="`pet-art--mood-${props.mood}`"
    :style="{ filter }"
    viewBox="0 0 120 120"
    role="presentation"
    aria-hidden="true"
  >
    <defs>
      <linearGradient :id="gradientIds.body" x1="0.2" y1="0" x2="0.25" y2="1">
        <stop offset="0" :stop-color="PET_COLORS.bodyTop" />
        <stop offset="0.58" :stop-color="PET_COLORS.bodyMid" />
        <stop offset="1" :stop-color="PET_COLORS.bodyBottom" />
      </linearGradient>
      <radialGradient :id="gradientIds.shade" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" :stop-color="PET_COLORS.shadow" stop-opacity="0.55" />
        <stop offset="1" :stop-color="PET_COLORS.shadow" stop-opacity="0" />
      </radialGradient>
      <radialGradient :id="gradientIds.highlight" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" :stop-color="PET_COLORS.highlight" stop-opacity="0.95" />
        <stop offset="1" :stop-color="PET_COLORS.highlight" stop-opacity="0" />
      </radialGradient>
      <radialGradient :id="gradientIds.blush" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" :stop-color="PET_COLORS.blush" stop-opacity="0.95" />
        <stop offset="1" :stop-color="PET_COLORS.blush" stop-opacity="0" />
      </radialGradient>
    </defs>

    <g class="pet-art__pose" :transform="pose">
      <ellipse
        class="pet-art__shadow"
        :cx="PET_CENTER_X"
        cy="106.5"
        :rx="round(stage.rx * 0.7)"
        ry="4"
        :fill="PET_COLORS.shadow"
        opacity="0.26"
      />

      <g v-if="stage.index === 3" class="pet-art__aura">
        <circle
          :cx="PET_CENTER_X"
          :cy="round(stage.cy)"
          :r="round(stage.rx + 15)"
          :fill="`url(#${gradientIds.highlight})`"
          opacity="0.5"
        />
        <path
          v-for="star in stars"
          :key="`${star.cx}-${star.cy}`"
          :d="star.d"
          :fill="star.fill"
          :opacity="star.opacity"
        />
      </g>

      <!-- 尾巴：绒球叠圆，阶段 1 没有尾巴 -->
      <g
        v-if="tailPuffs.length > 0"
        class="pet-art__tail"
        :transform="`rotate(${mood.tailRotate} ${round(stage.tailX)} ${round(stage.tailY)})`"
      >
        <circle
          v-for="puff in tailPuffs"
          :key="`${puff.cx}-${puff.cy}`"
          :cx="round(puff.cx)"
          :cy="round(puff.cy)"
          :r="puff.r"
          :fill="PET_COLORS.ear"
        />
      </g>

      <!-- 耳朵：豆点耳 → 圆角猫耳，旋转轴固定在耳基座 -->
      <g class="pet-art__ears">
        <g :transform="`rotate(${leftEarAngle} ${round(leftEarX)} ${round(stage.earBaseY)})`">
          <ellipse
            v-if="stage.ear === 'nub'"
            :cx="round(leftEarX)"
            :cy="round(stage.earBaseY)"
            :rx="round(stage.earSize * 0.55)"
            :ry="stage.earSize"
            :fill="PET_COLORS.ear"
          />
          <template v-else>
            <path
              :d="petCatEarPath(leftEarX, stage.earBaseY, stage.earSize, catEarHeight)"
              :fill="PET_COLORS.ear"
            />
            <path
              :d="
                petCatEarPath(leftEarX, stage.earBaseY - 2, stage.earSize * 0.5, catEarHeight * 0.6)
              "
              :fill="PET_COLORS.innerEar"
              opacity="0.9"
            />
          </template>
        </g>
        <g :transform="`rotate(${rightEarAngle} ${round(rightEarX)} ${round(stage.earBaseY)})`">
          <ellipse
            v-if="stage.ear === 'nub'"
            :cx="round(rightEarX)"
            :cy="round(stage.earBaseY)"
            :rx="round(stage.earSize * 0.55)"
            :ry="stage.earSize"
            :fill="PET_COLORS.ear"
          />
          <template v-else>
            <path
              :d="petCatEarPath(rightEarX, stage.earBaseY, stage.earSize, catEarHeight)"
              :fill="PET_COLORS.ear"
            />
            <path
              :d="
                petCatEarPath(
                  rightEarX,
                  stage.earBaseY - 2,
                  stage.earSize * 0.5,
                  catEarHeight * 0.6,
                )
              "
              :fill="PET_COLORS.innerEar"
              opacity="0.9"
            />
          </template>
        </g>
      </g>

      <g class="pet-art__body">
        <path :d="petBlobPath(stage)" :fill="`url(#${gradientIds.body})`" />
        <ellipse
          :cx="PET_CENTER_X"
          :cy="round(stage.cy + stage.ry * 0.6)"
          :rx="round(stage.rx * 0.82)"
          :ry="round(stage.ry * 0.5)"
          :fill="`url(#${gradientIds.shade})`"
        />
        <ellipse
          :cx="round(PET_CENTER_X - stage.rx * 0.3)"
          :cy="round(stage.cy - stage.ry * 0.6)"
          :rx="round(stage.rx * 0.42)"
          :ry="round(stage.ry * 0.26)"
          :fill="`url(#${gradientIds.highlight})`"
          :transform="`rotate(-18 ${round(PET_CENTER_X - stage.rx * 0.3)} ${round(stage.cy - stage.ry * 0.6)})`"
        />
        <ellipse
          :cx="round(PET_CENTER_X - stage.rx * 0.38)"
          cy="104"
          rx="7"
          ry="3.8"
          :fill="PET_COLORS.foot"
        />
        <ellipse
          :cx="round(PET_CENTER_X + stage.rx * 0.38)"
          cy="104"
          rx="7"
          ry="3.8"
          :fill="PET_COLORS.foot"
        />
        <template v-if="stage.arms">
          <ellipse
            :cx="round(leftArmX)"
            :cy="round(armY)"
            rx="4.6"
            ry="8"
            :fill="PET_COLORS.ear"
            :transform="`rotate(-16 ${round(leftArmX)} ${round(armY)})`"
          />
          <ellipse
            :cx="round(rightArmX)"
            :cy="round(armY)"
            rx="4.6"
            ry="8"
            :fill="PET_COLORS.ear"
            :transform="`rotate(16 ${round(rightArmX)} ${round(armY)})`"
          />
        </template>
      </g>

      <g class="pet-art__face">
        <ellipse
          :cx="round(eyeLeftX - stage.cheekOffset)"
          :cy="round(stage.cheekY)"
          rx="8"
          ry="4.4"
          :fill="`url(#${gradientIds.blush})`"
          :opacity="mood.blush"
        />
        <ellipse
          :cx="round(eyeRightX + stage.cheekOffset)"
          :cy="round(stage.cheekY)"
          rx="8"
          ry="4.4"
          :fill="`url(#${gradientIds.blush})`"
          :opacity="mood.blush"
        />

        <g class="pet-art__eyes" :class="{ 'pet-art__eyes--open': mood.eye === 'open' }">
          <template v-if="mood.eye === 'open'">
            <ellipse
              :cx="round(eyeLeftX)"
              :cy="round(stage.eyeY)"
              :rx="stage.eyeRx"
              :ry="stage.eyeRy"
              :fill="PET_COLORS.ink"
            />
            <ellipse
              :cx="round(eyeRightX)"
              :cy="round(stage.eyeY)"
              :rx="stage.eyeRx"
              :ry="stage.eyeRy"
              :fill="PET_COLORS.ink"
            />
            <circle
              :cx="round(eyeLeftX - stage.eyeRx * 0.34)"
              :cy="round(stage.eyeY - stage.eyeRy * 0.42)"
              :r="round(stage.eyeRx * 0.46)"
              :fill="PET_COLORS.highlight"
              opacity="0.95"
            />
            <circle
              :cx="round(eyeRightX - stage.eyeRx * 0.34)"
              :cy="round(stage.eyeY - stage.eyeRy * 0.42)"
              :r="round(stage.eyeRx * 0.46)"
              :fill="PET_COLORS.highlight"
              opacity="0.95"
            />
            <circle
              :cx="round(eyeLeftX + stage.eyeRx * 0.38)"
              :cy="round(stage.eyeY + stage.eyeRy * 0.46)"
              :r="round(stage.eyeRx * 0.17)"
              :fill="PET_COLORS.highlight"
              opacity="0.65"
            />
            <circle
              :cx="round(eyeRightX + stage.eyeRx * 0.38)"
              :cy="round(stage.eyeY + stage.eyeRy * 0.46)"
              :r="round(stage.eyeRx * 0.17)"
              :fill="PET_COLORS.highlight"
              opacity="0.65"
            />
          </template>

          <template v-else-if="mood.eye === 'half'">
            <ellipse
              :cx="round(eyeLeftX)"
              :cy="round(stage.eyeY + stage.eyeRy * 0.18)"
              :rx="stage.eyeRx"
              :ry="round(stage.eyeRy * 0.56)"
              :fill="PET_COLORS.ink"
            />
            <ellipse
              :cx="round(eyeRightX)"
              :cy="round(stage.eyeY + stage.eyeRy * 0.18)"
              :rx="stage.eyeRx"
              :ry="round(stage.eyeRy * 0.56)"
              :fill="PET_COLORS.ink"
            />
            <circle
              :cx="round(eyeLeftX - stage.eyeRx * 0.28)"
              :cy="round(stage.eyeY + stage.eyeRy * 0.14)"
              :r="round(stage.eyeRx * 0.3)"
              :fill="PET_COLORS.highlight"
              opacity="0.55"
            />
            <circle
              :cx="round(eyeRightX - stage.eyeRx * 0.28)"
              :cy="round(stage.eyeY + stage.eyeRy * 0.14)"
              :r="round(stage.eyeRx * 0.3)"
              :fill="PET_COLORS.highlight"
              opacity="0.55"
            />
          </template>

          <template v-else>
            <path
              :d="`M ${round(eyeLeftX - stage.eyeRx * 1.15)} ${round(stage.eyeY + 0.6)} Q ${round(eyeLeftX)} ${round(stage.eyeY - stage.eyeRy * 0.4)} ${round(eyeLeftX + stage.eyeRx * 1.15)} ${round(stage.eyeY + 0.6)}`"
              fill="none"
              :stroke="PET_COLORS.ink"
              stroke-width="2.4"
              stroke-linecap="round"
            />
            <path
              :d="`M ${round(eyeRightX - stage.eyeRx * 1.15)} ${round(stage.eyeY + 0.6)} Q ${round(eyeRightX)} ${round(stage.eyeY - stage.eyeRy * 0.4)} ${round(eyeRightX + stage.eyeRx * 1.15)} ${round(stage.eyeY + 0.6)}`"
              fill="none"
              :stroke="PET_COLORS.ink"
              stroke-width="2.4"
              stroke-linecap="round"
            />
          </template>
        </g>

        <path
          v-if="mood.mouth === 'smile'"
          :d="`M ${round(PET_CENTER_X - PET_MOUTH_HALF_WIDTH)} ${round(stage.mouthY)} Q ${PET_CENTER_X} ${round(stage.mouthY + PET_MOUTH_HALF_WIDTH * 0.85)} ${round(PET_CENTER_X + PET_MOUTH_HALF_WIDTH)} ${round(stage.mouthY)}`"
          fill="none"
          :stroke="PET_COLORS.ink"
          stroke-width="2.2"
          stroke-linecap="round"
        />
        <path
          v-else-if="mood.mouth === 'line'"
          :d="`M ${round(PET_CENTER_X - PET_MOUTH_HALF_WIDTH)} ${round(stage.mouthY)} L ${round(PET_CENTER_X + PET_MOUTH_HALF_WIDTH)} ${round(stage.mouthY)}`"
          fill="none"
          :stroke="PET_COLORS.ink"
          stroke-width="2.2"
          stroke-linecap="round"
        />
        <path
          v-else-if="mood.mouth === 'soft'"
          :d="`M ${round(PET_CENTER_X - PET_MOUTH_HALF_WIDTH)} ${round(stage.mouthY)} Q ${PET_CENTER_X} ${round(stage.mouthY + 1)} ${round(PET_CENTER_X + PET_MOUTH_HALF_WIDTH)} ${round(stage.mouthY)}`"
          fill="none"
          :stroke="PET_COLORS.ink"
          stroke-width="2"
          stroke-linecap="round"
        />
        <path
          v-else
          :d="`M ${round(PET_CENTER_X - PET_MOUTH_HALF_WIDTH)} ${round(stage.mouthY + 1.4)} Q ${PET_CENTER_X} ${round(stage.mouthY - 1.6)} ${round(PET_CENTER_X + PET_MOUTH_HALF_WIDTH)} ${round(stage.mouthY + 1.4)}`"
          fill="none"
          :stroke="PET_COLORS.ink"
          stroke-width="2"
          stroke-linecap="round"
        />
      </g>

      <!-- 装饰：同时只戴一件，纯外观 -->
      <g v-if="props.decoration === 'scarf'" class="pet-art__deco">
        <path
          :d="`M ${round(PET_CENTER_X - anchors.scarfHalfWidth)} ${anchors.scarfY} Q ${PET_CENTER_X} ${anchors.scarfY + 8} ${round(PET_CENTER_X + anchors.scarfHalfWidth)} ${anchors.scarfY}`"
          :stroke="PET_DECOR_COLORS.scarf"
          stroke-width="7"
          stroke-linecap="round"
          fill="none"
        />
        <circle
          :cx="round(PET_CENTER_X + anchors.scarfHalfWidth - 2)"
          :cy="anchors.scarfY + 4"
          r="4"
          :fill="PET_DECOR_COLORS.scarfKnot"
        />
        <path
          :d="`M ${round(PET_CENTER_X + anchors.scarfHalfWidth - 2)} ${anchors.scarfY + 6} l 6 12 l -9 -3 z`"
          :fill="PET_DECOR_COLORS.scarf"
        />
      </g>

      <g v-else-if="props.decoration === 'straw-hat'" class="pet-art__deco">
        <ellipse
          :cx="PET_CENTER_X"
          :cy="anchors.hatY"
          :rx="anchors.hatBrim + 4"
          ry="5"
          :fill="PET_DECOR_COLORS.strawHatBrim"
        />
        <path
          :d="`M ${round(PET_CENTER_X - anchors.hatBrim)} ${anchors.hatY} Q ${PET_CENTER_X} ${anchors.hatY - 20} ${round(PET_CENTER_X + anchors.hatBrim)} ${anchors.hatY} Z`"
          :fill="PET_DECOR_COLORS.strawHat"
        />
        <path
          :d="`M ${round(PET_CENTER_X - anchors.hatBrim + 2)} ${anchors.hatY - 3} Q ${PET_CENTER_X} ${anchors.hatY + 2} ${round(PET_CENTER_X + anchors.hatBrim - 2)} ${anchors.hatY - 3}`"
          :stroke="PET_DECOR_COLORS.strawHatBand"
          stroke-width="3"
          fill="none"
        />
      </g>

      <g v-else-if="props.decoration === 'star-charm'" class="pet-art__deco">
        <path
          :d="`M ${PET_CENTER_X} ${anchors.scarfY + 4} L ${PET_CENTER_X} ${anchors.charmY - 4}`"
          :stroke="PET_DECOR_COLORS.charmLine"
          stroke-width="1.6"
        />
        <path
          :d="`M ${PET_CENTER_X} ${anchors.charmY - 5} l 2.2 4.6 5 .7 -3.6 3.5 .9 5 -4.5 -2.4 -4.5 2.4 .9 -5 -3.6 -3.5 5 -.7z`"
          :fill="PET_DECOR_COLORS.charm"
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
  transition: filter 0.3s ease;
}

/* 眨眼只做 transform，且只发生在睁眼状态，避免与半闭/闭眼语义冲突 */
.pet-art__eyes--open {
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

  .pet-art__eyes--open {
    animation: none;
  }
}
</style>
