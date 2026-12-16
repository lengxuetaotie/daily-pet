/**
 * 分享图渲染：只接受 ShareCardData（白名单 DTO），不读取任何页面 state。
 * 同一份 Canvas 既用于预览也用于导出 PNG，保证所见即所得。
 */

import { STAGE_LABELS } from '@/constants/score'
import type { AchievementRarity } from '@/domain/achievements'
import type { ShareCardData } from '@/domain/shareCard'
import type { PetRoleId } from '@/domain/types'
import { PET_AURA_COLORS, PET_COLORS } from '@/ui/theme/tokens'

const WIDTH = 1080
const HEIGHT = 1440
const PADDING = 80
const INK = '#1F2329'
const SUB = '#646566'
const MUTED = '#696B6F'

const RARITY_COLORS: Record<AchievementRarity, string> = {
  common: '#9AA7B1',
  rare: '#1989FA',
  epic: '#7232DD',
  legendary: '#D08A2F',
}

function clampStage(stageIndex: number): number {
  return Math.min(Math.max(Math.trunc(stageIndex), 0), STAGE_LABELS.length - 1)
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  let current = ''
  for (const char of text) {
    const next = current + char
    if (ctx.measureText(next).width > maxWidth && current) {
      lines.push(current)
      current = char
    } else {
      current = next
    }
  }
  if (current) lines.push(current)
  return lines
}

function drawPet(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  centerY: number,
  stage: number,
  role: PetRoleId = 'mochi',
) {
  const aura = PET_AURA_COLORS[stage] ?? PET_AURA_COLORS[0]
  ctx.save()
  ctx.fillStyle = aura
  ctx.beginPath()
  ctx.arc(centerX, centerY, 250, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = 'rgba(47, 42, 36, 0.08)'
  ctx.beginPath()
  ctx.ellipse(centerX, centerY + 168, 150, 26, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()

  if (role === 'seal') drawSeal(ctx, centerX, centerY, stage)
  else if (role === 'bird') drawBird(ctx, centerX, centerY, stage)
  else if (role === 'snake') drawSnake(ctx, centerX, centerY, stage)
  else drawMochi(ctx, centerX, centerY, stage)

  // 阶段徽记
  ctx.save()
  ctx.fillStyle = SUB
  ctx.font = '500 30px system-ui, -apple-system, "PingFang SC", sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(`「${STAGE_LABELS[stage]}」`, centerX, centerY + 224)
  ctx.textAlign = 'left'
  ctx.restore()
}

function drawMochi(ctx: CanvasRenderingContext2D, centerX: number, centerY: number, stage: number) {
  ctx.save()
  const body = ctx.createLinearGradient(0, centerY - 170, 0, centerY + 160)
  body.addColorStop(0, PET_COLORS.bodyTop)
  body.addColorStop(0.55, PET_COLORS.bodyMid)
  body.addColorStop(1, PET_COLORS.bodyBottom)
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.ellipse(centerX, centerY, 176, 152, 0, 0, Math.PI * 2)
  ctx.fill()

  // 耳朵：阶段越高越立，0–1 为豆点耳
  const earLift = 22 + stage * 12
  const earSize = 30 + stage * 8
  for (const side of [-1, 1]) {
    const earX = centerX + side * 108
    const earY = centerY - 138 - earLift
    ctx.fillStyle = PET_COLORS.ear
    ctx.beginPath()
    ctx.ellipse(earX, earY, earSize, earSize * 1.15, side * 0.18, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = PET_COLORS.innerEar
    ctx.beginPath()
    ctx.ellipse(earX, earY, earSize * 0.48, earSize * 0.62, side * 0.18, 0, Math.PI * 2)
    ctx.fill()
  }

  // 尾巴绒球：阶段 2 起出现，数量 = 阶段 - 0
  for (let index = 0; index < Math.max(0, stage); index += 1) {
    ctx.fillStyle = PET_COLORS.bodyBottom
    ctx.beginPath()
    ctx.arc(centerX + 168 + index * 36, centerY + 72 - index * 18, 30 - index * 4, 0, Math.PI * 2)
    ctx.fill()
  }

  drawFace(ctx, centerX, centerY, 62)
  ctx.restore()
}

/** 海豹：横向水滴 + 鳍 + 尾鳍 + 吻斑 */
function drawSeal(ctx: CanvasRenderingContext2D, centerX: number, centerY: number, stage: number) {
  ctx.save()
  const body = ctx.createLinearGradient(0, centerY - 150, 0, centerY + 150)
  body.addColorStop(0, PET_COLORS.bodyTop)
  body.addColorStop(0.55, PET_COLORS.bodyMid)
  body.addColorStop(1, PET_COLORS.bodyBottom)
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.ellipse(centerX, centerY + 10, 190, 140, 0, 0, Math.PI * 2)
  ctx.fill()

  // 尾鳍：右下，随阶段变大
  ctx.fillStyle = PET_COLORS.bodyBottom
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(
      centerX + 170 + side * 18,
      centerY + 110,
      34 + stage * 5,
      60 + stage * 6,
      side * 0.5,
      0,
      Math.PI * 2,
    )
    ctx.fill()
  }
  // 鳍肢：两侧
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(centerX + side * 160, centerY + 60, 22, 52 + stage * 4, side * 0.45, 0, Math.PI * 2)
    ctx.fill()
  }

  // 吻部亮斑 + 鼻
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)'
  ctx.beginPath()
  ctx.ellipse(centerX, centerY + 52, 80, 26, 0, 0, Math.PI * 2)
  ctx.fill()

  drawFace(ctx, centerX, centerY - 6, 60)
  ctx.fillStyle = PET_COLORS.ink
  ctx.beginPath()
  ctx.ellipse(centerX, centerY + 34, 11, 7, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** 豆豆雀：头身分离 + 喙 + 羽冠 + 尾羽 */
function drawBird(ctx: CanvasRenderingContext2D, centerX: number, centerY: number, stage: number) {
  ctx.save()
  const body = ctx.createLinearGradient(0, centerY - 40, 0, centerY + 200)
  body.addColorStop(0, PET_COLORS.bodyTop)
  body.addColorStop(0.6, PET_COLORS.bodyMid)
  body.addColorStop(1, PET_COLORS.bodyBottom)

  // 尾羽
  ctx.fillStyle = PET_COLORS.bodyBottom
  for (let index = 0; index <= stage; index += 1) {
    ctx.beginPath()
    ctx.ellipse(
      centerX + 120 + index * 16,
      centerY + 132 - index * 18,
      46 - index * 6,
      18,
      0.5 + index * 0.3,
      0,
      Math.PI * 2,
    )
    ctx.fill()
  }

  // 身体
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.ellipse(centerX, centerY + 96, 132, 126 + stage * 6, 0, 0, Math.PI * 2)
  ctx.fill()

  // 翅
  for (const side of [-1, 1]) {
    ctx.fillStyle = PET_COLORS.ear
    ctx.beginPath()
    ctx.ellipse(centerX + side * 104, centerY + 76, 34, 82 + stage * 6, side * 0.32, 0, Math.PI * 2)
    ctx.fill()
  }

  // 头
  const headY = centerY - 70
  const headR = 100 + stage * 8
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.ellipse(centerX, headY, headR, headR * 0.96, 0, 0, Math.PI * 2)
  ctx.fill()

  // 羽冠
  ctx.fillStyle = PET_COLORS.bodyTop
  for (let index = 0; index < 1 + stage; index += 1) {
    ctx.beginPath()
    ctx.ellipse(
      centerX + (index - stage / 2) * 26,
      headY - headR - 18,
      14,
      34 + index * 6,
      (index - stage / 2) * 0.22,
      0,
      Math.PI * 2,
    )
    ctx.fill()
  }

  // 喙
  ctx.fillStyle = '#F6A45C'
  ctx.beginPath()
  ctx.moveTo(centerX - 26, headY + 34)
  ctx.lineTo(centerX + 26, headY + 34)
  ctx.lineTo(centerX, headY + 34 + 46 + stage * 3)
  ctx.closePath()
  ctx.fill()

  // 眼睛
  ctx.fillStyle = PET_COLORS.ink
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(centerX + side * 46, headY - 6, 12, 16, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = PET_COLORS.highlight
  ctx.beginPath()
  ctx.ellipse(centerX - 38, headY - 16, 5, 7, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** 盘豆蛇：盘圈 + 躯干 + 头 */
function drawSnake(ctx: CanvasRenderingContext2D, centerX: number, centerY: number, stage: number) {
  ctx.save()
  const body = ctx.createLinearGradient(0, centerY - 160, 0, centerY + 200)
  body.addColorStop(0, PET_COLORS.bodyTop)
  body.addColorStop(0.55, PET_COLORS.bodyMid)
  body.addColorStop(1, PET_COLORS.bodyBottom)

  // 盘圈
  ctx.fillStyle = PET_COLORS.bodyMid
  for (let index = 0; index < 1 + Math.floor(stage / 2); index += 1) {
    ctx.beginPath()
    ctx.ellipse(centerX, centerY + 150 - index * 26, 150 - index * 24, 56 - index * 8, 0, 0, Math.PI * 2)
    ctx.fill()
  }

  // 躯干
  ctx.fillStyle = body
  ctx.beginPath()
  ctx.ellipse(centerX, centerY + 30, 46 + stage * 4, 116 + stage * 8, 0, 0, Math.PI * 2)
  ctx.fill()

  // 头
  const headY = centerY - 120 - stage * 6
  const headR = 76 + stage * 6
  ctx.beginPath()
  ctx.ellipse(centerX, headY, headR, headR * 0.85, 0, 0, Math.PI * 2)
  ctx.fill()

  // 额角：阶段 4
  if (stage === 3) {
    ctx.fillStyle = '#F2C14E'
    ctx.beginPath()
    ctx.moveTo(centerX - 68, headY - 6)
    ctx.lineTo(centerX - 118, headY - 40)
    ctx.lineTo(centerX - 84, headY - 62)
    ctx.closePath()
    ctx.fill()
  }

  drawFace(ctx, centerX, headY, 40)
  ctx.restore()
}

/** 共用表情：双眼 + 腮红 + 高光 */
function drawFace(ctx: CanvasRenderingContext2D, centerX: number, centerY: number, gap: number) {
  ctx.fillStyle = PET_COLORS.ink
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(centerX + side * gap, centerY - 6, 13, 17, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = PET_COLORS.blush
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(centerX + side * (gap + 46), centerY + 46, 26, 15, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = PET_COLORS.highlight
  ctx.beginPath()
  ctx.ellipse(centerX - gap + 10, centerY - 18, 6, 8, 0, 0, Math.PI * 2)
  ctx.fill()
}

export function renderShareCard(
  data: ShareCardData,
  role: PetRoleId = 'mochi',
): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  const stage = clampStage(data.stageIndex)
  const background = ctx.createLinearGradient(0, 0, 0, HEIGHT)
  background.addColorStop(0, '#FDFBF5')
  background.addColorStop(0.65, '#F7F8FA')
  background.addColorStop(1, '#F0FBF5')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  ctx.textAlign = 'left'
  ctx.fillStyle = INK
  ctx.font = '700 44px system-ui, -apple-system, "PingFang SC", sans-serif'
  ctx.fillText(data.product, PADDING, 120)
  ctx.fillStyle = MUTED
  ctx.font = '400 26px system-ui, -apple-system, "PingFang SC", sans-serif'
  ctx.fillText(data.slogan, PADDING, 168)

  ctx.fillStyle = INK
  ctx.font = '700 76px system-ui, -apple-system, "PingFang SC", sans-serif'
  ctx.fillText(data.monthLabel, PADDING, 300)

  drawPet(ctx, WIDTH / 2, 610, stage, role)

  if (data.petName) {
    ctx.fillStyle = INK
    ctx.font = '600 38px system-ui, -apple-system, "PingFang SC", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText(data.petName, WIDTH / 2, 950)
    ctx.textAlign = 'left'
  }

  const stats: { label: string; value: string }[] = [
    { label: '打卡', value: `${data.days} 天` },
    { label: '最长连续', value: `${data.longestStreak} 天` },
    { label: '喂养', value: `${data.feedCount} 顿` },
  ]
  const columnWidth = (WIDTH - PADDING * 2) / stats.length
  stats.forEach((stat, index) => {
    const x = PADDING + columnWidth * index
    ctx.fillStyle = MUTED
    ctx.font = '400 28px system-ui, -apple-system, "PingFang SC", sans-serif'
    ctx.fillText(stat.label, x, 1040)
    ctx.fillStyle = INK
    ctx.font = '700 64px system-ui, -apple-system, "PingFang SC", sans-serif'
    ctx.fillText(stat.value, x, 1116)
  })

  if (data.badges.length > 0) {
    ctx.fillStyle = SUB
    ctx.font = '500 28px system-ui, -apple-system, "PingFang SC", sans-serif'
    ctx.fillText('本月勋章', PADDING, 1210)

    const badges = data.badges.slice(0, 4)
    const badgeWidth = 150
    badges.forEach((badge, index) => {
      const x = PADDING + index * (badgeWidth + 40)
      ctx.fillStyle = RARITY_COLORS[badge.rarity]
      ctx.beginPath()
      ctx.arc(x + 28, 1262, 28, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = '#FFFFFF'
      ctx.font = '700 26px system-ui, -apple-system, "PingFang SC", sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('★', x + 28, 1272)
      ctx.textAlign = 'left'
      ctx.fillStyle = SUB
      ctx.font = '400 24px system-ui, -apple-system, "PingFang SC", sans-serif'
      ctx.fillText(badge.name.slice(0, 6), x, 1322)
    })
  }

  ctx.fillStyle = '#3F7D5A'
  ctx.font = '500 30px system-ui, -apple-system, "PingFang SC", sans-serif'
  const lines = wrapText(ctx, data.tagline, WIDTH - PADDING * 2)
  lines.slice(0, 2).forEach((line, index) => {
    ctx.fillText(line, PADDING, 1382 + index * 40)
  })

  return canvas
}

/** 导出 PNG 文件名：只含月份，不携带任何习惯信息 */
export function shareCardFileName(monthKey: string): string {
  return `ririwei-review-${monthKey}.png`
}
