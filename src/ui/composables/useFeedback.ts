import { ref } from 'vue'

export type FeedbackType = 'success' | 'error' | 'info'

export interface FeedbackAction {
  label: string
  handler: () => void
}

export interface FeedbackMessage {
  id: number
  text: string
  type: FeedbackType
  /** 可撤销 toast：换宠后 3 秒内可一键换回 */
  action?: FeedbackAction
}

const message = ref<FeedbackMessage | null>(null)
let timer: number | undefined
let seed = 0

/** 全局轻提示：打卡成功、导入导出结果等复用 */
export function useFeedback() {
  function hide() {
    if (timer !== undefined) window.clearTimeout(timer)
    timer = undefined
    message.value = null
  }

  function show(
    text: string,
    type: FeedbackType = 'success',
    options: { action?: FeedbackAction; duration?: number } = {},
  ) {
    if (timer !== undefined) window.clearTimeout(timer)
    seed += 1
    message.value = { id: seed, text, type, action: options.action }
    // 带撤销按钮时多留 1.6 秒，给手指反应时间；无动作沿用 2400ms
    const duration = options.duration ?? (options.action ? 4000 : 2400)
    timer = window.setTimeout(() => {
      message.value = null
      timer = undefined
    }, duration)
  }

  return { message, show, hide }
}
