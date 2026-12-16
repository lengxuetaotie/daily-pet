<script setup lang="ts">
import { computed } from 'vue'

import { PET_CENTER_X } from '@/ui/theme/petLook'
import { petStarPath } from '@/ui/theme/petMaterial'
import type { DecorAnchors } from '@/ui/theme/petRoleLook'
import { PET_DECOR_COLORS } from '@/ui/theme/tokens'

/**
 * 角色共用装饰绘制：只吃锚点，不关心是哪个角色。
 * 三种常驻装饰 + 四种成就 / 传说装饰都走同一套锚点夹取结果（帽檐不压眼、帽顶不出画布、挂饰不落地）。
 */
const props = defineProps<{
  art: string
  decorationId: string | null
  anchors: DecorAnchors
  rx: number
  ry: number
  cy: number
}>()

const hatTop = computed(() => props.anchors.hatY - props.anchors.hatCrown)
const charmX = computed(() => props.anchors.charmX || PET_CENTER_X)

function round(value: number): number {
  return Math.round(value * 100) / 100
}
</script>

<template>
  <g v-if="art === 'scarf'" class="pet-deco">
    <path
      :d="`M ${round(PET_CENTER_X - anchors.scarfHalfWidth)} ${anchors.scarfY} Q ${PET_CENTER_X} ${round(anchors.scarfY + 8)} ${round(PET_CENTER_X + anchors.scarfHalfWidth)} ${anchors.scarfY}`"
      :stroke="PET_DECOR_COLORS.scarf"
      stroke-width="7"
      stroke-linecap="round"
      fill="none"
    />
    <circle
      :cx="round(PET_CENTER_X + anchors.scarfHalfWidth - 2)"
      :cy="round(anchors.scarfY + 4)"
      r="4"
      :fill="PET_DECOR_COLORS.scarfKnot"
    />
    <path
      :d="`M ${round(PET_CENTER_X + anchors.scarfHalfWidth - 2)} ${round(anchors.scarfY + 6)} l 6 12 l -9 -3 z`"
      :fill="PET_DECOR_COLORS.scarf"
    />
  </g>

  <g v-else-if="art === 'straw-hat'" class="pet-deco">
    <ellipse
      :cx="PET_CENTER_X"
      :cy="anchors.hatY"
      :rx="round(anchors.hatBrim + 4)"
      :ry="anchors.brimRy"
      :fill="PET_DECOR_COLORS.strawHatBrim"
    />
    <path
      :d="`M ${round(PET_CENTER_X - anchors.hatBrim)} ${anchors.hatY} Q ${PET_CENTER_X} ${round(hatTop)} ${round(PET_CENTER_X + anchors.hatBrim)} ${anchors.hatY} Z`"
      :fill="PET_DECOR_COLORS.strawHat"
    />
    <path
      :d="`M ${round(PET_CENTER_X - anchors.hatBrim + 2)} ${round(anchors.hatY - 3)} Q ${PET_CENTER_X} ${round(anchors.hatY + 2)} ${round(PET_CENTER_X + anchors.hatBrim - 2)} ${round(anchors.hatY - 3)}`"
      :stroke="PET_DECOR_COLORS.strawHatBand"
      stroke-width="3"
      fill="none"
    />
  </g>

  <g v-else-if="art === 'star-charm'" class="pet-deco">
    <path
      :d="`M ${charmX} ${round(anchors.scarfY + 4)} L ${charmX} ${round(anchors.charmY - 4)}`"
      :stroke="PET_DECOR_COLORS.charmLine"
      stroke-width="1.6"
    />
    <path
      :d="`M ${charmX} ${round(anchors.charmY - 5)} l 2.2 4.6 5 .7 -3.6 3.5 .9 5 -4.5 -2.4 -4.5 2.4 .9 -5 -3.6 -3.5 5 -.7z`"
      :fill="PET_DECOR_COLORS.charm"
    />
  </g>

  <g v-else-if="art === 'mat'" class="pet-deco pet-deco--mat">
    <ellipse
      :cx="PET_CENTER_X"
      cy="110"
      :rx="round(rx * 1.02)"
      ry="5.4"
      :fill="PET_DECOR_COLORS.mat"
      :stroke="PET_DECOR_COLORS.matEdge"
      stroke-width="1.2"
    />
    <path
      :d="`M ${round(PET_CENTER_X - rx * 0.7)} 110 Q ${PET_CENTER_X} 113 ${round(PET_CENTER_X + rx * 0.7)} 110`"
      :stroke="PET_DECOR_COLORS.matThread"
      stroke-width="1"
      fill="none"
      opacity="0.55"
    />
    <circle
      v-if="decorationId === 'ach-flower'"
      :cx="PET_CENTER_X"
      cy="108.4"
      r="2.6"
      :fill="PET_DECOR_COLORS.charm"
    />
    <rect
      v-else-if="decorationId === 'ach-menu-stand'"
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
      v-else-if="decorationId === 'ach-wardrobe-plate'"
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

  <g v-else-if="art === 'apron'" class="pet-deco pet-deco--apron">
    <path
      :d="`M ${round(PET_CENTER_X - rx * 0.58)} ${round(anchors.scarfY + 2)} L ${round(PET_CENTER_X - rx * 0.3)} ${round(anchors.scarfY + 8)} L ${round(PET_CENTER_X + rx * 0.3)} ${round(anchors.scarfY + 8)} L ${round(PET_CENTER_X + rx * 0.58)} ${round(anchors.scarfY + 2)} L ${round(PET_CENTER_X + rx * 0.5)} ${round(cy + ry * 0.82)} Q ${PET_CENTER_X} ${round(cy + ry * 0.98)} ${round(PET_CENTER_X - rx * 0.5)} ${round(cy + ry * 0.82)} Z`"
      :fill="PET_DECOR_COLORS.apron"
      :stroke="PET_DECOR_COLORS.apronStrap"
      stroke-width="1"
      opacity="0.95"
    />
    <rect
      :x="round(PET_CENTER_X - rx * 0.26)"
      :y="round(cy + ry * 0.42)"
      :width="round(rx * 0.52)"
      :height="round(ry * 0.26)"
      rx="2.4"
      :fill="PET_DECOR_COLORS.apronPocket"
      :stroke="PET_DECOR_COLORS.apronStrap"
      stroke-width="0.8"
    />
  </g>

  <g
    v-else-if="art === 'ring'"
    class="pet-deco pet-deco--ring"
    :style="{ transformOrigin: `${PET_CENTER_X}px ${round(cy)}px` }"
  >
    <ellipse
      :cx="PET_CENTER_X"
      :cy="round(cy)"
      :rx="round(rx + 11)"
      :ry="round(ry + 9)"
      fill="none"
      :stroke="PET_DECOR_COLORS.ring"
      stroke-width="2.2"
      opacity="0.9"
    />
    <ellipse
      :cx="PET_CENTER_X"
      :cy="round(cy)"
      :rx="round(rx + 15)"
      :ry="round(ry + 12.5)"
      fill="none"
      :stroke="PET_DECOR_COLORS.ringInner"
      stroke-width="1"
      stroke-dasharray="3 6"
      opacity="0.45"
    />
    <path :d="petStarPath(PET_CENTER_X - rx - 10, cy - ry * 0.5, 2.8)" :fill="PET_DECOR_COLORS.ring" />
    <path
      :d="petStarPath(PET_CENTER_X + rx + 10, cy + ry * 0.42, 2.2)"
      :fill="PET_DECOR_COLORS.ring"
    />
  </g>
</template>

<style scoped>
.pet-deco--ring {
  transform-box: view-box;
}
</style>
