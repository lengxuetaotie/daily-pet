import { expect, test } from '@playwright/test'

import { completeOnboarding, openTab } from './helpers'

test.describe('多宠物', () => {
  test('养成页进入伙伴页，切换与撤销都不改数值', async ({ page }) => {
    await completeOnboarding(page, { exit: 'home', template: '早睡' })
    await openTab(page, '养成')

    await expect(page.locator('.page__title')).toHaveText('糯米')
    const daysBefore = await page.locator('.stat-tile', { hasText: '累计打卡' }).textContent()

    await page.getByRole('button', { name: /换一只陪你/ }).click()
    await expect(page).toHaveURL(/#\/pets/)
    await expect(page.locator('.pets-card')).toHaveCount(4)
    await expect(page.locator('.pets-hero__name')).toContainText('糯米')

    // 布丁初始免费：直接切换，无二次确认
    await page.locator('.pets-card', { hasText: '布丁' }).click()
    await expect(
      page.locator('.app-feedback', { hasText: '现在是布丁陪你' }),
    ).toBeVisible()
    await expect(page.locator('.pets-hero__name')).toContainText('布丁')

    // 可撤销 toast：点「换回」回到糯米
    await page
      .locator('.app-feedback', { hasText: '现在是布丁陪你' })
      .locator('.app-feedback__action')
      .click()
    await expect(page.locator('.pets-hero__name')).toContainText('糯米')

    await page.getByRole('button', { name: '返回养成' }).click()
    await expect(page.locator('.page__title')).toHaveText('糯米')
    const daysAfter = await page.locator('.stat-tile', { hasText: '累计打卡' }).textContent()
    expect(daysAfter).toBe(daysBefore)
  })

  test('未解锁角色只显示条件，图鉴同步展示伙伴分区', async ({ page }) => {
    await completeOnboarding(page, { exit: 'home', template: '早睡' })
    await openTab(page, '养成')
    await page.getByRole('button', { name: /换一只陪你/ }).click()

    const birdCard = page.locator('.pets-card', { hasText: '啾啾' })
    await expect(birdCard).toContainText('累计 30 天')
    await birdCard.click()
    await expect(page.locator('.app-feedback', { hasText: '累计打卡 30 天' })).toBeVisible()
    await expect(page.locator('.pets-hero__name')).toContainText('糯米')

    await page.getByRole('button', { name: '返回养成' }).click()
    await page.getByRole('button', { name: '查看图鉴' }).click()
    await expect(page.locator('.role-card')).toHaveCount(4)
    await expect(page.locator('.role-card', { hasText: '芝麻' })).toContainText('累计 100 天')
  })
})
