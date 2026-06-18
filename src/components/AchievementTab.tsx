import { useState } from 'react'
import type { AppSettings } from '../types'
import { calcMonthlyFastingBreakdown, calcTotalFastingBreakdown } from '../utils'

interface Props {
  settings: AppSettings
}

const MONTHS_TO_SHOW = 3

function getMonthLabel(offset: number): string {
  const d = new Date()
  d.setMonth(d.getMonth() - offset)
  return d.toLocaleDateString('zh-TW', { year: 'numeric', month: 'long' })
}

function getMonthKey(offset: number): string {
  const d = new Date()
  d.setMonth(d.getMonth() - offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

interface Badge {
  threshold: number
  icon: string
  label: string
  color: string
}

const OMAD_BADGES: Badge[] = [
  { threshold: 1,   icon: '💧', label: '初嘗滋味', color: 'text-blue-400' },
  { threshold: 10,  icon: '🔥', label: '火力全開', color: 'text-orange-400' },
  { threshold: 30,  icon: '🏆', label: 'OMAD 達人', color: 'text-amber-400' },
  { threshold: 60,  icon: '👑', label: 'OMAD 王者', color: 'text-yellow-300' },
  { threshold: 100, icon: '💎', label: '傳奇斷食者', color: 'text-cyan-300' },
]

const FASTING168_BADGES: Badge[] = [
  { threshold: 1,   icon: '🌱', label: '輕食起步', color: 'text-green-400' },
  { threshold: 20,  icon: '⚡', label: '穩定燃脂', color: 'text-yellow-400' },
  { threshold: 50,  icon: '🏅', label: '16:8 達人', color: 'text-amber-400' },
  { threshold: 100, icon: '🎖️', label: '16:8 王者', color: 'text-yellow-300' },
  { threshold: 200, icon: '🌟', label: '16:8 傳奇', color: 'text-cyan-300' },
]

function getCurrentBadge(count: number, badges: Badge[]): Badge {
  const earned = [...badges].reverse().find(b => count >= b.threshold)
  return earned ?? { threshold: 0, icon: '😴', label: '尚未開始', color: 'text-slate-500' }
}

function getNextBadge(count: number, badges: Badge[]): Badge | null {
  return badges.find(b => count < b.threshold) ?? null
}

interface TrackCardProps {
  title: string
  subtitle: string
  count: number
  badges: Badge[]
}

function TrackCard({ title, subtitle, count, badges }: TrackCardProps) {
  const badge = getCurrentBadge(count, badges)
  const next = getNextBadge(count, badges)
  const progressFrom = badge.threshold
  const progressTo = next?.threshold ?? progressFrom
  const progressPct = next
    ? Math.round(((count - progressFrom) / (progressTo - progressFrom)) * 100)
    : 100

  return (
    <div className="bg-slate-800 rounded-2xl overflow-hidden">
      {/* 標題列 */}
      <div className="px-4 pt-4 pb-2 flex items-center justify-between">
        <div>
          <p className="text-white text-sm font-semibold">{title}</p>
          <p className="text-slate-500 text-xs">{subtitle}</p>
        </div>
        <div className="text-right">
          <p className="text-white text-2xl font-bold tabular-nums">
            {count}
            <span className="text-sm font-normal text-slate-400 ml-1">次</span>
          </p>
        </div>
      </div>

      {/* 當前徽章 */}
      <div className="px-4 pb-3 flex items-center gap-3">
        <span className="text-3xl">{badge.icon}</span>
        <p className={`text-sm font-bold ${badge.color}`}>{badge.label}</p>
      </div>

      {/* 進度條 */}
      {next && (
        <div className="px-4 pb-4">
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-slate-500 text-xs">
              {next.icon} {next.label}
            </p>
            <p className="text-slate-500 text-xs tabular-nums">
              {count} / {next.threshold}
            </p>
          </div>
          <div className="w-full bg-slate-700 rounded-full h-1.5 overflow-hidden">
            <div
              className="h-1.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-400 transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-slate-600 text-xs mt-1">還差 {next.threshold - count} 次</p>
        </div>
      )}

      {/* 里程碑展開列 */}
      <div className="border-t border-slate-700 px-4 py-3 space-y-2.5">
        {badges.map(milestone => {
          const unlocked = count >= milestone.threshold
          return (
            <div key={milestone.threshold} className={`flex items-center gap-2.5 ${unlocked ? '' : 'opacity-35'}`}>
              <span className="text-xl w-7 text-center">{milestone.icon}</span>
              <div className="flex-1">
                <p className={`text-xs font-medium ${unlocked ? 'text-white' : 'text-slate-400'}`}>
                  {milestone.label}
                </p>
                <p className="text-slate-600 text-xs">累計 {milestone.threshold} 次</p>
              </div>
              {unlocked
                ? <span className="text-green-400 text-xs shrink-0">✓</span>
                : <span className="text-slate-600 text-xs shrink-0 tabular-nums">{milestone.threshold - count} 次</span>
              }
            </div>
          )
        })}
      </div>
    </div>
  )
}

type TrackType = 'omad' | '168'

export function AchievementTab({ settings }: Props) {
  const [activeTrack, setActiveTrack] = useState<TrackType>('omad')
  const startMonth = settings.trackingStartDate?.slice(0, 7) ?? null

  const total = calcTotalFastingBreakdown(
    settings.logs,
    settings.weekPlan,
    settings.trackingStartDate
  )

  const months = Array.from({ length: MONTHS_TO_SHOW }, (_, i) => ({
    label: getMonthLabel(i),
    key: getMonthKey(i),
    breakdown: calcMonthlyFastingBreakdown(settings.logs, settings.weekPlan, getMonthKey(i), settings.trackingStartDate),
  })).filter(m => !startMonth || m.key >= startMonth)

  const isOmad = activeTrack === 'omad'
  const count = isOmad ? total.omad : total.fasting168
  const badges = isOmad ? OMAD_BADGES : FASTING168_BADGES
  const monthCount = (m: typeof months[0]) => isOmad ? m.breakdown.omad : m.breakdown.fasting168

  return (
    <div className="px-4 pt-6 pb-24 space-y-4">
      <h2 className="text-white font-semibold text-lg">斷食成就</h2>

      {/* Tab 切換 */}
      <div className="flex bg-slate-800 rounded-xl p-1 gap-1">
        {(['omad', '168'] as TrackType[]).map(track => {
          const label = track === 'omad' ? 'OMAD · 23hr+' : '16:8 · 16hr+'
          const active = activeTrack === track
          return (
            <button
              key={track}
              onClick={() => setActiveTrack(track)}
              className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
                active
                  ? 'bg-slate-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-300'
              }`}
            >
              {label}
            </button>
          )
        })}
      </div>

      {/* 成就卡（依 tab 切換） */}
      <TrackCard
        title={isOmad ? 'OMAD' : '16:8'}
        subtitle={isOmad ? '每日一餐 · 斷食 23hr+' : '時間限食 · 斷食 16hr+'}
        count={count}
        badges={badges}
      />

      {/* 近期月份紀錄 */}
      <div className="bg-slate-800 rounded-2xl p-4">
        <p className="text-slate-400 text-xs uppercase tracking-wider mb-3">近期紀錄</p>
        <div className="space-y-2.5">
          {months.map(m => (
            <div key={m.key} className="flex items-center justify-between">
              <span className="text-slate-300 text-sm">{m.label}</span>
              <div className="flex items-center gap-1">
                <span className="text-white font-bold tabular-nums text-sm">{monthCount(m)}</span>
                <span className="text-slate-500 text-xs">次</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
