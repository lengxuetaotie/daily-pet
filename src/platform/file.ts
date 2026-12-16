import { Capacitor } from '@capacitor/core'

/**
 * 文件能力适配层。
 * - Web：浏览器下载 / 文件选择。
 * - 原生（Android）：备份文件写进缓存后调系统分享面板，由用户存到网盘 / 发给自己；
 *   导入仍用系统文件选择器，两条路径共用同一份 JSON 与校验逻辑。
 */

export type SaveFileResult = 'saved' | 'cancelled' | 'failed'

/** 导出备份文件；原生走系统分享，Web 走浏览器下载 */
export async function saveTextFile(filename: string, content: string): Promise<SaveFileResult> {
  if (Capacitor.isNativePlatform()) return saveNative(filename, content)

  try {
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
    return 'saved'
  } catch {
    return 'failed'
  }
}

async function saveNative(filename: string, content: string): Promise<SaveFileResult> {
  try {
    const { Directory, Encoding, Filesystem } = await import('@capacitor/filesystem')
    const { Share } = await import('@capacitor/share')

    const written = await Filesystem.writeFile({
      path: filename,
      data: content,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    })

    try {
      await Share.share({
        title: '日日喂 · 数据备份',
        dialogTitle: '保存或发送备份文件',
        files: [written.uri],
      })
      return 'saved'
    } catch (cause) {
      // 用户在分享面板点了取消不算失败，文件仍留在应用缓存里
      const message = cause instanceof Error ? cause.message : String(cause)
      return /cancel/i.test(message) ? 'cancelled' : 'failed'
    }
  } catch {
    return 'failed'
  }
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
