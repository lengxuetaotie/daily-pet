import type { CapacitorConfig } from '@capacitor/cli'

/**
 * Capacitor 7 原生外壳配置。
 * M0 仅预留接入位置，执行 `pnpm cap:sync` 前需先按需安装平台包：
 *   pnpm add @capacitor/android && pnpm exec cap add android
 *   pnpm add @capacitor/ios && pnpm exec cap add ios
 */
const config: CapacitorConfig = {
  appId: 'com.lengxuetaotie.petcheckin',
  appName: '宠物打卡',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    allowMixedContent: false,
  },
  ios: {
    contentInset: 'always',
  },
}

export default config
