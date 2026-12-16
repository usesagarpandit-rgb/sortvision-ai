import { Activity, ArrowRight, FastForward, Maximize2, Pause, Play, RotateCcw, ScanLine, SkipForward } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { api } from '../api'
import { AnimatedCounter, MagneticButton, MagneticLink } from '../components/GlassUI'
import { usePreferences } from '../context/PreferencesContext'
import { RoboticViewport } from '../simulation/RoboticViewport'
import type { CameraPreset } from '../simulation/RobotCell3D'
import { dropTime, phaseAt, phases, totalDuration } from '../simulation/machine'
import type { Category, Classification } from '../types'
import { Empty, errorText, Heading, MaterialIcon, Notice, Panel, percent, title, useResource } from '../ui'

export function Simulation({
  categories,
  queue,
  onDequeue,
  revision,
  onChange,
}: {
  categories: Category[]
  queue: Classification[]
  onDequeue: (id: string) => void
  revision: number
  onChange: () => void
}) {
  const { pushToast } = usePreferences()
  const [current, setCurrent] = useState<Classification>()
  const [elapsed, setElapsed] = useState<number | null>(null)
  const [running, setRunning] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [automatic, setAutomatic] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [dropSaved, setDropSaved] = useState(false)
  const [preset, setPreset] = useState<CameraPreset>('iso')
  const [viewMode, setViewMode] = useState<'auto' | '3d' | '2d'>('auto')
  const operation = useRef(false)
  const time = useRef(0)
  const { data: bins } = useResource(api.bins, revision)
  const latest = useResource(() => api.history('limit=10'), revision)
  const phase = elapsed == null ? null : phaseAt(elapsed)

  async function start(item = queue[0] || current) {
    if (!item || operation.current) return
    operation.current = true
    setBusy(true)
    setError('')
    try {
      const record = await api.start(item.id)
      setCurrent(record)
      setDropSaved(record.sorting_status === 'completed')
      time.current = 0
      setElapsed(0)
      setRunning(true)
      onDequeue(record.id)
      onChange()
    } catch (reason) {
      setError(errorText(reason))
      setAutomatic(false)
    } finally {
      operation.current = false
      setBusy(false)
    }
  }

  useEffect(() => {
    if (!running || !current) return
    let frame = 0
    let previous = performance.now()
    let active = true
    function tick(now: number) {
      if (!active || !current) return
      const next = Math.min(totalDuration, time.current + Math.min(120, now - previous) * speed)
      previous = now
      if (!dropSaved && next >= dropTime) {
        time.current = dropTime - 1
        setElapsed(time.current)
        api
          .complete(current.id)
          .then(record => {
            if (!active) return
            setCurrent(record)
            setDropSaved(true)
            onChange()
            pushToast({
              title: 'Sorting cycle complete',
              description: `${record.original_filename} routed to ${title(record.destination)} bin.`,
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
      time.current = next
      setElapsed(next)
      if (next >= totalDuration) setRunning(false)
      else frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => {
      active = false
      cancelAnimationFrame(frame)
    }
  }, [current, running, speed, dropSaved, onChange, pushToast])

  useEffect(() => {
    if (automatic && !running && !busy && !error && queue.length && (elapsed === null || elapsed >= totalDuration)) {
      void start(queue[0])
    }
    // On state changes, automatic mode starts only a queued item.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [automatic, running, busy, error, elapsed, queue])

  const stateLabel = busy
    ? 'Starting'
    : running
      ? phase?.label
      : elapsed === totalDuration
        ? 'Cycle complete'
        : elapsed !== null
          ? 'Paused'
          : 'Ready'
  const bin = (bins || categories).find(value => value.id === current?.destination)

  return (
    <>
      <Heading
        eyebrow="Robotics workstation"
        title="Sorting Simulation"
        description="Run 3D virtual pick-and-place cycles driven by real classification results."
        action={
          <div className="row-actions">
            <MagneticLink href="#live-demo" variant="secondary">
              <Maximize2 size={15} /> Live Demo
            </MagneticLink>
            <MagneticLink href="#classifier" variant="primary">
              <ScanLine size={16} /> Classify an item
            </MagneticLink>
          </div>
        }
      />

      {error && <Notice>{error}</Notice>}

      <div className="simulation-layout">
        <Panel
          className="machine-panel"
          title="Virtual sorting cell"
          description="3D conveyor, optical vision gate, and 6-axis robotic arm"
          action={
            <span className="live-label">
              <Activity size={14} /> {stateLabel}
            </span>
          }
        >
          <div className="machine-viewport">
            <div className="machine-hud-top">
              <span className="machine-view-label">CELL CAM / 01</span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <div className="cam-presets" role="group" aria-label="Camera views">
                  {(['iso', 'gate', 'arm', 'bins', 'top'] as CameraPreset[]).map(p => (
                    <button key={p} type="button" className={preset === p ? 'active' : ''} onClick={() => setPreset(p)}>
                      {title(p)}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="machine-view-label"
                  onClick={() => setViewMode(m => (m === '2d' ? 'auto' : '2d'))}
                >
                  {viewMode === '2d' ? '2D SVG' : '3D PBR'}
                </button>
              </div>
            </div>
            <RoboticViewport
              bins={bins || categories}
              destination={current?.destination}
              elapsed={elapsed}
              preset={preset}
              mode={viewMode}
              idleDemo={elapsed === null}
            />
          </div>

          <div className="cycle-progress">
            <div className="meter">
              <i style={{ width: `${((elapsed || 0) / totalDuration) * 100}%` }} />
            </div>
            <div className="cycle-steps">
              {phases.map(item => (
                <span className={item.id === phase?.id ? 'current-phase' : ''} key={item.id}>
                  {item.label}
                </span>
              ))}
            </div>
          </div>

          <div className="panel-footer row-actions">
            <MagneticButton
              variant="primary"
              disabled={busy || running || (!queue.length && !current)}
              onClick={() => {
                if (current && elapsed !== null && elapsed < totalDuration) {
                  setError('')
                  setRunning(true)
                } else {
                  void start()
                }
              }}
            >
              <Play size={16} /> {current && elapsed !== null && elapsed < totalDuration ? 'Resume' : 'Start'}
            </MagneticButton>
            <MagneticButton variant="secondary" disabled={!running} onClick={() => setRunning(false)}>
              <Pause size={16} /> Pause
            </MagneticButton>
            <MagneticButton
              variant="secondary"
              disabled={busy || elapsed === null}
              onClick={() => {
                setRunning(false)
                setElapsed(null)
                setError('')
                setAutomatic(false)
                time.current = 0
              }}
            >
              <RotateCcw size={16} /> Reset
            </MagneticButton>
            <MagneticButton variant="secondary" disabled={busy || running || !current} onClick={() => void start(current)}>
              <RotateCcw size={16} /> Replay
            </MagneticButton>
            <MagneticButton
              variant="secondary"
              disabled={busy || running || !queue.length || (elapsed != null && elapsed < totalDuration)}
              onClick={() => void start(queue[0])}
            >
              <SkipForward size={16} /> Next item
            </MagneticButton>
            <label className="speed-control">
              <FastForward size={15} />
              <select aria-label="Simulation speed" value={speed} onChange={event => setSpeed(Number(event.target.value))}>
                {[0.5, 1, 1.5, 2].map(value => (
                  <option key={value} value={value}>
                    {value}×
                  </option>
                ))}
              </select>
            </label>
            <label className="check-control">
              <input type="checkbox" checked={automatic} onChange={event => setAutomatic(event.target.checked)} /> Automatic mode
            </label>
          </div>
        </Panel>

        <div className="panel-stack">
          <Panel title="Current item" description={current ? current.original_filename : 'No active cycle'}>
            {current ? (
              <div className="current-item">
                <img src={current.image_url} alt="" />
                <div>
                  <strong>{title(current.predicted_category)}</strong>
                  <span>{percent(current.confidence)} confidence</span>
                </div>
                <ArrowRight size={16} />
                <MaterialIcon category={bin} />
                <strong>{bin?.bin}</strong>
              </div>
            ) : (
              <Empty name="Ready to sort">Send an item from the classifier or select a saved record.</Empty>
            )}
          </Panel>

          <Panel title="Sorting queue" action={<span className="count-label">{queue.length} waiting</span>}>
            {queue.length ? (
              <div className="queue-list">
                {queue.map(item => (
                  <div key={item.id}>
                    <img src={item.image_url} alt="" />
                    <span>{item.original_filename}</span>
                    <small>{title(item.destination)}</small>
                  </div>
                ))}
              </div>
            ) : (
              <Empty name="Queue is empty" />
            )}
            {latest.data?.items.length ? (
              <div className="panel-footer">
                <label className="field">
                  Run saved item
                  <select
                    aria-label="Run saved item"
                    value=""
                    disabled={busy || running}
                    onChange={event => void start(latest.data?.items.find(row => row.id === event.target.value))}
                  >
                    <option value="" disabled>
                      Select a classification
                    </option>
                    {latest.data.items.map(item => (
                      <option key={item.id} value={item.id}>
                        {item.original_filename} · {title(item.sorting_status)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : null}
          </Panel>

          <Panel title="Bin counts" description="Completed cycles">
            <div className="bin-stack">
              {(bins || categories).map(item => {
                const targeted = current?.destination === item.id && phase && !['entering', 'scanning'].includes(phase.id)
                return (
                  <div
                    key={item.id}
                    className="bin-row"
                    style={
                      targeted
                        ? { borderColor: item.color, background: 'var(--emerald-soft)' }
                        : undefined
                    }
                  >
                    <MaterialIcon category={item} />
                    <span>{item.name}</span>
                    <strong>{item.count != null ? <AnimatedCounter value={item.count} /> : '—'}</strong>
                  </div>
                )
              })}
            </div>
          </Panel>
        </div>
      </div>
    </>
  )
}
