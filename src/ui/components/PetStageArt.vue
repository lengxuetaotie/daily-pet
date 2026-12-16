<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'

import type { Mood } from '@/domain/types'
import { decorationArt } from '@/config/achievements'
import PetEye from '@/ui/components/PetEye.vue'
import {
  petMaterialGeometry,
  petMaterialLayers,
  petStarPath,
} from '@/ui/theme/petMaterial'
import {
  PET_CENTER_X,
  PET_CRAFT_LARGE_PX,
  PET_POSE_ORIGIN,
  petBlobPath,
  petBrowPath,
  petCatEarPath,
  petCheek,
  petDecorationAnchors,
  petEarAngle,
  petEdgeFuzzPath,
  petFuzzVisible,
  petGazeLimits,
  petGrainSpecks,
  petLidPath,
  PET_MOUTH_STROKE,
  PET_MOOD_LOOKS,
  petMouthPath,
  petPoseCss,
  petScallopPath,
  petShadows,
  petTailPuffs,
  resolvePetStage,
} from '@/ui/theme/petLook'
import { PET_GRAIN_FILTER_ID, PET_GRAIN_PATTERN_ID, registerPetGrain } from '@/ui/theme/petGrain'
import {
  PET_COLORS,
  PET_CRAFT,
  PET_DECOR_COLORS,
  PET_MATERIAL_COLORS,
  PET_MOOD_FADE_MS,
  PET_MOOD_PALETTES,
} from '@/ui/theme/tokens'

/**
 * A 方向「麻薯团子」：同一只糯米团子随阶段长大。
 * 外部只依赖 stageIndex / mood / decoration 三个入参，造型与工艺参数全部来自 theme 层。
 *
 * T0–T3 约定（docs/视觉规范.md §10）：
 * - 动画层只动 transform / opacity，filter 恒为 none；
 * - 全文档仅 1 个 feTurbulence（噪点 pattern），每只宠物静态 primitive = 1；
 * - 60px 档关闭烘焙毛刺与视线跟随，只保留路径扇贝 + 边缘光。
 *
 * S1 材质（§11）：20 层固定顺序，全部是静态路径 / 椭圆 / 渐变；
 * 每层 opacity = 基准 × PET_MATERIAL 系数，坐标一律由 rx/ry/cy 推导。
 */
const props = withDefaults(
  defineProps<{
    stageIndex: number
    mood: Mood
    /** 当前佩戴的装饰 id，null 表示未佩戴 */
    decoration?: string | null
    /** 传说装饰的专属入场动作：一次性播放，不接管指针 */
    entrance?: boolean
  }>(),
  { decoration: null, entrance: false },
)

const root = ref<SVGSVGElement | null>(null)
const ownsGrainDefs = ref(typeof window === 'undefined')
/** 浏览器首帧按 60px 处理，量到尺寸后再升级，避免 60px 档闪一帧毛刺 */
const widthPx = ref<number>(typeof window === 'undefined' ? PET_CRAFT_LARGE_PX : 0)

const uid = useId()
const gradientIds = computed(() => {
  const prefix = `pet-a-${uid}`
  return {
    bodyBase: `${prefix}-body-base`,
    bodyTone: `${prefix}-body-tone`,
    shade: `${prefix}-shade`,
    highlight: `${prefix}-hi`,
    blush: `${prefix}-blush`,
    rim: `${prefix}-rim`,
    bodyClip: `${prefix}-clip`,
    ao: `${prefix}-ao`,
    sss: `${prefix}-sss`,
    core: `${prefix}-core`,
    glaze: `${prefix}-glaze`,
    reflFade: `${prefix}-refl-fade`,
    reflMask: `${prefix}-refl-mask`,
  }
})

const stage = computed(() => resolvePetStage(props.stageIndex))
const material = computed(() => petMaterialLayers(widthPx.value, props.mood))
const materialGeo = computed(() => petMaterialGeometry(stage.value))
/** S1 六档渐变；level 0 回退到 S0 的三段渐变 */
const bodyStops = computed<ReadonlyArray<readonly [number, string]>>(() =>
  material.value.bodyGradient
    ? PET_MATERIAL_COLORS.bodyStops
    : [
        [0, PET_MOOD_PALETTES.normal.bodyTop],
        [0.58, PET_MOOD_PALETTES.normal.bodyMid],
        [1, PET_MOOD_PALETTES.normal.bodyBottom],
      ],
)
const decoArt = computed(() => decorationArt(props.decoration))
const moodLook = computed(() => PET_MOOD_LOOKS[props.mood])
const poseCss = computed(() => petPoseCss(moodLook.value))
const palette = computed(() => PET_MOOD_PALETTES[props.mood])
const anchors = computed(() => petDecorationAnchors(stage.value))
const tailPuffs = computed(() => petTailPuffs(stage.value))
const shadows = computed(() => petShadows(stage.value, widthPx.value))
const large = computed(() => widthPx.value >= PET_CRAFT_LARGE_PX)
const showFuzz = computed(() => petFuzzVisible(props.stageIndex, widthPx.value))
const fuzzPath = computed(() => (showFuzz.value ? petEdgeFuzzPath(stage.value) : null))
const scallopPath = computed(() => petScallopPath(stage.value))
const bodyPath = computed(() => petBlobPath(stage.value))
const grainSpecks = computed(() => petGrainSpecks(stage.value, props.mood))
const brow = computed(() => petBrowPath(stage.value, props.mood))
const lid = computed(() => petLidPath(stage.value, props.mood))
const mouthPath = computed(() => petMouthPath(stage.value, props.mood))
const leftCheek = computed(() => petCheek(stage.value, props.mood, 'left'))
const rightCheek = computed(() => petCheek(stage.value, props.mood, 'right'))

const leftEarX = computed(() => PET_CENTER_X - stage.value.earX)
const rightEarX = computed(() => PET_CENTER_X + stage.value.earX)
const leftEarAngle = computed(() => petEarAngle(stage.value, moodLook.value, 'left'))
const rightEarAngle = computed(() => petEarAngle(stage.value, moodLook.value, 'right'))
const leftArmX = computed(() => PET_CENTER_X - stage.value.rx + 1.5)
const rightArmX = computed(() => PET_CENTER_X + stage.value.rx - 1.5)
const armY = computed(() => stage.value.cy + stage.value.ry * 0.3)
const catEarHeight = computed(() => stage.value.earSize * 1.15)

/** 分层 squash 的轴心与幅度：全部来自 PET_CRAFT，模板与 CSS 不写死数字 */
const craftStyle = computed<Record<string, string>>(() => {
  const squash = PET_CRAFT.motion.squash
  const chew = PET_CRAFT.motion.chew
  const satisfied = PET_CRAFT.motion.satisfied
  const tailDeg = PET_CRAFT.motion.tailSway.deg[stage.value.index - 1] ?? 0
  return {
    '--sq-dur': `${chew.duration}ms`,
    '--sq-body-x': `${1 + chew.x}`,
    '--sq-body-y': `${1 + chew.y}`,
    '--sq-face-x': `${1 + squash.face.x}`,
    '--sq-face-y': `${1 + squash.face.y}`,
    '--sq-cheek-scale': `${squash.cheek.scale}`,
    '--sq-cheek-op': `${squash.cheek.opacity}`,
    '--sq-ear-deg': `${squash.ear.deg}deg`,
    '--sq-ear-y': `${squash.ear.scaleY}`,
    '--sq-tail-deg': `${squash.tail.deg}deg`,
    '--sq-hi-scale': `${squash.highlight.scale}`,
    '--sq-shadow-rx': `${squash.shadow.rxScale}`,
    '--sq-shadow-op': `${1 - squash.shadow.opacity * 2}`,
    '--lift-y': `${satisfied.lift * 120}px`,
    '--lift-scale': `${satisfied.scale}`,
    '--lift-dur': `${satisfied.duration}ms`,
    '--body-origin': `${squash.body.origin[0]}px ${squash.body.origin[1]}px`,
    '--face-origin': `${PET_CENTER_X}px ${round(stage.value.eyeY)}px`,
    '--ear-l-origin': `${round(leftEarX.value)}px ${round(stage.value.earBaseY)}px`,
    '--ear-r-origin': `${round(rightEarX.value)}px ${round(stage.value.earBaseY)}px`,
    '--tail-origin': `${round(stage.value.tailX)}px ${round(stage.value.tailY)}px`,
    '--pose-origin': PET_POSE_ORIGIN,
    '--tail-deg': `${tailDeg}deg`,
    '--tail-period': `${PET_CRAFT.motion.tailSway.period}ms`,
    '--ear-idle-deg': `${PET_CRAFT.motion.earIdle.deg}deg`,
    '--ear-period': `${PET_CRAFT.motion.earIdle.period}ms`,
    '--ear-delay': `${PET_CRAFT.motion.earIdle.delay}ms`,
    '--tone-opacity': `${palette.value.tone}`,
    '--mood-fade': `${PET_MOOD_FADE_MS}ms`,
  }
})

/** 阶段 4 的星屑：位置固定，仅随阶段圆心上下平移 */
const stars = computed(() => {
  const cy = stage.value.cy
  const spec = [
    { cx: 38, cy: cy - 26, r: 4.2, fill: PET_COLORS.highlight, opacity: 0.95 },
    { cx: 82, cy: cy - 20, r: 3.4, fill: PET_COLORS.highlight, opacity: 0.85 },
    { cx: 60, cy: cy - 36, r: 3, fill: PET_COLORS.star, opacity: 0.9 },
  ]
  return spec.map((item) => ({ ...item, d: petStarPath(item.cx, item.cy, item.r) }))
})

function round(value: number): number {
  return Math.round(value * 100) / 100
}

/** 挤压时耳朵向外张：左耳负角、右耳正角，与身体压扁反相 */
function earSquashStyle(side: 'left' | 'right'): Record<string, string> {
  const deg = PET_CRAFT.motion.squash.ear.deg
  return {
    transformOrigin: side === 'left' ? 'var(--ear-l-origin)' : 'var(--ear-r-origin)',
    '--sq-ear-deg': `${side === 'left' ? -deg : deg}deg`,
  }
}

let grainRelease: (() => void) | null = null
let observer: ResizeObserver | null = null
let idleTimer = 0
let reducedMotion = false

function applyGaze(event: PointerEvent): void {
  const element = root.value
  if (!element || !large.value) return
  const rect = element.getBoundingClientRect()
  if (rect.width === 0) return
  const normX = (event.clientX - rect.left) / rect.width - 0.5
  const normY = (event.clientY - rect.top) / rect.height - 0.5
  const deadZone = PET_CRAFT.eye.gaze.deadZone / 120
  if (Math.abs(normX) < deadZone && Math.abs(normY) < deadZone) return
  const limits = petGazeLimits(widthPx.value)
  const nextX = Math.max(-limits.x, Math.min(limits.x, normX * 2 * limits.x))
  const nextY = Math.max(-limits.y, Math.min(limits.y, normY * 2 * limits.y))
  // 直接写 CSS 变量，避免每次 pointermove 触发整个 SVG 重新渲染
  element.style.setProperty('--gaze-x', `${nextX}px`)
  element.style.setProperty('--gaze-y', `${nextY}px`)
  window.clearTimeout(idleTimer)
  idleTimer = window.setTimeout(resetGaze, 3000)
}

/** 60/88/140 三档按头像盒子判定：SVG 只占盒子 92%，直接量 svg 会把 md 档误判成 60px */
function measureSize(): number {
  const element = root.value
  if (!element) return widthPx.value
  const avatar = element.closest('.pet-avatar')
  const box = avatar?.getBoundingClientRect().width ?? element.getBoundingClientRect().width
  return box || widthPx.value
}

function resetGaze(): void {
  root.value?.style.setProperty('--gaze-x', '0px')
  root.value?.style.setProperty('--gaze-y', '0px')
}

function attachGaze(): void {
  if (!root.value || reducedMotion || !large.value) return
  root.value.addEventListener('pointermove', applyGaze, { passive: true })
}

function detachGaze(): void {
  root.value?.removeEventListener('pointermove', applyGaze)
}

onMounted(() => {
  grainRelease = registerPetGrain((value) => {
    ownsGrainDefs.value = value
  })
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  widthPx.value = measureSize()
  if (typeof ResizeObserver !== 'undefined' && root.value) {
    observer = new ResizeObserver(() => {
      widthPx.value = measureSize()
    })
    observer.observe(root.value)
  }
  attachGaze()
  if (reducedMotion) resetGaze()
})

onBeforeUnmount(() => {
  observer?.disconnect()
  detachGaze()
  window.clearTimeout(idleTimer)
  grainRelease?.()
})

watch(large, (isLarge) => {
  detachGaze()
  if (isLarge) attachGaze()
  else resetGaze()
})
</script>

<template>
  <svg
    ref="root"
    class="pet-art"
    :class="[`pet-art--mood-${props.mood}`, { 'pet-art--entrance': props.entrance }]"
    :style="craftStyle"
    viewBox="0 0 120 120"
    role="presentation"
    aria-hidden="true"
  >
    <defs>
      <!-- 本体渐变：S1 六档色调分离；level 0 回退 S0 三段 -->
      <linearGradient :id="gradientIds.bodyBase" x1="0.18" y1="0" x2="0.26" y2="1">
        <stop
          v-for="stop in bodyStops"
          :key="stop[0]"
          :offset="stop[0]"
          :stop-color="stop[1]"
        />
      </linearGradient>
      <!-- 心情层：调色板档位 + 双层淡入，替代 CSS filter 降饱和 -->
      <linearGradient :id="gradientIds.bodyTone" x1="0.2" y1="0" x2="0.25" y2="1">
        <stop offset="0" :stop-color="palette.bodyTop" />
        <stop offset="0.58" :stop-color="palette.bodyMid" />
        <stop offset="1" :stop-color="palette.bodyBottom" />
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
        <stop offset="0" :stop-color="palette.blush" stop-opacity="0.95" />
        <stop offset="1" :stop-color="palette.blush" stop-opacity="0" />
      </radialGradient>
      <linearGradient :id="gradientIds.rim" x1="0" y1="0" x2="1" y2="1">
        <stop
          v-for="stop in PET_CRAFT.fuzz.rim.stops"
          :key="stop[0]"
          :offset="stop[0]"
          :stop-color="PET_COLORS.highlight"
          :stop-opacity="stop[1]"
        />
      </linearGradient>
      <!-- S1 AO：暖褐内阴影，不用灰黑 -->
      <radialGradient :id="gradientIds.ao" cx="0.5" cy="0.42" r="0.58">
        <stop offset="0" :stop-color="PET_MATERIAL_COLORS.ao" stop-opacity="0.5" />
        <stop offset="0.62" :stop-color="PET_MATERIAL_COLORS.ao" stop-opacity="0.16" />
        <stop offset="1" :stop-color="PET_MATERIAL_COLORS.ao" stop-opacity="0" />
      </radialGradient>
      <!-- S1 SSS 暖带：橙，不越界到五官区 -->
      <radialGradient :id="gradientIds.sss" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" :stop-color="PET_MATERIAL_COLORS.sss" stop-opacity="0.55" />
        <stop offset="1" :stop-color="PET_MATERIAL_COLORS.sss" stop-opacity="0" />
      </radialGradient>
      <!-- S1 内部核心光：提亮 AO 与 SSS 之间的中段 -->
      <radialGradient :id="gradientIds.core" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.9" />
        <stop offset="1" stop-color="#FFFFFF" stop-opacity="0" />
      </radialGradient>
      <!-- S1 釉面弧：沿路径方向 .72 → .18 → 0，userSpaceOnUse 保证方向正确 -->
      <linearGradient
        :id="gradientIds.glaze"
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
      <!-- S1 倒影遮罩：地面线以下 14 单位渐隐 -->
      <linearGradient :id="gradientIds.reflFade" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55" />
        <stop offset="0.45" stop-color="#FFFFFF" stop-opacity="0.12" />
        <stop offset="1" stop-color="#FFFFFF" stop-opacity="0" />
      </linearGradient>
      <mask
        :id="gradientIds.reflMask"
        maskUnits="userSpaceOnUse"
        x="0"
        :y="materialGeo.reflection.maskY"
        width="120"
        :height="materialGeo.reflection.maskHeight"
      >
        <rect
          x="0"
          :y="materialGeo.reflection.maskY"
          width="120"
          :height="materialGeo.reflection.maskHeight"
          :fill="`url(#${gradientIds.reflFade})`"
        />
      </mask>
      <clipPath :id="gradientIds.bodyClip">
        <path :d="bodyPath" />
      </clipPath>
      <!-- 全文档唯一 feTurbulence：64×64 噪点贴图，静态烘焙、只栅格化一次 -->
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

    <!-- 接地阴影：三层纯色椭圆，不随身体挤压缩放 -->
    <g class="pet-art__shadow">
      <ellipse
        v-for="shadow in shadows"
        :key="shadow.layer"
        :class="`pet-art__shadow-${shadow.layer}`"
        :cx="shadow.cx"
        :cy="shadow.cy"
        :rx="round(shadow.rx)"
        :ry="shadow.ry"
        :fill="PET_CRAFT.shadow.color"
        :opacity="shadow.opacity"
      />
    </g>

    <!-- S1 地面倒影：镜像 bodyD + mask 渐隐，只随地面线固定，不参与呼吸位移 -->
    <g
      v-if="material.reflection > 0"
      class="pet-art__reflection"
      :mask="`url(#${gradientIds.reflMask})`"
      :opacity="material.reflection"
    >
      <g :transform="materialGeo.reflection.transform">
        <path :d="bodyPath" :fill="`url(#${gradientIds.bodyBase})`" />
      </g>
    </g>

    <g class="pet-art__lift">
      <g
        class="pet-art__pose"
        :style="{ transform: poseCss, transformOrigin: 'var(--pose-origin)' }"
      >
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

        <!-- 尾巴：绒球叠圆；待机摆尾与挤压跟随分两层，互不覆盖 -->
        <g
          v-if="tailPuffs.length > 0"
          class="pet-art__tail"
          :transform="`rotate(${moodLook.tailRotate} ${round(stage.tailX)} ${round(stage.tailY)})`"
        >
          <g class="pet-art__tail-sway" :style="{ transformOrigin: 'var(--tail-origin)' }">
            <g class="pet-art__tail-squash" :style="{ transformOrigin: 'var(--tail-origin)' }">
              <circle
                v-for="puff in tailPuffs"
                :key="`${puff.cx}-${puff.cy}`"
                :cx="round(puff.cx)"
                :cy="round(puff.cy)"
                :r="puff.r"
                :fill="PET_COLORS.ear"
              />
            </g>
          </g>
        </g>

        <!-- 耳朵：豆点耳 → 圆角猫耳；旋转轴固定在耳基座，待机与挤压同样分层 -->
        <g class="pet-art__ears">
          <g :transform="`rotate(${leftEarAngle} ${round(leftEarX)} ${round(stage.earBaseY)})`">
            <g class="pet-art__ear-idle" :style="{ transformOrigin: 'var(--ear-l-origin)' }">
              <g class="pet-art__ear-squash" :style="earSquashStyle('left')">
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
                      petCatEarPath(
                        leftEarX,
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
          </g>
          <g :transform="`rotate(${rightEarAngle} ${round(rightEarX)} ${round(stage.earBaseY)})`">
            <g class="pet-art__ear-idle" :style="{ transformOrigin: 'var(--ear-r-origin)' }">
              <g class="pet-art__ear-squash" :style="earSquashStyle('right')">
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
          </g>
        </g>

        <g class="pet-art__body" :style="{ transformOrigin: 'var(--body-origin)' }">
          <!-- 4/5 外绒 + 中绒：与本体同 N 同相位，必须在身体之前 -->
          <path
            v-if="material.outerFuzz > 0"
            class="pet-art__fuzz-outer"
            :d="materialGeo.outerFuzz"
            :fill="PET_MATERIAL_COLORS.fuzz"
            :opacity="material.outerFuzz"
          />
          <path
            v-if="material.middleFuzz > 0"
            class="pet-art__fuzz-middle"
            :d="materialGeo.middleFuzz"
            :fill="PET_MATERIAL_COLORS.fuzz"
            :opacity="material.middleFuzz"
          />
          <!-- 烘焙毛刺：仅阶段 3–4、仅 ≥88px；确定性路径抖动，不进滤镜 -->
          <path
            v-if="fuzzPath"
            class="pet-art__fuzz"
            :d="fuzzPath"
            :fill="PET_COLORS.bodyBottom"
            :opacity="material.burr"
          />
          <!-- 扇贝边：边缘绒毛的基础层，零运行时成本 -->
          <path
            class="pet-art__scallop"
            :d="scallopPath"
            :fill="PET_COLORS.bodyBottom"
            opacity="0.92"
          />
          <path class="pet-art__blob" :d="bodyPath" :fill="`url(#${gradientIds.bodyBase})`" />
          <path
            class="pet-art__tone"
            :d="bodyPath"
            :fill="`url(#${gradientIds.bodyTone})`"
            :opacity="palette.tone"
          />
          <path
            class="pet-art__grain"
            :d="bodyPath"
            :fill="`url(#${PET_GRAIN_PATTERN_ID})`"
            :opacity="material.grain"
          />
          <g class="pet-art__specks" :clip-path="`url(#${gradientIds.bodyClip})`">
            <circle
              v-for="(speck, index) in grainSpecks"
              :key="index"
              :cx="speck.cx"
              :cy="speck.cy"
              :r="speck.r"
              :fill="speck.fill"
              :opacity="speck.opacity"
            />
          </g>
          <!-- 9–15 材质层：全部裁在 bodyD 内，不得溢出轮廓 -->
          <g class="pet-art__material" :clip-path="`url(#${gradientIds.bodyClip})`">
            <ellipse
              v-if="material.ao > 0"
              class="pet-art__ao"
              :cx="round(materialGeo.ao.cx)"
              :cy="round(materialGeo.ao.cy)"
              :rx="round(materialGeo.ao.rx)"
              :ry="round(materialGeo.ao.ry)"
              :fill="`url(#${gradientIds.ao})`"
              :opacity="material.ao"
            />
            <!-- level 0 回退：S0 内阴影 -->
            <ellipse
              v-else
              class="pet-art__shade"
              :cx="PET_CENTER_X"
              :cy="round(stage.cy + stage.ry * 0.6)"
              :rx="round(stage.rx * 0.82)"
              :ry="round(stage.ry * 0.5)"
              :fill="`url(#${gradientIds.shade})`"
            />
            <ellipse
              v-if="material.sss > 0"
              class="pet-art__sss"
              :cx="round(materialGeo.sss.cx)"
              :cy="round(materialGeo.sss.cy)"
              :rx="round(materialGeo.sss.rx)"
              :ry="round(materialGeo.sss.ry)"
              :fill="`url(#${gradientIds.sss})`"
              :opacity="material.sss"
            />
            <ellipse
              v-if="material.core > 0"
              class="pet-art__core"
              :cx="round(materialGeo.core.cx)"
              :cy="round(materialGeo.core.cy)"
              :rx="round(materialGeo.core.rx)"
              :ry="round(materialGeo.core.ry)"
              :fill="`url(#${gradientIds.core})`"
              :opacity="material.core"
            />
            <!-- 12 顶部面高光（S0）：0.46rx × 0.30ry，绕中心 −18° -->
            <ellipse
              v-if="material.topHighlight > 0"
              class="pet-art__top-hi"
              :cx="round(materialGeo.topHighlight.cx)"
              :cy="round(materialGeo.topHighlight.cy)"
              :rx="round(materialGeo.topHighlight.rx)"
              :ry="round(materialGeo.topHighlight.ry)"
              :fill="`url(#${gradientIds.highlight})`"
              :opacity="material.topHighlight"
              :transform="`rotate(${materialGeo.topHighlight.rotate} ${round(materialGeo.topHighlight.cx)} ${round(materialGeo.topHighlight.cy)})`"
            />
            <!-- 13 顶部柔光带：半透明实心椭圆，上缘被 bodyD 裁成帽檐 -->
            <ellipse
              v-if="material.sheen > 0"
              class="pet-art__sheen"
              :cx="round(materialGeo.sheen.cx)"
              :cy="round(materialGeo.sheen.cy)"
              :rx="round(materialGeo.sheen.rx)"
              :ry="round(materialGeo.sheen.ry)"
              :fill="PET_COLORS.highlight"
              :opacity="material.sheen"
            />
            <!-- 14 釉面弧（线高光）：管「面」，与 S0 边缘光（管「边」）相距 ≥3 单位 -->
            <path
              v-if="material.glaze > 0"
              class="pet-art__glaze"
              :d="materialGeo.glaze.d"
              fill="none"
              :stroke="`url(#${gradientIds.glaze})`"
              :stroke-width="materialGeo.glaze.width"
              stroke-linecap="round"
              :opacity="material.glaze"
            />
            <!-- 15 暖色反光：只画右下次亮面，不闭合 -->
            <path
              v-if="material.warm > 0"
              class="pet-art__warm"
              :d="materialGeo.warm.d"
              fill="none"
              :stroke="PET_MATERIAL_COLORS.warmReflect"
              stroke-width="1.2"
              stroke-linecap="round"
              :opacity="material.warm"
            />
          </g>
          <!-- 边缘光：左上打光，右下衰减到 0 -->
          <path
            class="pet-art__rim"
            :d="bodyPath"
            fill="none"
            :stroke="`url(#${gradientIds.rim})`"
            :stroke-width="PET_CRAFT.fuzz.rim.width"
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
          <!-- 17 点高光：仅 ≥88px，身体之后、脸之前 -->
          <g v-if="material.glints > 0" class="pet-art__glints">
            <path
              v-for="(glint, index) in materialGeo.glints"
              :key="index"
              :d="glint.d"
              :fill="PET_COLORS.highlight"
              :opacity="round(glint.opacity * material.glints)"
            />
          </g>
        </g>

        <g class="pet-art__face" :style="{ transformOrigin: 'var(--face-origin)' }">
          <ellipse
            v-for="cheek in [leftCheek, rightCheek]"
            :key="cheek.cx"
            class="pet-art__cheek"
            :cx="cheek.cx"
            :cy="cheek.cy"
            :rx="cheek.rx"
            :ry="cheek.ry"
            :fill="`url(#${gradientIds.blush})`"
            :opacity="cheek.opacity"
            :style="{ '--cheek-op': cheek.opacity }"
          />

          <PetEye :stage="stage" :mood="props.mood" side="left" />
          <PetEye :stage="stage" :mood="props.mood" side="right" />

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
        </g>

        <!-- 装饰：同时只戴一件，纯外观 -->
        <g v-if="decoArt === 'scarf'" class="pet-art__deco">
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

        <g v-else-if="decoArt === 'straw-hat'" class="pet-art__deco">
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

        <g v-else-if="decoArt === 'star-charm'" class="pet-art__deco">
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

        <!-- 史诗限定：小垫子（门口的小垫子 / 小红花 / 铭牌 / 菜单立牌共用工艺） -->
        <g v-else-if="decoArt === 'mat'" class="pet-art__deco pet-art__deco--mat">
          <ellipse
            :cx="PET_CENTER_X"
            cy="110"
            :rx="round(stage.rx * 1.02)"
            ry="5.4"
            :fill="PET_DECOR_COLORS.mat"
            :stroke="PET_DECOR_COLORS.matEdge"
            stroke-width="1.2"
          />
          <path
            :d="`M ${round(PET_CENTER_X - stage.rx * 0.7)} 110 Q ${PET_CENTER_X} 113 ${round(PET_CENTER_X + stage.rx * 0.7)} 110`"
            :stroke="PET_DECOR_COLORS.matThread"
            stroke-width="1"
            fill="none"
            opacity="0.55"
          />
          <circle
            v-if="props.decoration === 'ach-flower'"
            :cx="PET_CENTER_X"
            cy="108.4"
            r="2.6"
            :fill="PET_DECOR_COLORS.charm"
          />
          <rect
            v-else-if="props.decoration === 'ach-menu-stand'"
            :x="PET_CENTER_X - 5"
            y="104.6"
            width="10"
            height="7"
            rx="1.4"
            :fill="PET_DECOR_COLORS.strawHat"
            :stroke="PET_DECOR_COLORS.matThread"
            stroke-width="0.8"
          />
          <rect
            v-else-if="props.decoration === 'ach-wardrobe-plate'"
            :x="PET_CENTER_X - 6"
            y="106"
            width="12"
            height="5"
            rx="1.6"
            :fill="PET_DECOR_COLORS.apron"
            :stroke="PET_DECOR_COLORS.matThread"
            stroke-width="0.8"
          />
        </g>

        <!-- 史诗限定：围裙（饲养员围裙 / 导演椅共用工艺） -->
        <g v-else-if="decoArt === 'apron'" class="pet-art__deco pet-art__deco--apron">
          <path
            :d="`M ${round(PET_CENTER_X - stage.rx * 0.58)} ${anchors.scarfY + 2} L ${round(PET_CENTER_X - stage.rx * 0.3)} ${anchors.scarfY + 8} L ${round(PET_CENTER_X + stage.rx * 0.3)} ${anchors.scarfY + 8} L ${round(PET_CENTER_X + stage.rx * 0.58)} ${anchors.scarfY + 2} L ${round(PET_CENTER_X + stage.rx * 0.5)} ${stage.cy + stage.ry * 0.82} Q ${PET_CENTER_X} ${stage.cy + stage.ry * 0.98} ${round(PET_CENTER_X - stage.rx * 0.5)} ${stage.cy + stage.ry * 0.82} Z`"
            :fill="PET_DECOR_COLORS.apron"
            :stroke="PET_DECOR_COLORS.apronStrap"
            stroke-width="1"
            opacity="0.95"
          />
          <rect
            :x="round(PET_CENTER_X - stage.rx * 0.26)"
            :y="round(stage.cy + stage.ry * 0.42)"
            :width="round(stage.rx * 0.52)"
            :height="round(stage.ry * 0.26)"
            rx="2.4"
            :fill="PET_DECOR_COLORS.apronPocket"
            :stroke="PET_DECOR_COLORS.apronStrap"
            stroke-width="0.8"
          />
        </g>

        <!-- 传说限定：羁绊之环 + 专属入场动作 -->
        <g
          v-else-if="decoArt === 'ring'"
          class="pet-art__deco pet-art__deco--ring"
          :style="{ transformOrigin: `${PET_CENTER_X}px ${round(stage.cy)}px` }"
        >
          <ellipse
            :cx="PET_CENTER_X"
            :cy="round(stage.cy)"
            :rx="round(stage.rx + 11)"
            :ry="round(stage.ry + 9)"
            fill="none"
            :stroke="PET_DECOR_COLORS.ring"
            stroke-width="2.2"
            opacity="0.9"
          />
          <ellipse
            :cx="PET_CENTER_X"
            :cy="round(stage.cy)"
            :rx="round(stage.rx + 15)"
            :ry="round(stage.ry + 12.5)"
            fill="none"
            :stroke="PET_DECOR_COLORS.ringInner"
            stroke-width="1"
            stroke-dasharray="3 6"
            opacity="0.45"
          />
          <path
            :d="petStarPath(PET_CENTER_X - stage.rx - 10, stage.cy - stage.ry * 0.5, 2.8)"
            :fill="PET_DECOR_COLORS.ring"
          />
          <path
            :d="petStarPath(PET_CENTER_X + stage.rx + 10, stage.cy + stage.ry * 0.42, 2.2)"
            :fill="PET_DECOR_COLORS.ring"
          />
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

/* T0：动画层 filter 恒为 none，材质全在静态层 */
.pet-art__lift,
.pet-art__pose,
.pet-art__body,
.pet-art__face,
.pet-art__tail,
.pet-art__ear-idle,
.pet-art__ear-squash {
  filter: none;
  transform-box: view-box;
}

.pet-art__pose {
  transition: transform var(--mood-fade) cubic-bezier(0.22, 0.61, 0.36, 1);
}

/* 心情色调层淡入：第二层只改 opacity，不碰颜色通道 */
.pet-art__tone {
  transition: opacity var(--mood-fade) ease;
}

.pet-art__grain {
  mix-blend-mode: soft-light;
  pointer-events: none;
}

.pet-art__shadow,
.pet-art__fuzz,
.pet-art__reflection,
.pet-art__fuzz-outer,
.pet-art__fuzz-middle,
.pet-art__material,
.pet-art__glints {
  pointer-events: none;
}

.pet-art__shadow {
  transform-box: view-box;
  transform-origin: var(--body-origin);
}

/* 常驻循环：尾摆 2600 / 耳待机 5200（互不同频，耳延迟 120ms） */
.pet-art__tail-sway {
  animation: pet-tail-sway var(--tail-period) ease-in-out infinite;
}

.pet-art__ear-idle {
  animation: pet-ear-idle var(--ear-period) ease-in-out var(--ear-delay) infinite;
}

/* 一次性：喂养咀嚼 = 分层 squash，延迟 0/50/60/70/90/140 按主时钟比例 */
.pet-art--chew .pet-art__body {
  animation: pet-squash-body var(--sq-dur) cubic-bezier(0.22, 0.61, 0.36, 1) 1;
}

.pet-art--chew .pet-art__face {
  animation: pet-squash-face calc(var(--sq-dur) * 0.6) cubic-bezier(0.22, 0.61, 0.36, 1)
    calc(var(--sq-dur) * 0.1) 1;
}

.pet-art--chew .pet-art__cheek {
  animation: pet-squash-cheek calc(var(--sq-dur) * 0.5) cubic-bezier(0.22, 0.61, 0.36, 1)
    calc(var(--sq-dur) * 0.117) 1;
}

.pet-art--chew .pet-art__ear-squash {
  animation: pet-squash-ear calc(var(--sq-dur) * 0.7) cubic-bezier(0.22, 0.61, 0.36, 1)
    calc(var(--sq-dur) * 0.15) 1;
}

.pet-art--chew .pet-art__tail-squash {
  animation: pet-squash-tail calc(var(--sq-dur) * 0.867) cubic-bezier(0.22, 0.61, 0.36, 1)
    calc(var(--sq-dur) * 0.233) 1;
}

.pet-art--chew .pet-art__shadow {
  animation: pet-squash-shadow var(--sq-dur) linear 1;
}

/* 一次性：满足上浮，与咀嚼共用主体层 */
.pet-art--satisfied .pet-art__lift {
  animation: pet-lift var(--lift-dur) cubic-bezier(0.22, 0.61, 0.36, 1) 1;
}

@keyframes pet-tail-sway {
  0%,
  100% {
    transform: rotate(calc(var(--tail-deg) * -1));
  }
  50% {
    transform: rotate(var(--tail-deg));
  }
}

@keyframes pet-ear-idle {
  0%,
  100% {
    transform: rotate(calc(var(--ear-idle-deg) * -1));
  }
  50% {
    transform: rotate(var(--ear-idle-deg));
  }
}

@keyframes pet-squash-body {
  0%,
  100% {
    transform: scale(1, 1);
  }
  15% {
    transform: scale(var(--sq-body-x), var(--sq-body-y));
  }
  30% {
    transform: scale(0.978, 1.028);
  }
  45% {
    transform: scale(1.012, 0.988);
  }
  60% {
    transform: scale(0.996, 1.004);
  }
  80% {
    transform: scale(1.001, 0.999);
  }
}

@keyframes pet-squash-face {
  0%,
  100% {
    transform: scale(1, 1);
  }
  18% {
    transform: scale(var(--sq-face-x), var(--sq-face-y));
  }
  45% {
    transform: scale(0.996, 1.004);
  }
  75% {
    transform: scale(1.001, 0.999);
  }
}

@keyframes pet-squash-cheek {
  0%,
  100% {
    transform: scale(1);
    opacity: var(--cheek-op);
  }
  30% {
    transform: scale(var(--sq-cheek-scale));
    opacity: calc(var(--cheek-op) + var(--sq-cheek-op));
  }
}

@keyframes pet-squash-ear {
  0%,
  100% {
    transform: rotate(0deg) scaleY(1);
  }
  25% {
    transform: rotate(var(--sq-ear-deg)) scaleY(var(--sq-ear-y));
  }
  60% {
    transform: rotate(0deg) scaleY(1.01);
  }
}

@keyframes pet-squash-tail {
  0%,
  100% {
    transform: rotate(0deg);
  }
  30% {
    transform: rotate(var(--sq-tail-deg));
  }
  65% {
    transform: rotate(calc(var(--sq-tail-deg) * -0.2));
  }
}

@keyframes pet-squash-shadow {
  0%,
  100% {
    transform: scaleX(1);
    opacity: 1;
  }
  40% {
    transform: scaleX(var(--sq-shadow-rx));
    opacity: var(--sq-shadow-op);
  }
}

@keyframes pet-lift {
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

.pet-art__ear-squash {
  transform-box: view-box;
  transform-origin: var(--ear-l-origin);
}

.pet-art__cheek {
  transform-box: fill-box;
  transform-origin: center;
}

.pet-art__lift {
  transform-origin: var(--pose-origin);
}

/* 传说专属入场：光环一次性展开 1200ms，只动 transform / opacity */
.pet-art__deco--ring {
  transform-box: view-box;
}

.pet-art--entrance .pet-art__deco--ring {
  animation: pet-ring-entrance 1200ms cubic-bezier(0.22, 0.61, 0.36, 1) 1;
}

@keyframes pet-ring-entrance {
  0% {
    opacity: 0;
    transform: scale(0.72) rotate(-16deg);
  }
  55% {
    opacity: 1;
    transform: scale(1.06) rotate(4deg);
  }
  100% {
    opacity: 1;
    transform: scale(1) rotate(0deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .pet-art__pose,
  .pet-art__tone {
    transition: none;
  }

  .pet-art__tail-sway,
  .pet-art__ear-idle,
  .pet-art--chew .pet-art__body,
  .pet-art--chew .pet-art__face,
  .pet-art--chew .pet-art__cheek,
  .pet-art--chew .pet-art__ear-squash,
  .pet-art--chew .pet-art__tail-squash,
  .pet-art--chew .pet-art__shadow,
  .pet-art--satisfied .pet-art__lift,
  .pet-art--entrance .pet-art__deco--ring {
    animation: none;
  }
}
</style>
