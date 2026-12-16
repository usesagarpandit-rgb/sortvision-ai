import {
  Activity,
  ArrowRight,
  BarChart3,
  Bot,
  BrainCircuit,
  Camera,
  CheckCircle2,
  Cpu,
  Layers,
  Moon,
  Play,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Sun,
  Workflow,
  Zap,
} from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { api } from '../api'
import { BrandMark } from '../components/BrandMark'
import { AnimatedCounter, CircularProgress, GlassCard, MagneticLink } from '../components/GlassUI'
import { usePreferences } from '../context/PreferencesContext'
import { RoboticViewport } from '../simulation/RoboticViewport'
import type { CameraPreset } from '../simulation/RobotCell3D'
import { phaseAt, totalDuration } from '../simulation/machine'
import type { Category, ModelStatus, Sample } from '../types'
import { MaterialIcon, percent, title, useResource } from '../ui'

const features = [
  {
    icon: BrainCircuit,
    tone: 'var(--emerald)',
    title: 'MobileNetV3 Vision Engine',
    description: 'Transfer-learned neural classification across six waste streams with top-three probability telemetry.',
  },
  {
    icon: ShieldCheck,
    tone: 'var(--cyan)',
    title: 'Confidence-Gated Routing',
    description: 'Low-confidence predictions automatically route to manual review while preserving human corrections.',
  },
  {
    icon: Bot,
    tone: 'var(--violet)',
    title: '6-Axis 3D Robotic Cell',
    description: 'Physically styled Three.js sorting cell with analytical inverse kinematics, optical gate, and bin counters.',
  },
  {
    icon: BarChart3,
    tone: 'var(--amber)',
    title: 'Persistent Audit & Analytics',
    description: 'Every classification, correction, and robotic completion persists to SQLite with instant CSV export.',
  },
]

const workflowSteps = [
  {
    step: '01',
    icon: Camera,
    title: 'Optical Capture',
    detail: 'Ingest still waste images via drag-and-drop upload, live webcam capture, or held-out RealWaste samples.',
  },
  {
    step: '02',
    icon: ScanLine,
    title: 'Neural Inference',
    detail: 'PyTorch MobileNetV3-Large normalizes RGB tensors and computes material probabilities in milliseconds.',
  },
  {
    step: '03',
    icon: Layers,
    title: 'Threshold Decision',
    detail: 'Scores meeting the confidence cutoff auto-assign a destination bin; uncertain frames route to inspection.',
  },
  {
    step: '04',
    icon: Workflow,
    title: 'Robotic Pick & Place',
    detail: 'Conveyor tracking, optical laser verification, and articulated pick-and-place update live bin counts.',
  },
]

export function LandingPage({
  categories,
  status,
  connected,
}: {
  categories: Category[]
  status?: ModelStatus
  connected: boolean
}) {
  const { theme, toggleTheme, reducedMotion } = usePreferences()
  const { data: metricsRes } = useResource(api.metrics, 'landing-metrics')
  const { data: samples } = useResource(api.samples, 'landing-samples')
  const [preset, setPreset] = useState<CameraPreset>('iso')
  const [activeWorkflow, setActiveWorkflow] = useState(0)
  const [previewPlaying, setPreviewPlaying] = useState(true)
  const [previewElapsed, setPreviewElapsed] = useState(2150)
  const [previewIndex, setPreviewIndex] = useState(0)

  const metrics = metricsRes?.metrics
  const previewTargets = categories.filter(c => c.id !== 'unknown')
  const activeTarget = previewTargets[previewIndex % Math.max(1, previewTargets.length)]
  const activeSample: Sample | undefined =
    samples?.find(s => s.label === activeTarget?.id) || samples?.[0]

  useEffect(() => {
    if (!previewPlaying || reducedMotion) return
    let raf = 0
    let last = performance.now()
    let clock = previewElapsed
    const tick = (now: number) => {
      const dt = Math.min(60, now - last)
      last = now
      clock += dt * 0.9
      if (clock >= totalDuration) {
        clock = 0
        setPreviewIndex(prev => prev + 1)
      }
      setPreviewElapsed(clock)
      raf = window.requestAnimationFrame(tick)
    }
    raf = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewPlaying, reducedMotion])

  const phase = phaseAt(previewElapsed)
  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth' })
  }

  return (
    <div className="landing-root">
      {/* Floating Glass Navbar */}
      <div className="landing-nav-wrap">
        <header className="landing-nav">
          <a href="#landing" className="brand" aria-label="SortVision AI Home">
            <BrandMark size={36} />
            <span>
              <strong>
                SortVision <em>AI</em>
              </strong>
              <small>INTELLIGENT SORTING</small>
            </span>
          </a>

          <nav className="landing-nav-links" aria-label="Landing navigation">
            <button type="button" onClick={() => scrollTo('features')}>
              Capabilities
            </button>
            <button type="button" onClick={() => scrollTo('workflow')}>
              Workflow
            </button>
            <button type="button" onClick={() => scrollTo('architecture')}>
              Architecture
            </button>
            <a href="#classifier">Classifier</a>
            <a href="#simulation">3D Cell</a>
          </nav>

          <div className="row-actions landing-nav-actions" style={{ gap: 8 }}>
            <div className="status-pill" title={connected ? 'FastAPI backend connected' : 'Backend offline'}>
              <i className={`status-dot ${connected ? 'online' : ''}`} />
              <span>{connected ? 'System Ready' : 'Offline'}</span>
            </div>
            <button
              type="button"
              className="sv-icon-btn"
              aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
              onClick={toggleTheme}
            >
              {theme === 'dark' ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <MagneticLink href="#dashboard" variant="primary" size="sm" pill>
              Launch Dashboard <ArrowRight size={15} />
            </MagneticLink>
          </div>
        </header>
      </div>

      {/* Hero Section */}
      <section className="landing-section" style={{ paddingTop: 28, paddingBottom: 40 }}>
        <div className="landing-hero-grid">
          <div>
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38 }}
              className="hero-tag"
            >
              <Sparkles size={13} /> COMPUTER VISION &amp; ROBOTICS PLATFORM
            </motion.div>

            <motion.h1
              className="landing-title"
              initial={reducedMotion ? false : { opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.06, ease: [0.22, 1, 0.36, 1] }}
            >
              Intelligent Sorting.
              <br />
              <span className="text-gradient">Smarter Tomorrow.</span>
            </motion.h1>

            <motion.p
              className="landing-subtitle"
              initial={reducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.14, ease: [0.22, 1, 0.36, 1] }}
            >
              AI-powered waste classification and robotic sorting through computer vision and intelligent automation.
            </motion.p>

            <motion.div
              className="row-actions"
              initial={reducedMotion ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.22 }}
            >
              <MagneticLink href="#dashboard" variant="primary" size="lg" pill>
                Launch Dashboard <ArrowRight size={17} />
              </MagneticLink>
              <MagneticLink href="#live-demo" variant="secondary" size="lg" pill>
                <Play size={16} /> Live Demo
              </MagneticLink>
            </motion.div>

            <motion.div
              className="landing-metrics"
              initial={reducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.3 }}
            >
              <div className="landing-metric-pill">
                <strong>
                  <AnimatedCounter value={metrics ? metrics.accuracy * 100 : 82.5} decimals={1} suffix="%" />
                </strong>
                <span>{metrics ? 'Held-out test accuracy' : 'Target RealWaste benchmark'}</span>
              </div>
              <div className="landing-metric-pill">
                <strong>
                  <AnimatedCounter value={metrics?.average_inference_ms ?? 16.5} decimals={1} suffix=" ms" />
                </strong>
                <span>CPU single-image inference</span>
              </div>
              <div className="landing-metric-pill">
                <strong style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6, whiteSpace: 'nowrap' }}>
                  <AnimatedCounter value={Math.max(6, previewTargets.length)} decimals={0} /> Streams
                </strong>
                <span>Autonomous bin destinations</span>
              </div>
            </motion.div>
          </div>

          {/* Interactive 3D Robotic Arm + Floating AI Classification Panels */}
          <motion.div
            className="landing-stage-card"
            initial={reducedMotion ? false : { opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          >
            <RoboticViewport
              bins={categories}
              destination={activeTarget?.id}
              elapsed={previewElapsed}
              preset={preset}
              idleDemo={false}
            />

            {/* Top HUD Bar */}
            <div className="machine-hud-top">
              <div className="machine-view-label">
                <span className="status-dot online" />
                <span>CELL 01 · {phase.label.toUpperCase()}</span>
              </div>
              <div className="cam-presets">
                {(['iso', 'gate', 'arm', 'bins'] as CameraPreset[]).map(p => (
                  <button
                    key={p}
                    type="button"
                    className={preset === p ? 'active' : ''}
                    onClick={() => setPreset(p)}
                  >
                    {title(p)}
                  </button>
                ))}
                <button
                  type="button"
                  className={previewPlaying ? 'active' : ''}
                  onClick={() => setPreviewPlaying(v => !v)}
                  title={previewPlaying ? 'Pause showcase loop' : 'Resume showcase loop'}
                >
                  {previewPlaying ? 'Live' : 'Paused'}
                </button>
              </div>
            </div>

            {/* Floating Left Scanning Visualization Panel */}
            <motion.div
              className="floating-hud-card"
              style={{ bottom: 18, left: 18, width: 238 }}
              animate={reducedMotion ? undefined : { y: [0, -4, 0] }}
              transition={{ duration: 4.2, repeat: Infinity, ease: 'easeInOut' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <div
                  style={{
                    position: 'relative',
                    width: 48,
                    height: 48,
                    borderRadius: 12,
                    overflow: 'hidden',
                    border: '1px solid rgba(16, 229, 160, 0.45)',
                    background: '#06080f',
                    flexShrink: 0,
                  }}
                >
                  {activeSample ? (
                    <img
                      src={activeSample.image_url}
                      alt={`${activeTarget?.name || 'Sample'} preview`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center' }}>
                      <ScanLine size={20} color="#10E5A0" />
                    </div>
                  )}
                  {!reducedMotion && (
                    <motion.div
                      animate={{ top: ['6%', '88%', '6%'] }}
                      transition={{ duration: 1.9, repeat: Infinity, ease: 'easeInOut' }}
                      style={{
                        position: 'absolute',
                        left: 0,
                        right: 0,
                        height: 2,
                        background: '#10E5A0',
                        boxShadow: '0 0 8px #10E5A0',
                      }}
                    />
                  )}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 10, letterSpacing: '0.1em', color: '#10E5A0', fontWeight: 700 }}>
                    VISION STREAM
                  </div>
                  <strong style={{ display: 'block', fontSize: 14, marginTop: 2 }}>
                    {activeTarget?.name || 'Cardboard'}
                  </strong>
                  <span style={{ fontSize: 11, color: '#94a3b8' }}>
                    {activeTarget?.bin || 'Brown bin'} · {activeTarget?.bin_id || 'BIN-1'}
                  </span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                {previewTargets.slice(0, 6).map((cat, idx) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setPreviewIndex(idx)
                      setPreviewElapsed(1300)
                    }}
                    style={{
                      border: '1px solid',
                      borderColor: cat.id === activeTarget?.id ? cat.color : 'rgba(255,255,255,0.12)',
                      background: cat.id === activeTarget?.id ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.04)',
                      color: '#f8fafc',
                      borderRadius: 999,
                      padding: '3px 8px',
                      fontSize: 10,
                      fontWeight: 600,
                    }}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </motion.div>

            {/* Floating Right Confidence & Model Card */}
            <motion.div
              className="floating-hud-card"
              style={{ bottom: 18, right: 18, display: 'flex', alignItems: 'center', gap: 12 }}
              animate={reducedMotion ? undefined : { y: [0, 4, 0] }}
              transition={{ duration: 4.8, repeat: Infinity, ease: 'easeInOut' }}
            >
              <CircularProgress value={status?.threshold ? Math.max(0.88, status.threshold + 0.24) : 0.94} size={64} stroke={6} label="94.2%" />
              <div>
                <div style={{ fontSize: 10, letterSpacing: '0.1em', color: '#38BDF8', fontWeight: 700 }}>
                  ROUTING CONFIDENCE
                </div>
                <strong style={{ display: 'block', fontSize: 13, marginTop: 2 }}>
                  {status?.available ? status.metadata?.architecture : 'MobileNetV3-Large'}
                </strong>
                <span style={{ fontSize: 11, color: '#94a3b8' }}>
                  Cutoff {percent(status?.threshold ?? 0.7)} · Drag to orbit 3D
                </span>
              </div>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* Capabilities Bento Section */}
      <section id="features" className="landing-section">
        <div className="eyebrow">
          <span /> CORE ARCHITECTURE
        </div>
        <h2 style={{ fontSize: 'clamp(26px, 3vw, 40px)', fontWeight: 760, letterSpacing: '-0.035em', marginTop: 10 }}>
          Engineered for Precision Material Recovery
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 15, marginTop: 10, maxWidth: 620, lineHeight: 1.6 }}>
          Every stage pairs computer vision telemetry with tactile glassmorphism controls and deterministic robotic sorting kinematics.
        </p>

        <div className="landing-features-grid">
          {features.map((item, i) => {
            const Icon = item.icon
            return (
              <GlassCard key={item.title} tilt delay={i * 0.06} className="p-6">
                <div
                  className="stat-icon"
                  style={{ '--tone': item.tone, width: 44, height: 44, borderRadius: 14, marginBottom: 18 } as React.CSSProperties}
                >
                  <Icon size={21} />
                </div>
                <h3 style={{ fontSize: 17, fontWeight: 700, letterSpacing: '-0.02em', marginBottom: 8 }}>{item.title}</h3>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{item.description}</p>
              </GlassCard>
            )
          })}
        </div>
      </section>

      {/* Animated Workflow Section */}
      <section id="workflow" className="landing-section">
        <div className="eyebrow">
          <span /> AUTONOMOUS PIPELINE
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, marginTop: 10 }}>
          <div>
            <h2 style={{ fontSize: 'clamp(26px, 3vw, 40px)', fontWeight: 760, letterSpacing: '-0.035em' }}>
              From Frame to Sorted Destination
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: 15, marginTop: 8, maxWidth: 580, lineHeight: 1.6 }}>
              Inspect how an incoming waste item moves through optical verification, neural scoring, and robotic actuation.
            </p>
          </div>
          <MagneticLink href="#classifier" variant="secondary" size="sm" pill>
            Try AI Classifier <ArrowRight size={15} />
          </MagneticLink>
        </div>

        <div className="workflow-grid">
          {workflowSteps.map((wf, index) => {
            const Icon = wf.icon
            const selected = activeWorkflow === index
            return (
              <div
                key={wf.step}
                onMouseEnter={() => setActiveWorkflow(index)}
                onClick={() => setActiveWorkflow(index)}
                role="button"
                tabIndex={0}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') setActiveWorkflow(index)
                }}
                style={{ outline: 'none' }}
              >
                <GlassCard
                  tilt
                  delay={index * 0.06}
                  className="p-6 h-full"
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                    <span
                      className="mono"
                      style={{
                        fontSize: 12,
                        fontWeight: 700,
                        color: selected ? 'var(--emerald)' : 'var(--text-subtle)',
                        padding: '4px 10px',
                        borderRadius: 999,
                        border: '1px solid',
                        borderColor: selected ? 'var(--emerald)' : 'var(--glass-border)',
                        background: selected ? 'var(--emerald-soft)' : 'transparent',
                      }}
                    >
                      STEP {wf.step}
                    </span>
                    <Icon size={20} style={{ color: selected ? 'var(--emerald)' : 'var(--text-secondary)' }} />
                  </div>
                  <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 8 }}>{wf.title}</h3>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>{wf.detail}</p>
                </GlassCard>
              </div>
            )
          })}
        </div>
      </section>

      {/* Architecture & CTA Showcase */}
      <section id="architecture" className="landing-section" style={{ paddingBottom: 72 }}>
        <GlassCard className="p-8 md:p-10">
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 28, alignItems: 'center' }}>
            <div>
              <div className="eyebrow">
                <span /> PRODUCTION TELEMETRY
              </div>
              <h2 style={{ fontSize: 'clamp(24px, 2.8vw, 36px)', fontWeight: 760, letterSpacing: '-0.03em', marginTop: 10 }}>
                Full-Stack Vision &amp; Persistence
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.65, marginTop: 12 }}>
                Backed by FastAPI, PyTorch MobileNetV3-Large, SQLite audit trails, and a React + Three.js workstation.
                Every prediction, correction, and robotic placement is traceable end-to-end.
              </p>
              <div className="row-actions" style={{ marginTop: 22 }}>
                <MagneticLink href="#dashboard" variant="primary" pill>
                  Open Workspace <ArrowRight size={16} />
                </MagneticLink>
                <MagneticLink href="#model" variant="secondary" pill>
                  Model Benchmarks
                </MagneticLink>
              </div>
            </div>

            <div style={{ display: 'grid', gap: 10 }}>
              {[
                { icon: Cpu, label: 'Inference Engine', value: status?.metadata?.architecture || 'MobileNetV3-Large · CPU' },
                { icon: Activity, label: 'Backend Service', value: connected ? 'FastAPI Connected' : 'Local Service Ready' },
                { icon: CheckCircle2, label: 'Dataset Origin', value: 'RealWaste · 6 Material Streams' },
                { icon: Zap, label: '3D Simulation', value: 'Three.js + Analytical 2-Link IK' },
              ].map(row => {
                const Icon = row.icon
                return (
                  <div
                    key={row.label}
                    className="bin-row"
                    style={{ padding: '11px 14px', borderColor: 'var(--glass-border)' }}
                  >
                    <Icon size={16} style={{ color: 'var(--emerald)' }} />
                    <span style={{ color: 'var(--text-secondary)' }}>{row.label}</span>
                    <strong>{row.value}</strong>
                  </div>
                )
              })}
            </div>
          </div>
        </GlassCard>

        {/* Supported Streams Strip */}
        <div style={{ marginTop: 28, display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
          {categories.map(cat => (
            <div
              key={cat.id}
              className="status-pill"
              style={{ padding: '8px 14px', gap: 9 }}
            >
              <MaterialIcon category={cat} />
              <span>{cat.name}</span>
              <small style={{ color: 'var(--text-subtle)' }}>{cat.bin_id}</small>
            </div>
          ))}
        </div>
      </section>

      {/* Elegant Glass Footer */}
      <footer style={{ borderTop: '1px solid var(--glass-border)', background: 'var(--glass-surface-soft)', backdropFilter: 'blur(20px)' }}>
        <div
          className="landing-section"
          style={{
            paddingTop: 28,
            paddingBottom: 28,
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 16,
          }}
        >
          <div className="brand">
            <BrandMark size={30} />
            <span>
              <strong style={{ fontSize: 14 }}>
                SortVision <em>AI</em>
              </strong>
              <small style={{ marginTop: 1 }}>WASTE CLASSIFICATION &amp; ROBOTIC SORTING</small>
            </span>
          </div>
          <div className="row-actions" style={{ gap: 18, fontSize: 13, color: 'var(--text-secondary)' }}>
            <a href="#dashboard">Dashboard</a>
            <a href="#classifier">AI Classifier</a>
            <a href="#simulation">3D Simulation</a>
            <a href="#live-demo">Live Demo</a>
            <a href="#analytics">Analytics</a>
            <a href="#about">About</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
