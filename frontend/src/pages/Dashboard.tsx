import {
  Activity,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpRight,
  Box,
  BrainCircuit,
  Check,
  CircleAlert,
  Clock3,
  Maximize2,
  ScanLine,
  Workflow,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../api'
import { AnimatedCounter, CircularProgress, GlassCard, MagneticLink, Skeleton } from '../components/GlassUI'
import { RoboticViewport } from '../simulation/RoboticViewport'
import type { Analytics, Category, ModelStatus } from '../types'
import { Empty, Heading, MaterialIcon, milliseconds, Notice, Panel, percent, timestamp, title, useResource } from '../ui'

export const chartTooltip = {
  background: 'var(--tooltip-bg)',
  border: '1px solid var(--glass-border-strong)',
  borderRadius: 14,
  color: 'var(--text-primary)',
  backdropFilter: 'blur(20px)',
  boxShadow: 'var(--glass-shadow-sm)',
}

export function Distribution({ categories, data }: { categories: Category[]; data?: Analytics }) {
  const values = categories
    .filter(item => item.id !== 'unknown')
    .map(item => ({
      name: item.name,
      color: item.color,
      value: data?.categories.find(row => row.category === item.id)?.count || 0,
    }))
  const total = values.reduce((sum, item) => sum + item.value, 0)
  return (
    <div className="distribution">
      <div className="donut-wrap">
        {total > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={values}
                dataKey="value"
                nameKey="name"
                innerRadius="70%"
                outerRadius="95%"
                stroke="none"
                paddingAngle={3}
                isAnimationActive={false}
              >
                {values.map(item => (
                  <Cell key={item.name} fill={item.color} />
                ))}
              </Pie>
              <Tooltip contentStyle={chartTooltip} />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="donut-empty" />
        )}
        <div className="donut-total">
          <strong>{data ? <AnimatedCounter value={total} /> : '—'}</strong>
          <span>items</span>
        </div>
      </div>
      <div className="chart-legend">
        {values.map(value => (
          <div key={value.name}>
            <i style={{ background: value.color }} />
            <span>{value.name}</span>
            <strong>{data ? value.value : '—'}</strong>
          </div>
        ))}
      </div>
    </div>
  )
}

export function CategoryBars({
  categories,
  data,
  measure = 'count',
}: {
  categories: Category[]
  data?: Analytics
  measure?: 'count' | 'sorted' | 'average_confidence'
}) {
  if (!data?.total) return <Empty name="No activity yet">Classifications will appear here after processing.</Empty>
  const values = categories
    .filter(item => item.id !== 'unknown' || measure === 'sorted')
    .map(item => {
      const value = data.categories.find(row => row.category === item.id)?.[measure]
      return {
        name: item.name,
        color: item.color,
        value: measure === 'average_confidence' && value != null ? +(value * 100).toFixed(1) : value ?? null,
      }
    })
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={values} margin={{ top: 8, right: 16, bottom: 8, left: 0 }}>
          <CartesianGrid stroke="var(--glass-border)" vertical={false} strokeDasharray="4 5" />
          <XAxis
            dataKey="name"
            interval={0}
            tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
            domain={[0, 'dataMax']}
            allowDecimals={measure === 'average_confidence'}
            tickFormatter={(v: number) => (measure === 'average_confidence' ? `${Math.round(v)}%` : `${Math.round(v)}`)}
            width={40}
          />
          <Tooltip contentStyle={chartTooltip} cursor={{ fill: 'var(--glass-surface-soft)' }} />
          <Bar
            dataKey="value"
            name={measure === 'average_confidence' ? 'Confidence (%)' : 'Items'}
            radius={[8, 8, 0, 0]}
            maxBarSize={42}
            isAnimationActive={false}
          >
            {values.map(item => (
              <Cell key={item.name} fill={item.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}

export function Trends({ data, measure = 'count' }: { data?: Analytics; measure?: 'count' | 'inference_ms' }) {
  if (!data?.activity.length) return <Empty name="No processing activity">Your daily activity will appear here.</Empty>
  const gradientId = `sv-trend-${measure}`
  const strokeColor = measure === 'count' ? '#10E5A0' : '#38BDF8'
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data.activity} margin={{ top: 10, right: 18, bottom: 6, left: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={strokeColor} stopOpacity={0.35} />
              <stop offset="95%" stopColor={strokeColor} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--glass-border)" vertical={false} strokeDasharray="4 5" />
          <XAxis dataKey="date" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
            domain={[0, 'dataMax']}
            allowDecimals={false}
            tickFormatter={(v: number) => `${Math.round(v)}`}
            width={42}
          />
          <Tooltip contentStyle={chartTooltip} />
          <Area
            type="monotone"
            dataKey={measure}
            name={measure === 'count' ? 'Items processed' : 'Inference (ms)'}
            stroke={strokeColor}
            strokeWidth={2.4}
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function Dashboard({
  categories,
  status,
  connected,
  revision,
}: {
  categories: Category[]
  status?: ModelStatus
  connected: boolean
  revision: number
}) {
  const { data, error, loading } = useResource(api.analytics, revision)
  const { data: bins } = useResource(api.bins, revision)
  const { data: history } = useResource(() => api.history('limit=5'), revision)

  const totalCompleted = (bins || categories).reduce((sum, b) => sum + (b.count || 0), 0)
  const autoShare = data?.total ? data.automatic / data.total : 0

  const stats = [
    {
      label: 'Items processed',
      raw: data?.total,
      decimals: 0,
      suffix: '',
      icon: Box,
      tint: 'green',
      caption: 'All classifications',
    },
    {
      label: 'Auto-routed',
      raw: data?.automatic,
      decimals: 0,
      suffix: '',
      icon: Workflow,
      tint: 'cyan',
      caption: 'Meets confidence threshold',
    },
    {
      label: 'Manual review',
      raw: data?.manual,
      decimals: 0,
      suffix: '',
      icon: CircleAlert,
      tint: 'gold',
      caption: 'Uncertain predictions',
    },
    {
      label: 'Average confidence',
      raw: data?.average_confidence != null ? data.average_confidence * 100 : null,
      decimals: 1,
      suffix: '%',
      icon: BrainCircuit,
      tint: 'purple',
      caption: 'Across all predictions',
    },
  ]

  return (
    <>
      <Heading
        eyebrow="Operations overview"
        title="Sorting Dashboard"
        description="Monitor live vision classification, material flow, and 3D robotic sorting telemetry."
        action={
          <div className="row-actions">
            <MagneticLink variant="secondary" href="#live-demo">
              <Maximize2 size={15} /> Live Demo
            </MagneticLink>
            <MagneticLink variant="primary" href="#classifier">
              <ScanLine size={16} /> Classify item <ArrowRight size={15} />
            </MagneticLink>
          </div>
        }
      />

      {error && <Notice>{error}</Notice>}

      {/* Bento Row 1: Wide 3D Hero Cell + Confidence & Auto-Route Gauge */}
      <div className="bento-hero-row">
        <section className="dashboard-hero">
          <div className="hero-copy">
            <span className="hero-tag">
              <Activity size={13} /> VIRTUAL SORTING CELL
            </span>
            <h2>
              From image
              <br />
              to <em className="text-gradient">sorted material.</em>
            </h2>
            <p>Interactive 3D robotic cell routing classified waste into dedicated recovery streams.</p>
            <div className="row-actions" style={{ marginTop: 4 }}>
              <MagneticLink href="#simulation" variant="secondary" size="sm" pill>
                Open simulation <ArrowUpRight size={15} />
              </MagneticLink>
            </div>
          </div>

          <div className="hero-stage">
            <RoboticViewport bins={categories} compact preset="iso" idleDemo />
            <span className="hero-status">
              <i className={`status-dot ${connected ? 'online' : ''}`} />
              {connected ? 'Backend connected' : 'Backend offline'}
            </span>
          </div>
        </section>

        <GlassCard className="bento-confidence-card" tilt delay={0.05}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div className="eyebrow">
                <span /> ROUTING HEALTH
              </div>
              <h3 style={{ fontSize: 17, fontWeight: 700, marginTop: 6 }}>Confidence Telemetry</h3>
            </div>
            <span className="confidence-label">Cutoff {percent(status?.threshold)}</span>
          </div>

          <div className="confidence-ring-row">
            <CircularProgress
              value={data?.average_confidence ?? 0}
              size={104}
              stroke={9}
              label={data?.average_confidence != null ? percent(data.average_confidence) : '—'}
              sublabel="mean score"
            />
            <div style={{ display: 'grid', gap: 10, flex: 1 }}>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 5 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Auto-route share</span>
                  <strong className="tabular">{data?.total ? percent(autoShare) : '—'}</strong>
                </div>
                <div className="meter" style={{ height: 7 }}>
                  <i style={{ width: `${autoShare * 100}%` }} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <span style={{ color: 'var(--text-secondary)' }}>Completed sorts</span>
                <strong className="tabular">{totalCompleted}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <span style={{ color: 'var(--text-secondary)' }}>User corrections</span>
                <strong className="tabular">{data?.corrections ?? '—'}</strong>
              </div>
            </div>
          </div>

          <a href="#analytics" className="text-link">
            Explore full analytics <ArrowRight size={15} />
          </a>
        </GlassCard>
      </div>

      {/* Bento Row 2: 4 Interactive Stat Cards */}
      <div className="stat-grid">
        {stats.map(({ label, raw, decimals, suffix, icon: Icon, tint, caption }, index) => (
          <GlassCard className="stat-card" key={label} tilt delay={index * 0.04}>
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
            <small>{caption}</small>
          </GlassCard>
        ))}
      </div>

      {/* Bento Row 3+: Asymmetric 12-column Bento Panels */}
      <div className="bento-main-grid">
        <Panel
          className="bento-span-5"
          title="Waste distribution"
          description="Predicted material breakdown"
          action={
            <a href="#analytics" className="sv-icon-btn" aria-label="View analytics">
              <ArrowUpRight size={17} />
            </a>
          }
          delay={0.04}
        >
          <Distribution categories={categories} data={data} />
        </Panel>

        <Panel
          className="bento-span-7"
          title="Virtual bins"
          description="Completed sorting cycles across destination stations"
          action={<span className="count-label">{categories.length} destinations</span>}
          delay={0.08}
        >
          <div className="bin-stack">
            {(bins || categories).map(bin => {
              const count = bin.count ?? 0
              const ratio = totalCompleted > 0 ? Math.min(100, (count / totalCompleted) * 100) : 0
              return (
                <div className="bin-row" key={bin.id} style={{ flexWrap: 'wrap' }}>
                  <MaterialIcon category={bin} />
                  <div style={{ minWidth: 110 }}>
                    <span style={{ fontWeight: 600 }}>{bin.name}</span>
                    <small>{bin.bin}</small>
                  </div>
                  <div style={{ flex: 1, minWidth: 80, maxWidth: 180, marginLeft: 'auto', marginRight: 10 }}>
                    <div className="meter" style={{ height: 5 }}>
                      <i style={{ width: `${ratio}%`, background: bin.color }} />
                    </div>
                  </div>
                  <strong>{bin.count != null ? <AnimatedCounter value={bin.count} /> : '—'}</strong>
                </div>
              )
            })}
          </div>
          {categories.length === 0 && <Empty name="Bin configuration unavailable" />}
        </Panel>

        <Panel className="bento-span-6" title="Category frequency" description="Items by predicted category" delay={0.1}>
          <CategoryBars categories={categories} data={data} />
        </Panel>

        <Panel className="bento-span-6" title="Processing activity" description="Daily classifications · UTC" delay={0.12}>
          <Trends data={data} />
        </Panel>

        <Panel
          className="bento-span-7"
          title="Recent classifications"
          description="Latest items recorded in the system"
          action={
            <a href="#history" className="text-link">
              View history <ArrowRight size={15} />
            </a>
          }
          delay={0.14}
        >
          {history?.items.length ? (
            <div className="recent-stack">
              {history.items.map(row => (
                <a href={`#history/${row.id}`} key={row.id} className="recent-row">
                  <img src={row.image_url} alt="" />
                  <span>
                    <strong>{row.original_filename}</strong>
                    <small>
                      {title(row.predicted_category)} · {timestamp(row.timestamp)}
                    </small>
                  </span>
                  <span className="confidence-label">{percent(row.confidence)}</span>
                </a>
              ))}
            </div>
          ) : (
            <Empty
              name="No classifications yet"
              action={
                <MagneticLink href="#classifier" variant="secondary" size="sm" pill>
                  Upload first item <ArrowRight size={14} />
                </MagneticLink>
              }
            >
              Upload a waste image to begin.
            </Empty>
          )}
        </Panel>

        <Panel className="bento-span-5" title="System status" description="Backend, model and processing telemetry" delay={0.16}>
          <div className="status-list">
            <div>
              <span>
                <Activity size={16} /> Backend
              </span>
              <strong className={connected ? 'good' : ''}>{connected ? 'Connected' : 'Offline'}</strong>
            </div>
            <div>
              <span>
                <BrainCircuit size={16} /> Trained model
              </span>
              <strong>{status?.available ? status.metadata?.version : 'Unavailable'}</strong>
            </div>
            <div>
              <span>
                <Clock3 size={16} /> Average inference
              </span>
              <strong>{milliseconds(data?.average_inference_ms)}</strong>
            </div>
            <div>
              <span>
                <Check size={16} /> Most predicted
              </span>
              <strong>{title(data?.most_common)}</strong>
            </div>
            <a href="/api/export/csv" className="text-link">
              <ArrowDownToLine size={15} /> Export records
            </a>
          </div>
        </Panel>
      </div>
    </>
  )
}
