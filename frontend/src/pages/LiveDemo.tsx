import {
  Activity,
  ArrowLeft,
  Eye,
  EyeOff,
  FastForward,
  LoaderCircle,
  Pause,
  Play,
  RotateCcw,
  ScanLine,
  Sparkles,
  UploadCloud,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { BrandMark } from '../components/BrandMark'
import { AnimatedCounter, CircularProgress, MagneticButton } from '../components/GlassUI'
import { usePreferences } from '../context/PreferencesContext'
import { RoboticViewport } from '../simulation/RoboticViewport'
import type { CameraPreset } from '../simulation/RobotCell3D'
import { dropTime, phaseAt, phases, totalDuration } from '../simulation/machine'
import type { Category, Classification, ModelStatus, Sample } from '../types'
import { errorText, MaterialIcon, milliseconds, percent, title, useResource } from '../ui'

export function LiveDemo({
  categories,
  status,
  revision,
  onChange,
}: {
  categories: Category[]
  status?: ModelStatus
  revision: number
  onChange: () => void
}) {
  const { pushToast } = usePreferences()
  const { data: bins } = useResource(api.bins, revision)
  const { data: samples } = useResource(api.samples, 'live-samples')
  const { data: history } = useResource(() => api.history('limit=8'), revision)

  const [current, setCurrent] = useState<Classification>()
  const [elapsed, setElapsed] = useState<number | null>(null)
  const [running, setRunning] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [automatic, setAutomatic] = useState(false)
  const [busy, setBusy] = useState(false)
  const [classifying, setClassifying] = useState(false)
  const [dropSaved, setDropSaved] = useState(false)
  const [preset, setPreset] = useState<CameraPreset>('iso')
  const [viewMode, setViewMode] = useState<'auto' | '3d' | '2d'>('auto')
  const [hudVisible, setHudVisible] = useState(true)
  const [error, setError] = useState('')

  const fileInputRef = useRef<HTMLInputElement>(null)
  const operationRef = useRef(false)
  const timeRef = useRef(0)

  const phase = elapsed == null ? null : phaseAt(elapsed)

  async function startCycle(record: Classification | undefined = current) {
    if (!record || operationRef.current) return
    operationRef.current = true
    setBusy(true)
    setError('')
    try {
      const updated = await api.start(record.id)
      setCurrent(updated)
      setDropSaved(updated.sorting_status === 'completed')
      timeRef.current = 0
      setElapsed(0)
      setRunning(true)
      onChange()
    } catch (reason) {
      const msg = errorText(reason)
      setError(msg)
      setAutomatic(false)
      pushToast({ title: 'Simulation failed', description: msg, tone: 'danger' })
    } finally {
      operationRef.current = false
      setBusy(false)
    }
  }

  async function classifyAndSort(file: File, source: 'sample' | 'upload') {
    if (classifying || operationRef.current) return
    setClassifying(true)
    setError('')
    const form = new FormData()
    form.append('file', file)
    form.append('source', source)
    form.append('request_id', crypto.randomUUID())
    try {
      const classified = await api.classify(form)
      setCurrent(classified)
      onChange()
      pushToast({
        title: `Classified as ${title(classified.predicted_category)}`,
        description: `${percent(classified.confidence)} confidence · routing to ${title(classified.destination)}`,
        tone: 'emerald',
      })
      await startCycle(classified)
    } catch (reason) {
      const msg = errorText(reason)
      setError(msg)
      pushToast({ title: 'Classification error', description: msg, tone: 'danger' })
    } finally {
      setClassifying(false)
    }
  }

  async function runSample(sample: Sample) {
    try {
      const response = await fetch(sample.image_url)
      if (!response.ok) throw new Error('Sample image unavailable.')
      const blob = await response.blob()
      const file = new File([blob], `realwaste-${sample.label}.${blob.type.split('/')[1] || 'jpg'}`, {
        type: blob.type,
      })
      await classifyAndSort(file, 'sample')
    } catch (reason) {
      setError(errorText(reason))
    }
  }

  useEffect(() => {
    if (!running || !current) return
    let frame = 0
    let previous = performance.now()
    let active = true

    function tick(now: number) {
      if (!active || !current) return
      const next = Math.min(totalDuration, timeRef.current + Math.min(120, now - previous) * speed)
      previous = now
      if (!dropSaved && next >= dropTime) {
        timeRef.current = dropTime - 1
        setElapsed(timeRef.current)
        api
          .complete(current.id)
          .then(record => {
            if (!active) return
            setCurrent(record)
            setDropSaved(true)
            onChange()
            pushToast({
              title: 'Sorting cycle complete',
              description: `${record.original_filename} placed in ${title(record.destination)} bin.`,
              tone: 'emerald',
            })
          })
          .catch(reason => {
            if (!active) return
            setError(errorText(reason))
            setRunning(false)
            setAutomatic(false)
          })
        return
      }
      timeRef.current = next
      setElapsed(next)
      if (next >= totalDuration) setRunning(false)
      else frame = window.requestAnimationFrame(tick)
    }

    frame = window.requestAnimationFrame(tick)
    return () => {
      active = false
      window.cancelAnimationFrame(frame)
    }
  }, [current, running, speed, dropSaved, onChange, pushToast])

  useEffect(() => {
    if (!automatic || running || busy || classifying || !samples?.length) return
    if (elapsed === null || elapsed >= totalDuration) {
      const nextSample = samples[Math.floor(Math.random() * samples.length)]
      void runSample(nextSample)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [automatic, running, busy, classifying, elapsed])

  const stateLabel = classifying
    ? 'Running inference'
    : busy
      ? 'Initializing cycle'
      : running
        ? phase?.label || 'Active'
        : elapsed === totalDuration
          ? 'Cycle complete'
          : elapsed !== null
            ? 'Paused'
            : 'Standby'

  const activeBin = (bins || categories).find(b => b.id === current?.destination)

  return (
    <div className="live-demo-root">
      {/* Full-Screen 3D Robotic Canvas */}
      <div className="live-demo-canvas">
        <RoboticViewport
          bins={bins || categories}
          destination={current?.destination}
          elapsed={elapsed}
          preset={preset}
          mode={viewMode}
          idleDemo={elapsed === null}
        />
      </div>

      {/* Top Floating Glass Bar */}
      <header className="live-demo-hud-top">
        <div className="row-actions" style={{ gap: 12 }}>
          <a href="#dashboard" className="sv-btn secondary sm pill">
            <ArrowLeft size={15} /> Dashboard
          </a>
          <a href="#landing" className="brand" style={{ gap: 9 }}>
            <BrandMark size={30} />
            <span>
              <strong style={{ fontSize: 15 }}>
                SortVision <em>AI</em>
              </strong>
              <small style={{ marginTop: 1 }}>LIVE PRESENTATION MODE</small>
            </span>
          </a>
        </div>

        <div className="row-actions" style={{ gap: 10 }}>
          <div className="cam-presets" role="group" aria-label="Camera angle presets">
            {(['iso', 'gate', 'arm', 'bins', 'top'] as CameraPreset[]).map(p => (
              <button
                key={p}
                type="button"
                className={preset === p ? 'active' : ''}
                onClick={() => setPreset(p)}
              >
                {title(p)}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="sv-btn secondary sm pill"
            onClick={() => setViewMode(m => (m === '2d' ? 'auto' : '2d'))}
          >
            {viewMode === '2d' ? '2D Schematic' : '3D WebGL'}
          </button>

          <div className="status-pill" style={{ background: 'rgba(16, 229, 160, 0.14)', borderColor: 'rgba(16, 229, 160, 0.35)' }}>
            <Activity size={14} style={{ color: '#10E5A0' }} />
            <span>{stateLabel}</span>
          </div>

          <button
            type="button"
            className="sv-icon-btn"
            aria-label={hudVisible ? 'Hide overlays' : 'Show overlays'}
            onClick={() => setHudVisible(v => !v)}
            title={hudVisible ? 'Hide panels' : 'Show panels'}
          >
            {hudVisible ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </header>

      {/* Collapsible Side Overlays */}
      <AnimatePresence>
        {hudVisible && (
          <>
            {/* Left Floating AI Classification Panel */}
            <motion.aside
              initial={{ opacity: 0, x: -24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -24 }}
              transition={{ duration: 0.28 }}
              className="live-demo-side-left"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span className="eyebrow">
                  <span /> LIVE AI TELEMETRY
                </span>
                <span className="count-label">{status?.available ? 'Model Ready' : 'Offline'}</span>
              </div>

              {error && (
                <div style={{ marginBottom: 12, padding: '8px 10px', borderRadius: 12, background: 'rgba(251, 113, 133, 0.18)', fontSize: 12 }}>
                  {error}
                </div>
              )}

              {/* Live Item Preview & Confidence Ring */}
              {current ? (
                <div style={{ display: 'grid', gap: 12, marginBottom: 14 }}>
                  <div style={{ position: 'relative', borderRadius: 16, overflow: 'hidden', height: 148, background: '#06080f', border: '1px solid rgba(255,255,255,0.14)' }}>
                    <img
                      src={current.image_url}
                      alt={current.original_filename}
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                    <span className="reticle-bracket reticle-tl" />
                    <span className="reticle-bracket reticle-tr" />
                    <span className="reticle-bracket reticle-bl" />
                    <span className="reticle-bracket reticle-br" />
                    {(classifying || phase?.id === 'scanning') && (
                      <motion.div
                        className="scan-overlay-beam"
                        animate={{ top: ['8%', '88%', '8%'] }}
                        transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
                      />
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <CircularProgress value={current.confidence} size={74} stroke={7} />
                    <div style={{ minWidth: 0 }}>
                      <small style={{ color: '#94a3b8', fontSize: 11 }}>Predicted Class</small>
                      <strong style={{ display: 'block', fontSize: 19 }}>{title(current.predicted_category)}</strong>
                      <span style={{ fontSize: 12, color: '#10E5A0' }}>
                        {activeBin?.bin || title(current.destination)} · {milliseconds(current.inference_ms)}
                      </span>
                    </div>
                  </div>

                  <div className="probabilities" style={{ gap: 8 }}>
                    {current.top_predictions.map(item => (
                      <div key={item.category}>
                        <div style={{ fontSize: 11, marginBottom: 3 }}>
                          <span>{title(item.category)}</span>
                          <strong>{percent(item.confidence)}</strong>
                        </div>
                        <div className="meter" style={{ height: 6 }}>
                          <motion.i initial={{ width: 0 }} animate={{ width: `${item.confidence * 100}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div
                  style={{
                    padding: '18px 14px',
                    borderRadius: 16,
                    border: '1px dashed rgba(255,255,255,0.18)',
                    textAlign: 'center',
                    marginBottom: 14,
                    color: '#94a3b8',
                    fontSize: 12,
                  }}
                >
                  <Sparkles size={20} color="#10E5A0" style={{ margin: '0 auto 8px' }} />
                  Trigger a sample or upload an image below to run real MobileNetV3 inference + 3D sorting.
                </div>
              )}

              {/* Quick Trigger Actions */}
              <div style={{ display: 'grid', gap: 8 }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={e => {
                    const file = e.target.files?.[0]
                    if (file) void classifyAndSort(file, 'upload')
                    e.target.value = ''
                  }}
                />
                <MagneticButton
                  variant="primary"
                  size="sm"
                  disabled={!status?.available || classifying || running}
                  onClick={() => {
                    if (samples?.length) {
                      const pick = samples[Math.floor(Math.random() * samples.length)]
                      void runSample(pick)
                    } else {
                      fileInputRef.current?.click()
                    }
                  }}
                >
                  {classifying ? <LoaderCircle className="spin" size={15} /> : <ScanLine size={15} />}
                  {classifying ? 'Classifying…' : samples?.length ? 'Classify & Sort Sample' : 'Upload & Sort'}
                </MagneticButton>

                <button
                  type="button"
                  className="sv-btn secondary sm"
                  disabled={!status?.available || classifying || running}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <UploadCloud size={15} /> Upload custom image
                </button>

                {history?.items.length ? (
                  <label className="field" style={{ marginTop: 4 }}>
                    <span style={{ color: '#94a3b8', fontSize: 11 }}>Replay saved record</span>
                    <select
                      aria-label="Replay saved classification"
                      value=""
                      disabled={busy || running}
                      onChange={e => {
                        const found = history.items.find(r => r.id === e.target.value)
                        if (found) void startCycle(found)
                      }}
                    >
                      <option value="" disabled>
                        Choose recent item…
                      </option>
                      {history.items.map(row => (
                        <option key={row.id} value={row.id}>
                          {row.original_filename} · {title(row.predicted_category)}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
              </div>
            </motion.aside>

            {/* Right Floating Bin Counters Panel */}
            <motion.aside
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.28 }}
              className="live-demo-side-right"
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span className="eyebrow">
                  <span /> DESTINATION BINS
                </span>
                <span className="count-label">{(bins || categories).length} active</span>
              </div>
              <div style={{ display: 'grid', gap: 7 }}>
                {(bins || categories).map(bin => {
                  const targeted = current?.destination === bin.id && phase && !['entering', 'scanning'].includes(phase.id)
                  return (
                    <div
                      key={bin.id}
                      className="bin-row"
                      style={{
                        background: targeted ? 'rgba(16, 229, 160, 0.14)' : 'rgba(255,255,255,0.04)',
                        borderColor: targeted ? bin.color : 'rgba(255,255,255,0.08)',
                        padding: '7px 10px',
                      }}
                    >
                      <MaterialIcon category={bin} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 620 }}>{bin.name}</div>
                        <div style={{ fontSize: 10, color: '#94a3b8' }}>{bin.bin_id}</div>
                      </div>
                      <strong>
                        <AnimatedCounter value={bin.count ?? 0} />
                      </strong>
                    </div>
                  )
                })}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Bottom Floating Playback & Phase Dock */}
      <footer className="live-demo-dock">
        <div>
          <div className="meter" style={{ height: 6 }}>
            <i style={{ width: `${((elapsed || 0) / totalDuration) * 100}%` }} />
          </div>
          <div className="cycle-steps" style={{ marginTop: 7 }}>
            {phases.map(item => (
              <span key={item.id} className={item.id === phase?.id ? 'current-phase' : ''}>
                {item.label}
              </span>
            ))}
          </div>
        </div>

        <div className="row-actions" style={{ justifyContent: 'space-between' }}>
          <div className="row-actions">
            <MagneticButton
              variant="primary"
              size="sm"
              disabled={busy || running || !current}
              onClick={() => {
                if (current && elapsed !== null && elapsed < totalDuration) {
                  setError('')
                  setRunning(true)
                } else {
                  void startCycle()
                }
              }}
            >
              <Play size={15} /> {current && elapsed !== null && elapsed < totalDuration ? 'Resume' : 'Start'}
            </MagneticButton>
            <MagneticButton variant="secondary" size="sm" disabled={!running} onClick={() => setRunning(false)}>
              <Pause size={15} /> Pause
            </MagneticButton>
            <MagneticButton
              variant="secondary"
              size="sm"
              disabled={busy || elapsed === null}
              onClick={() => {
                setRunning(false)
                setElapsed(null)
                setAutomatic(false)
                timeRef.current = 0
              }}
            >
              <RotateCcw size={15} /> Reset
            </MagneticButton>
          </div>

          <div className="row-actions">
            <label className="speed-control">
              <FastForward size={14} />
              <select aria-label="Live demo speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
                {[0.5, 1, 1.5, 2].map(v => (
                  <option key={v} value={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </label>
            <label className="check-control">
              <input type="checkbox" checked={automatic} onChange={e => setAutomatic(e.target.checked)} />
              Auto-demo loop
            </label>
          </div>
        </div>
      </footer>
    </div>
  )
}
