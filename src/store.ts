import { useState, useEffect, useRef } from 'react'
import type { User } from '@supabase/supabase-js'
import type { AppSettings } from './types'
import { DEFAULT_SETTINGS } from './types'
import { supabase } from './supabase'
import { backfillMissingLogs } from './utils'

const LEGACY_STORAGE_KEY = 'fasting-pwa-settings'

// ── Auth ────────────────────────────────────────────────────────────────────

export function useAuth() {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null)
      setLoading(false)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  return { user, loading }
}

export async function signInWithGoogle() {
  await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
}

export async function signOut() {
  await supabase.auth.signOut()
}

// ── Settings ─────────────────────────────────────────────────────────────────

export function useSettings(userId: string | undefined) {
  const [settings, setSettingsState] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [synced, setSynced] = useState(false)
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const settingsRef = useRef<AppSettings>(DEFAULT_SETTINGS)

  useEffect(() => {
    if (!userId) return

    async function load() {
      const { data } = await supabase
        .from('user_settings')
        .select('settings')
        .eq('user_id', userId)
        .maybeSingle()

      if (data?.settings) {
        const loaded = data.settings as Partial<AppSettings>
        const merged = { ...DEFAULT_SETTINGS, ...loaded }
        if (!merged.trackingStartDate) merged.trackingStartDate = '2026-05-20'

        const backfilled = backfillMissingLogs(merged)
        setSettingsState(backfilled)
        settingsRef.current = backfilled

        if (backfilled !== merged) {
          await supabase.from('user_settings').upsert({
            user_id: userId,
            settings: backfilled,
            updated_at: new Date().toISOString(),
          })
        }
      } else {
        // First login — migrate localStorage data if present
        try {
          const raw = localStorage.getItem(LEGACY_STORAGE_KEY)
          if (raw) {
            const parsed = JSON.parse(raw) as AppSettings
            const merged = { ...DEFAULT_SETTINGS, ...parsed }
            const backfilled = backfillMissingLogs(merged)
            setSettingsState(backfilled)
            settingsRef.current = backfilled
            await supabase.from('user_settings').upsert({
              user_id: userId,
              settings: backfilled,
              updated_at: new Date().toISOString(),
            })
            localStorage.removeItem(LEGACY_STORAGE_KEY)
          }
        } catch {}
      }
      setSynced(true)
    }

    load()
  }, [userId])

  function setSettings(next: AppSettings | ((prev: AppSettings) => AppSettings)) {
    setSettingsState(prev => {
      const value = typeof next === 'function' ? next(prev) : next
      settingsRef.current = value
      if (saveTimer.current) clearTimeout(saveTimer.current)
      saveTimer.current = setTimeout(() => {
        if (!userId) return
        supabase.from('user_settings').upsert({
          user_id: userId,
          settings: value,
          updated_at: new Date().toISOString(),
        })
      }, 800)
      return value
    })
  }

  async function flushSave(override?: AppSettings) {
    if (saveTimer.current) clearTimeout(saveTimer.current)
    if (!userId) return
    const { error } = await supabase.from('user_settings').upsert({
      user_id: userId,
      settings: override ?? settingsRef.current,
      updated_at: new Date().toISOString(),
    })
    if (error) console.error('Settings save failed:', error)
  }

  return { settings, setSettings, synced, flushSave }
}
