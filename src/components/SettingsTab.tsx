import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import type { AppSettings } from '../types'
import { DEFAULT_SETTINGS } from '../types'

interface Props {
  settings: AppSettings
  onUpdate: (settings: AppSettings) => void
  onFlushSave: (s: AppSettings) => void
  onSignOut: () => void
  user: User
}

export function SettingsTab({ settings, onUpdate, onFlushSave, onSignOut, user }: Props) {
  const templates = settings.templates ?? []
  const [pendingApply, setPendingApply] = useState<string | null>(null)
  const [showResetConfirm, setShowResetConfirm] = useState(false)
  const [applied, setApplied] = useState<string | null>(null)

  function applyTemplate(id: string) {
    const tpl = templates.find(t => t.id === id)
    if (!tpl) return
    const next = { ...settings, weekPlan: tpl.plan }
    onUpdate(next)
    onFlushSave(next)
    setPendingApply(null)
    setApplied(id)
    setTimeout(() => setApplied(null), 2000)
  }

  function deleteTemplate(id: string) {
    if (id === 'default') return
    const next = { ...settings, templates: templates.filter(t => t.id !== id) }
    onUpdate(next)
    onFlushSave(next)
  }

  async function requestNotification() {
    if (!('Notification' in window)) return
    const permission = await Notification.requestPermission()
    if (permission === 'granted') {
      onUpdate({ ...settings, notifyEnabled: true })
      new Notification('斷食計畫', { body: '推播通知已開啟！' })
    } else {
      onUpdate({ ...settings, notifyEnabled: false })
    }
  }

  function resetToDefault() {
    onUpdate(DEFAULT_SETTINGS)
    setShowResetConfirm(false)
  }

  return (
    <div className="px-4 pt-6 pb-24 space-y-4">
      <h2 className="text-white font-semibold text-lg mb-4">設定</h2>

      {/* 帳號資訊 */}
      <div className="bg-slate-800 rounded-2xl p-4 flex items-center gap-3">
        {user.user_metadata?.avatar_url && (
          <img
            src={user.user_metadata.avatar_url as string}
            alt="avatar"
            className="w-10 h-10 rounded-full shrink-0"
          />
        )}
        <div className="min-w-0">
          <p className="text-white text-sm font-medium truncate">
            {(user.user_metadata?.full_name as string) ?? user.email}
          </p>
          <p className="text-slate-400 text-xs truncate">{user.email}</p>
        </div>
        <button
          onClick={onSignOut}
          className="ml-auto shrink-0 text-slate-400 hover:text-red-400 text-xs border border-slate-700 hover:border-red-800 px-3 py-1.5 rounded-xl transition-all"
        >
          登出
        </button>
      </div>

      {/* 推播通知 */}
      <div className="bg-slate-800 rounded-2xl p-4 space-y-3">
        <p className="text-white font-medium">推播通知</p>
        <p className="text-slate-400 text-sm">在進食開始 / 結束前收到提醒</p>
        <div className="flex items-center justify-between">
          <span className="text-slate-300 text-sm">
            狀態：
            <span className={settings.notifyEnabled ? 'text-green-400' : 'text-slate-500'}>
              {settings.notifyEnabled ? '已開啟' : '未開啟'}
            </span>
          </span>
          <button
            onClick={requestNotification}
            className="bg-blue-600 hover:bg-blue-500 text-white text-sm px-4 py-2 rounded-xl transition-colors"
          >
            {settings.notifyEnabled ? '重新授權' : '開啟通知'}
          </button>
        </div>
      </div>

      {/* 提前提醒時間 */}
      <div className="bg-slate-800 rounded-2xl p-4 space-y-3">
        <p className="text-white font-medium">提前提醒</p>
        <p className="text-slate-400 text-sm">在進食窗口開始 / 結束前幾分鐘提醒你</p>
        <div className="grid grid-cols-4 gap-2">
          {[0, 5, 10, 15].map(min => (
            <button
              key={min}
              onClick={() => onUpdate({ ...settings, notifyBefore: min })}
              className={`py-2 rounded-xl text-sm border transition-all ${
                settings.notifyBefore === min
                  ? 'bg-blue-500/20 border-blue-500/50 text-blue-300'
                  : 'bg-slate-700/50 border-slate-700 text-slate-500'
              }`}
            >
              {min === 0 ? '準時' : `${min} 分`}
            </button>
          ))}
        </div>
      </div>

      {/* 關於 */}
      <div className="bg-slate-800 rounded-2xl p-4 space-y-2">
        <p className="text-white font-medium">關於這個計畫</p>
        <div className="text-slate-400 text-sm space-y-1">
          <p>🔥 OMAD — 空腹 23h，去甲腎上腺素炸毀內臟脂肪</p>
          <p>⏰ 16:8 — 維持胰島素敏感度，日常防守</p>
          <p>🎉 放縱日 — 重置代謝，避免穩態防禦</p>
          <p>🌙 緩衝日 — 讓身體回血，晚上 8 點後停食</p>
        </div>
      </div>

      {/* 週計畫模板 */}
      <div className="bg-slate-800 rounded-2xl p-4 space-y-3">
        <p className="text-white font-medium">週計畫模板</p>
        <p className="text-slate-500 text-xs">在「週計畫」頁面編輯完成後，按「儲存週計畫」新增模板</p>

        <div className="space-y-2">
          {templates.map(tpl => {
            const isActive = JSON.stringify(tpl.plan) === JSON.stringify(settings.weekPlan)
            const isApplied = applied === tpl.id
            const isPending = pendingApply === tpl.id

            return (
              <div key={tpl.id} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => !isActive && setPendingApply(isPending ? null : tpl.id)}
                    className={`flex-1 text-left text-sm px-3 py-2.5 rounded-xl border transition-all ${
                      isApplied || isActive
                        ? 'bg-green-500/20 border-green-500/50 text-green-300 cursor-default'
                        : isPending
                        ? 'bg-blue-500/20 border-blue-500/50 text-blue-300'
                        : 'bg-slate-700/50 hover:bg-slate-700 border-slate-700 text-slate-300'
                    }`}
                  >
                    <span className="flex items-center justify-between">
                      <span>{tpl.name}</span>
                      {(isApplied || isActive) && (
                        <span className="text-green-400 text-xs">✓ 使用中</span>
                      )}
                    </span>
                  </button>
                  {tpl.id !== 'default' && (
                    <button
                      onClick={() => deleteTemplate(tpl.id)}
                      className="text-slate-600 hover:text-red-400 text-lg px-2 transition-colors"
                    >
                      ×
                    </button>
                  )}
                </div>

                {isPending && (
                  <div className="flex gap-2 pl-1">
                    <span className="text-slate-400 text-xs self-center flex-1">套用後目前週計畫將被取代</span>
                    <button
                      onClick={() => setPendingApply(null)}
                      className="text-xs text-slate-500 border border-slate-700 px-3 py-1.5 rounded-xl hover:bg-slate-700 transition-all"
                    >
                      取消
                    </button>
                    <button
                      onClick={() => applyTemplate(tpl.id)}
                      className="text-xs text-white bg-blue-600 hover:bg-blue-500 px-3 py-1.5 rounded-xl transition-all"
                    >
                      確認套用
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <p className="text-slate-600 text-xs">點選模板展開確認後套用</p>
      </div>

      {/* 重置 */}
      {showResetConfirm ? (
        <div className="bg-slate-800 rounded-2xl p-4 space-y-3">
          <p className="text-slate-300 text-sm">確定重置為預設計畫？自訂設定將消失。</p>
          <div className="flex gap-2">
            <button
              onClick={() => setShowResetConfirm(false)}
              className="flex-1 py-2.5 rounded-xl text-sm text-slate-400 border border-slate-700 hover:bg-slate-700 transition-all"
            >
              取消
            </button>
            <button
              onClick={resetToDefault}
              className="flex-1 py-2.5 rounded-xl text-sm bg-red-700 hover:bg-red-600 text-white transition-all"
            >
              確認重置
            </button>
          </div>
        </div>
      ) : (
        <button
          onClick={() => setShowResetConfirm(true)}
          className="w-full bg-slate-700/50 hover:bg-red-900/30 border border-slate-700 hover:border-red-800 text-slate-400 hover:text-red-400 py-3 rounded-2xl text-sm transition-all"
        >
          重置為預設計畫
        </button>
      )}
    </div>
  )
}
