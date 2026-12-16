import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { APP_VERSION } from '@/constants/app'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')

function readJson<T>(relativePath: string): T {
  return JSON.parse(readFileSync(resolve(repoRoot, relativePath), 'utf8')) as T
}

interface VersionFile {
  version: string
  versionCode: number
  releasedVersionCodes: number[]
}

const versionInfo = readJson<VersionFile>('version.json')
const pkg = readJson<{ version: string }>('package.json')

describe('versionCode 单一来源与单调性', () => {
  it('version.json / package.json / APP_VERSION 三者一致', () => {
    expect(versionInfo.version).toBe(pkg.version)
    expect(versionInfo.version).toBe(APP_VERSION)
  })

  it('versionCode 是正整数，且严格大于所有已发布过的 code', () => {
    expect(Number.isInteger(versionInfo.versionCode)).toBe(true)
    expect(versionInfo.versionCode).toBeGreaterThan(0)

    const released = versionInfo.releasedVersionCodes
    expect(released.length).toBeGreaterThan(0)
    for (const code of released) {
      expect(Number.isInteger(code)).toBe(true)
      expect(code).toBeGreaterThan(0)
      expect(versionInfo.versionCode).toBeGreaterThan(code)
    }
  })

  it('已发布 code 不重复且保持递增，避免覆盖安装被系统拒绝', () => {
    const released = versionInfo.releasedVersionCodes
    expect(new Set(released).size).toBe(released.length)
    expect([...released].sort((a, b) => a - b)).toEqual(released)
  })
})
