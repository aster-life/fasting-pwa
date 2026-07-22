import type { AppSettings, DayConfig, DayMode, WeekPlan } from './types'
import type { DailyLog } from './types'

export function parseTime(timeStr: string): { h: number; m: number } {
  const [h, m] = timeStr.split(':').map(Number)
  return { h, m }
}

export function toMinutes(timeStr: string): number {
  const { h, m } = parseTime(timeStr)
  return h * 60 + m
}

export function nowMinutes(): number {
  const now = new Date()
  return now.getHours() * 60 + now.getMinutes()
}

export function nowSeconds(): number {
  const now = new Date()
  return now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds()
}

export interface FastingStatus {
  canEat: boolean
  label: string
  nextLabel: string
  nextSeconds: number   // 倒數（進食中：距離結束；斷食中等待開始：距離開始）
  elapsedSeconds: number // 累積斷食秒數（今日進食結束後才有意義）
  countMode: 'countdown' | 'elapsed'  // 顯示模式
  mode: DayMode
}

export function getStatus(config: DayConfig, prevDayEatEnd?: string, hasOverride?: boolean): FastingStatus {
  const now = nowSeconds()
  const mode = config.mode

  // 放縱日無人工調整：整天都是進食狀態，eatEnd 只供下一天斷食計算用
  if (mode === 'free' && !hasOverride) {
    return {
      canEat: true,
      label: '放縱日，盡情吃！',
      nextLabel: '',
      nextSeconds: 0,
      elapsedSeconds: 0,
      countMode: 'countdown',
      mode,
    }
  }

  const start = toMinutes(config.eatStart) * 60
  const end = toMinutes(config.eatEnd) * 60
  const eatLabel = mode === 'rest' ? '緩衝日，正常吃' : '進食窗口開放'

  if (now < start) {
    // 進食前：優先顯示昨日進食結束後的累積斷食時間
    const prevEnd = prevDayEatEnd ? toMinutes(prevDayEatEnd) * 60 : null
    const elapsed = prevEnd !== null ? (24 * 3600 - prevEnd + now) : 0
    return {
      canEat: false,
      label: '斷食中',
      nextLabel: elapsed > 0 ? '已斷食' : '距離開始進食',
      nextSeconds: elapsed > 0 ? 0 : start - now,
      elapsedSeconds: elapsed > 0 ? elapsed : 0,
      countMode: elapsed > 0 ? 'elapsed' : 'countdown',
      mode,
    }
  }

  if (now >= start && now < end) {
    return {
      canEat: true,
      label: eatLabel,
      nextLabel: '距離停止進食',
      nextSeconds: end - now,
      elapsedSeconds: 0,
      countMode: 'countdown',
      mode,
    }
  }

  // 今日進食結束：顯示斷食累積時間
  return {
    canEat: false,
    label: '今日進食結束',
    nextLabel: '已斷食',
    nextSeconds: 0,
    elapsedSeconds: now - end,
    countMode: 'elapsed',
    mode,
  }
}

export function formatCountdown(totalSeconds: number): string {
  if (totalSeconds <= 0) return '00:00:00'
  const h = Math.floor(totalSeconds / 3600)
  const m = Math.floor((totalSeconds % 3600) / 60)
  const s = totalSeconds % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

export function formatTime(timeStr: string): string {
  const { h, m } = parseTime(timeStr)
  const period = h < 12 ? '上午' : '下午'
  const displayH = h === 0 ? 12 : h > 12 ? h - 12 : h
  return `${period} ${displayH}:${m.toString().padStart(2, '0')}`
}

export function todayDateStr(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function getEffectiveConfig(settings: AppSettings): DayConfig {
  const dayOfWeek = new Date().getDay()
  const base = settings.weekPlan[dayOfWeek]
  const override = settings.todayOverride

  if (override && override.date === todayDateStr()) {
    return { ...base, eatStart: override.eatStart, eatEnd: override.eatEnd }
  }
  return base
}

export function minutesToTimeStr(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60) % 24
  const m = totalMinutes % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

function makeDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export interface MonthlyFastingBreakdown {
  omad: number
  fasting168: number
}

export function calcMonthlyFastingBreakdown(
  logs: Record<string, DailyLog>,
  weekPlan: WeekPlan,
  targetMonth?: string,
  trackingStartDate?: string | null
): MonthlyFastingBreakdown {
  const month = targetMonth ?? todayDateStr().slice(0, 7)
  const today = todayDateStr()
  const [year, monthNum] = month.split('-').map(Number)

  const result: MonthlyFastingBreakdown = { omad: 0, fasting168: 0 }
  const cursor = new Date(year, monthNum - 1, 1)
  const lastDay = new Date(year, monthNum, 0)

  while (cursor <= lastDay) {
    const dateStr = makeDateStr(cursor)
    if (dateStr > today) break
    if (trackingStartDate && dateStr < trackingStartDate) {
      cursor.setDate(cursor.getDate() + 1)
      continue
    }

    const dayOfWeek = cursor.getDay()
    const config = weekPlan[dayOfWeek]

    const log = logs[dateStr]

    // free/rest 無 log 記錄（未手動調整）→ 跳過
    if ((config.mode === 'free' || config.mode === 'rest') && !log) {
      cursor.setDate(cursor.getDate() + 1)
      continue
    }

    const actualEnd = log?.actualEnd ?? config.eatEnd

    // 今天：進食窗口還沒關閉，斷食尚未開始，不計入
    if (dateStr === today && nowMinutes() < toMinutes(actualEnd)) {
      cursor.setDate(cursor.getDate() + 1)
      continue
    }

    const nextDate = new Date(cursor)
    nextDate.setDate(nextDate.getDate() + 1)
    const nextDateStr = makeDateStr(nextDate)
    const nextDayOfWeek = nextDate.getDay()
    const nextLog = logs[nextDateStr]
    const nextEatStart = nextLog?.actualStart ?? weekPlan[nextDayOfWeek].eatStart

    const endMins = toMinutes(actualEnd)
    const startMins = toMinutes(nextEatStart)
    // 今天 eatEnd → 明天 eatStart，永遠跨午夜，不可用同日差值
    const fastMins = (24 * 60 - endMins) + startMins

    // 以實際斷食時數判定，不受 mode 限制
    if (fastMins >= 23 * 60) {
      result.omad++
    } else if (fastMins >= 16 * 60) {
      result.fasting168++
    }

    cursor.setDate(cursor.getDate() + 1)
  }
  return result
}

/** 保留舊介面供外部相容使用 */
export function calcMonthlyFastingCount(
  logs: Record<string, DailyLog>,
  weekPlan: WeekPlan,
  targetMonth?: string,
  trackingStartDate?: string | null
): number {
  const b = calcMonthlyFastingBreakdown(logs, weekPlan, targetMonth, trackingStartDate)
  return b.omad + b.fasting168
}

export interface TotalFastingBreakdown {
  omad: number
  fasting168: number
}

/** 歷史累計，分 OMAD / 16:8 兩條線 */
export function calcTotalFastingBreakdown(
  logs: Record<string, DailyLog>,
  weekPlan: WeekPlan,
  trackingStartDate?: string | null
): TotalFastingBreakdown {
  if (!trackingStartDate) return { omad: 0, fasting168: 0 }

  const today = todayDateStr()
  const [sy, sm] = trackingStartDate.slice(0, 7).split('-').map(Number)
  const [ty, tm] = today.slice(0, 7).split('-').map(Number)

  const total: TotalFastingBreakdown = { omad: 0, fasting168: 0 }
  let y = sy, m = sm
  while (y < ty || (y === ty && m <= tm)) {
    const monthKey = `${y}-${String(m).padStart(2, '0')}`
    const b = calcMonthlyFastingBreakdown(logs, weekPlan, monthKey, trackingStartDate)
    total.omad += b.omad
    total.fasting168 += b.fasting168
    m++
    if (m > 12) { m = 1; y++ }
  }
  return total
}

// 每次 session 開啟時呼叫：把 trackingStartDate 到昨天之間沒有 log 的日子，
// 用當時的 weekPlan 補上。因為改 plan 一定要先開 app，開 app 就先跑這個，
// 所以補入的 plan 必然是那段期間實際在用的 plan。
export function backfillMissingLogs(settings: AppSettings): AppSettings {
  if (!settings.trackingStartDate) return settings

  const today = todayDateStr()
  const [ty, tm, td] = today.split('-').map(Number)
  const todayDate = new Date(ty, tm - 1, td)

  const [sy, sm, sd] = settings.trackingStartDate.split('-').map(Number)
  const cursor = new Date(sy, sm - 1, sd)

  const updatedLogs = { ...settings.logs }
  let changed = false

  while (cursor < todayDate) {
    const dateStr = makeDateStr(cursor)

    if (!updatedLogs[dateStr]) {
      const dayOfWeek = cursor.getDay()
      const config = settings.weekPlan[dayOfWeek]
      updatedLogs[dateStr] = {
        date: dateStr,
        actualStart: config.eatStart,
        actualEnd: config.eatEnd,
      }
      changed = true
    }

    cursor.setDate(cursor.getDate() + 1)
  }

  if (!changed) return settings
  return { ...settings, logs: updatedLogs }
}

export function scheduleNotification(
  title: string,
  body: string,
  delayMinutes: number
) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return
  setTimeout(() => {
    new Notification(title, { body, icon: '/icon-192.png' })
  }, delayMinutes * 60 * 1000)
}
