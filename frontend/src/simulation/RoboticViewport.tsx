import { Component, lazy, Suspense, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { usePreferences } from '../context/PreferencesContext'
import type { Category } from '../types'
import type { CameraPreset } from './RobotCell3D'
import { RobotScene } from './RobotScene'

const LazyRobotCell3D = lazy(() => import('./RobotCell3D'))

function detectWebGL(): boolean {
  if (typeof window === 'undefined') return false
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
  } catch {
    return false
  }
}

class WebGLBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }
  static getDerivedStateFromError() {
    return { hasError: true }
  }
  render() {
    return this.state.hasError ? this.props.fallback : this.props.children
  }
}

export function RoboticViewport({
  bins,
  destination,
  elapsed = null,
  compact = false,
  preset = 'iso',
  mode = 'auto',
  idleDemo = true,
}: {
  bins: Category[]
  destination?: string
  elapsed?: number | null
  compact?: boolean
  preset?: CameraPreset
  mode?: 'auto' | '3d' | '2d'
  idleDemo?: boolean
}) {
  const { lowPerf } = usePreferences()
  const [webglReady, setWebglReady] = useState<boolean>(() => detectWebGL())

  useEffect(() => {
    setWebglReady(detectWebGL())
  }, [])

  const fallback = <RobotScene bins={bins} destination={destination} elapsed={elapsed} compact={compact} />
  const use3D = mode === '3d' ? webglReady : mode === '2d' ? false : webglReady && !lowPerf

  if (!use3D) {
    return fallback
  }

  return (
    <WebGLBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <LazyRobotCell3D
          bins={bins}
          destination={destination}
          elapsed={elapsed}
          compact={compact}
          preset={preset}
          idleDemo={idleDemo}
        />
      </Suspense>
    </WebGLBoundary>
  )
}
