import { expect, test } from '@playwright/test'

import { checkinHabit, completeOnboarding } from './helpers'

test.describe('喂养与商城兑换', () => {
  test('库存吃完提示补货 → 一键补货 → 兑换食物', async ({ page }) => {
    await completeOnboarding(page, { exit: 'home', template: '早睡' })
    await checkinHabit(page, '早睡')

    const feedSection = page.locator('.section-card', { hasText: '喂养' })
    await expect(feedSection).toContainText('2 份存粮')

    await page.getByRole('button', { name: '原地喂满 2 次' }).click()
    await expect(page.getByText('存粮吃完了，顺手补个货？')).toBeVisible()
    await expect(feedSection).toContainText('0 份存粮')

    await page.getByRole('button', { name: '去补货' }).click()
    await expect(page).toHaveURL(/#\/shop/)
    await expect(page.locator('.wallet')).toContainText('0/12')

    await page.getByRole('button', { name: /一键补货 1 份/ }).click()
    await expect(page.locator('.wallet')).toContainText('1/12')

    const basicFood = page.locator('.food-card', { hasText: '基础干粮' })
    await basicFood.getByRole('button', { name: '兑换 1 份' }).click()
    await expect(page.locator('.wallet')).toContainText('2/12')
    await expect(page.locator('.app-feedback').last()).toContainText('兑换')
  })
})
