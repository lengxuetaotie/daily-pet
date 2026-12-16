import { describe, expect, it } from 'vitest'

import {
  DEFAULT_PET_ROLE,
  PET_ROLES,
  findPetRole,
  isPetRoleId,
  isRoleUnlocked,
  nextLockedRole,
  normalizeRoleId,
  petArtBranch,
  unlockedPetRoles,
} from '@/domain/petRoles'

describe('宠物角色注册表', () => {
  it('角色顺序、名字与解锁门槛是唯一来源', () => {
    expect(PET_ROLES.map((role) => role.name)).toEqual(['糯米', '布丁', '啾啾', '芝麻'])
    expect(PET_ROLES.map((role) => role.unlockDays)).toEqual([0, 0, 30, 100])
    expect(PET_ROLES.map((role) => role.id)).toEqual(['mochi', 'seal', 'bird', 'snake'])
    expect(PET_ROLES.filter((role) => role.initial).map((role) => role.id)).toEqual([
      'mochi',
      'seal',
    ])
  })

  it('未知 id 回落到糯米，不因为脏数据丢角色', () => {
    expect(isPetRoleId('seal')).toBe(true)
    expect(isPetRoleId('dragon')).toBe(false)
    expect(isPetRoleId(null)).toBe(false)
    expect(normalizeRoleId('dragon')).toBe(DEFAULT_PET_ROLE)
    expect(normalizeRoleId(undefined)).toBe('mochi')
    expect(findPetRole('bird')?.name).toBe('啾啾')
  })

  it('解锁门槛边界：29/30、99/100 各不跨档', () => {
    const bird = findPetRole('bird')!
    const snake = findPetRole('snake')!
    expect(isRoleUnlocked(bird, 29)).toBe(false)
    expect(isRoleUnlocked(bird, 30)).toBe(true)
    expect(isRoleUnlocked(snake, 99)).toBe(false)
    expect(isRoleUnlocked(snake, 100)).toBe(true)

    expect(unlockedPetRoles(0).map((role) => role.id)).toEqual(['mochi', 'seal'])
    expect(unlockedPetRoles(29).map((role) => role.id)).toEqual(['mochi', 'seal'])
    expect(unlockedPetRoles(30).map((role) => role.id)).toEqual(['mochi', 'seal', 'bird'])
    expect(unlockedPetRoles(100).map((role) => role.id)).toEqual([
      'mochi',
      'seal',
      'bird',
      'snake',
    ])
  })

  it('下一个未解锁角色随累计天数推进，全部解锁后为 null', () => {
    expect(nextLockedRole(0)?.id).toBe('bird')
    expect(nextLockedRole(30)?.id).toBe('snake')
    expect(nextLockedRole(100)).toBeNull()
  })

  it('角色 → 绘制分支一一对应，供 PetArt 分发', () => {
    expect(petArtBranch('mochi')).toBe('mochi')
    expect(petArtBranch('seal')).toBe('seal')
    expect(petArtBranch('bird')).toBe('bird')
    expect(petArtBranch('snake')).toBe('snake')
  })
})
