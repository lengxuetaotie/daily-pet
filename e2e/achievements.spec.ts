import { expect, test } from '@playwright/test'

import { checkinHabit, completeOnboarding, openTab } from './helpers'

test.describe('成就', () => {
  test('打卡后我的页出现红点，图鉴显示解锁计数', async ({ page }) => {
    await completeOnboarding(page, { exit: 'home', template: '早睡' })
    await checkinHabit(page, '早睡')

    await openTab(page, '我的')
    await expect(page.locator('.settings-medal__dot')).toBeVisible()
    await expect(page.locator('.van-cell', { hasText: '勋章墙' })).toContainText('1 / 28')

    await page.locator('.van-cell', { hasText: '勋章墙' }).click()
    await expect(page).toHaveURL(/#\/codex/)
    await expect(page.getByText('已解锁 1 / 28')).toBeVisible()
    await expect(page.getByText('第一天，先活下来')).toBeVisible()

    // 返回后已读，红点消失
    await page.getByRole('button', { name: '返回养成' }).click()
    await openTab(page, '我的')
    await expect(page.locator('.settings-medal__dot')).toHaveCount(0)
  })
})
