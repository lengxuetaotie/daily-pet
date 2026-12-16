import type { RouteRecordName } from 'vue-router'

export const ROUTE_PATHS = {
  home: '/home',
  pet: '/pet',
  stats: '/stats',
  settings: '/settings',
  /** 商城是养成页的子页，不在底部 Tab 中出现 */
  shop: '/shop',
  /** 图鉴同为养成页子页 */
  codex: '/codex',
  /** 伙伴（多宠物）也是养成页子页，不占底部 Tab */
  pets: '/pets',
  /** 首次引导：全屏流程，不显示底部 Tab */
  onboarding: '/onboarding',
} as const

/** 月报是独立全屏页，路径带 YYYY-MM 参数 */
export function reviewPath(month: string): string {
  return `/review/${month}`
}

export interface TabItem {
  name: RouteRecordName
  path: string
  title: string
  icon: string
}

export const TAB_ITEMS: readonly TabItem[] = [
  { name: 'home', path: ROUTE_PATHS.home, title: '今日', icon: 'home-o' },
  { name: 'pet', path: ROUTE_PATHS.pet, title: '养成', icon: 'flower-o' },
  { name: 'stats', path: ROUTE_PATHS.stats, title: '数据', icon: 'bar-chart-o' },
  { name: 'settings', path: ROUTE_PATHS.settings, title: '我的', icon: 'user-o' },
]
