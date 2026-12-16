import { describe, expect, it } from 'vitest'

import { DEFAULT_PET_NAME, APP_TITLE } from '@/constants/app'
import {
  BACKUP_COPY,
  EMOTION_COPY,
  FEEDBACK_COPY,
  MISSED_COPY,
  NOTIFICATION_COPY,
  ONBOARDING_COPY,
  describeBackupReminder,
  resolveMoodCopy,
} from '@/constants/copy'

const BANNED = /必须|失败|懒|欠|惩罚|又忘|坚持不住|丢人|废物|没救了|活该|垃圾|蠢|笨死|催你/

describe('产品文案', () => {
  it('应用名与宠物默认名已统一定稿', () => {
    expect(APP_TITLE).toBe('日日喂')
    expect(DEFAULT_PET_NAME).toBe('糯米')
  })

  it('轻搞怪主调的样例文案保持一致', () => {
    expect(FEEDBACK_COPY.checkin).toBe('打卡成功。它假装不在乎，其实尾巴摇得挺快。')
    expect(MISSED_COPY).toBe('昨天你放我鸽子。行吧，我记性好，但我原谅你。')
    expect(FEEDBACK_COPY.feed(1, '基础干粮', 10)).toContain(
      '吃完了。它还想要，但它不说，它就这么看着你。',
    )
    expect(NOTIFICATION_COPY).toEqual({
      title: '喂——在吗',
      body: '你再不来，我要开始啃桌角了。',
    })
  })

  it('三个情绪节点用温柔档，且不出现指责或羞辱词', () => {
    for (const line of [
      EMOTION_COPY.streakBroken,
      EMOTION_COPY.longGap,
      EMOTION_COPY.comeback,
      EMOTION_COPY.evolution,
    ]) {
      expect(line.length).toBeGreaterThan(0)
      expect(line).not.toMatch(BANNED)
      // 温柔档不沿用主调的搞怪梗，避免像换了个角色
      expect(line).not.toMatch(/啃桌角|放我鸽子|假装|它不说/)
    }
  })

  it('引导、反馈与通知文案都不含羞辱 / 催命 / 惩罚式表达', () => {
    const onboardingLines = [
      ONBOARDING_COPY.welcome.text,
      ONBOARDING_COPY.pet.text,
      ONBOARDING_COPY.habit.text,
      ONBOARDING_COPY.reminder.text,
      ONBOARDING_COPY.reminder.webHint,
      ONBOARDING_COPY.reminder.nativeHint,
      ONBOARDING_COPY.done.giftText,
      ...ONBOARDING_COPY.done.guides.map((guide) => `${guide.label}${guide.text}`),
    ]
    const feedbackLines = [
      FEEDBACK_COPY.checkin,
      FEEDBACK_COPY.checkinPoints(15, 15),
      FEEDBACK_COPY.checkinAll(15, 25),
      FEEDBACK_COPY.countProgress(3, 8),
      FEEDBACK_COPY.feed(1, '基础干粮', 10),
      FEEDBACK_COPY.feedFull,
      FEEDBACK_COPY.feedOutOfStock,
      FEEDBACK_COPY.restockTitle,
      FEEDBACK_COPY.restockDismissed,
    ]

    for (const line of [...onboardingLines, ...feedbackLines]) {
      expect(line).not.toMatch(BANNED)
    }
  })

  it('心情文案按间隔切换：撒娇 → 断签温柔 → 久别温柔', () => {
    expect(resolveMoodCopy({ mood: 'normal', gap: null })).not.toMatch(BANNED)
    expect(resolveMoodCopy({ mood: 'happy', gap: 1 })).toContain('尾巴')
    expect(resolveMoodCopy({ mood: 'normal', gap: 2 })).toBe(MISSED_COPY)
    expect(resolveMoodCopy({ mood: 'down', gap: 5 })).toBe(EMOTION_COPY.streakBroken)
    expect(resolveMoodCopy({ mood: 'sad', gap: 20 })).toBe(EMOTION_COPY.longGap)
  })

  it('备份提醒走温柔档，不催命也不谈惩罚', () => {
    const lines = [
      BACKUP_COPY.sectionSubtitle,
      BACKUP_COPY.neverExported,
      BACKUP_COPY.reminderGentle(14),
      BACKUP_COPY.reminderGentleNever,
      BACKUP_COPY.reminderSofter(31),
      BACKUP_COPY.reminderSofterNever,
      BACKUP_COPY.dismissed,
      BACKUP_COPY.importNote,
      BACKUP_COPY.importMismatch,
      ...BACKUP_COPY.migrateSteps,
      describeBackupReminder({ tone: 'gentle', daysSince: 15, neverExported: false }),
      describeBackupReminder({ tone: 'softer', daysSince: 40, neverExported: true }),
    ]

    for (const line of lines) {
      expect(line.length).toBeGreaterThan(0)
      expect(line).not.toMatch(BANNED)
    }
  })

  it('备份提醒按档位选文案：未到档位不出现任何提示', () => {
    expect(describeBackupReminder({ tone: 'none', daysSince: 3, neverExported: true })).toBe('')
    expect(
      describeBackupReminder({ tone: 'gentle', daysSince: 15, neverExported: false }),
    ).toContain('15 天前')
    expect(
      describeBackupReminder({ tone: 'softer', daysSince: 31, neverExported: false }),
    ).toContain('不着急')
    expect(
      describeBackupReminder({ tone: 'gentle', daysSince: 8, neverExported: true }),
    ).toBe(BACKUP_COPY.reminderGentleNever)
  })
})
