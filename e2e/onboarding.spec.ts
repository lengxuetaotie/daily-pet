import { expect, test } from '@playwright/test'

import { completeOnboarding, openApp } from './helpers'

test.describe('首次引导', () => {
  test('起名 → 建习惯 → 跳过提醒 → 今日页出口', async ({ page }) => {
    await completeOnboarding(page, { exit: 'home', name: '豆包', template: '早睡' })

    await expect(page.getByRole('heading', { name: '今日', exact: true })).toBeVisible()
    await expect(page.locator('.hero-card__name')).toHaveText('豆包')
    await expect(page.locator('.habit-item', { hasText: '早睡' })).toBeVisible()
    await expect(page.locator('.van-tabbar-item', { hasText: '今日' })).toHaveClass(
      /van-tabbar-item--active/,
    )
  })

  test('完成页的商城出口进入商城', async ({ page }) => {
    await completeOnboarding(page, { exit: 'shop', template: '读书' })

    await expect(page).toHaveURL(/#\/shop/)
    await expect(page.getByRole('heading', { name: '商城' })).toBeVisible()
    await expect(page.getByText('食物用积分，装饰用星星，装饰不影响成长数值')).toBeVisible()
  })

  test('引导中途跳过后不再自动出现，且保留已填名字', async ({ page }) => {
    await openApp(page)
    await page.getByRole('button', { name: '开始设置' }).click()
    await page.getByPlaceholder(/例如：/).fill('麻薯')
    await page.getByRole('button', { name: '跳过引导' }).click()

    await expect(page).toHaveURL(/#\/home/)
    await page.reload()
    await expect(page).toHaveURL(/#\/home/)
    await expect(page.locator('.hero-card__name')).toHaveText('麻薯')
  })
})
