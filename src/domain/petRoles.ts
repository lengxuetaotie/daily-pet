/**
 * 宠物角色注册表：可配置的「同一份成长账本 + 多个角色」的唯一来源。
 *
 * 只描述「有哪几只、叫什么、累计多少天解锁、用哪个绘制分支」，
 * 不含任何数值规则。解锁只读累计打卡天数，不看亲密度与连续：
 * 伙伴是礼物，阶段仍走双门槛（economy.ts 不动）。
 */

import type { PetRoleId } from './types'

/** 角色顺序 = 伙伴页展示顺序 = 解锁顺序，禁止在别处再写一份 */
export const PET_ROLE_IDS = ['mochi', 'seal', 'bird', 'snake'] as const

export type PetArtBranch = 'mochi' | 'seal' | 'bird' | 'snake'

export interface PetRoleDefinition {
  id: PetRoleId
  /** 默认名；用户改名后以伙伴档案为准 */
  name: string
  /** 绘制分支；一个分支可被多个角色复用 */
  art: PetArtBranch
  /** 累计打卡天数门槛；0 = 初始赠送 */
  unlockDays: number
  /** 初始伙伴：首次启动与老用户升级时直接补发 */
  initial: boolean
  /** 伙伴页 / 解锁提示的一句话 */
  tagline: string
}

export const PET_ROLES: readonly PetRoleDefinition[] = [
  {
    id: 'mochi',
    name: '糯米',
    art: 'mochi',
    unlockDays: 0,
    initial: true,
    tagline: '一直都在的那只，默认主宠。',
  },
  {
    id: 'seal',
    name: '布丁',
    art: 'seal',
    unlockDays: 0,
    initial: true,
    tagline: '先声明，我不是因为饿了才来的。',
  },
  {
    id: 'bird',
    name: '啾啾',
    art: 'bird',
    unlockDays: 30,
    initial: false,
    tagline: '隔壁的啾啾搬过来了。它说只是路过，行李已经放下了。',
  },
  {
    id: 'snake',
    name: '芝麻',
    art: 'snake',
    unlockDays: 100,
    initial: false,
    tagline: '一百天。芝麻是自己来的，想看看你能坚持到什么时候。',
  },
]

export const DEFAULT_PET_ROLE: PetRoleId = 'mochi'

const ROLE_BY_ID = new Map<string, PetRoleDefinition>(PET_ROLES.map((role) => [role.id, role]))

export function isPetRoleId(value: unknown): value is PetRoleId {
  return typeof value === 'string' && ROLE_BY_ID.has(value)
}

export function findPetRole(value: string | null | undefined): PetRoleDefinition | null {
  if (!value) return null
  return ROLE_BY_ID.get(value) ?? null
}

/** 容错：未知 id 回落到默认糯米，绝不因为脏数据丢角色 */
export function normalizeRoleId(value: unknown): PetRoleId {
  return isPetRoleId(value) ? value : DEFAULT_PET_ROLE
}

/** 解锁只看累计打卡天数（含补签，与「累计」口径一致） */
export function isRoleUnlocked(role: PetRoleDefinition, totalCheckinDays: number): boolean {
  return totalCheckinDays >= role.unlockDays
}

export function unlockedPetRoles(totalCheckinDays: number): PetRoleDefinition[] {
  return PET_ROLES.filter((role) => isRoleUnlocked(role, totalCheckinDays))
}

/** 下一个尚未解锁的角色；全部解锁后为 null */
export function nextLockedRole(totalCheckinDays: number): PetRoleDefinition | null {
  return PET_ROLES.find((role) => !isRoleUnlocked(role, totalCheckinDays)) ?? null
}

/** 角色对应的绘制分支 */
export function petArtBranch(roleId: PetRoleId): PetArtBranch {
  return findPetRole(roleId)?.art ?? 'mochi'
}
