import {
  Activity,
  BarChart3,
  ChevronDown,
  CircleHelp,
  FlaskConical,
  Gauge,
  History as HistoryIcon,
  Home,
  LayoutGrid,
  Maximize2,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ScanLine,
  Settings2,
  Sun,
  Workflow,
  X,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { AmbientBackground } from './components/AmbientBackground'
import { BrandMark } from './components/BrandMark'
import { ToastViewport } from './components/GlassUI'
import { PreferencesProvider, usePreferences } from './context/PreferencesContext'
import { ClassifierPage } from './pages/Classifier'
import { Dashboard } from './pages/Dashboard'
import { History } from './pages/History'
import { LandingPage } from './pages/LandingPage'
import { LiveDemo } from './pages/LiveDemo'
import { NotFoundPage } from './pages/NotFound'
import { About, AnalyticsPage, ModelPage } from './pages/Reports'
import { SettingsPage } from './pages/Settings'
import { Simulation } from './pages/Simulation'
import type { Classification } from './types'
import { useResource } from './ui'

const groups = [
  {
    name: 'WORKSPACE',
    links: [
      ['dashboard', 'Dashboard', LayoutGrid],
      ['classifier', 'AI Classifier', ScanLine],
      ['simulation', 'Sorting Simulation', Workflow],
      ['history', 'History', HistoryIcon],
      ['analytics', 'Analytics', BarChart3],
    ] as const,
  },
  {
    name: 'SYSTEM',
    links: [
      ['model', 'Model Performance', FlaskConical],
      ['about', 'About Project', CircleHelp],
      ['settings', 'Settings', Settings2],
    ] as const,
  },
]

const readRoute = () => {
  const hash = window.location.hash.slice(1)
  if (!hash) return ['landing']
  return hash.split('/')
}

function AppContent() {
  const { theme, toggleTheme, lowPerf, toggleLowPerf, reducedMotion, pushToast } = usePreferences()
  const [route, setRoute] = useState(readRoute)
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem('sv-sidebar') === 'collapsed')
  const [mobile, setMobile] = useState(false)
  const [revision, setRevision] = useState(0)
  const [statusRevision, setStatusRevision] = useState(0)
  const [queue, setQueue] = useState<Classification[]>([])
  const [camera, setCamera] = useState('Unchecked')
  const [statusOpen, setStatusOpen] = useState(false)

  const refresh = useCallback(() => setRevision(value => value + 1), [])
  const { data: status, error: connectionError } = useResource(api.status, statusRevision)
  const { data: categories = [] } = useResource(api.categories, statusRevision)
  const connected = !!status && !connectionError
  const navigation = groups.flatMap(group => [...group.links])

  const activeKey = route[0] || 'landing'
  const page = navigation.find(item => item[0] === activeKey)
  const isLanding = activeKey === 'landing'
  const isLiveDemo = activeKey === 'live-demo'
  const isNotFound = !isLanding && !isLiveDemo && !page

  useEffect(() => {
    function changed() {
      setRoute(readRoute())
      setMobile(false)
      setStatusOpen(false)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', changed)
    return () => window.removeEventListener('hashchange', changed)
  }, [])

  useEffect(() => {
    const interval = window.setInterval(() => setStatusRevision(value => value + 1), 30_000)
    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    localStorage.setItem('sv-sidebar', collapsed ? 'collapsed' : 'open')
  }, [collapsed])

  async function checkCamera() {
    try {
      if (!navigator.mediaDevices) {
        setCamera('Unavailable in this browser')
        return
      }
      const devices = await navigator.mediaDevices.enumerateDevices()
      setCamera(devices.some(device => device.kind === 'videoinput') ? 'Detected by browser' : 'No camera detected')
    } catch {
      setCamera('Camera check failed')
    }
  }

  const enqueue = (record: Classification) => {
    setQueue(items => (items.some(item => item.id === record.id) ? items : [...items, record]))
    window.location.hash = 'simulation'
  }
  const dequeue = useCallback((id: string) => setQueue(items => items.filter(item => item.id !== id)), [])

  if (isLiveDemo) {
    return (
      <>
        <LiveDemo categories={categories} status={status} revision={revision} onChange={refresh} />
        <ToastViewport />
      </>
    )
  }

  if (isLanding) {
    return (
      <>
        <AmbientBackground />
        <LandingPage categories={categories} status={status} connected={connected} />
        <ToastViewport />
      </>
    )
  }

  if (isNotFound) {
    return (
      <>
        <AmbientBackground />
        <NotFoundPage route={activeKey} />
        <ToastViewport />
      </>
    )
  }

  const currentPage = page!

  return (
    <>
      <AmbientBackground />
      <div className="sv-app-root">
        <div className={`shell ${collapsed ? 'collapsed' : ''}`}>
          {mobile && <button type="button" className="mobile-scrim" aria-label="Close navigation" onClick={() => setMobile(false)} />}

          <aside className={`sidebar ${mobile ? 'mobile-open' : ''}`} aria-label="Main navigation">
            <div className="brand-row">
              <a className="brand" href="#landing" title="Return to Landing Page">
                <BrandMark size={38} />
                <span>
                  <strong>
                    SortVision <em>AI</em>
                  </strong>
                  <small>WASTE SORTING CONSOLE</small>
                </span>
              </a>
              <button
                type="button"
                className="sv-icon-btn mobile-close"
                aria-label="Close navigation"
                onClick={() => setMobile(false)}
              >
                <X size={18} />
              </button>
            </div>

            <nav>
              <div className="nav-group" style={{ marginBottom: 12 }}>
                <a href="#landing" className="nav-link" title="Overview Landing">
                  <Home size={18} />
                  <span>Overview</span>
                </a>
                <a href="#live-demo" className="nav-link" title="Full-Screen Live Demo">
                  <Maximize2 size={18} />
                  <span>Live Demo</span>
                </a>
              </div>

              {groups.map(group => (
                <div className="nav-group" key={group.name}>
                  <span className="nav-label">{group.name}</span>
                  {group.links.map(([id, label, Icon]) => {
                    const active = currentPage[0] === id
                    return (
                      <a
                        key={id}
                        href={`#${id}`}
                        title={label}
                        aria-current={active ? 'page' : undefined}
                        className={active ? 'nav-link active' : 'nav-link'}
                      >
                        {active && (
                          <motion.span
                            layoutId="sidebar-active-pill"
                            className="nav-link-bg"
                            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                          />
                        )}
                        <Icon size={18} />
                        <span>{label}</span>
                        {active && <i className="nav-link-dot" />}
                      </a>
                    )
                  })}
                </div>
              ))}
            </nav>

            <div className="sidebar-bottom">
              <div className="runtime-card">
                <span className="runtime-icon">
                  <Activity size={17} />
                </span>
                <div>
                  <strong>Local workspace</strong>
                  <small>{connected ? 'Backend connected' : 'Backend offline'}</small>
                </div>
              </div>
              <button
                type="button"
                className="collapse-button"
                onClick={() => setCollapsed(value => !value)}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              >
                {collapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}
                <span>Collapse sidebar</span>
              </button>
            </div>
          </aside>

          <div className="main-shell">
            <header className="topbar">
              <div className="breadcrumb">
                <button
                  type="button"
                  className="sv-icon-btn mobile-menu"
                  onClick={() => setMobile(true)}
                  aria-label="Open navigation"
                >
                  <Menu size={20} />
                </button>
                <span>Workspace</span>
                <i>/</i>
                <strong>{currentPage[1]}</strong>
              </div>

              <div className="top-actions">
                <button
                  type="button"
                  className="sv-icon-btn"
                  aria-label={lowPerf ? 'Enable high quality graphics' : 'Enable low performance mode'}
                  title={lowPerf ? 'Eco mode active (click for HQ)' : 'HQ Glass & 3D active (click for Eco)'}
                  onClick={() => {
                    toggleLowPerf()
                    pushToast({
                      title: lowPerf ? 'HQ Glass & 3D restored' : 'Eco performance mode active',
                      tone: 'cyan',
                    })
                  }}
                >
                  <Gauge size={17} style={{ color: lowPerf ? 'var(--amber)' : 'var(--emerald)' }} />
                </button>

                <button
                  type="button"
                  className="sv-icon-btn theme-button"
                  aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
                  onClick={toggleTheme}
                >
                  {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
                </button>

                <div className="status-menu">
                  <button
                    type="button"
                    className="status-pill"
                    aria-expanded={statusOpen}
                    onClick={() => setStatusOpen(value => !value)}
                  >
                    <i className={`status-dot ${connected ? 'online' : ''}`} />
                    <span>{connected ? 'Backend online' : 'Backend offline'}</span>
                    <ChevronDown size={14} />
                  </button>

                  <AnimatePresence>
                    {statusOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 8, scale: 0.97 }}
                        transition={{ duration: 0.18 }}
                        className="status-popover"
                      >
                        <strong>System status</strong>
                        <div className="status-popover-row">
                          <span>Backend</span>
                          <strong className={connected ? 'good' : ''}>{connected ? 'Connected' : 'Offline'}</strong>
                        </div>
                        <div className="status-popover-row">
                          <span>Model</span>
                          <strong>{status?.available ? status.metadata?.version : 'Unavailable'}</strong>
                        </div>
                        <div className="status-popover-row" style={{ borderBottom: 0 }}>
                          <span>Camera</span>
                          <strong>{camera}</strong>
                        </div>
                        <button
                          type="button"
                          className="text-link"
                          onClick={() => {
                            void checkCamera()
                            setStatusRevision(value => value + 1)
                          }}
                        >
                          Refresh status
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </header>

            <main className="content" id="main-content">
              <motion.div
                key={currentPage[0]}
                initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: reducedMotion ? 0 : 0.24, ease: [0.22, 1, 0.36, 1] }}
                style={{ display: 'grid', gap: 24 }}
              >
                {currentPage[0] === 'dashboard' && (
                  <Dashboard categories={categories} status={status} connected={connected} revision={revision} />
                )}
                {currentPage[0] === 'classifier' && (
                  <ClassifierPage categories={categories} status={status} onQueue={enqueue} onChange={refresh} />
                )}
                {currentPage[0] === 'simulation' && (
                  <Simulation
                    categories={categories}
                    queue={queue}
                    onDequeue={dequeue}
                    revision={revision}
                    onChange={refresh}
                  />
                )}
                {currentPage[0] === 'history' && (
                  <History categories={categories} id={route[1]} revision={revision} onChange={refresh} />
                )}
                {currentPage[0] === 'analytics' && <AnalyticsPage categories={categories} revision={revision} />}
                {currentPage[0] === 'model' && <ModelPage status={status} revision={revision} />}
                {currentPage[0] === 'about' && <About />}
                {currentPage[0] === 'settings' && (
                  <SettingsPage
                    categories={categories}
                    status={status}
                    camera={camera}
                    onCheckCamera={checkCamera}
                  />
                )}
              </motion.div>
            </main>
          </div>
        </div>
      </div>
      <ToastViewport />
    </>
  )
}

export default function App() {
  return (
    <PreferencesProvider>
      <AppContent />
    </PreferencesProvider>
  )
}
