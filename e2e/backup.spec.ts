import { expect, test } from '@playwright/test'

import { checkinHabit, completeOnboarding, openTab } from './helpers'

test.describe('数据导出导入', () => {
  test('导出备份 → 全新安装导入 → 预览与结果一致', async ({ browser, page }) => {
    await completeOnboarding(page, { exit: 'home', template: '早睡' })
    await checkinHabit(page, '早睡')
    await openTab(page, '我的')

    const downloadPromise = page.waitForEvent('download')
    await page.getByRole('button', { name: '导出备份文件' }).click()
    const download = await downloadPromise
    const backupFile = test.info().outputPath('backup.json')
    await download.saveAs(backupFile)

    // 新 context = 全新安装，IndexedDB 为空，不依赖上一轮数据
    const freshContext = await browser.newContext({ serviceWorkers: 'block' })
    const freshPage = await freshContext.newPage()
    await completeOnboarding(freshPage, { exit: 'home', template: '读书' })
    await openTab(freshPage, '我的')

    const chooserPromise = freshPage.waitForEvent('filechooser')
    await freshPage.getByRole('button', { name: '从文件导入' }).click()
    const chooser = await chooserPromise
    await chooser.setFiles(backupFile)

    await expect(freshPage.locator('.import-preview__title')).toHaveText('导入预览')
    await expect(freshPage.locator('.import-preview')).toContainText('累计打卡')
    await freshPage.getByRole('button', { name: '确认导入' }).click()
    await expect(freshPage.locator('.app-feedback').last()).toContainText('累计 1 天')

    await openTab(freshPage, '数据')
    await expect(freshPage.locator('.stat-tile', { hasText: '累计打卡' })).toContainText('1天')

    await freshContext.close()
  })
})
