import { nextTick, onBeforeUnmount, onMounted, ref, type VNodeRef } from 'vue'

import { PET_CRAFT_LARGE_PX } from '@/ui/theme/petLook'

/**
 * 角色绘制的尺寸测量：与 PetStageArt 同一口径。
 * 60/88/140 三档按头像盒子判定（SVG 只占盒子 92%，直接量 svg 会把 md 档误判成 60px）。
 * 用函数式 ref 绑定，避免在模板里写字符串 ref 导致 vue-tsc 认为变量未使用。
 */
export function usePetArtSize() {
  const root = ref<SVGSVGElement | null>(null)
  /** 浏览器首帧按 60px 处理，量到尺寸后再升级，避免 60px 档闪一帧毛刺 */
  const widthPx = ref<number>(typeof window === 'undefined' ? PET_CRAFT_LARGE_PX : 0)
  let observer: ResizeObserver | null = null

  function measureSize(): number {
    const element = root.value
    if (!element) return widthPx.value
    const avatar = element.closest('.pet-avatar')
    const box = avatar?.getBoundingClientRect().width ?? element.getBoundingClientRect().width
    return box || widthPx.value
  }

  const setRoot: VNodeRef = (element) => {
    root.value = (element as SVGSVGElement | null) ?? null
    observer?.disconnect()
    if (!root.value) return
    void nextTick(() => {
      widthPx.value = measureSize()
      if (typeof ResizeObserver !== 'undefined' && root.value) {
        observer = new ResizeObserver(() => {
          widthPx.value = measureSize()
        })
        observer.observe(root.value)
      }
    })
  }

  onMounted(() => {
    widthPx.value = measureSize()
  })

  onBeforeUnmount(() => observer?.disconnect())

  return { setRoot, widthPx }
}
