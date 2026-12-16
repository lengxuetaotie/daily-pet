import { expect, test } from '@playwright/test'

import { addDailyHabit, checkinHabit, completeOnboarding } from './helpers'

test.describe('打卡与一键收工', () => {
  test('逐条打卡后一键收工，得分与明细一致', async ({ page }) => {
    await completeOnboarding(page, { exit: 'home', template: '早睡' })
    await addDailyHabit(page, '读书')

    const checkinSection = page.locator('.section-card', { hasText: '今日打卡' })
    const progressChip = checkinSection.locator('.progress-chip')
    await expect(progressChip).toHaveText('0 / 2')

    await checkinHabit(page, '早睡')
    await expect(progressChip).toHaveText('1 / 2')
    await expect(page.locator('.score-breakdown__earned')).toContainText('已获得 15 / 15')

    await page.getByRole('button', { name: '一键收工（还剩 1 件）' }).click()
    await expect(progressChip).toHaveText('2 / 2')
    await expect(page.locator('.score-breakdown__earned')).toContainText('已获得 25 / 25')
    await expect(page.locator('.score-breakdown__total')).toContainText('今日结算 25 分')

    const allHabitsRow = page.locator('.score-breakdown__row', { hasText: '今日全勤' })
    await expect(allHabitsRow).toContainText('+10')
    await expect(page.locator('.habit-item', { hasText: '早睡' })).toHaveClass(
      /habit-item--checked/,
    )
    await expect(page.getByRole('button', { name: /一键收工/ })).toHaveCount(0)
  })
})
