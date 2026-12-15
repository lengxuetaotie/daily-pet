import { createRouter, createWebHashHistory } from 'vue-router'

const APP_TITLE = '每日打卡'

const router = createRouter({
  // Capacitor 以本地文件方式加载页面，hash 模式无需原生层额外配置
  history: createWebHashHistory(),
  routes: [
    { path: '/', redirect: '/today' },
    {
      path: '/today',
      name: 'today',
      component: () => import('@/views/TodayView.vue'),
      meta: { title: '今日' },
    },
    {
      path: '/habit',
      name: 'habit',
      component: () => import('@/views/HabitView.vue'),
      meta: { title: '养成' },
    },
    {
      path: '/stats',
      name: 'stats',
      component: () => import('@/views/StatsView.vue'),
      meta: { title: '数据' },
    },
    {
      path: '/profile',
      name: 'profile',
      component: () => import('@/views/ProfileView.vue'),
      meta: { title: '我的' },
    },
    { path: '/:pathMatch(.*)*', redirect: '/today' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

router.afterEach((to) => {
  const title = typeof to.meta.title === 'string' ? to.meta.title : undefined
  document.title = title ? `${title} · ${APP_TITLE}` : APP_TITLE
})

export default router
