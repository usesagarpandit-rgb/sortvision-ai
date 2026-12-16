import { motion, useMotionValue, useSpring } from 'motion/react'
import { useEffect, useRef } from 'react'
import { usePreferences } from '../context/PreferencesContext'

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  alpha: number
  tone: string
}

const PARTICLE_TONES = ['16, 229, 160', '56, 189, 248', '139, 92, 246']

export function AmbientBackground() {
  const { lowPerf, reducedMotion, effectiveInteractiveCursor, theme } = usePreferences()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pointerX = useMotionValue(-600)
  const pointerY = useMotionValue(-600)
  const smoothX = useSpring(pointerX, { stiffness: 140, damping: 24, mass: 0.6 })
  const smoothY = useSpring(pointerY, { stiffness: 140, damping: 24, mass: 0.6 })

  const parallaxX = useMotionValue(0)
  const parallaxY = useMotionValue(0)
  const smoothParallaxX = useSpring(parallaxX, { stiffness: 60, damping: 20 })
  const smoothParallaxY = useSpring(parallaxY, { stiffness: 60, damping: 20 })

  useEffect(() => {
    if (!effectiveInteractiveCursor) return
    let raf = 0
    let lastX = -600
    let lastY = -600

    function onMove(event: PointerEvent) {
      lastX = event.clientX
      lastY = event.clientY
      if (!raf) {
        raf = window.requestAnimationFrame(() => {
          pointerX.set(lastX)
          pointerY.set(lastY)
          const nx = (lastX / Math.max(1, window.innerWidth) - 0.5) * -28
          const ny = (lastY / Math.max(1, window.innerHeight) - 0.5) * -22
          parallaxX.set(nx)
          parallaxY.set(ny)
          raf = 0
        })
      }
    }

    function onLeave() {
      pointerX.set(-600)
      pointerY.set(-600)
      parallaxX.set(0)
      parallaxY.set(0)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.addEventListener('mouseleave', onLeave)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.removeEventListener('mouseleave', onLeave)
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [effectiveInteractiveCursor, pointerX, pointerY, parallaxX, parallaxY])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || lowPerf || reducedMotion) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = window.innerWidth
    let height = window.innerHeight
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()

    const count = width < 768 ? 14 : 26
    const particles: Particle[] = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.22,
      vy: (Math.random() - 0.5) * 0.22 - 0.06,
      r: 1 + Math.random() * 1.6,
      alpha: (theme === 'light' ? 0.14 : 0.25) + Math.random() * 0.2,
      tone: PARTICLE_TONES[i % PARTICLE_TONES.length],
    }))

    let frame = 0
    let running = !document.hidden

    const draw = () => {
      if (!running) return
      ctx.clearRect(0, 0, width, height)
      for (const p of particles) {
        p.x += p.vx
        p.y += p.vy
        if (p.x < -10) p.x = width + 10
        if (p.x > width + 10) p.x = -10
        if (p.y < -10) p.y = height + 10
        if (p.y > height + 10) p.y = -10

        ctx.beginPath()
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
        ctx.fillStyle = `rgba(${p.tone}, ${p.alpha})`
        ctx.fill()
      }
      frame = window.requestAnimationFrame(draw)
    }

    const onVisibility = () => {
      running = !document.hidden
      if (running) {
        frame = window.requestAnimationFrame(draw)
      } else if (frame) {
        window.cancelAnimationFrame(frame)
      }
    }

    window.addEventListener('resize', resize)
    document.addEventListener('visibilitychange', onVisibility)
    if (running) frame = window.requestAnimationFrame(draw)

    return () => {
      running = false
      window.removeEventListener('resize', resize)
      document.removeEventListener('visibilitychange', onVisibility)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [lowPerf, reducedMotion, theme])

  return (
    <>
      <div className="ambient-bg" aria-hidden="true">
        {!lowPerf && (
          <motion.div
            style={effectiveInteractiveCursor ? { x: smoothParallaxX, y: smoothParallaxY } : undefined}
            className="absolute inset-0"
          >
            <div className="ambient-mesh" />
            <div className="ambient-orb ambient-orb-1" />
            <div className="ambient-orb ambient-orb-2" />
            <div className="ambient-orb ambient-orb-3" />
          </motion.div>
        )}
        <div className="ambient-grid" />
        {!lowPerf && !reducedMotion && <canvas ref={canvasRef} className="ambient-particles" />}
        {!lowPerf && <div className="ambient-grain" />}
      </div>

      {effectiveInteractiveCursor && (
        <motion.div
          className="cursor-ambient-glow"
          aria-hidden="true"
          style={{ x: smoothX, y: smoothY }}
        />
      )}
    </>
  )
}
