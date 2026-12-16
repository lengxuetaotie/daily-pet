import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle } from '@capacitor/haptics'

export type HapticCapability = 'native' | 'web' | 'unsupported'
export type HapticStrength = 'light' | 'medium'

/**
 * 触感能力探测：原生走 Capacitor Haptics，浏览器有 vibrate 就用，桌面静默。
 * 不向业务层暴露插件类型，避免 Web / 桌面导入即报错。
 */
export function getHapticCapability(): HapticCapability {
  try {
    if (Capacitor.isNativePlatform()) return 'native'
  } catch {
    // 插件环境异常时继续按 Web 处理
  }
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') return 'web'
  return 'unsupported'
}

/**
 * 触发一次轻 / 中震动；任何环境不支持都返回 false，不抛错、不阻塞交互。
 * 调用方不需要 await，动效与数据更新互不依赖。
 */
export async function haptic(strength: HapticStrength): Promise<boolean> {
  try {
    if (Capacitor.isNativePlatform()) {
      await Haptics.impact({
        style: strength === 'light' ? ImpactStyle.Light : ImpactStyle.Medium,
      })
      return true
    }
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(strength === 'light' ? 10 : 20)
      return true
    }
  } catch {
    // 桌面浏览器 / 系统限制 / 插件不可用：优雅降级
  }
  return false
}
