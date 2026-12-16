import { ref } from 'vue'

export type FeedbackType = 'success' | 'error' | 'info'

export interface FeedbackMessage {
  id: number
  text: string
  type: FeedbackType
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

  function show(text: string, type: FeedbackType = 'success') {
    if (timer !== undefined) window.clearTimeout(timer)
    seed += 1
    message.value = { id: seed, text, type }
    timer = window.setTimeout(() => {
      message.value = null
      timer = undefined
    }, 2400)
  }

  return { message, show, hide }
}
