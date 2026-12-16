import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  writeFile: vi.fn(),
  share: vi.fn(),
}))

vi.mock('@capacitor/core', () => ({
  Capacitor: { isNativePlatform: () => true },
}))
vi.mock('@capacitor/filesystem', () => ({
  Filesystem: { writeFile: mocks.writeFile },
  Directory: { Cache: 'CACHE' },
  Encoding: { UTF8: 'utf8' },
}))
vi.mock('@capacitor/share', () => ({
  Share: { share: mocks.share },
}))

import { saveTextFile } from '@/platform/file'

describe('原生导出备份文件', () => {
  beforeEach(() => {
    mocks.writeFile.mockReset()
    mocks.share.mockReset()
    mocks.writeFile.mockResolvedValue({ uri: 'file:///cache/pet-checkin.json' })
    mocks.share.mockResolvedValue(undefined)
  })

  it('写入缓存后调系统分享，返回 saved', async () => {
    const result = await saveTextFile('pet-checkin.json', '{"a":1}')

    expect(result).toBe('saved')
    expect(mocks.writeFile).toHaveBeenCalledWith({
      path: 'pet-checkin.json',
      data: '{"a":1}',
      directory: 'CACHE',
      encoding: 'utf8',
    })
    expect(mocks.share).toHaveBeenCalledWith(
      expect.objectContaining({ files: ['file:///cache/pet-checkin.json'] }),
    )
  })

  it('用户取消分享时返回 cancelled，不当作失败', async () => {
    mocks.share.mockRejectedValueOnce(new Error('Share canceled'))
    await expect(saveTextFile('backup.json', '{}')).resolves.toBe('cancelled')
  })

  it('分享异常或写入失败时返回 failed，不抛错', async () => {
    mocks.share.mockRejectedValueOnce(new Error('no activity'))
    await expect(saveTextFile('backup.json', '{}')).resolves.toBe('failed')

    mocks.writeFile.mockRejectedValueOnce(new Error('disk full'))
    await expect(saveTextFile('backup.json', '{}')).resolves.toBe('failed')
  })
})
