import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'

import PetStageArt from '@/ui/components/PetStageArt.vue'
import type { Mood } from '@/domain/types'

async function render(mood: Mood, stageIndex: number, decoration: string | null = null) {
  return renderToString(
    createSSRApp({ render: () => h(PetStageArt, { mood, stageIndex, decoration }) }),
  )
}

describe('PetStageArt 渲染', () => {
  it('四个阶段渲染出不同剪影', async () => {
    const htmls = await Promise.all([0, 1, 2, 3].map((stageIndex) => render('normal', stageIndex)))

    expect(new Set(htmls).size).toBe(4)
    expect(htmls[0]).toContain('viewBox="0 0 120 120"')
    // 阶段 1 无尾巴，阶段 2 起出现绒球尾
    expect(htmls[0]).not.toContain('pet-art__tail')
    expect(htmls[1]).toContain('pet-art__tail')
    // 阶段 4 才有星屑光晕
    expect(htmls[2]).not.toContain('pet-art__aura')
    expect(htmls[3]).toContain('pet-art__aura')
    // 豆点耳用椭圆，猫耳用路径
    expect(htmls[1]).toContain('<ellipse')
    expect(htmls[2]).toContain('<path')
  })

  it('四种心情渲染出不同表情，且没有泪滴等惩罚符号', async () => {
    const moods: Mood[] = ['happy', 'normal', 'down', 'sad']
    const htmls = await Promise.all(moods.map((mood) => render(mood, 2)))

    expect(new Set(htmls).size).toBe(4)
    for (const html of htmls) {
      expect(html.toLowerCase()).not.toContain('7cc7f7')
      expect(html).not.toContain('grayscale')
    }
    // sad 上弯闭眼 + 0.38 饱和；down 半闭眼有高光
    expect(htmls[3]).toContain('saturate(0.38)')
    expect(htmls[2]).toContain('saturate(0.62)')
  })

  it('多实例渐变 id 按实例去重，不互相覆盖', async () => {
    const html = await renderToString(
      createSSRApp({
        render: () =>
          h('div', [
            h(PetStageArt, { mood: 'happy', stageIndex: 0 }),
            h(PetStageArt, { mood: 'sad', stageIndex: 3 }),
          ]),
      }),
    )
    const ids = [...html.matchAll(/id="([^"]*-body)"/g)].map((match) => match[1])

    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(2)
  })

  it('三种装饰都按锚点绘制', async () => {
    const scarf = await render('normal', 2, 'scarf')
    const hat = await render('normal', 2, 'straw-hat')
    const charm = await render('normal', 2, 'star-charm')

    expect(scarf).toContain('#FF8F5A')
    expect(hat).toContain('#F4CF86')
    expect(charm).toContain('#F2C14E')
    expect(scarf).toContain('pet-art__deco')
    expect(hat).toContain('pet-art__deco')
    expect(charm).toContain('pet-art__deco')
  })
})
