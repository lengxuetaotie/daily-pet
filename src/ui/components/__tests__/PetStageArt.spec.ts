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
      expect(html).not.toContain('saturate')
    }
    // 心情降饱和走调色板档位 + 双层淡入，权重写进 style 变量
    expect(htmls[3]).toContain('--tone-opacity:0.9')
    expect(htmls[2]).toContain('--tone-opacity:0.72')
    expect(htmls[1]).toContain('--tone-opacity:0')
  })

  it('动画层不带 filter，滤镜只出现在静态噪点 pattern', async () => {
    const html = await render('normal', 3)
    const styleAttrs = [...html.matchAll(/style="([^"]*)"/g)].map((match) => match[1] ?? '')
    for (const style of styleAttrs) {
      expect(style).not.toContain('filter')
    }
    // 单只宠物只有 1 个 feTurbulence，且位于 pattern 内
    expect(html.match(/<feTurbulence/g)).toHaveLength(1)
    expect(html).toContain('id="pet-grain-pattern"')
    expect(html).toContain('pet-art__grain')
  })

  it('阶段 3–4 的烘焙毛刺只在 ≥88px 渲染，扇贝边与边缘光全档都有', async () => {
    const stage1 = await render('normal', 0)
    const stage3 = await render('normal', 2)

    expect(stage1).not.toContain('class="pet-art__fuzz"')
    expect(stage3).toContain('class="pet-art__fuzz"')
    for (const html of [stage1, stage3]) {
      expect(html).toContain('pet-art__scallop')
      expect(html).toContain('pet-art__rim')
      // 默认 md（88px）档：三层阴影齐全
      expect(html).toContain('pet-art__shadow-contact')
      expect(html).toContain('pet-art__shadow-ring')
      expect(html).toContain('pet-art__shadow-ambient')
    }
  })

  it('噪点坐标与滤镜定义在 SSR 下逐字节确定', async () => {
    const first = await render('down', 2)
    const second = await render('down', 2)
    expect(first).toBe(second)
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
    const ids = [...html.matchAll(/id="([^"]*-body-base)"/g)].map((match) => match[1])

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
