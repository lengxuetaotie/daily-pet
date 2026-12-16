<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue'

import type { Mood } from '@/domain/types'
import { petMaterialGeometry, petMaterialLayers } from '@/ui/theme/petMaterial'
import { petGrainSpecks, type PetMood, type PetStageLook } from '@/ui/theme/petLook'
import { PET_GRAIN_FILTER_ID, PET_GRAIN_PATTERN_ID, registerPetGrain } from '@/ui/theme/petGrain'
import {
  PET_COLORS,
  PET_CRAFT,
  PET_MATERIAL_COLORS,
  PET_MOOD_PALETTES,
} from '@/ui/theme/tokens'

/**
 * 角色共用的 S1 材质栈（docs/视觉规范.md §11）：
 * 20 层顺序、九系数、几何公式与「麻薯团子」完全一致，只是帧由调用方给出。
 * 三个新角色都挂这一份，保证材质不出现第二套实现。
 *
 * variant='full'  完整 20 层（本体 / C2 头 / C3 头）
 * variant='plain' 只保留渐变 + 心情色调 + AO + 边缘光（C2 身体 / C3 躯干）
 */
const props = withDefaults(
  defineProps<{
    frame: PetStageLook
    mood: Mood
    widthPx: number
    bodyPath: string
    variant?: 'full' | 'plain'
    scallopPath?: string | null
    fuzzOuterPath?: string | null
    fuzzMiddlePath?: string | null
    /** plain 模式下外绒透明度（C3 躯干 .30） */
    fuzzOuterOpacity?: number | null
    /** plain 模式是否叠心情色调层 */
    tone?: boolean
    rimWidth?: number
    burrPath?: string | null
    specks?: boolean
    glints?: boolean
  }>(),
  {
    variant: 'full',
    scallopPath: null,
    fuzzOuterPath: null,
    fuzzMiddlePath: null,
    fuzzOuterOpacity: null,
    tone: false,
    rimWidth: PET_CRAFT.fuzz.rim.width,
    burrPath: null,
    specks: true,
    glints: true,
  },
)

const uid = useId()
const ownsGrainDefs = ref(typeof window === 'undefined')
let grainRelease: (() => void) | null = null

onMounted(() => {
  grainRelease = registerPetGrain((value) => {
    ownsGrainDefs.value = value
  })
})
onBeforeUnmount(() => grainRelease?.())

const ids = computed(() => {
  const prefix = `pet-surface-${uid}`
  return {
    body: `${prefix}-body`,
    tone: `${prefix}-tone`,
    ao: `${prefix}-ao`,
    sss: `${prefix}-sss`,
    core: `${prefix}-core`,
    highlight: `${prefix}-hi`,
    glaze: `${prefix}-glaze`,
    rim: `${prefix}-rim`,
    clip: `${prefix}-clip`,
  }
})

const material = computed(() => petMaterialLayers(props.widthPx, props.mood as PetMood))
const materialGeo = computed(() => petMaterialGeometry(props.frame))
const palette = computed(() => PET_MOOD_PALETTES[props.mood])
const bodyStops = computed<ReadonlyArray<readonly [number, string]>>(() =>
  material.value.bodyGradient
    ? PET_MATERIAL_COLORS.bodyStops
    : [
        [0, PET_MOOD_PALETTES.normal.bodyTop],
        [0.58, PET_MOOD_PALETTES.normal.bodyMid],
        [1, PET_MOOD_PALETTES.normal.bodyBottom],
      ],
)
const specks = computed(() =>
  props.specks && props.variant === 'full' ? petGrainSpecks(props.frame, props.mood as PetMood) : [],
)
const showGlints = computed(() => props.glints && props.variant === 'full' && material.value.glints > 0)
const plainFuzzOpacity = computed(() =>
  props.fuzzOuterOpacity ?? (props.widthPx >= 56 ? 0.55 : 0.45),
)
const plainAo = computed(() => props.variant === 'plain' && material.value.ao > 0)

function round(value: number): number {
  return Math.round(value * 100) / 100
}
</script>

<template>
  <g class="pet-surface">
    <defs>
      <linearGradient :id="ids.body" x1="0.18" y1="0" x2="0.26" y2="1">
        <stop v-for="stop in bodyStops" :key="stop[0]" :offset="stop[0]" :stop-color="stop[1]" />
      </linearGradient>
      <linearGradient :id="ids.tone" x1="0.2" y1="0" x2="0.25" y2="1">
        <stop offset="0" :stop-color="palette.bodyTop" />
        <stop offset="0.58" :stop-color="palette.bodyMid" />
        <stop offset="1" :stop-color="palette.bodyBottom" />
      </linearGradient>
      <radialGradient :id="ids.ao" cx="0.5" cy="0.42" r="0.58">
        <stop offset="0" :stop-color="PET_MATERIAL_COLORS.ao" stop-opacity="0.5" />
        <stop offset="0.62" :stop-color="PET_MATERIAL_COLORS.ao" stop-opacity="0.16" />
        <stop offset="1" :stop-color="PET_MATERIAL_COLORS.ao" stop-opacity="0" />
      </radialGradient>
      <radialGradient :id="ids.sss" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" :stop-color="PET_MATERIAL_COLORS.sss" stop-opacity="0.55" />
        <stop offset="1" :stop-color="PET_MATERIAL_COLORS.sss" stop-opacity="0" />
      </radialGradient>
      <radialGradient :id="ids.core" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.9" />
        <stop offset="1" stop-color="#FFFFFF" stop-opacity="0" />
      </radialGradient>
      <radialGradient :id="ids.highlight" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" :stop-color="PET_COLORS.highlight" stop-opacity="0.95" />
        <stop offset="1" :stop-color="PET_COLORS.highlight" stop-opacity="0" />
      </radialGradient>
      <linearGradient
        :id="ids.glaze"
        gradientUnits="userSpaceOnUse"
        :x1="materialGeo.glaze.from.x"
        :y1="materialGeo.glaze.from.y"
        :x2="materialGeo.glaze.to.x"
        :y2="materialGeo.glaze.to.y"
      >
        <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.72" />
        <stop offset="0.55" stop-color="#FFFFFF" stop-opacity="0.18" />
        <stop offset="1" stop-color="#FFFFFF" stop-opacity="0" />
      </linearGradient>
      <linearGradient :id="ids.rim" x1="0" y1="0" x2="1" y2="1">
        <stop
          v-for="stop in PET_CRAFT.fuzz.rim.stops"
          :key="stop[0]"
          :offset="stop[0]"
          :stop-color="PET_COLORS.highlight"
          :stop-opacity="stop[1]"
        />
      </linearGradient>
      <clipPath :id="ids.clip">
        <path :d="bodyPath" />
      </clipPath>
      <!-- 全文档唯一 feTurbulence：与 PetStageArt 共用同一个 pattern id -->
      <template v-if="ownsGrainDefs">
        <filter
          :id="PET_GRAIN_FILTER_ID"
          x="0"
          y="0"
          width="100%"
          height="100%"
          color-interpolation-filters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            :baseFrequency="PET_CRAFT.grain.baseFrequency"
            :numOctaves="PET_CRAFT.grain.octaves"
            :seed="PET_CRAFT.grain.seed"
            stitchTiles="stitch"
          />
        </filter>
        <pattern
          :id="PET_GRAIN_PATTERN_ID"
          :width="PET_CRAFT.grain.tile"
          :height="PET_CRAFT.grain.tile"
          patternUnits="userSpaceOnUse"
        >
          <rect
            :width="PET_CRAFT.grain.tile"
            :height="PET_CRAFT.grain.tile"
            :filter="`url(#${PET_GRAIN_FILTER_ID})`"
          />
        </pattern>
      </template>
    </defs>

    <slot name="under" />

    <!-- 外绒 → 中绒 → 毛刺 → 扇贝：必须在身体之前 -->
    <path
      v-if="fuzzOuterPath && (variant === 'plain' ? plainFuzzOpacity > 0 : material.outerFuzz > 0)"
      class="pet-surface__fuzz-outer"
      :d="fuzzOuterPath"
      :fill="PET_MATERIAL_COLORS.fuzz"
      :opacity="variant === 'plain' ? plainFuzzOpacity : material.outerFuzz"
    />
    <template v-if="variant === 'full'">
      <path
        v-if="fuzzMiddlePath && material.middleFuzz > 0"
        class="pet-surface__fuzz-middle"
        :d="fuzzMiddlePath"
        :fill="PET_MATERIAL_COLORS.fuzz"
        :opacity="material.middleFuzz"
      />
      <path
        v-if="burrPath"
        class="pet-surface__fuzz"
        :d="burrPath"
        :fill="PET_COLORS.bodyBottom"
        :opacity="material.burr"
      />
      <path
        v-if="scallopPath"
        class="pet-surface__scallop"
        :d="scallopPath"
        :fill="PET_COLORS.bodyBottom"
        opacity="0.92"
      />
    </template>

    <path class="pet-surface__body" :d="bodyPath" :fill="`url(#${ids.body})`" />
    <path
      v-if="variant === 'full' || tone"
      class="pet-surface__tone"
      :d="bodyPath"
      :fill="`url(#${ids.tone})`"
      :opacity="palette.tone"
    />
    <template v-if="variant === 'full'">
      <path
        class="pet-surface__grain"
        :d="bodyPath"
        :fill="`url(#${PET_GRAIN_PATTERN_ID})`"
        :opacity="material.grain"
      />
      <g class="pet-surface__specks" :clip-path="`url(#${ids.clip})`">
        <circle
          v-for="(speck, index) in specks"
          :key="index"
          :cx="speck.cx"
          :cy="speck.cy"
          :r="speck.r"
          :fill="speck.fill"
          :opacity="speck.opacity"
        />
      </g>
    </template>

    <!-- 角色专属的肚皮 / 吻斑 / 腹甲 / 鳞带：裁在本体内，位于材质层之下 -->
    <g :clip-path="`url(#${ids.clip})`">
      <slot name="overlay" :clip-id="ids.clip" :body-gradient-id="ids.body" />
    </g>

    <g v-if="variant === 'full'" class="pet-surface__material" :clip-path="`url(#${ids.clip})`">
      <ellipse
        v-if="material.ao > 0"
        class="pet-surface__ao"
        :cx="round(materialGeo.ao.cx)"
        :cy="round(materialGeo.ao.cy)"
        :rx="round(materialGeo.ao.rx)"
        :ry="round(materialGeo.ao.ry)"
        :fill="`url(#${ids.ao})`"
        :opacity="material.ao"
      />
      <ellipse
        v-if="material.sss > 0"
        class="pet-surface__sss"
        :cx="round(materialGeo.sss.cx)"
        :cy="round(materialGeo.sss.cy)"
        :rx="round(materialGeo.sss.rx)"
        :ry="round(materialGeo.sss.ry)"
        :fill="`url(#${ids.sss})`"
        :opacity="material.sss"
      />
      <ellipse
        v-if="material.core > 0"
        class="pet-surface__core"
        :cx="round(materialGeo.core.cx)"
        :cy="round(materialGeo.core.cy)"
        :rx="round(materialGeo.core.rx)"
        :ry="round(materialGeo.core.ry)"
        :fill="`url(#${ids.core})`"
        :opacity="material.core"
      />
      <ellipse
        v-if="material.topHighlight > 0"
        class="pet-surface__top-hi"
        :cx="round(materialGeo.topHighlight.cx)"
        :cy="round(materialGeo.topHighlight.cy)"
        :rx="round(materialGeo.topHighlight.rx)"
        :ry="round(materialGeo.topHighlight.ry)"
        :fill="`url(#${ids.highlight})`"
        :opacity="material.topHighlight"
        :transform="`rotate(${materialGeo.topHighlight.rotate} ${round(materialGeo.topHighlight.cx)} ${round(materialGeo.topHighlight.cy)})`"
      />
      <ellipse
        v-if="material.sheen > 0"
        class="pet-surface__sheen"
        :cx="round(materialGeo.sheen.cx)"
        :cy="round(materialGeo.sheen.cy)"
        :rx="round(materialGeo.sheen.rx)"
        :ry="round(materialGeo.sheen.ry)"
        :fill="PET_COLORS.highlight"
        :opacity="material.sheen"
      />
      <path
        v-if="material.glaze > 0"
        class="pet-surface__glaze"
        :d="materialGeo.glaze.d"
        fill="none"
        :stroke="`url(#${ids.glaze})`"
        :stroke-width="materialGeo.glaze.width"
        stroke-linecap="round"
        :opacity="material.glaze"
      />
      <path
        v-if="material.warm > 0"
        class="pet-surface__warm"
        :d="materialGeo.warm.d"
        fill="none"
        :stroke="PET_MATERIAL_COLORS.warmReflect"
        stroke-width="1.2"
        stroke-linecap="round"
        :opacity="material.warm"
      />
    </g>

    <!-- plain：躯干 / 身体只保留 AO（S1 公式，帧换成身体） -->
    <ellipse
      v-if="plainAo"
      class="pet-surface__ao"
      :cx="round(materialGeo.ao.cx)"
      :cy="round(materialGeo.ao.cy)"
      :rx="round(materialGeo.ao.rx)"
      :ry="round(materialGeo.ao.ry)"
      :fill="`url(#${ids.ao})`"
      :opacity="material.ao"
      :clip-path="`url(#${ids.clip})`"
    />

    <path
      class="pet-surface__rim"
      :d="bodyPath"
      fill="none"
      :stroke="`url(#${ids.rim})`"
      :stroke-width="rimWidth"
    />

    <slot name="front" />

    <g v-if="showGlints" class="pet-surface__glints">
      <path
        v-for="(glint, index) in materialGeo.glints"
        :key="index"
        :d="glint.d"
        :fill="PET_COLORS.highlight"
        :opacity="round(glint.opacity * material.glints)"
      />
    </g>
  </g>
</template>

<style scoped>
.pet-surface__tone {
  transition: opacity var(--mood-fade, 600ms) ease;
}

.pet-surface__grain {
  mix-blend-mode: soft-light;
  pointer-events: none;
}

.pet-surface__fuzz,
.pet-surface__fuzz-outer,
.pet-surface__fuzz-middle,
.pet-surface__material,
.pet-surface__glints,
.pet-surface__specks {
  pointer-events: none;
}

.pet-surface {
  transform-box: view-box;
}
</style>
