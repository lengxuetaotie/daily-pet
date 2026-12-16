#!/usr/bin/env node
/**
 * 把 release 签名 + R8 混淆配置写进 Capacitor 生成的 Android 工程。
 *
 * 为什么需要这个脚本：`cap add android` 会用模板覆盖 android/app/build.gradle，
 * CI 每次都重建 android/，所以签名与 minify 配置不能只靠手改。
 * 这里以 scripts/android/ 下的文件为唯一模板，cap add / cap sync 之后执行一次即可。
 */
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

const files = [
  ['scripts/android/app.build.gradle', 'android/app/build.gradle'],
  ['scripts/android/proguard-rules.pro', 'android/app/proguard-rules.pro'],
]

if (!existsSync(resolve(repoRoot, 'android/app'))) {
  console.error(
    '::error::android/app 不存在，请先执行 pnpm exec cap add android 与 pnpm exec cap sync android',
  )
  process.exit(1)
}

for (const [source, target] of files) {
  const from = resolve(repoRoot, source)
  const to = resolve(repoRoot, target)
  mkdirSync(dirname(to), { recursive: true })
  copyFileSync(from, to)
  console.log(`applied ${source} → ${target}`)
}

console.log('release 签名与 minify 配置已就绪（签名材料通过环境变量注入，仓库内无密码）')
