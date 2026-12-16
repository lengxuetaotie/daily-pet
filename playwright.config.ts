import { defineConfig, devices } from '@playwright/test'

/**
 * E2E 只跑 Web 构建产物：先 `pnpm build`，再用 vite preview 起静态服务。
 * 每个测试由 Playwright 新建 context，IndexedDB / localStorage 天然是空的，
 * 不依赖上一次运行的残留状态。
 */
export default defineConfig({
  testDir: './e2e',
  outputDir: 'test-results',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // 不录视频：避免 CI/本机额外依赖 ffmpeg；失败已有截图 + trace
    video: 'off',
    // PWA 的 service worker 会缓存旧产物，E2E 一律屏蔽
    serviceWorkers: 'block',
  },
  projects: [
    {
      name: 'chromium',
      // 本机与 GitHub Actions 的 ubuntu runner 都自带 Google Chrome，
      // 直接用系统浏览器，避免 E2E 额外下载 Chromium。
      use: { ...devices['Pixel 5'], channel: 'chrome' },
    },
  ],
  webServer: {
    command: 'pnpm preview --port 4173 --strictPort',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
})
