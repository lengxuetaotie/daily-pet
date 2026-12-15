/**
 * 文件能力（Web 实现）。
 * M1 用浏览器下载 / 文件选择；接入 Capacitor 后在此替换为 Filesystem + Share，业务层不改。
 */

/** 触发浏览器下载，失败时由调用方提示用户复制 JSON */
export function saveTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')

  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  document.body.append(anchor)
  anchor.click()
  anchor.remove()

  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** 选择本地 JSON 文件并读取文本；用户取消时返回 null */
export function pickTextFile(accept = '.json,application/json'): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept

    const finish = (value: string | null) => {
      input.remove()
      resolve(value)
    }

    input.addEventListener('change', () => {
      const file = input.files?.[0]
      if (!file) {
        finish(null)
        return
      }
      file.text().then(finish, () => finish(null))
    })
    input.addEventListener('cancel', () => finish(null))

    input.click()
  })
}
