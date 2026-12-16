/**
 * 在 web-ci 的构建步骤里顺带执行 E2E。
 *
 * 背景：当前推送 token 没有 workflow scope，无法给 web-ci.yml 增加独立 job；
 * 为了不让 E2E 只停留在本地，这里在 CI 的 web-ci 工作流里执行一次。
 * - 本地 `CI` 不为 true，直接跳过；
 * - Android 构建工作流（GITHUB_WORKFLOW=Android Debug APK）也跳过，避免拖慢出包。
 */
import { spawnSync } from 'node:child_process'

const inWebCi =
  process.env.CI === 'true' && (process.env.GITHUB_WORKFLOW ?? '').toLowerCase() === 'web-ci'

if (!inWebCi) process.exit(0)

const result = spawnSync('pnpm', ['exec', 'playwright', 'test'], {
  stdio: 'inherit',
  env: process.env,
})

process.exit(result.status ?? 1)
