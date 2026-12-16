import { expect, test } from '@playwright/test'

import { checkinHabit, completeOnboarding, openTab } from './helpers'

test.describe('补签', () => {
  test('跨天漏卡 → 选日期 → 积分补签 → 累计天数 +1', async ({ page }) => {
    // 固定时间：12-10 打卡，快进两天到 12-12，12-11 成为可补签日期
    await page.clock.install({ time: new Date('2026-12-10T10:00:00+08:00') })
    await completeOnboarding(page, { exit: 'home', template: '早睡' })
    await checkinHabit(page, '早睡')

    await page.clock.fastForward(2 * 24 * 60 * 60 * 1000)
    await page.reload()
    await expect(page).toHaveURL(/#\/home/)

    await checkinHabit(page, '早睡')
    await expect(page.getByText('最近有 1 天没有打卡记录')).toBeVisible()

    await page.getByRole('button', { name: '去补签' }).click()
    await page.locator('.makeup-popup__date', { hasText: '12-11' }).click()
    await page.getByRole('button', { name: '40 积分补签' }).click()

    await expect(page.locator('.app-feedback').last()).toContainText('已花 40 积分补回 2026-12-11')

    await openTab(page, '数据')
    await expect(page.locator('.stat-tile', { hasText: '累计打卡' })).toContainText('3天')
    await expect(page.locator('.stat-tile', { hasText: '当前连续' })).toContainText('1天')
  })
})
