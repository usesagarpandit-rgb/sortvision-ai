import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'

export type Theme = 'dark' | 'light'
export type ToastTone = 'emerald' | 'cyan' | 'amber' | 'danger'

export interface ToastItem {
  id: string
  title: string
  description?: string
  tone?: ToastTone
}

interface PreferencesContextValue {
  theme: Theme
  toggleTheme: () => void
  setTheme: (theme: Theme) => void
  lowPerf: boolean
  toggleLowPerf: () => void
  setLowPerf: (low: boolean) => void
  reducedMotion: boolean
  motionPref: 'auto' | 'reduced'
  toggleReducedMotion: () => void
  canHoverFine: boolean
  effectiveInteractiveCursor: boolean
  toasts: ToastItem[]
  pushToast: (toast: Omit<ToastItem, 'id'>) => void
  dismissToast: (id: string) => void
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null)

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() =>
    localStorage.getItem('sv-theme') === 'light' ? 'light' : 'dark',
  )
  const [lowPerf, setLowPerfState] = useState<boolean>(() =>
    localStorage.getItem('sv-perf') === 'low',
  )
  const [motionPref, setMotionPref] = useState<'auto' | 'reduced'>(() =>
    localStorage.getItem('sv-motion') === 'reduced' ? 'reduced' : 'auto',
  )
  const [systemReduced, setSystemReduced] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [canHoverFine, setCanHoverFine] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches,
  )
  const [toasts, setToasts] = useState<ToastItem[]>([])

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const pointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)')
    const onMotion = () => setSystemReduced(motionQuery.matches)
    const onPointer = () => setCanHoverFine(pointerQuery.matches)
    motionQuery.addEventListener('change', onMotion)
    pointerQuery.addEventListener('change', onPointer)
    return () => {
      motionQuery.removeEventListener('change', onMotion)
      pointerQuery.removeEventListener('change', onPointer)
    }
  }, [])

  const reducedMotion = motionPref === 'reduced' || systemReduced

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('sv-theme', theme)
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#06080F' : '#F4F7FC')
  }, [theme])

  useEffect(() => {
    document.documentElement.dataset.perf = lowPerf ? 'low' : 'high'
    localStorage.setItem('sv-perf', lowPerf ? 'low' : 'high')
  }, [lowPerf])

  useEffect(() => {
    document.documentElement.dataset.motion = reducedMotion ? 'reduced' : 'full'
    localStorage.setItem('sv-motion', motionPref)
  }, [reducedMotion, motionPref])

  const setTheme = useCallback((value: Theme) => setThemeState(value), [])
  const toggleTheme = useCallback(() => setThemeState(prev => (prev === 'dark' ? 'light' : 'dark')), [])
  const setLowPerf = useCallback((value: boolean) => setLowPerfState(value), [])
  const toggleLowPerf = useCallback(() => setLowPerfState(prev => !prev), [])
  const toggleReducedMotion = useCallback(() => {
    setMotionPref(prev => (prev === 'reduced' ? 'auto' : 'reduced'))
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts(items => items.filter(item => item.id !== id))
  }, [])

  const pushToast = useCallback((toast: Omit<ToastItem, 'id'>) => {
    const id = crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random())
    setToasts(items => [...items.slice(-3), { ...toast, id }])
    window.setTimeout(() => {
      setToasts(items => items.filter(item => item.id !== id))
    }, 4200)
  }, [])

  const effectiveInteractiveCursor = canHoverFine && !lowPerf && !reducedMotion

  const value = useMemo<PreferencesContextValue>(
    () => ({
      theme,
      toggleTheme,
      setTheme,
      lowPerf,
      toggleLowPerf,
      setLowPerf,
      reducedMotion,
      motionPref,
      toggleReducedMotion,
      canHoverFine,
      effectiveInteractiveCursor,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      theme,
      toggleTheme,
      setTheme,
      lowPerf,
      toggleLowPerf,
      setLowPerf,
      reducedMotion,
      motionPref,
      toggleReducedMotion,
      canHoverFine,
      effectiveInteractiveCursor,
      toasts,
      pushToast,
      dismissToast,
    ],
  )

  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>
}

export function usePreferences() {
  const ctx = useContext(PreferencesContext)
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider')
  return ctx
}
