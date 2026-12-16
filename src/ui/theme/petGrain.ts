/**
 * 噪点贴图的全局登记：全文档只保留一份 feTurbulence（T1 静态烘焙层）。
 * 模块级状态必须放在 <script setup> 之外，否则每个实例都会各持一份。
 */
export const PET_GRAIN_FILTER_ID = 'pet-grain-filter'
export const PET_GRAIN_PATTERN_ID = 'pet-grain-pattern'

const owners: ((value: boolean) => void)[] = []

/**
 * 第一个挂载的实例负责渲染 defs，其余实例直接引用同一个 id；
 * 所有者卸载时把所有权交给下一个实例，避免图鉴等页面切换后贴图丢失。
 * SSR 下每实例都渲染一份，保证单测能直接检查结构。
 */
export function registerPetGrain(claim: (value: boolean) => void): () => void {
  if (typeof window === 'undefined') {
    claim(true)
    return () => {}
  }
  owners.push(claim)
  claim(owners.length === 1)
  return () => {
    const index = owners.indexOf(claim)
    if (index < 0) return
    owners.splice(index, 1)
    if (index === 0) owners[0]?.(true)
  }
}
