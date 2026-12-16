import { BrainCircuit, Camera, Gauge, Moon, Sparkles, Sun } from 'lucide-react'
import { MagneticButton } from '../components/GlassUI'
import { usePreferences } from '../context/PreferencesContext'
import type { Category, ModelStatus } from '../types'
import { Heading, MaterialIcon, Panel, percent } from '../ui'

export function SettingsPage({
  categories,
  status,
  camera,
  onCheckCamera,
}: {
  categories: Category[]
  status?: ModelStatus
  camera: string
  onCheckCamera: () => Promise<void>
}) {
  const { theme, toggleTheme, lowPerf, toggleLowPerf, motionPref, toggleReducedMotion, pushToast } = usePreferences()

  return (
    <>
      <Heading
        eyebrow="Workspace preferences"
        title="Settings"
        description="Manage liquid-glass visual fidelity, theme preferences, camera hardware, and bin configuration."
      />
      <div className="two-column">
        <Panel title="Appearance & performance">
          <div className="status-list">
            <div>
              <span>
                {theme === 'dark' ? <Moon size={16} /> : <Sun size={16} />} Theme
              </span>
              <MagneticButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  toggleTheme()
                  pushToast({
                    title: theme === 'dark' ? 'Light theme active' : 'Dark theme active',
                    tone: 'cyan',
                  })
                }}
              >
                {theme === 'dark' ? 'Use light mode' : 'Use dark mode'}
              </MagneticButton>
            </div>

            <div>
              <span>
                <Gauge size={16} /> Rendering mode
              </span>
              <MagneticButton
                variant="secondary"
                size="sm"
                onClick={() => {
                  toggleLowPerf()
                  pushToast({
                    title: lowPerf ? 'High-quality glass & 3D enabled' : 'Low-performance eco mode enabled',
                    description: lowPerf
                      ? 'Backdrop blur, particles, and 3D WebGL are active.'
                      : 'Heavy blurs, particles, and WebGL paused for battery/CPU efficiency.',
                    tone: 'emerald',
                  })
                }}
              >
                {lowPerf ? 'Enable HQ Glass & 3D' : 'Switch to Eco Mode'}
              </MagneticButton>
            </div>

            <div>
              <span>
                <Sparkles size={16} /> Motion preference
              </span>
              <MagneticButton variant="secondary" size="sm" onClick={toggleReducedMotion}>
                {motionPref === 'reduced' ? 'Use full motion' : 'Reduce motion'}
              </MagneticButton>
            </div>

            <div>
              <span>
                <Camera size={16} /> Camera
              </span>
              <div className="row-actions">
                <strong>{camera}</strong>
                <MagneticButton variant="secondary" size="sm" onClick={() => void onCheckCamera()}>
                  Check
                </MagneticButton>
              </div>
            </div>

            <div>
              <span>
                <BrainCircuit size={16} /> Routing threshold
              </span>
              <strong>{percent(status?.threshold)}</strong>
            </div>

            <p>
              Set <code>SORTVISION_THRESHOLD</code> before starting the backend to change the confidence cutoff.
            </p>
          </div>
        </Panel>

        <Panel title="Virtual bin configuration" description="Override positions, labels and colors with SORTVISION_CATEGORIES.">
          <div className="bin-stack">
            {categories.map(item => (
              <div className="bin-row" key={item.id}>
                <MaterialIcon category={item} />
                <div>
                  <span style={{ fontWeight: 600 }}>{item.name}</span>
                  <small>{item.bin}</small>
                </div>
                <strong className="mono" style={{ fontSize: 12 }}>
                  {item.bin_id}
                </strong>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </>
  )
}
