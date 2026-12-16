/**
 * 领域数据契约唯一来源。
 * 该文件只包含类型，不依赖任何框架、存储或平台 API。
 */

/** 本地日历日，唯一日期口径：'YYYY-MM-DD' */
export type LocalDate = string

/** 带时区偏移的 ISO 时间：'2026-12-15T09:30:00+08:00' */
export type ISODateTime = string

export interface PetState {
  id: string
  name: string
  createdAt: ISODateTime
  // 无 level / exp 字段：阶段与亲密度均为派生值，避免双写不一致
}

/** 习惯类型：每日布尔 / 每日计数 / 每周目标 */
export type HabitType = 'daily' | 'count' | 'weekly'

export interface Habit {
  id: string
  name: string
  /** 图标 key，避免存 emoji 造成跨端差异 */
  icon: string
  color: string
  /** 0..2，受上限 3 约束 */
  order: number
  /** 类型；旧数据缺省按 'daily' 处理 */
  type?: HabitType
  /** 目标次数：count 为每日次数，weekly 为每周次数；daily 忽略 */
  target?: number
  createdAt: ISODateTime
  /** 归档不删除，保护历史统计 */
  archivedAt: ISODateTime | null
}

export type Mood = 'happy' | 'normal' | 'down' | 'sad'

/** 宠物角色 id：与 petRoles.ts 的注册表一一对应 */
export type PetRoleId = 'mochi' | 'seal' | 'bird' | 'snake'

/**
 * 伙伴档案：一只宠物的身份与情感记录。
 * 只记录、不改判；所有成长数值仍在账号级账本里（见 companions.ts）。
 */
export interface Companion {
  /** 沿用原 pet.id，伙伴一号与老数据同一身份 */
  id: string
  roleId: PetRoleId
  name: string
  /** 见面日：老用户取原 pet.createdAt */
  metAt: ISODateTime
  /** 在场主宠标记；同一时刻只有一只为 true */
  active: boolean
}


/** 星星收入/支出原因；decorationPurchase 走独立事件，这里只记录收入与历史兑换 */
export type StarReason = 'stageUp' | 'streak7' | 'streak30' | 'days100' | 'redeem'

/** 事件：唯一写入单位，append-only，不可修改 */
export type AppEvent =
  | {
      id: string
      kind: 'checkin'
      /** 补签时为目标日，不是操作日 */
      date: LocalDate
      habitId: string
      /** 当日结算的打卡亲密值 */
      intimacy: number
      balance: number
      createdAt: ISODateTime
      source: 'manual' | 'makeup'
    }
  | {
      id: string
      kind: 'feed'
      date: LocalDate
      /** 被吃掉的库存批次所属食物；旧版数据可能缺失，投影时按最老批次兜底 */
      foodId?: string
      /** 本次喂养增加的亲密度 */
      intimacy: number
      /** 始终为 0：食物在兑换时已扣积分，喂养不再扣分 */
      balance: number
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'foodPurchase'
      date: LocalDate
      foodId: string
      /** 份数，正整数 */
      quantity: number
      /** 单份价格快照，便于回放当时的定价 */
      unitCost: number
      totalCost: number
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'foodGrant'
      date: LocalDate
      foodId: string
      quantity: number
      /** onboarding=首次引导，milestone=里程碑，evolution=阶段进化 */
      source: 'onboarding' | 'milestone' | 'evolution'
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'decorationPurchase'
      date: LocalDate
      decorationId: string
      /** 正数，结算时从星星余额扣 */
      costStars: number
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'decorationEquip'
      date: LocalDate
      /** 佩戴的装饰；null 表示摘下。纯外观，不影响任何成长数值 */
      decorationId: string | null
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'habitProgress'
      date: LocalDate
      habitId: string
      /** 本次增加的次数，固定为 1；只服务计数型习惯，不发分、不写 checkin */
      delta: number
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'makeup'
      /** 被补签的日期 */
      date: LocalDate
      habitId: string
      /** 正数，结算时从 balance 扣；intimacy 不增 */
      cost: number
      /** card=消耗补签卡（cost 为 0），points=积分补签；旧数据缺省按积分补签回放 */
      payment?: 'card' | 'points'
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'makeupCardGrant'
      date: LocalDate
      quantity: number
      /** 当前仅里程碑赠送；后续促销等来源可扩展 */
      source: 'milestone'
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'star'
      date: LocalDate
      /** 可为负（未来兑换装饰） */
      stars: number
      reason: StarReason
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'appearanceSeen'
      date: LocalDate
      mood: Mood
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'onboardingComplete'
      date: LocalDate
      /** 中途跳过也写这条事件，保证不会每次启动都弹引导 */
      skipped?: boolean
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'interaction'
      date: LocalDate
      /** 零经济价值的互动记录：只服务成就审计，不参与任何成长数值 */
      action: 'rename' | 'stroke' | 'restock'
      createdAt: ISODateTime
    }
  | {
      id: string
      kind: 'petSwitch'
      /** 换班发生的日期；档案与月报归属按它重放 */
      date: LocalDate
      from: PetRoleId
      to: PetRoleId
      createdAt: ISODateTime
    }


export interface Settings {
  reminderEnabled: boolean
  /** 'HH:mm'，单个全局时间 */
  reminderTime: string
  lastReminderScheduledFor?: LocalDate
  petName: string
  /** 在场主宠；缺省按糯米，老数据兼容 */
  activeRoleId?: PetRoleId

  theme: 'system' | 'light' | 'dark'
  lastExportAt?: ISODateTime
  lastBackupAt?: ISODateTime
  /** 用于判定跨天 & 通知补发 */
  lastSeenDate?: LocalDate
  /** 用户拒绝「顺手补个货」的日期；当天不再打扰 */
  restockPromptDismissedDate?: LocalDate
  /** 用户点「以后再说」的日期；7 天内不再出现备份提示 */
  backupPromptDismissedDate?: LocalDate
  schemaVersion: number
}
