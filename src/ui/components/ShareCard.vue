<script setup lang="ts">
import { ref, watch } from 'vue'

import type { ShareCardData } from '@/domain/shareCard'
import type { PetRoleId } from '@/domain/types'
import { renderShareCard } from '@/ui/share/renderShareCard'

/**
 * 分享图预览：只接受 ShareCardData 白名单 DTO。
 * 组件内部用同一份 Canvas 渲染器生成 PNG，保证预览与导出完全一致。
 * role 只决定形象，不进入 DTO —— 分享图字段集合保持不变。
 */
const props = withDefaults(defineProps<{ data: ShareCardData; role?: PetRoleId }>(), {
  role: 'mochi',
})

const src = ref('')

watch(
  () => [props.data, props.role] as const,
  ([data, role]) => {
    try {
      src.value = renderShareCard(data, role).toDataURL('image/png')
    } catch {
      src.value = ''
    }
  },
  { immediate: true, deep: true },
)
</script>

<template>
  <img v-if="src" class="share-card" :src="src" alt="每月回顾分享图" />
  <div v-else class="share-card share-card--empty">分享图生成失败</div>
</template>

<style scoped>
.share-card {
  display: block;
  width: 100%;
  border-radius: 18px;
  background: #f7f8fa;
}

.share-card--empty {
  display: flex;
  min-height: 240px;
  align-items: center;
  justify-content: center;
  color: #696B6F;
  font-size: 13px;
}
</style>
