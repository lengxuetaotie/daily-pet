import { createRouter, createWebHashHistory } from 'vue-router'

import { APP_TITLE } from '@/constants/app'
import { ROUTE_PATHS } from '@/constants/tabs'
const APP_DOCUMENT_TITLE = APP_TITLE

const router = createRouter({
  // Capacitor 以本地文件方式加载页面，hash 模式无需原生层额外配置
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: ROUTE_PATHS.home },
    {
      path: ROUTE_PATHS.home,
      name: 'home',
      component: () => import('@/ui/views/home/HomeView.vue'),
      meta: { title: '今日' },
    },
    {
      path: ROUTE_PATHS.pet,
      name: 'pet',
      component: () => import('@/ui/views/pet/PetView.vue'),
      meta: { title: '养成' },
    },
    {
      path: ROUTE_PATHS.shop,
      name: 'shop',
      component: () => import('@/ui/views/shop/ShopView.vue'),
      meta: { title: '商城', hideTabBar: true },
    },
    {
      path: ROUTE_PATHS.codex,
      name: 'codex',
      component: () => import('@/ui/views/codex/CodexView.vue'),
      meta: { title: '图鉴', hideTabBar: true },
    },
    {
      path: ROUTE_PATHS.pets,
      name: 'pets',
      component: () => import('@/ui/views/pets/PetsView.vue'),
      meta: { title: '我的伙伴', hideTabBar: true },
    },
    {
      path: ROUTE_PATHS.onboarding,
      name: 'onboarding',
      component: () => import('@/ui/views/onboarding/OnboardingView.vue'),
      meta: { title: '开始使用', hideTabBar: true },
    },
    {
      path: ROUTE_PATHS.stats,
      name: 'stats',
      component: () => import('@/ui/views/stats/StatsView.vue'),
      meta: { title: '数据' },
    },
    {
      path: '/review/:month',
      name: 'review',
      component: () => import('@/ui/views/review/MonthlyReviewView.vue'),
      meta: { title: '每月回顾', hideTabBar: true },
    },
    {
      path: ROUTE_PATHS.settings,
      name: 'settings',
      component: () => import('@/ui/views/settings/SettingsView.vue'),
      meta: { title: '我的' },
    },
    { path: '/:pathMatch(.*)*', redirect: ROUTE_PATHS.home },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

router.afterEach((to) => {
  const title = typeof to.meta.title === 'string' ? to.meta.title : undefined
  document.title = title ? `${title} · ${APP_DOCUMENT_TITLE}` : APP_DOCUMENT_TITLE
})

export default router
