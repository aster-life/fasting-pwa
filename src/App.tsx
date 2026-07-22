import { useState } from 'react'
import { useAuth, useSettings, signOut } from './store'
import { TodayTab } from './components/TodayTab'
import { WeekTab } from './components/WeekTab'
import { SettingsTab } from './components/SettingsTab'
import { AchievementTab } from './components/AchievementTab'
import { NavBar } from './components/NavBar'
import { AuthGate } from './components/AuthGate'

function LoadingScreen({ label }: { label: string }) {
  return (
    <div className="min-h-svh bg-slate-900 flex items-center justify-center">
      <div className="text-slate-400 text-sm animate-pulse">{label}</div>
    </div>
  )
}

export default function App() {
  const [tab, setTab] = useState('today')
  const { user, loading: authLoading } = useAuth()
  const { settings, setSettings, synced, flushSave } = useSettings(user?.id)

  if (authLoading) return <LoadingScreen label="載入中…" />
  if (!user) return <AuthGate />
  if (!synced) return <LoadingScreen label="同步資料中…" />

  return (
    <div className="min-h-svh bg-slate-900 relative">
      {tab === 'today' && <TodayTab settings={settings} onUpdate={setSettings} onFlushSave={flushSave} />}
      {tab === 'week' && <WeekTab settings={settings} onUpdate={setSettings} onSave={(name) => {
        const newTpl = { id: Date.now().toString(), name, plan: settings.weekPlan }
        const existing = settings.templates ?? []
        const next = { ...settings, templates: [...existing, newTpl] }
        setSettings(next)
        flushSave(next)
      }} />}
      {tab === 'achievement' && <AchievementTab settings={settings} />}
      {tab === 'settings' && (
        <SettingsTab settings={settings} onUpdate={setSettings} onFlushSave={flushSave} onSignOut={signOut} user={user} />
      )}
      <NavBar active={tab} onChange={setTab} />
    </div>
  )
}
