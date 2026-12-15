import { onBeforeUnmount, onMounted, ref } from 'vue'

import { now } from '@/platform'

export function formatTodayLabel(date = now()): string {
  return new Intl.DateTimeFormat('zh-CN', {
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  }).format(date)
}

/** 今日日期文案，每分钟与回前台时刷新，避免跨天显示旧日期 */
export function useTodayLabel() {
  const label = ref(formatTodayLabel())

  function refresh() {
    label.value = formatTodayLabel()
  }

  function onVisibilityChange() {
    refresh()
  }

  let timer: number | undefined

  onMounted(() => {
    timer = window.setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', onVisibilityChange)
  })

  onBeforeUnmount(() => {
    if (timer !== undefined) window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibilityChange)
  })

  return { label, refresh }
}

/** 跨天监听：回到前台或定时检查今日口径是否变化 */
export function useDayWatcher(onDayChange: () => void) {
  function check() {
    onDayChange()
  }

  function onVisibilityChange() {
    if (document.visibilityState === 'visible') check()
  }

  let timer: number | undefined

  onMounted(() => {
    timer = window.setInterval(check, 60_000)
    document.addEventListener('visibilitychange', onVisibilityChange)
  })

  onBeforeUnmount(() => {
    if (timer !== undefined) window.clearInterval(timer)
    document.removeEventListener('visibilitychange', onVisibilityChange)
  })
}
