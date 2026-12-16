import { resolveHabitTarget, resolveHabitType } from '@/domain/habits'
import type { Habit, HabitType, Mood } from '@/domain/types'

import { APP_DESCRIPTION, APP_TITLE, DEFAULT_PET_NAME } from './app'

/**
 * 全部产品文案的唯一来源（轻搞怪语气）。
 * 模板里只做取值与插值，不再写死中文句子。
 *
 * 语气边界：
 * - 主调：轻搞怪，吐槽是撒娇，不指责、不羞辱、不催命、不惩罚。
 * - 三个情绪节点（断签 / 回归 / 进阶）降到温柔档，但仍是同一个角色的口吻。
 */
export const APP_COPY = {
  name: APP_TITLE,
  defaultPetName: DEFAULT_PET_NAME,
  description: APP_DESCRIPTION,
} as const

/** 每日通知：可以搞怪，但不吓人、不制造负罪感 */
export const NOTIFICATION_COPY = {
  title: '喂——在吗',
  body: '你再不来，我要开始啃桌角了。',
} as const

/** 三个温柔档情绪节点：同一只宠物，只是把爪子收起来了 */
export const EMOTION_COPY = {
  streakBroken: '有几天没见到你了。没关系，节奏可以慢慢找回来，我还在。',
  longGap: '好久不见。位置一直留着，亲密度也一点没少。',
  comeback: '你回来啦。位置一直给你留着，我们从今天继续。',
  evolution: '它长大了。你陪它走的每一步，它都记得。',
} as const

/** 漏卡（只差一两天）：可以撒娇，但不翻旧账 */
export const MISSED_COPY = '昨天你放我鸽子。行吧，我记性好，但我原谅你。'
export const EMPTY_MOOD_COPY = '还没有打卡记录。它把碗摆好了，等你来。'

export const MOOD_COPY: Record<Mood, { label: string; hint: string }> = {
  happy: { label: '心情很好', hint: '昨天和今天都见面了。它假装淡定，尾巴已经出卖它了。' },
  normal: { label: '状态平稳', hint: '平常的一天。它趴在旁边，等你想起它。' },
  down: { label: '有点低落', hint: EMOTION_COPY.streakBroken },
  sad: { label: '很想你', hint: EMOTION_COPY.longGap },
}

/**
 * 按「距上次打卡的天数」选心情文案：
 * 空记录 / 一两天（撒娇） / 断签（温柔） / 久别（温柔）。
 */
export function resolveMoodCopy(input: { mood: Mood; gap: number | null }): string {
  const { mood, gap } = input
  if (gap === null) return EMPTY_MOOD_COPY
  if (gap <= 1) return MOOD_COPY[mood].hint
  if (gap <= 3) return MISSED_COPY
  return MOOD_COPY[mood].hint
}

const CHECKIN_BASE = '打卡成功。它假装不在乎，其实尾巴摇得挺快。'

/** 打卡 / 喂养 / 补货的即时反馈 */
export const FEEDBACK_COPY = {
  checkin: CHECKIN_BASE,
  checkinPoints: (delta: number, total: number) =>
    `${CHECKIN_BASE} +${delta} 分，今日共 ${total} 分。`,
  checkinAll: (delta: number, total: number) =>
    `全勤。它假装不在乎，其实尾巴摇得挺快。+${delta} 分，今日共 ${total} 分。`,
  checkinSettled: (total: number) => `${CHECKIN_BASE} 今日 ${total} 分已结算。`,
  countProgress: (current: number, target: number) =>
    `记下第 ${current} 次，共 ${target} 次。它假装没在数，其实一直数着呢。`,
  bulkDone: (completed: number, filled: number, delta: number, total: number) =>
    `一键收工：完成 ${completed} 个习惯${filled > 0 ? `（其中 ${filled} 个计数习惯帮你补满）` : ''}，+${delta} 分，今日共 ${total} 分。`,
  bulkSkipped: (count: number) => `有 ${count} 个本周目标已达标，今天放过它们。`,
  bulkPartial: (count: number) => `另有 ${count} 个没搞定，稍后再点一次。`,
  bulkNothing: '今天已经没有待办了，它已经开始打盹。',
  bulkBusy: '上一笔还没记完，等它咽下去再点。',
  feed: (times: number, foodName: string, intimacy: number) =>
    `吃完了。它还想要，但它不说，它就这么看着你。（${foodName} ×${times}，亲密度 +${intimacy}）`,
  feedFull: '今天吃够了。它舔了舔嘴，假装没有很满足。',
  feedOutOfStock: '存粮见底了。它盯着空碗，没说话。',
  feedLimitReached: '今天已经喂满 3 次啦',
  feedNoStock: '这份食物没有库存了',
  feedUnknownFood: '食物不存在，去商城看看',
  restockTitle: '存粮吃完了，顺手补个货？',
  restockLater: '今天不用',
  restockGo: '去补货',
  restockDismissed: '今天就先不补货了，明天再提醒你。',
  restockDismissToast: '今天不再提示补货',
  stockEmpty: '库存为 0，去商城补货后就能继续喂。',
  feedingHint: '库存有粮时直接在今日页喂完，不用进商城。',
  feedSectionTitle: '喂养',
  feedSectionSubtitle: (limit: number, fed: number) => `每日 ${limit} 次，今天已喂 ${fed} 次`,
  feedButtonFull: (times: number) => `原地喂满 ${times} 次`,
  feedButtonOne: (foodName: string) => `喂一份${foodName}`,
  feedButtonGeneric: '喂一份',
  goShop: '进入商城',
  intimacyLabel: '亲密度',
} as const

/** 打卡拦截原因 → 用户可读提示 */
export const CHECKIN_ERROR_COPY: Record<string, string> = {
  not_today: '日期跳了一下，再试一次。',
  habit_not_found: '这个习惯找不到了。',
  habit_archived: '它已经归档了。',
  already_checked: '今天已经记过了。',
  no_active_habits: '先创建一个习惯再打卡。',
  weekly_goal_met: '本周目标已经完成，剩下的日子可以歇着。',
  unknown: '打卡没成功，再试一次。',
}

export const CHECKIN_ERROR_UNKNOWN = '打卡没成功，再试一次。'

export const HABIT_ERROR_COPY = {
  invalid_name: '习惯名称需为 1-12 个字',
  invalid_target: '目标次数不在允许范围内',
  limit_reached: '最多只能创建 3 个习惯',
  max_active_hint: '已达 3 个习惯上限，可在「我的」中归档',
} as const

export const HABIT_FEEDBACK_COPY = {
  updated: '已更新习惯',
  added: '已添加习惯，去打卡吧',
} as const

export const HABIT_TYPE_COPY: {
  value: HabitType
  label: string
  hint: string
}[] = [
  { value: 'daily', label: '每日一次', hint: '打一次卡就算当天完成' },
  { value: 'count', label: '每日计数', hint: '完成 N 次才算当天完成' },
  { value: 'weekly', label: '每周目标', hint: '一周完成 N 次，达标后本周不再计入待办' },
]

export function describeHabitGoal(habit: Pick<Habit, 'type' | 'target'>): string {
  const type = resolveHabitType(habit)
  const target = resolveHabitTarget(habit)
  if (type === 'count') return `每日目标 ${target} 次`
  if (type === 'weekly') return `每周目标 ${target} 次`
  return '每日一次'
}

export const HOME_COPY = {
  eyebrow: '',
  title: '今日',
  subtitle: (petName: string) => `完成今天的习惯，${petName}会更有精神。`,
  checkinSectionTitle: '今日打卡',
  checkinSectionHint: '每天结算一次，单日上限 35 分',
  scoreSectionTitle: '今日得分明细',
  scoreSectionHint: '每一分的来源都可以解释',
  noTodo: '今日无需打卡',
  restedHint: (count: number) => `有 ${count} 个周目标习惯本周已达标，本周内不再计入待办。`,
  pointsChip: (balance: number, intimacy: number) => `可用积分 ${balance} · 亲密度 ${intimacy}`,
  makeupSectionTitle: '漏卡补救',
  makeupSectionHint: (count: number) => `最近有 ${count} 天没有打卡记录`,
  makeupBanner: '补签只增加累计天数，不计入连续，也不改变亲密度。',
  makeupMeta: (cards: number, left: number) => `补签卡 ${cards} 张 · 本月还可补 ${left} 天`,
  makeupAction: '去补签',
  createHabit: '添加习惯',
  createFirstHabit: '创建第一个习惯',
  emptyHabits: '还没有习惯，先创建 1 个开始打卡',
  emptyTitle: '今天还没有可打卡的习惯',
  emptyHint: '先建 1 个，20 秒就能收工。它已经在旁边等很久了。',
  emptyQuickTitle: '点一个直接开工',
  emptyCustom: '自己填一个',
  feedLink: '进入商城',
  bulkAction: (count: number) => `一键收工（还剩 ${count} 件）`,
  bulkRunning: '正在挨个收尾…',
} as const

export const MAKEUP_ERROR_COPY: Record<string, string> = {
  not_past: '只能补签过去的日期',
  too_old: '超出可补签的时间范围',
  already_checked: '这一天已有记录',
  monthly_limit_reached: '该月补签额度已用完',
  no_cards: '补签卡不足，可用积分补签',
  insufficient_points: '积分不够，先去打卡',
  no_habit: '先创建一个习惯再补签',
}

export function makeupErrorCopy(
  reason: string,
  config: { monthlyLimit: number; maxBackfillDays: number },
): string {
  if (reason === 'too_old') return `最多补签 ${config.maxBackfillDays} 天内的日期`
  if (reason === 'monthly_limit_reached') return `该月最多补签 ${config.monthlyLimit} 天`
  return MAKEUP_ERROR_COPY[reason] ?? '补签失败，请重试'
}

export const MAKEUP_SUCCESS_COPY = {
  card: (date: string) => `已用补签卡补回 ${date}，累计天数 +1`,
  points: (date: string, cost: number) => `已花 ${cost} 积分补回 ${date}`,
} as const

/** 首次引导的全部文案 */
export const ONBOARDING_COPY = {
  top: { back: '上一步', skip: '跳过引导' },
  progressLabel: (current: number, total: number) => `第 ${current} 步，共 ${total} 步`,
  stepLabels: ['欢迎', '宠物', '习惯', '提醒', '完成'],
  welcome: {
    eyebrow: '每天一点点',
    title: `欢迎来到${APP_TITLE}`,
    text: `完成今天的习惯，攒下积分与亲密度，${DEFAULT_PET_NAME}会慢慢长大。`,
    heroName: DEFAULT_PET_NAME,
    bullets: [
      '不追求一次做完，先从一个习惯开始。',
      '打卡每天结算一次，20 秒就能完成。',
      '数据只存在本机，可随时导出备份。',
    ],
    cta: '开始设置',
  },
  pet: {
    eyebrow: '第 2 步',
    title: `给${DEFAULT_PET_NAME}起个名字`,
    text: '它会一直记得你叫它的名字，之后也能在「我的」里修改，改名免费。',
    fieldLabel: '名字',
    placeholder: `例如：${DEFAULT_PET_NAME}、豆包`,
    cta: '下一步',
    nameRequired: `先给${DEFAULT_PET_NAME}起个名字`,
    nameInvalid: '名字不能为空',
  },
  habit: {
    eyebrow: '第 3 步',
    title: '创建第一个习惯',
    text: '选一个常见模板，或者自己填一个。计数型与周目标也算同一个习惯，不会额外发分。',
    custom: '自己填一个',
    existing: '已创建的习惯',
    emptyHint: '先选一个模板，或点「自己填一个」。',
    added: (name: string) => `已添加「${name}」`,
    addedCustom: '已添加自定义习惯',
    needHabit: '先选一个模板，或自己填一个习惯',
    saveFailed: '保存失败，请重试',
    invalidTarget: '目标次数不在允许范围内',
    limitReached: '已有 3 个习惯，可先归档再添加',
    cta: '下一步',
  },
  reminder: {
    eyebrow: '第 4 步',
    title: '设一个提醒时间',
    text: '每天一次温和提示，不催不逼。之后可以在「我的」里随时修改或关闭。',
    webHint: '当前是网页预览，只会保存时间配置；安装 Android 版后会按时弹出系统通知。',
    nativeHint: '开启后会请求一次通知权限，拒绝也不影响打卡。',
    skip: '暂时跳过',
    enable: '开启提醒',
    invalid: '提醒时间不合法',
    summaryOff: '未开启，可随时开启',
    summaryWeb: '已保存，安装 Android 版后生效',
    summaryDenied: '系统权限被拒绝，可到设置里开启',
    summaryOn: '已开启',
  },
  done: {
    eyebrow: '准备就绪',
    title: '开始吧',
    giftTitle: '已赠送 2 份基础干粮',
    giftText: '它们已经在你的存粮里，不用先花积分。',
    guides: [
      {
        label: '怎么喂养：',
        text: `今日页下方的「喂养」卡片，有存粮时点一下就能喂${DEFAULT_PET_NAME}，亲密度 +10。`,
      },
      {
        label: '去哪里看商城：',
        text: '养成页 →「商城」，也能从今日页的「进入商城」直达；可一键补货、兑换食物和装饰。',
      },
    ],
    reminder: (time: string, summary: string, version: string) =>
      `提醒：每天 ${time} · ${summary} · 版本 ${version}`,
    ctaHome: '去今日页开始打卡',
    ctaShop: '先去商城看看',
  },
} as const

export const SETTINGS_REMINDER_COPY = {
  sectionTitle: '提醒',
  sectionSubtitle: '每天一次本地通知，时间与开关即时生效',
  cellTitle: '每日提醒',
  cellLabel: '固定单个全局时间，避免打扰',
  timeTitle: '提醒时间',
  pickerTitle: '提醒时间',
  noteWeb: (time: string) =>
    `网页预览只在应用打开时提示，无法定时弹系统通知；配置已保存，安装 Android 版后每天 ${time} 生效。`,
  noteOff: '提醒已关闭；打开后可每天收到一次温和提示，随时可以再关。',
  noteScheduled: (time: string) => `已安排每天 ${time} 的本地通知，点击通知会回到今日页。`,
  noteDenied: `系统通知权限被拒绝：请到手机「设置 → 应用 → ${APP_TITLE} → 通知」允许通知，再回来重新打开提醒。`,
  noteUnsupported: (time: string) => `当前环境不支持系统通知，配置已保存（每天 ${time}）。`,
  noteError: '提醒排期失败，可重新打开提醒或重启应用后再试。',
  noteChecking: (time: string) => `正在检查通知权限…（每天 ${time}）`,
  toastOff: '已关闭每日提醒',
  toastOn: (time: string) => `已开启，每天 ${time} 提醒`,
  toastDenied: '通知权限被拒绝，请到系统设置中允许',
  toastUnsupported: '当前环境不支持系统通知，配置已保存',
  toastEnabled: '已开启提醒配置',
  toastTimeSaved: '提醒时间已保存',
  toastTimeChanged: (time: string) => `已改为每天 ${time} 提醒`,
  toastInvalidTime: '提醒时间不合法',
} as const

export const SETTINGS_PET_COPY = {
  renameTitle: '宠物名字',
  renameHint: '改名免费，随时可以改。',
  renamePlaceholder: '给它起个名字',
  renameSaved: '已更新宠物名字',
  renameEmpty: '名字不能为空',
} as const

/**
 * 数据备份与换机迁移：这一组统一降到温柔档。
 * 不催、不吓、不谈惩罚，只把「上次导出是什么时候」讲清楚。
 */
export const BACKUP_COPY = {
  sectionTitle: '数据备份',
  sectionSubtitle: '数据只在本机，换手机前记得带上一份',
  lastExportTitle: '上次导出',
  neverExported: '还没有导出过',
  today: '今天',
  daysAgo: (days: number) => `${days} 天前`,
  exportAction: '导出备份文件',
  importAction: '从文件导入',
  exportDone: '导出好了，文件已经保存在本机。',
  exportCancelled: '好，这次先不导出。数据还在本机，想起来再点一次就好。',
  exportRetry: '这次没导出成，稍后再试一下。',
  importNote:
    '导入会覆盖当前数据，覆盖前自动在本地留一份备份（最多 3 份）；校验和不匹配或结构不对的文件会被拒绝。',
  reminderGentle: (days: number) => `备份这件事，想起来的时候做就好。上次导出是 ${days} 天前。`,
  reminderGentleNever: '数据只在本机，哪天顺手导出一份，换个手机也不慌。',
  reminderSofter: (days: number) => `上次导出是 ${days} 天前了。不着急，等你方便的时候导一下就好。`,
  reminderSofterNever: '还没导出过。等你哪天想起来，导出一份就很稳了。',
  dismiss: '以后再说',
  dismissed: '好，过几天再提醒你。',
  migrateTitle: '换新手机？',
  migrateHint: '同一份 JSON 文件就能把记录搬过去，数值会原样重算。',
  migrateSteps: [
    '旧手机：我的 → 数据备份 → 导出备份文件',
    '把 JSON 文件传到新手机（聊天工具、网盘、数据线都行）',
    '新手机：安装日日喂 → 我的 → 从文件导入',
    '先看导入预览，确认无误再覆盖；覆盖前旧数据会自动留底',
  ],
  importPreviewTitle: '导入预览',
  importPreviewWarn: '将覆盖当前数据，覆盖前会自动备份。',
  importConfirm: '确认导入',
  cancel: '取消',
  importInvalid: '这份文件没能读取，原有数据没有动。',
  importError: '这次没导入成，原有数据没有受影响。',
  importVerified: (days: number, intimacy: number, stageCount: number) =>
    `导入完成，数据已重新算过：累计 ${days} 天 · 亲密度 ${intimacy} · 阶段 ${stageCount}/4。`,
  importMismatch: '导入完成了，但有几项统计和预览对不上。数据已经在本机，可以再导入一次这份文件。',
} as const

/** 按提醒档位选一句话：正常档不出现任何提示，避免变成催命 */
export function describeBackupReminder(status: {
  tone: 'none' | 'gentle' | 'softer'
  daysSince: number | null
  neverExported: boolean
}): string {
  if (status.tone === 'none') return ''
  if (status.neverExported) {
    return status.tone === 'softer'
      ? BACKUP_COPY.reminderSofterNever
      : BACKUP_COPY.reminderGentleNever
  }
  if (status.daysSince === null) return ''
  return status.tone === 'softer'
    ? BACKUP_COPY.reminderSofter(status.daysSince)
    : BACKUP_COPY.reminderGentle(status.daysSince)
}

export const PET_COPY = {
  eyebrow: '养成',
  stageLocked: (label: string) => `阶段 1 · ${label}（未解锁）`,
  stage: (index: number, label: string) => `阶段 ${index + 1} · ${label}`,
  lastCheckin: (date: string) => `最后打卡：${date}`,
  noCheckin: '还没有打卡记录',
  equipped: (name: string) => `已佩戴 ${name} · 纯外观`,
  statTotalDays: '累计打卡',
  statStreak: '当前连续',
  statIntimacy: '亲密度',
  dayUnit: '天',
  growthTitle: '成长进度',
  growthHint: '天数与亲密度双门槛，漏卡不会掉阶',
  appearanceTitle: '外观状态',
  appearanceHint: '漏卡只影响外观，不扣亲密度',
  appearanceNote: '连续 2 天以上未打卡会逐渐黯淡（4 天以上明显变暗），当天恢复打卡即可回到好心情。',
  codexTitle: '图鉴',
  codexHint: '收集四阶段形态、装饰与特别料理',
  codexUnlocked: (count: number) => `已解锁形态 ${count}/4`,
  codexMeta: (owned: number, total: number, feast: number) =>
    `装饰 ${owned}/${total} · 特别料理库存 ${feast} 份`,
  codexAction: '查看图鉴',
  shopTitle: '商城',
  shopHint: '食物用积分兑换，装饰用星星兑换',
  shopStock: (count: number) => `库存 ${count} 份`,
  shopMeta: (fed: number, limit: number, balance: number, stars: number) =>
    `今日已喂 ${fed} / ${limit} 次 · 积分 ${balance} · 星星 ${stars}`,
  shopAction: '进入商城',
  ownedTitle: '已拥有装饰',
  ownedEmpty: '还没有装饰，商城里有 3 个基础款，只花星星不影响成长。',
  equippedTag: '佩戴中',
  forecastLabel: '进化预测',
  forecastBasis: (dayRate: string, intimacyRate: string, sampledDays: number) =>
    `按最近 ${sampledDays} 天数据：平均每天 +${dayRate} 天 / +${intimacyRate} 亲密度`,
  forecastBottleneck: (bottleneck: 'days' | 'intimacy' | 'both') =>
    bottleneck === 'days' ? '累计天数' : bottleneck === 'intimacy' ? '亲密度' : '两项门槛',
  forecastEta: (days: number, bottleneck: string, remaining: number) =>
    `照这个节奏，约 ${days} 天后进化；更慢的是${bottleneck}，还差 ${remaining}。`,
  forecastReady: '双门槛都够了——它假装淡定，其实已经在等你点开。',
  forecastStalled: '最近一周几乎没动，估算不出来；先随便打一次卡，它就有数了。',
  forecastMaxed: '四个形态全解锁了，它已经开始思考人生。',
  forecastUnknown: '再攒两天数据就能估算，它说它不着急（其实很急）。',
} as const

/** 伙伴（多宠物）：一条账本、多只陪伴，换宠不改任何数值 */
export const PETS_COPY = {
  eyebrow: '伙伴',
  title: '我的伙伴',
  subtitle: '成长账本共用：累计天数、亲密度、阶段、星星与成就都不随换宠改变。',
  entry: '换一只陪你',
  entryMeta: (owned: number, total: number) => `已解锁 ${owned}/${total} 只`,
  current: '在场',
  locked: '未解锁',
  unlockAt: (days: number) => `累计打卡 ${days} 天解锁`,
  togetherDays: (days: number) => `一起走过 ${days} 天`,
  feedCount: (count: number) => `喂过 ${count} 顿`,
  maxStage: (stage: number) => `见过最高阶段 ${stage}`,
  moodSame: '今天所有伙伴同一心情档，只有在场的那只会说话。',
  renameTitle: '给它改个名字',
  renameLabel: '名字',
  renamePlaceholder: '最多 8 个字',
  renameInvalid: '名字不能为空，最多 8 个字',
  renameSaved: (name: string) => `以后就叫${name}了`,
  switchToast: (name: string) => `现在是${name}陪你`,
  switchUndo: '换回',
  switchUndone: (name: string) => `换回${name}了`,
  switchSame: '它已经在场了',
  switchLocked: (name: string, days: number) => `${name}还要累计打卡 ${days} 天`,
  shareHint: '月报与分享图取「当月在场最久」的伙伴。',
  codexTitle: '伙伴',
  codexHint: '累计天数解锁，换宠不改任何数值',
  codexOwned: '已解锁',
  codexLocked: (days: number) => `累计 ${days} 天`,
} as const

/** 进阶仪式：光效期间只出现极短的两行字 */
export const STAGE_UP_COPY = {
  badge: '阶段解锁',
  subtitle: EMOTION_COPY.evolution,
} as const

/**
 * 每月回顾：完整 4 屏 + 低活跃轻量卡。
 * 轻量卡不出现完成率、中断次数、环比等打击性数字。
 */
export const REVIEW_COPY = {
  title: '每月回顾',
  slogan: '每天一小口，它慢慢长大',
  entryHint: '每月 1 日 06:00 后首次打开自动出现一次；之后随时可回看',
  saveImage: '保存分享图',
  regenerate: '重新生成',
  shareTitle: '分享这张月报',
  shareHint: '分享图只包含天数、连续、喂养次数、宠物形态与勋章，不含习惯名称、时段与补签记录。',
  petNameToggle: '在分享图上显示宠物名',
  petNameOff: '默认隐藏',
  skip: '跳过',
  close: '关闭',
  lightTitle: '这个月你来得少',
  lightBody: '它没生气，毛还在。',
  lightAction: '今天开始也不晚',
  noData: '还没有可回顾的月份，先打几天卡吧。',
  invalidMonth: '这个月份还没有月报。',
  dayUnit: (days: number) => `${days} 天`,
  feedUnit: (count: number) => `${count} 顿`,
  percent: (rate: number) => `${Math.round(rate * 100)}%`,
  improved: (name: string, delta: number) => `最有进步：${name}（+${Math.round(delta * 100)}%）`,
  needsCare: (name: string, rate: number) => `最需要照顾：${name}（${Math.round(rate * 100)}%）`,
  firstMonth: '这是第一个完整月，还没有上月可以对比。',
  noImproved: '这个月没有明显进步的习惯，下个月再看。',
  noNeedsCare: '每个习惯都还算稳，没有特别需要照顾的。',
  peakHour: (range: string) => `最常在 ${range} 打卡`,
  points: (earned: number, spent: number, balance: number) =>
    `积分 +${earned} / -${spent} · 月末 ${balance}`,
  stars: (earned: number, spent: number, balance: number) =>
    `星星 +${earned} / -${spent} · 月末 ${balance}`,
  intimacy: (delta: number) => `亲密度 ${delta >= 0 ? '+' : ''}${delta}`,
  achievements: (count: number) => `本月解锁 ${count} 枚勋章`,
  noAchievements: '这个月没解锁新勋章，旧的也都还在。',
  /** 第 4 屏结尾：按情绪档位选语气，只有产品吐槽，不含用户数据 */
  taglines: {
    happy: '又是一整个月。它胖了，你也是（指打卡记录）。',
    normal: '一个月过去了。它没跑，这事儿挺不容易。',
    down: '这个月来得不算多。位置一直在，毛也没凉。',
    sad: '好久没见。它把碗摆好了，没有怪你。',
  } satisfies Record<Mood, string>,
} as const
