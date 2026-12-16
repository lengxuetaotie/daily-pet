/** 生成唯一 id；原生外壳内 WebView 均支持 randomUUID，旧环境降级为时间戳 + 随机串 */
export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}
