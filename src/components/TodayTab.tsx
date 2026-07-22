import { useState, useEffect } from 'react'
import type { AppSettings } from '../types'
import { DAY_NAMES, MODE_LABEL, MODE_COLOR } from '../types'
import { TimeInput } from './TimeInput'
import {
  getStatus, formatCountdown,
  getEffectiveConfig, todayDateStr,
} from '../utils'

interface Props {
  settings: AppSettings
  onUpdate: (settings: AppSettings) => void
  onFlushSave: (s: AppSettings) => void
}

export function TodayTab({ settings, onUpdate, onFlushSave }: Props) {
  const [, setTick] = useState(0)

  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), 1_000)
    return () => clearInterval(id)
  }, [])

  const dayOfWeek = new Date().getDay()
  const baseConfig = settings.weekPlan[dayOfWeek]
  const config = getEffectiveConfig(settings)

  // 昨日 eatEnd，供進食前顯示累積斷食時間
  // free/rest 無 log → 代表未手動記錄，不以計畫推算（避免誤導）
  const prevDayEatEnd = (() => {
    const yesterdayPlan = settings.weekPlan[(dayOfWeek + 6) % 7]
    const d = new Date(); d.setDate(d.getDate() - 1)
    const yDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    const yLog = settings.logs[yDate]
    if (yLog?.actualEnd) return yLog.actualEnd
    if (yesterdayPlan.mode === 'free' || yesterdayPlan.mode === 'rest') return undefined
    return yesterdayPlan.eatEnd
  })()

  const hasOverride = settings.todayOverride?.date === todayDateStr()
  const today = DAY_NAMES[dayOfWeek]
  const status = getStatus(config, prevDayEatEnd, hasOverride)

  const ringColor = status.canEat
    ? 'border-green-400 shadow-green-400/30'
    : 'border-slate-600 shadow-slate-600/20'
  const bgGlow = status.canEat ? 'bg-green-500/10' : 'bg-slate-800/50'

  // 更新 override 並同步寫入 log（實際記錄），立即 flush 避免 debounce 期間關 app 遺失
  function applyOverride(eatStart: string, eatEnd: string) {
    const date = todayDateStr()
    const next = {
      ...settings,
      todayOverride: { date, eatStart, eatEnd },
      logs: {
        ...settings.logs,
        [date]: { date, actualStart: eatStart, actualEnd: eatEnd },
      },
    }
    onUpdate(next)
    onFlushSave(next)
  }

  // 清除 override，回到週計畫（同步移除今日 log，避免成就用到舊數值）
  function clearOverride() {
    const date = todayDateStr()
    const { [date]: _removed, ...restLogs } = settings.logs
    const next = { ...settings, todayOverride: null, logs: restLogs }
    onUpdate(next)
    onFlushSave(next)
  }

  return (
    <div className="flex flex-col items-center gap-5 px-4 pt-8 pb-40">
      {/* 日期 & 模式 */}
      <div className="text-center">
        <p className="text-slate-400 text-sm">{today}</p>
        <p className={`text-lg font-semibold ${MODE_COLOR[config.mode]}`}>
          {MODE_LABEL[config.mode]}
          {hasOverride && <span className="text-slate-500 text-sm font-normal ml-1">（今日調整）</span>}
        </p>
      </div>

      {/* 主要狀態圓環 */}
      <div className={`relative w-52 h-52 rounded-full border-4 ${ringColor} shadow-2xl ${bgGlow} flex flex-col items-center justify-center gap-1 transition-all duration-500`}>
        <span className="text-4xl">{status.canEat ? '🍽️' : '💧'}</span>
        <span className={`text-base font-bold text-center px-4 leading-tight ${status.canEat ? 'text-green-300' : 'text-slate-300'}`}>
          {status.label}
        </span>
      </div>

      {/* 倒數計時 */}
      {(status.countMode === 'countdown' ? status.nextSeconds > 0 : true) &&
        status.nextLabel !== '' && (
        <div className="bg-slate-800 rounded-2xl px-6 py-4 text-center w-full max-w-xs">
          <p className="text-slate-400 text-sm mb-2">{status.nextLabel}</p>
          <p className={`text-4xl font-mono font-bold tracking-widest tabular-nums ${
            status.countMode === 'elapsed' ? 'text-orange-300' : 'text-white'
          }`}>
            {formatCountdown(
              status.countMode === 'elapsed' ? status.elapsedSeconds : status.nextSeconds
            )}
          </p>
        </div>
      )}

      {/* 今日進食窗口（可直接調整） */}
      {(
        <div className="bg-slate-800 rounded-2xl px-5 py-4 w-full max-w-xs space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-slate-400 text-xs uppercase tracking-wider">今日進食窗口</p>
            {hasOverride && (
              <button onClick={clearOverride} className="text-slate-500 text-xs hover:text-slate-300 transition-colors">
                還原計畫 ↺
              </button>
            )}
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <label className="text-slate-500 text-xs block mb-1">開始進食</label>
              <TimeInput
                value={config.eatStart}
                onChange={v => applyOverride(v, config.eatEnd)}
                className={`bg-slate-700 rounded-xl border ${
                  hasOverride && config.eatStart !== baseConfig.eatStart
                    ? 'text-yellow-300 border-yellow-500/40'
                    : 'text-white border-slate-600'
                }`}
              />
            </div>
            <div className="flex-1">
              <label className="text-slate-500 text-xs block mb-1">停止進食</label>
              <TimeInput
                value={config.eatEnd}
                onChange={v => applyOverride(config.eatStart, v)}
                className={`bg-slate-700 rounded-xl border ${
                  hasOverride && config.eatEnd !== baseConfig.eatEnd
                    ? 'text-yellow-300 border-yellow-500/40'
                    : 'text-white border-slate-600'
                }`}
              />
            </div>
          </div>
        </div>
      )}

      {/* 破食提醒 */}
      {status.canEat && config.mode === 'omad' && (
        <div className="bg-orange-500/10 border border-orange-500/30 rounded-2xl px-4 py-3 w-full max-w-xs">
          <p className="text-orange-300 text-sm font-medium mb-1">⚡ 破食提醒</p>
          <p className="text-orange-200/70 text-xs leading-relaxed">
            先吃蛋白質（蛋、肉）墊底，等 20 分鐘再吃主食。不要一開始就狂吃碳水。
          </p>
        </div>
      )}

    </div>
  )
}
