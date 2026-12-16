import { Activity, BarChart3, BrainCircuit, CircleAlert, Clock3, Download, GitBranch, Microscope, ScanLine, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { api, query } from '../api'
import { AnimatedCounter, GlassCard, MagneticLink, Skeleton } from '../components/GlassUI'
import type { Category, ModelStatus } from '../types'
import { Empty, Heading, milliseconds, Notice, Panel, percent, title, useResource } from '../ui'
import { CategoryBars, Distribution, Trends } from './Dashboard'

const isoDay = (value: Date) => value.toISOString().slice(0, 10)

export function AnalyticsPage({ categories, revision }: { categories: Category[]; revision: number }) {
  const [range, setRange] = useState('all')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const today = new Date()
  const first = new Date(today)
  first.setUTCDate(today.getUTCDate() - (range === 'today' ? 0 : Number(range) - 1))
  const filters = query(range === 'custom' ? { start, end } : range === 'all' ? {} : { start: isoDay(first), end: isoDay(today) })
  const { data, error, loading } = useResource(() => api.analytics(filters), `${filters}:${revision}`)

  const stats = [
    {
      label: 'Processed',
      raw: data?.total,
      decimals: 0,
      suffix: '',
      detail: 'Classifications in range',
      icon: BarChart3,
      tint: 'green',
    },
    {
      label: 'Manual review rate',
      raw: data?.total ? data.manual_rate * 100 : null,
      decimals: 1,
      suffix: '%',
      detail: 'Initially routed to review',
      icon: CircleAlert,
      tint: 'gold',
    },
    {
      label: 'User corrections',
      raw: data?.corrections,
      decimals: 0,
      suffix: '',
      detail: 'Records with a category override',
      icon: BrainCircuit,
      tint: 'purple',
    },
    {
      label: 'Average inference',
      raw: data?.average_inference_ms,
      decimals: 0,
      suffix: ' ms',
      detail: 'Per image in selected range',
      icon: Clock3,
      tint: 'cyan',
    },
  ]

  return (
    <>
      <Heading
        eyebrow="Operational insights"
        title="Analytics"
        description="Explore prediction trends, manual review rates, latency, and bin utilization."
        action={
          <MagneticLink variant="primary" href={`/api/export/csv?${filters}`}>
            <Download size={16} /> Export CSV
          </MagneticLink>
        }
      />

      {error && <Notice>{error}</Notice>}

      <GlassCard className="p-4">
        <div className="range-control">
          <label className="field">
            Date range (UTC)
            <select value={range} onChange={event => setRange(event.target.value)}>
              <option value="today">Today</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="all">All time</option>
              <option value="custom">Custom range</option>
            </select>
          </label>
          {range === 'custom' && (
            <>
              <label className="field">
                Start date
                <input type="date" value={start} onChange={event => setStart(event.target.value)} />
              </label>
              <label className="field">
                End date
                <input type="date" value={end} onChange={event => setEnd(event.target.value)} />
              </label>
            </>
          )}
        </div>
      </GlassCard>

      <div className="stat-grid">
        {stats.map(({ label, raw, decimals, suffix, detail, icon: Icon, tint }, idx) => (
          <GlassCard className="stat-card" key={label} tilt delay={idx * 0.04}>
            <div className="stat-header">
              <span>{label}</span>
              <div className={`stat-icon ${tint}`}>
                <Icon size={17} />
              </div>
            </div>
            <strong>
              {loading && !data ? (
                <Skeleton height={34} width="60%" />
              ) : raw != null ? (
                <AnimatedCounter value={raw} decimals={decimals} suffix={suffix} />
              ) : (
                '—'
              )}
            </strong>
            <small>{detail}</small>
          </GlassCard>
        ))}
      </div>

      <div className="two-column">
        <Panel title="Category distribution">
          <Distribution categories={categories} data={data} />
        </Panel>
        <Panel title="Daily classifications">
          <Trends data={data} />
        </Panel>
        <Panel title="Category comparison">
          <CategoryBars categories={categories} data={data} />
        </Panel>
        <Panel title="Average confidence by category">
          <CategoryBars categories={categories} data={data} measure="average_confidence" />
        </Panel>
        <Panel title="Inference time trend">
          <Trends data={data} measure="inference_ms" />
        </Panel>
        <Panel title="Bin usage" description="Completed cycles by destination">
          <CategoryBars categories={categories} data={data} measure="sorted" />
        </Panel>
      </div>
    </>
  )
}

const limitations = [
  ['Dataset coverage', 'RealWaste contains landfill images. Local household, commercial and industrial streams may look different.'],
  ['Background and lighting', 'The network can learn background cues. Harsh shadows, glare and unusual camera angles can change its predictions.'],
  ['Mixed materials', 'Composite items may belong to several disposal streams. The model returns a single dominant class.'],
  ['Multiple objects', 'Image classification scores the whole frame. Object detection would additionally locate individual objects.'],
  ['Unseen objects and confidence', 'A high softmax score can occur for unfamiliar input. A threshold only sends low-scoring images to review.'],
]

export function ModelPage({ status, revision }: { status?: ModelStatus; revision: number }) {
  const { data, error } = useResource(api.metrics, revision)
  const [zoomPlot, setZoomPlot] = useState<{ name: string; src: string } | null>(null)
  const metrics = data?.metrics
  const metadata = metrics || status?.metadata

  return (
    <>
      <Heading
        eyebrow="Machine learning"
        title="Model Performance"
        description="Held-out evaluation metrics, training history curves, threshold coverage, and generalization limits."
      />

      {error && <Notice>{error}</Notice>}

      {metadata && (
        <div className="meta-grid">
          {[
            ['Architecture', metadata.architecture],
            ['Model version', metadata.version],
            ['Dataset', metadata.dataset],
            ['Supported classes', metadata.classes.length],
            ['Training epochs', metadata.training_epochs],
            ['Train / validation / test', ['train', 'validation', 'test'].map(split => metadata.counts[split]).join(' / ')],
          ].map(([name, value]) => (
            <div key={String(name)}>
              <span>{name}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>
      )}

      {metrics ? (
        <>
          <div className="stat-grid">
            <GlassCard className="stat-card" tilt>
              <div className="stat-header">
                <span>Test accuracy</span>
              </div>
              <strong>
                <AnimatedCounter value={metrics.accuracy * 100} decimals={2} suffix="%" />
              </strong>
            </GlassCard>
            <GlassCard className="stat-card" tilt delay={0.04}>
              <div className="stat-header">
                <span>Macro F1</span>
              </div>
              <strong>
                <AnimatedCounter value={metrics.macro_f1} decimals={3} />
              </strong>
            </GlassCard>
            <GlassCard className="stat-card" tilt delay={0.08}>
              <div className="stat-header">
                <span>Weighted F1</span>
              </div>
              <strong>
                <AnimatedCounter value={metrics.weighted_f1} decimals={3} />
              </strong>
            </GlassCard>
            <GlassCard className="stat-card" tilt delay={0.12}>
              <div className="stat-header">
                <span>Inference / checkpoint size</span>
              </div>
              <strong>
                {milliseconds(metrics.average_inference_ms)} / {(metrics.model_bytes / 1048576).toFixed(1)} MB
              </strong>
            </GlassCard>
          </div>

          <Panel
            title="Per-class performance"
            description={`Held-out RealWaste · latency measured on ${metrics.evaluation_device}`}
          >
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Precision</th>
                    <th>Recall</th>
                    <th>F1</th>
                    <th>Samples</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(metrics.per_class).map(([name, item]) => (
                    <tr key={name}>
                      <td>{title(name)}</td>
                      <td>{percent(item.precision)}</td>
                      <td>{percent(item.recall)}</td>
                      <td>{item['f1-score'].toFixed(3)}</td>
                      <td>{item.support}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>

          <div className="two-column">
            {[
              ['Confusion matrix', 'confusion_matrix.png'],
              ['Normalized matrix', 'normalized_confusion_matrix.png'],
              ['Training and validation accuracy', 'training_accuracy.png'],
              ['Training and validation loss', 'training_loss.png'],
              ['Split distribution', 'class_distribution.png'],
            ].map(([name, file]) => (
              <Panel key={file} title={name} description="Click chart to enlarge">
                <img
                  className="report-image"
                  src={`/api/model/reports/${file}`}
                  alt={name}
                  onClick={() => setZoomPlot({ name, src: `/api/model/reports/${file}` })}
                />
              </Panel>
            ))}
          </div>

          {metrics.validation_threshold_analysis?.length > 0 && (
            <Panel
              title="Confidence threshold analysis"
              description="Validation coverage is the share of images assigned to a material bin."
            >
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Threshold</th>
                      <th>Auto-routed</th>
                      <th>Coverage</th>
                      <th>Accuracy among routed items</th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.validation_threshold_analysis.map(row => (
                      <tr key={row.threshold}>
                        <td>
                          {percent(row.threshold)}
                          {row.threshold === metrics.threshold ? ' · configured' : ''}
                        </td>
                        <td>{row.routed}</td>
                        <td>{percent(row.coverage)}</td>
                        <td>{percent(row.routed_accuracy)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          )}

          <Panel title="Held-out prediction examples" description="Source filenames and predicted categories">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Image</th>
                    <th>Actual</th>
                    <th>Prediction</th>
                    <th>Confidence</th>
                    <th>Outcome</th>
                  </tr>
                </thead>
                <tbody>
                  {metrics.examples.map(row => (
                    <tr key={row.path}>
                      <td>{row.path.split('/').at(-1)}</td>
                      <td>{title(row.actual)}</td>
                      <td>{title(row.category)}</td>
                      <td>{percent(row.confidence)}</td>
                      <td>
                        <span className={row.correct ? 'confidence-label' : 'count-label'}>
                          {row.correct ? 'Correct' : 'Incorrect'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </>
      ) : (
        <Panel title="Evaluation pending">
          <Empty name="No held-out report available">
            Run <code>python -m ml.evaluate</code> after training the checkpoint.
          </Empty>
        </Panel>
      )}

      <Panel title="Model limitations">
        <div className="explanation-list">
          {limitations.map(([name, description]) => (
            <div key={name}>
              <CircleAlert size={17} />
              <div>
                <h3>{name}</h3>
                <p>{description}</p>
              </div>
            </div>
          ))}
        </div>
      </Panel>

      <AnimatePresence>
        {zoomPlot && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="dialog-backdrop"
            onClick={() => setZoomPlot(null)}
          >
            <motion.div
              className="dialog wide"
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              onClick={e => e.stopPropagation()}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2>{zoomPlot.name}</h2>
                <button type="button" className="sv-icon-btn" aria-label="Close chart preview" onClick={() => setZoomPlot(null)}>
                  <X size={18} />
                </button>
              </div>
              <img
                src={zoomPlot.src}
                alt={zoomPlot.name}
                style={{ width: '100%', borderRadius: 16, background: '#ffffff' }}
              />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

export function About() {
  return (
    <>
      <Heading
        eyebrow="Project information"
        title="About SortVision AI"
        description="Intelligent Waste Classification & Robotic Sorting Platform"
      />
      <div className="two-column">
        <Panel title="Project scope" tilt>
          <div className="explanation-list">
            <div>
              <ScanLine size={20} />
              <div>
                <h3>Material classification</h3>
                <p>
                  MobileNetV3-Large identifies a dominant material category from one image. Low-confidence results are
                  routed to manual review.
                </p>
              </div>
            </div>
            <div>
              <Activity size={20} />
              <div>
                <h3>3D virtual sorting</h3>
                <p>
                  An interactive Three.js conveyor, optical scanner gate, and 6-axis robotic arm execute the selected
                  routing decision in real time.
                </p>
              </div>
            </div>
            <div>
              <GitBranch size={20} />
              <div>
                <h3>Local audit trail</h3>
                <p>FastAPI stores classifications, corrections and completed sorting cycles in SQLite.</p>
              </div>
            </div>
          </div>
        </Panel>
        <Panel title="Dataset and evaluation" tilt>
          <div className="explanation-list">
            <div>
              <Microscope size={20} />
              <div>
                <h3>RealWaste</h3>
                <p>
                  The project uses six material classes derived from the RealWaste landfill dataset by Single, Iranmanesh
                  and Raad. Food Organics and Vegetation form the Organic class.
                </p>
                <a className="text-link" href="https://doi.org/10.24432/C5SS4G" target="_blank" rel="noreferrer">
                  UCI dataset · CC BY 4.0
                </a>
              </div>
            </div>
            <div>
              <CircleAlert size={20} />
              <div>
                <h3>Disposal guidance</h3>
                <p>
                  Virtual bin colors are configurable. Consult local municipal guidance before using the routing
                  recommendations for disposal.
                </p>
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </>
  )
}
