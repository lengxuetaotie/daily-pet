/**
 * 系统能力适配层统一出口。
 * 业务代码只能从这里获取时钟、文件、通知等能力，不得直接 import @capacitor/*。
 */
export * from './clock'
export * from './file'
export * from './haptics'
export * from './id'
export * from './notifications'
export * from './storage'
