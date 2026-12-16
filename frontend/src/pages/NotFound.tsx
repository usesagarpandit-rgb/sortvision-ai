import { ArrowLeft, Compass, Home } from 'lucide-react'
import { GlassCard, MagneticLink } from '../components/GlassUI'

export function NotFoundPage({ route }: { route: string }) {
  return (
    <div
      style={{
        minHeight: 'calc(100dvh - 140px)',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        position: 'relative',
        zIndex: 2,
      }}
    >
      <GlassCard tilt className="p-8 md:p-10" >
        <div style={{ maxWidth: 460, textAlign: 'center', display: 'grid', gap: 16, justifyItems: 'center' }}>
          <div
            className="empty-icon"
            style={{ width: 64, height: 64, borderRadius: 20, color: 'var(--cyan)' }}
          >
            <Compass size={28} />
          </div>
          <div className="eyebrow">
            <span /> ROUTE NOT FOUND · 404
          </div>
          <h1 style={{ fontSize: 'clamp(30px, 4vw, 44px)', fontWeight: 780, letterSpacing: '-0.04em', lineHeight: 1.08 }}>
            Signal outside sorting cell
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
            No workspace view matches <code className="mono">#{route}</code>. Return to the landing overview or jump directly into the Sorting Dashboard.
          </p>
          <div className="row-actions" style={{ marginTop: 6 }}>
            <MagneticLink href="#landing" variant="secondary" pill>
              <Home size={16} /> Landing Page
            </MagneticLink>
            <MagneticLink href="#dashboard" variant="primary" pill>
              <ArrowLeft size={16} /> Open Dashboard
            </MagneticLink>
          </div>
        </div>
      </GlassCard>
    </div>
  )
}
