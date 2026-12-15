/**
 * 375 设计稿基准的 px → vw 适配插件。
 *
 * 与常见插件的差别：输出 `min(设计值px, 对应vw)`。
 * - 手机窄于 375（如 320）时按比例缩小，避免横向溢出；
 * - 375 及以上（含桌面预览、平板）保持设计值，避免桌面端被 vw 放大；
 * - 1px 与 0 保留原值，保证边框清晰；
 * - 不处理 node_modules（Vant 自身样式保持原样）。
 */
const DESIGN_WIDTH = 375
const PX_PATTERN = /(-?\d*\.?\d+)px\b/g

interface DeclarationNode {
  value: string
  source?: { input?: { file?: string } }
}

function formatVw(px: number): string {
  const value = Number(((Math.abs(px) / DESIGN_WIDTH) * 100).toFixed(5))
  return `${value}vw`
}

export default function pxToViewport() {
  return {
    postcssPlugin: 'px-to-viewport-min',
    Declaration(decl: DeclarationNode) {
      if (!decl.value.includes('px')) return
      // 已经转换过的值不再二次包装，避免重复处理导致无限嵌套
      if (decl.value.includes('min(') || decl.value.includes('max(')) return
      const file = decl.source?.input?.file ?? ''
      if (file.includes('node_modules')) return

      decl.value = decl.value.replace(PX_PATTERN, (match, raw: string) => {
        const value = Number(raw)
        if (!Number.isFinite(value) || Math.abs(value) <= 1) return match

        // 负值用 max(-px, -vw) 取绝对值更小的一侧，避免出现非法的 -min()
        if (value < 0) return `max(-${Math.abs(value)}px, -${formatVw(value)})`
        return `min(${value}px, ${formatVw(value)})`
      })
    },
  }
}
