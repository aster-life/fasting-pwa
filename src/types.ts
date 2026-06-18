export type DayMode = 'omad' | '16:8' | 'free' | 'rest'

export interface DayConfig {
  mode: DayMode
  // 進食開始時間 "07:00"
  eatStart: string
  // 進食結束時間（16:8 才用）"15:00"
  eatEnd: string
}

// 0=週日, 1=週一, ..., 6=週六
export type WeekPlan = Record<number, DayConfig>

export interface DayOverride {
  date: string       // "2026-05-19"
  eatStart: string   // 覆蓋開始時間
  eatEnd: string     // 覆蓋結束時間
}

export interface DailyLog {
  date: string       // "2026-05-19"
  actualStart: string
  actualEnd: string
}

export interface WeekPlanTemplate {
  id: string       // timestamp string as unique key
  name: string
  plan: WeekPlan
}

export interface AppSettings {
  weekPlan: WeekPlan
  templates: WeekPlanTemplate[]
  notifyBefore: number
  notifyEnabled: boolean
  todayOverride: DayOverride | null
  logs: Record<string, DailyLog>  // key = date string
  trackingStartDate: string | null  // "YYYY-MM-DD"，第一次使用的日期
}

export const DEFAULT_WEEK_PLAN: WeekPlan = {
  0: { mode: 'rest',  eatStart: '12:00', eatEnd: '20:00' }, // 週日緩衝
  1: { mode: '16:8',  eatStart: '07:00', eatEnd: '15:00' }, // 週一
  2: { mode: 'omad',  eatStart: '07:00', eatEnd: '08:00' }, // 週二
  3: { mode: '16:8',  eatStart: '07:00', eatEnd: '15:00' }, // 週三
  4: { mode: 'omad',  eatStart: '07:00', eatEnd: '08:00' }, // 週四
  5: { mode: '16:8',  eatStart: '15:00', eatEnd: '23:00' }, // 週五聚餐版
  6: { mode: 'free',  eatStart: '08:00', eatEnd: '22:00' }, // 週六放縱
}

export const DEFAULT_SETTINGS: AppSettings = {
  weekPlan: DEFAULT_WEEK_PLAN,
  templates: [
    { id: 'default', name: '預設計畫', plan: DEFAULT_WEEK_PLAN },
  ],
  notifyBefore: 15,
  notifyEnabled: false,
  todayOverride: null,
  logs: {},
  trackingStartDate: null,
}

export const MODE_LABEL: Record<DayMode, string> = {
  omad: 'OMAD',
  '16:8': '16:8',
  free: '放縱日',
  rest: '緩衝日',
}

export const MODE_COLOR: Record<DayMode, string> = {
  omad: 'text-orange-400',
  '16:8': 'text-blue-400',
  free: 'text-green-400',
  rest: 'text-slate-400',
}

export const DAY_NAMES = ['週日', '週一', '週二', '週三', '週四', '週五', '週六']
