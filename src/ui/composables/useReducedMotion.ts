import { onBeforeUnmount, readonly, ref } from 'vue'

/**
 * 尊重系统「减少动态效果」：变化时实时生效。
 * 非浏览器环境（单测 / SSR）安全返回 false，不访问 window。
 */
export function useReducedMotion() {
  const reduced = ref(false)

  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    reduced.value = query.matches

    const onChange = (event: MediaQueryListEvent) => {
      reduced.value = event.matches
    }
    query.addEventListener?.('change', onChange)
    onBeforeUnmount(() => query.removeEventListener?.('change', onChange))
  }

  return readonly(reduced)
}
