/**
 * 系统能力适配层统一出口。
 * 业务代码只能从这里获取时钟、文件等能力，不得直接 import @capacitor/*。
 * 通知能力将在原生外壳阶段接入。
 */
export * from './clock'
export * from './file'
export * from './id'
