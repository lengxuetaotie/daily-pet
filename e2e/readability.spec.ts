import { expect, test, type Page } from '@playwright/test'

import { checkinHabit, completeOnboarding } from './helpers'

interface ContrastIssue {
  text: string
  selector: string
  ratio: number
  required: number
  color: string
  background: string
  fontSize: number
  fontWeight: number
}

/**
 * 可读性复核：遍历可见文字，按 WCAG 计算前景/背景对比度。
 * - 正文（<24px，或 <18.66px 粗体）≥ 4.5:1
 * - 大字号 ≥ 3:1
 * 渐变/图片背景与填充按钮（品牌色不可改）跳过，其余中性底全部纳入。
 */
async function collectContrastIssues(page: Page): Promise<ContrastIssue[]> {
  return page.evaluate(() => {
    interface Rgba {
      r: number
      g: number
      b: number
      a: number
    }

    function parseColor(value: string): Rgba | null {
      const match = value.match(/rgba?\(([^)]+)\)/)
      if (!match) return null
      const parts = match[1].split(',').map((part) => Number.parseFloat(part.trim()))
      const [r, g, b, alpha] = parts
      if (r === undefined || g === undefined || b === undefined) return null
      return { r, g, b, a: Number.isFinite(alpha) ? (alpha as number) : 1 }
    }

    function channel(value: number): number {
      const c = value / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    }

    function luminance(color: Rgba): number {
      return 0.2126 * channel(color.r) + 0.7152 * channel(color.g) + 0.0722 * channel(color.b)
    }

    function ratio(fg: Rgba, bg: Rgba): number {
      const a = luminance(fg)
      const b = luminance(bg)
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
    }

    function blend(fg: Rgba, bg: Rgba): Rgba {
      return {
        r: fg.r * fg.a + bg.r * (1 - fg.a),
        g: fg.g * fg.a + bg.g * (1 - fg.a),
        b: fg.b * fg.a + bg.b * (1 - fg.a),
        a: 1,
      }
    }

    function solidBackground(element: Element): Rgba | null {
      const layers: Rgba[] = []
      let node: Element | null = element
      while (node) {
        const style = window.getComputedStyle(node)
        // 渐变 / 图片背景不做自动判定，避免误报
        if (style.backgroundImage !== 'none') return null
        const color = parseColor(style.backgroundColor)
        if (color && color.a > 0) {
          layers.push(color)
          if (color.a >= 0.99) break
        }
        node = node.parentElement
      }

      const bodyColor = parseColor(window.getComputedStyle(document.body).backgroundColor)
      if (bodyColor && bodyColor.a >= 0.99) layers.push(bodyColor)

      let result: Rgba = { r: 255, g: 255, b: 255, a: 1 }
      // 从最底层往上叠加半透明背景（如深色 toast）
      for (let index = layers.length - 1; index >= 0; index -= 1) {
        const layer = layers[index]
        if (layer) result = blend(layer, result)
      }
      return result
    }

    const issues: ContrastIssue[] = []
    const seen = new Set<Element>()
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)

    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const raw = node.textContent?.trim()
      if (!raw) continue
      const element = node.parentElement
      if (!element || seen.has(element)) continue
      seen.add(element)

      if (element.closest('[aria-hidden="true"], [disabled], .van-button--disabled, .van-toast')) {
        continue
      }
      const style = window.getComputedStyle(element)
      if (style.display === 'none' || style.visibility === 'hidden') continue
      if (Number.parseFloat(style.opacity) === 0) continue

      const rect = element.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) continue

      // 填充按钮的文字受品牌色约束，不在本轮替换范围
      const button = element.closest('.van-button')
      if (button) {
        const buttonBg = parseColor(window.getComputedStyle(button).backgroundColor)
        if (buttonBg && buttonBg.a > 0.5 && buttonBg.r + buttonBg.g + buttonBg.b < 720) continue
      }

      const fg = parseColor(style.color)
      const bg = solidBackground(element)
      if (!fg || !bg) continue

      const foreground = blend(fg, bg)
      const size = Number.parseFloat(style.fontSize)
      const weight = Number.parseInt(style.fontWeight, 10) || 400
      const large = size >= 24 || (size >= 18.66 && weight >= 700)
      const required = large ? 3 : 4.5
      const actual = ratio(foreground, bg)

      if (actual + 0.01 < required) {
        issues.push({
          text: raw.slice(0, 24),
          selector: `${element.tagName.toLowerCase()}.${String(element.className).split(' ')[0] ?? ''}`,
          ratio: Number(actual.toFixed(2)),
          required,
          color: style.color,
          background: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`,
          fontSize: size,
          fontWeight: weight,
        })
      }
    }

    return issues
  })
}

async function expectReadable(page: Page, label: string): Promise<void> {
  const issues = await collectContrastIssues(page)
  expect(
    issues,
    `${label} 存在对比度不足：\n${issues
      .map((issue) => `- ${issue.selector}「${issue.text}」${issue.ratio}:1 < ${issue.required}:1`)
      .join('\n')}`,
  ).toEqual([])
}

const WIDTHS = [320, 375, 430]

test.describe('小字可读性复核', () => {
  test('首次引导在 320 / 375 / 430 三档宽度下无对比度问题', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/#\/onboarding/)

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 })
      await expectReadable(page, `引导页 @${width}px`)
    }
  })

  test('核心页面在三档宽度下无对比度问题', async ({ page }) => {
    await completeOnboarding(page, { exit: 'home', template: '早睡' })
    await checkinHabit(page, '早睡')

    const routes: { path: string; label: string }[] = [
      { path: '/#/home', label: '今日' },
      { path: '/#/stats', label: '数据' },
      { path: '/#/settings', label: '我的' },
      { path: '/#/pet', label: '养成' },
      { path: '/#/shop', label: '商城' },
      { path: '/#/codex', label: '图鉴' },
    ]

    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 })
      for (const route of routes) {
        await page.goto(route.path)
        await expect(page.locator('.page, .shop-page, .codex-page').first()).toBeVisible()
        await page.waitForTimeout(120)
        await expectReadable(page, `${route.label} @${width}px`)
      }
    }
  })
})
