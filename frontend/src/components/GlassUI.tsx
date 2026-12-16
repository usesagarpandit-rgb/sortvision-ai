import { AnimatePresence, motion, useMotionValue, useSpring, useTransform } from 'motion/react'
import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, MouseEvent, PointerEvent, ReactNode } from 'react'
import { usePreferences } from '../context/PreferencesContext'

export function GlassCard({
  children,
  className = '',
  tilt = false,
  delay = 0,
}: {
  children: ReactNode
  className?: string
  tilt?: boolean
  delay?: number
}) {
  const { effectiveInteractiveCursor, reducedMotion } = usePreferences()
  const ref = useRef<HTMLDivElement>(null)
  const rx = useMotionValue(0)
  const ry = useMotionValue(0)
  const springRx = useSpring(rx, { stiffness: 220, damping: 24 })
  const springRy = useSpring(ry, { stiffness: 220, damping: 24 })

  function handleMove(event: PointerEvent<HTMLDivElement>) {
    if (!effectiveInteractiveCursor || !ref.current) return
    const rect = ref.current.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    ref.current.style.setProperty('--spot-x', `${x}px`)
    ref.current.style.setProperty('--spot-y', `${y}px`)
    if (tilt) {
      const px = (x / Math.max(1, rect.width) - 0.5) * 2
      const py = (y / Math.max(1, rect.height) - 0.5) * 2
      ry.set(px * 3.5)
      rx.set(-py * 3.5)
    }
  }

  function handleLeave() {
    if (tilt) {
      rx.set(0)
      ry.set(0)
    }
  }

  return (
    <motion.div
      ref={ref}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      initial={reducedMotion ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: reducedMotion ? 0 : 0.36, delay: reducedMotion ? 0 : delay, ease: [0.22, 1, 0.36, 1] }}
      style={
        effectiveInteractiveCursor && tilt
          ? { rotateX: springRx, rotateY: springRy, transformPerspective: 950 }
          : undefined
      }
      className={`glass-card-interactive ${className}`}
    >
      <div className="glass-card-inner">{children}</div>
    </motion.div>
  )
}

interface Ripple {
  id: number
  x: number
  y: number
  size: number
}

function useMagneticAndRipple(magnetic: boolean) {
  const { effectiveInteractiveCursor } = usePreferences()
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 320, damping: 22 })
  const sy = useSpring(y, { stiffness: 320, damping: 22 })
  const [ripples, setRipples] = useState<Ripple[]>([])

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    if (!magnetic || !effectiveInteractiveCursor) return
    const rect = event.currentTarget.getBoundingClientRect()
    const dx = (event.clientX - (rect.left + rect.width / 2)) * 0.18
    const dy = (event.clientY - (rect.top + rect.height / 2)) * 0.22
    x.set(Math.max(-9, Math.min(9, dx)))
    y.set(Math.max(-7, Math.min(7, dy)))
  }

  function onPointerLeave() {
    x.set(0)
    y.set(0)
  }

  function spawnRipple(event: MouseEvent<HTMLElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    const size = Math.max(rect.width, rect.height) * 0.85
    const ripple: Ripple = {
      id: Date.now() + Math.random(),
      x: event.clientX - rect.left || rect.width / 2,
      y: event.clientY - rect.top || rect.height / 2,
      size,
    }
    setRipples(prev => [...prev.slice(-2), ripple])
    window.setTimeout(() => {
      setRipples(prev => prev.filter(item => item.id !== ripple.id))
    }, 580)
  }

  return {
    style: magnetic && effectiveInteractiveCursor ? { x: sx, y: sy } : undefined,
    ripples,
    onPointerMove,
    onPointerLeave,
    spawnRipple,
  }
}

export function MagneticButton({
  variant = 'primary',
  size = 'md',
  pill = false,
  magnetic = true,
  className = '',
  children,
  onClick,
  ...rest
}: {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  pill?: boolean
  magnetic?: boolean
  className?: string
  children: ReactNode
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  const hook = useMagneticAndRipple(magnetic && !rest.disabled)
  return (
    <motion.button
      type={rest.type || 'button'}
      style={hook.style}
      onPointerMove={hook.onPointerMove}
      onPointerLeave={hook.onPointerLeave}
      onClick={event => {
        if (!rest.disabled) hook.spawnRipple(event)
        onClick?.(event)
      }}
      className={`sv-btn ${variant} ${size !== 'md' ? size : ''} ${pill ? 'pill' : ''} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {hook.ripples.map(r => (
        <span
          key={r.id}
          className="sv-ripple"
          style={{ left: r.x, top: r.y, width: r.size, height: r.size }}
        />
      ))}
      {children}
    </motion.button>
  )
}

export function MagneticLink({
  variant = 'primary',
  size = 'md',
  pill = false,
  magnetic = true,
  className = '',
  children,
  onClick,
  ...rest
}: {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  pill?: boolean
  magnetic?: boolean
  className?: string
  children: ReactNode
} & AnchorHTMLAttributes<HTMLAnchorElement>) {
  const hook = useMagneticAndRipple(magnetic)
  return (
    <motion.a
      style={hook.style}
      onPointerMove={hook.onPointerMove}
      onPointerLeave={hook.onPointerLeave}
      onClick={event => {
        hook.spawnRipple(event)
        onClick?.(event)
      }}
      className={`sv-btn ${variant} ${size !== 'md' ? size : ''} ${pill ? 'pill' : ''} ${className}`}
      {...(rest as Record<string, unknown>)}
    >
      {hook.ripples.map(r => (
        <span
          key={r.id}
          className="sv-ripple"
          style={{ left: r.x, top: r.y, width: r.size, height: r.size }}
        />
      ))}
      {children}
    </motion.a>
  )
}

export function AnimatedCounter({
  value,
  decimals = 0,
  suffix = '',
  fallback = '—',
}: {
  value: number | null | undefined
  decimals?: number
  suffix?: string
  fallback?: string
}) {
  const { reducedMotion } = usePreferences()
  const [display, setDisplay] = useState<number>(value ?? 0)
  const prevRef = useRef<number>(value ?? 0)

  useEffect(() => {
    if (value == null || Number.isNaN(value)) return
    if (reducedMotion) {
      setDisplay(value)
      prevRef.current = value
      return
    }
    const startVal = prevRef.current
    const diff = value - startVal
    if (Math.abs(diff) < 1e-4) {
      setDisplay(value)
      return
    }
    const duration = 520
    const startTime = performance.now()
    let frame = 0
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      const current = startVal + diff * eased
      setDisplay(current)
      if (t < 1) {
        frame = window.requestAnimationFrame(step)
      } else {
        prevRef.current = value
      }
    }
    frame = window.requestAnimationFrame(step)
    return () => window.cancelAnimationFrame(frame)
  }, [value, reducedMotion])

  if (value == null || Number.isNaN(value)) return <>{fallback}</>
  return (
    <span className="tabular">
      {display.toFixed(decimals)}
      {suffix}
    </span>
  )
}

export function CircularProgress({
  value,
  size = 96,
  stroke = 8,
  label,
  sublabel,
}: {
  value: number | null | undefined
  size?: number
  stroke?: number
  label?: string
  sublabel?: string
}) {
  const gradientId = useId()
  const { reducedMotion } = usePreferences()
  const clamped = value == null ? 0 : Math.max(0, Math.min(1, value))
  const r = (size - stroke) / 2
  const circumference = 2 * Math.PI * r
  const progress = useMotionValue(0)
  const dashOffset = useTransform(progress, v => circumference * (1 - v))

  useEffect(() => {
    progress.set(clamped)
  }, [clamped, progress])

  return (
    <div style={{ position: 'relative', width: size, height: size, display: 'grid', placeItems: 'center', flexShrink: 0 }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#10E5A0" />
            <stop offset="55%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#8B5CF6" />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--glass-border)"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#${gradientId})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: circumference * (1 - clamped) }}
          transition={{ duration: reducedMotion ? 0 : 0.75, ease: [0.22, 1, 0.36, 1] }}
          style={{ strokeDashoffset: reducedMotion ? undefined : dashOffset }}
        />
      </svg>
      <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
        <strong className="tabular" style={{ fontSize: size * 0.22, fontWeight: 740, letterSpacing: '-0.02em' }}>
          {label ?? (value == null ? '—' : `${(clamped * 100).toFixed(1)}%`)}
        </strong>
        {sublabel && <span style={{ fontSize: Math.max(9, size * 0.11), color: 'var(--text-secondary)' }}>{sublabel}</span>}
      </div>
    </div>
  )
}

export function Skeleton({ height = 18, width = '100%', className = '' }: { height?: number; width?: string | number; className?: string }) {
  return <div className={`sv-skeleton ${className}`} style={{ height, width }} aria-hidden="true" />
}

const toastIcons = {
  emerald: CheckCircle2,
  cyan: Info,
  amber: AlertTriangle,
  danger: XCircle,
}

const toastColors = {
  emerald: 'var(--emerald)',
  cyan: 'var(--cyan)',
  amber: 'var(--amber)',
  danger: 'var(--danger)',
}

export function ToastViewport() {
  const { toasts, dismissToast } = usePreferences()
  return (
    <div className="toast-viewport" aria-live="polite" aria-label="Notifications">
      <AnimatePresence>
        {toasts.map(item => {
          const tone = item.tone || 'emerald'
          const Icon = toastIcons[tone]
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="toast-item"
              role="status"
            >
              <Icon size={18} style={{ color: toastColors[tone], marginTop: 2 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <strong style={{ display: 'block', fontSize: 13, fontWeight: 660 }}>{item.title}</strong>
                {item.description && (
                  <p style={{ marginTop: 3, fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.45 }}>
                    {item.description}
                  </p>
                )}
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismissToast(item.id)}
                style={{ background: 'transparent', border: 0, color: 'var(--text-secondary)', padding: 2 }}
              >
                <X size={15} />
              </button>
            </motion.div>
          )
        })}
      </AnimatePresence>
    </div>
  )
}
