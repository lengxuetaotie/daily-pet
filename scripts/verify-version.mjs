#!/usr/bin/env node
/**
 * 版本号唯一来源校验（CI 与本地共用）。
 *
 * 规则：
 * - version.json 是 versionName / versionCode 的唯一来源；
 * - package.json 与 src/constants/app.ts 的版本必须与它一致；
 * - versionCode 必须严格大于 releasedVersionCodes 里的每一个已发布值。
 *
 * 发布新版本时：把 version.json.version 与 versionCode 上调，并把旧 code 追加进
 * releasedVersionCodes，然后跑一次本脚本。
 */
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')

function fail(message) {
  console.error(`::error::${message}`)
  process.exit(1)
}

function readJson(relativePath) {
  try {
    return JSON.parse(readFileSync(resolve(repoRoot, relativePath), 'utf8'))
  } catch (cause) {
    fail(`无法读取 ${relativePath}：${cause instanceof Error ? cause.message : String(cause)}`)
  }
}

const versionInfo = readJson('version.json')
const pkg = readJson('package.json')
const appSource = readFileSync(resolve(repoRoot, 'src/constants/app.ts'), 'utf8')
const appVersion = appSource.match(/APP_VERSION\s*=\s*['"]([^'"]+)['"]/)?.[1]

if (typeof versionInfo.version !== 'string' || versionInfo.version.length === 0) {
  fail('version.json 缺少 version')
}
if (!Number.isInteger(versionInfo.versionCode) || versionInfo.versionCode <= 0) {
  fail('version.json 的 versionCode 必须是正整数')
}
if (!Array.isArray(versionInfo.releasedVersionCodes)) {
  fail('version.json 缺少 releasedVersionCodes 数组')
}

const released = versionInfo.releasedVersionCodes
if (!released.every((code) => Number.isInteger(code) && code > 0)) {
  fail('releasedVersionCodes 只能包含正整数')
}
if (new Set(released).size !== released.length) {
  fail('releasedVersionCodes 存在重复值：版本 code 不能复用')
}

const maxReleased = released.reduce((max, code) => Math.max(max, code), 0)
if (versionInfo.versionCode <= maxReleased) {
  fail(
    `versionCode ${versionInfo.versionCode} 必须大于已发布过的最大值 ${maxReleased}，否则无法覆盖安装`,
  )
}
if (pkg.version !== versionInfo.version) {
  fail(`package.json version（${pkg.version}）与 version.json（${versionInfo.version}）不一致`)
}
if (appVersion !== versionInfo.version) {
  fail(`src/constants/app.ts APP_VERSION（${appVersion ?? '缺失'}）与 version.json 不一致`)
}

console.log(
  `version ${versionInfo.version} · versionCode ${versionInfo.versionCode}（已发布最大 ${maxReleased}）`,
)
