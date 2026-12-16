import { expect, type Page } from '@playwright/test'

/** 打开应用并等到首屏（引导或今日页）出现 */
export async function openApp(page: Page): Promise<void> {
  await page.goto('/')
  await expect(page.locator('.app-shell')).toBeVisible()
}

export interface OnboardingOptions {
  /** 完成页的出口：今日页 / 商城 */
  exit?: 'home' | 'shop'
  name?: string
  /** 第 3 步选哪个模板，默认早睡（每日一次，最容易断言） */
  template?: string
}

/** 完整走完首次引导：起名 → 建习惯 → 跳过提醒 → 完成页出口 */
export async function completeOnboarding(
  page: Page,
  options: OnboardingOptions = {},
): Promise<void> {
  const { exit = 'home', name = '糯米', template = '早睡' } = options

  await openApp(page)
  await expect(page).toHaveURL(/#\/onboarding/)

  await page.getByRole('button', { name: '开始设置' }).click()
  await page.getByPlaceholder(/例如：/).fill(name)
  await page.getByRole('button', { name: '下一步' }).click()
  await page.getByRole('button', { name: new RegExp(template) }).click()
  await page.getByRole('button', { name: '下一步' }).click()
  await page.getByRole('button', { name: '暂时跳过' }).click()
  await page
    .getByRole('button', { name: exit === 'home' ? '去今日页开始打卡' : '先去商城看看' })
    .click()
  await expect(page).toHaveURL(exit === 'home' ? /#\/home/ : /#\/shop/)
}

/** 底部 Tab 切换 */
export async function openTab(page: Page, label: '今日' | '养成' | '数据' | '我的'): Promise<void> {
  await page.locator('.van-tabbar-item', { hasText: label }).click()
}

/** 通过 HabitListItem 的名称定位并打卡 */
export async function checkinHabit(page: Page, name: string): Promise<void> {
  await page.locator('.habit-item', { hasText: name }).click()
}

/** 在“我的”页打开习惯编辑器新增一个每日习惯 */
export async function addDailyHabit(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: '添加习惯' }).click()
  await page.getByPlaceholder('例如：早睡、喝水、读书').fill(name)
  await page.getByRole('button', { name: '保存' }).click()
  await expect(page.locator('.habit-item', { hasText: name })).toBeVisible()
}
