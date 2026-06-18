import { useState } from 'react'
import type { AppSettings, DayConfig, DayMode, DailyLog } from '../types'
import { DAY_NAMES, MODE_LABEL, MODE_COLOR } from '../types'
import { TimeInput } from './TimeInput'

interface Props {
  settings: AppSettings
  onUpdate: (settings: AppSettings) => void
  onSave: (name: string) => void
}

const MODES: DayMode[] = ['omad', '16:8', 'free', 'rest']

const MODE_BG: Record<DayMode, string> = {
  omad: 'bg-orange-500/20 border-orange-500/50 text-orange-300',
  '16:8': 'bg-blue-500/20 border-blue-500/50 text-blue-300',
  free: 'bg-green-500/20 border-green-500/50 text-green-300',
  rest: 'bg-slate-700 border-slate-600 text-slate-400',
}


function toMins(t: string) {
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

function addHours(timeStr: string, hours: number): string {
  const total = toMins(timeStr) + hours * 60
  const h = Math.floor(total / 60) % 24
  const m = total % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

// 用下一天的 eatStart 計算實際斷食分鐘數（永遠跨午夜）
function calcFastingMins(eatEnd: string, nextEatStart: string): number {
  const endMins = toMins(eatEnd)
  const nextStartMins = toMins(nextEatStart)
  return (24 * 60 - endMins) + nextStartMins
}

function fmtHours(mins: number): string {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

// 24h 時間軸元件
function DayTimeline({ config, nextConfig, log, nextLog }: {
  config: DayConfig; nextConfig: DayConfig; log?: DailyLog; nextLog?: DailyLog
}) {
  const TOTAL = 24 * 60
  const startMins = toMins(config.eatStart)
  const endMins = toMins(config.eatEnd)
  // 隔天是放縱日且無 log → 不計畫斷食；有 log 表示有調整，仍可計算
  const nextIsFree = nextConfig.mode === 'free' && !nextLog
  const fastingMins = nextIsFree ? null : calcFastingMins(config.eatEnd, nextConfig.eatStart)

  // 實際斷食結束時間：優先用隔天的實際開始時間，沒有才用計畫值
  const actualNextStart = nextLog?.actualStart ?? nextConfig.eatStart
  // 放縱日有 log（有手動調整）時，視同一般日顯示時間軸
  const isFreeDay = config.mode === 'free' && !log

  // 進食窗口在今日 24h 軸上的位置
  const eatLeft = (startMins / TOTAL) * 100
  const eatWidth = ((endMins - startMins) / TOTAL) * 100

  return (
    <div className="space-y-1.5">
      {/* 時間軸：背景=斷食紅，進食窗口疊綠 */}
      <div className="relative h-5 rounded-lg overflow-hidden bg-red-400/20">
        {isFreeDay ? (
          <div className="absolute inset-0 bg-emerald-400/20 flex items-center justify-center">
            <span className="text-emerald-400 text-xs">全天</span>
          </div>
        ) : (
          <div
            className="absolute top-0 h-full bg-emerald-400/70"
            style={{ left: `${eatLeft}%`, width: `${eatWidth}%` }}
          />
        )}
      </div>

      {/* 時間標籤 */}
      <div className="flex justify-between text-slate-600 text-xs px-0.5">
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00</span>
        <span>18:00</span>
        <span>24:00</span>
      </div>

      {/* 計畫 & 斷食摘要 */}
      {!isFreeDay && (
        <div className="space-y-1 mt-0.5">
          {/* 計畫行 */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-emerald-400/50" />
              <span className="text-slate-500 text-xs">
                計畫 {config.eatStart} – {config.eatEnd}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className={`w-2 h-2 rounded-full ${nextIsFree ? 'bg-green-400/40' : 'bg-red-400/40'}`} />
              <span className="text-slate-500 text-xs">
                {nextIsFree ? (
                  <>斷食 {config.eatEnd} → <span className="text-green-400/60">隔日放縱日</span></>
                ) : (
                  <>斷食 {config.eatEnd} → 隔日 {nextConfig.eatStart}{'  '}{fmtHours(fastingMins!)}</>
                )}
              </span>
            </div>
          </div>

          {/* 實際行（有 log 才顯示） */}
          {log && (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="text-emerald-300 text-xs">
                  實際 {log.actualStart} – {log.actualEnd}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-red-400" />
                <span className="text-red-300 text-xs">
                  {nextIsFree ? (
                    <>斷食 {log.actualEnd} → <span className="text-green-400/80">隔日放縱日</span></>
                  ) : (
                    <>
                      斷食 {log.actualEnd} → 隔日 {actualNextStart}
                      {nextLog?.actualStart ? <span className="text-slate-500">（實）</span> : <span className="text-slate-600">（計）</span>}
                      {'  '}
                      <span className="text-white font-semibold">
                        {fmtHours(calcFastingMins(log.actualEnd, actualNextStart))}
                      </span>
                    </>
                  )}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function getDateStrForDay(targetDay: number): string {
  const now = new Date()
  const diff = targetDay - now.getDay()
  const d = new Date(now)
  d.setDate(now.getDate() + diff)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function WeekTab({ settings, onUpdate, onSave }: Props) {
  const today = new Date().getDay()
  const [saved, setSaved] = useState(false)
  const [showNameInput, setShowNameInput] = useState(false)
  const [saveName, setSaveName] = useState('')

  function openSave() {
    const d = new Date()
    setSaveName(`週計畫 ${d.getMonth() + 1}/${d.getDate()}`)
    setShowNameInput(true)
  }

  function confirmSave() {
    if (!saveName.trim()) return
    onSave(saveName.trim())
    setSaved(true)
    setShowNameInput(false)
    setTimeout(() => setSaved(false), 2000)
  }

  function updateDay(dayIndex: number, patch: Partial<DayConfig>) {
    const current = settings.weekPlan[dayIndex]
    const merged = { ...current, ...patch }

    if (merged.mode === '16:8' && (patch.eatStart !== undefined || patch.mode === '16:8')) {
      merged.eatEnd = addHours(merged.eatStart, 8)
    }
    if (merged.mode === 'omad' && (patch.eatStart !== undefined || patch.mode === 'omad')) {
      merged.eatEnd = addHours(merged.eatStart, 1)
    }

    onUpdate({
      ...settings,
      weekPlan: { ...settings.weekPlan, [dayIndex]: merged },
    })
  }

  const dayOrder = [1, 2, 3, 4, 5, 6, 0]

  return (
    <div className="px-4 pt-6 pb-24 space-y-3">
      <h2 className="text-white font-semibold text-lg mb-4">週計畫設定</h2>

      {dayOrder.map(dayIndex => {
        const config = settings.weekPlan[dayIndex]
        const nextDayIndex = (dayIndex + 1) % 7
        const nextConfig = settings.weekPlan[nextDayIndex]
        const isToday = dayIndex === today

        return (
          <div
            key={dayIndex}
            className={`bg-slate-800 rounded-2xl p-4 space-y-3 ${isToday ? 'ring-1 ring-slate-500' : ''}`}
          >
            {/* 星期 & 今天標記 */}
            <div className="flex items-center gap-2">
              <span className="text-white font-medium">{DAY_NAMES[dayIndex]}</span>
              {isToday && (
                <span className="text-xs bg-slate-600 text-slate-300 px-2 py-0.5 rounded-full">今天</span>
              )}
              <span className={`text-xs ml-auto ${MODE_COLOR[config.mode]}`}>
                {MODE_LABEL[config.mode]}
              </span>
            </div>

            {/* 模式選擇 */}
            <div className="grid grid-cols-4 gap-1.5">
              {MODES.map(mode => (
                <button
                  key={mode}
                  onClick={() => updateDay(dayIndex, { mode })}
                  className={`py-1.5 rounded-xl text-xs font-medium border transition-all ${
                    config.mode === mode
                      ? MODE_BG[mode]
                      : 'bg-slate-700/50 border-slate-700 text-slate-500'
                  }`}
                >
                  {MODE_LABEL[mode]}
                </button>
              ))}
            </div>

            {/* 時間設定 */}
            {config.mode !== 'free' && (
              <div className="flex gap-3 items-center">
                <div className="flex-1">
                  <label className="text-slate-500 text-xs block mb-1">開始進食</label>
                  <TimeInput
                    value={config.eatStart}
                    onChange={v => updateDay(dayIndex, { eatStart: v })}
                    className="w-full bg-slate-700 text-white rounded-xl border border-slate-600"
                  />
                </div>
                <div className="flex-1">
                  <label className="text-slate-500 text-xs block mb-1">
                    停止進食
                    {config.mode === '16:8' && <span className="text-slate-600 ml-1">（自動 +8h）</span>}
                    {config.mode === 'omad' && <span className="text-slate-600 ml-1">（自動 +1h）</span>}
                  </label>
                  {config.mode === '16:8' || config.mode === 'omad' ? (
                    <div className="w-full bg-slate-700/50 text-slate-400 rounded-xl px-3 py-2 text-sm border border-slate-700 cursor-default">
                      {config.eatEnd}
                    </div>
                  ) : (
                    <TimeInput
                      value={config.eatEnd}
                      onChange={v => updateDay(dayIndex, { eatEnd: v })}
                      className="w-full bg-slate-700 text-white rounded-xl border border-slate-600"
                    />
                  )}
                </div>
              </div>
            )}
            {config.mode === 'rest' && (
              <p className="text-slate-600 text-xs -mt-1">停食後開始計算斷食時間，銜接隔天進食</p>
            )}

            {/* 24h 時間軸 */}
            <DayTimeline
              config={config}
              nextConfig={nextConfig}
              log={settings.logs[getDateStrForDay(dayIndex)]}
              nextLog={settings.logs[getDateStrForDay(nextDayIndex)]}
            />
          </div>
        )
      })}

      {/* 儲存按鈕 */}
      <div className="sticky bottom-20 pt-2 space-y-2 bg-slate-900">
        {showNameInput ? (
          <div className="bg-slate-800 rounded-2xl p-4 space-y-3">
            <p className="text-slate-300 text-sm font-medium">儲存為模板</p>
            <input
              type="text"
              value={saveName}
              onChange={e => setSaveName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && confirmSave()}
              autoFocus
              className="w-full bg-slate-700 text-white text-sm px-3 py-2.5 rounded-xl border border-slate-600 outline-none focus:border-blue-500"
            />
            <div className="flex gap-2">
              <button
                onClick={() => setShowNameInput(false)}
                className="flex-1 py-2.5 rounded-xl text-sm text-slate-400 border border-slate-700 hover:bg-slate-700 transition-all"
              >
                取消
              </button>
              <button
                onClick={confirmSave}
                disabled={!saveName.trim()}
                className="flex-1 py-2.5 rounded-xl text-sm bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white transition-all"
              >
                確認儲存
              </button>
            </div>
          </div>
        ) : (
          <div className="flex justify-center">
            <button
              onClick={openSave}
              className={`px-8 py-3 rounded-2xl font-medium text-sm shadow-lg transition-all active:scale-95 ${
                saved ? 'bg-green-600 text-white' : 'bg-blue-600 hover:bg-blue-500 text-white'
              }`}
            >
              {saved ? '✓ 已儲存' : '儲存週計畫'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
