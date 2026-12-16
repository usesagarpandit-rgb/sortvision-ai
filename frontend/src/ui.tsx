import { AlertCircle, Archive, Cylinder, FileText, FlaskConical, Leaf, Package, ScanLine, Wine } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { GlassCard } from './components/GlassUI'
import type { Category } from './types'

export const percent = (value: number | null | undefined) => (value == null ? '—' : `${(value * 100).toFixed(1)}%`)
export const milliseconds = (value: number | null | undefined) => (value == null ? '—' : `${Math.round(value)} ms`)
export const title = (value: string | null | undefined) => (value ? value[0].toUpperCase() + value.slice(1) : '—')
export const timestamp = (value: string) => new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
export const errorText = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong.')

const icons = {
  package: Package,
  wine: Wine,
  cylinder: Cylinder,
  file: FileText,
  bottle: FlaskConical,
  leaf: Leaf,
  scan: ScanLine,
}

export function MaterialIcon({ category }: { category?: Category }) {
  const Icon = icons[category?.icon as keyof typeof icons] || Package
  return (
    <span className="material-icon" style={{ '--material': category?.color || 'var(--text-secondary)' } as CSSProperties}>
      <Icon size={17} />
    </span>
  )
}

export function Empty({ name, children, action }: { name: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <Archive size={22} />
      </span>
      <strong>{name}</strong>
      {children && <p>{children}</p>}
      {action}
    </div>
  )
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="notice" role="status">
      <AlertCircle size={18} />
      <span>{children}</span>
    </div>
  )
}

export function Heading({
  eyebrow,
  title: name,
  description,
  action,
}: {
  eyebrow: string
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="heading">
      <div>
        <div className="eyebrow">
          <span />
          {eyebrow}
        </div>
        <h1>{name}</h1>
        <p>{description}</p>
      </div>
      {action}
    </div>
  )
}

export function Panel({
  title: name,
  description,
  action,
  children,
  className = '',
  tilt = false,
  delay = 0,
}: {
  title: string
  description?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  tilt?: boolean
  delay?: number
}) {
  return (
    <GlassCard className={`panel ${className}`} tilt={tilt} delay={delay}>
      <header className="panel-header">
        <div>
          <h2>{name}</h2>
          {description && <p>{description}</p>}
        </div>
        {action}
      </header>
      {children}
    </GlassCard>
  )
}

export function useResource<T>(load: () => Promise<T>, key: string | number = '') {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    load()
      .then(value => {
        if (active) setData(value)
      })
      .catch(reason => {
        if (active) setError(errorText(reason))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
    // The key captures request arguments and refresh versions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return { data, error, loading }
}
