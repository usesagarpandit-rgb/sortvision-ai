import { ContactShadows, OrbitControls, RoundedBox } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { memo, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { Category } from '../types'
import { ease, phaseAt } from './machine'

export type CameraPreset = 'iso' | 'gate' | 'arm' | 'bins' | 'top'

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  iso: { pos: [-6.4, 5.6, 8.2], target: [-0.2, 0.72, 0.15] },
  gate: { pos: [-3.8, 2.5, 1.8], target: [-1.1, 1.1, -1.85] },
  arm: { pos: [3.2, 3.1, 3.3], target: [0, 1.45, -0.4] },
  bins: { pos: [0, 4.4, 8.2], target: [0, 0.55, 2.15] },
  top: { pos: [0, 10.2, 1.4], target: [0, 0.5, 0.2] },
}

const SHOULDER_Y = 1.08
const L1 = 2.85
const L2 = 2.65
const WRIST_DROP = 0.44

const ENTRY_POS: [number, number, number] = [-4.9, 0.9, -1.85]
const PICKUP_POS: [number, number, number] = [-0.85, 0.9, -1.85]
const HOME_TARGET: [number, number, number] = [0.1, 1.85, -1.25]

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v))
}

function lerpVec3(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function solveArmIK(target: [number, number, number]) {
  const [tx, ty, tz] = target
  const yaw = Math.atan2(tx, tz)
  const r = Math.hypot(tx, tz)
  const wy = ty + WRIST_DROP
  const h = wy - SHOULDER_Y
  const dist = clamp(Math.hypot(r, h), 0.55, L1 + L2 - 0.06)
  const cosDelta2 = clamp((dist * dist - L1 * L1 - L2 * L2) / (2 * L1 * L2), -0.97, 0.97)
  const delta2 = -Math.acos(cosDelta2)
  const phi = Math.atan2(h, Math.max(0.05, r))
  const beta = Math.atan2(L2 * Math.sin(-delta2), L1 + L2 * Math.cos(delta2))
  const theta1 = phi + beta
  const wristLocal = -Math.PI / 2 - (theta1 + delta2)
  return { yaw, theta1, delta2, wristLocal }
}

function WasteItemMesh({
  category,
  color,
  position,
  visible,
}: {
  category?: string
  color: string
  position: [number, number, number]
  visible: boolean
}) {
  const groupRef = useRef<THREE.Group>(null)
  useFrame((_, delta) => {
    if (groupRef.current && visible) {
      groupRef.current.rotation.y += delta * 0.45
    }
  })

  if (!visible) return null

  return (
    <group ref={groupRef} position={position}>
      {category === 'glass' || category === 'plastic' ? (
        <group>
          <mesh castShadow receiveShadow position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.13, 0.16, 0.34, 20]} />
            <meshPhysicalMaterial
              color={color}
              roughness={0.14}
              metalness={0.05}
              transmission={0.55}
              transparent
              opacity={0.92}
              clearcoat={1}
            />
          </mesh>
          <mesh castShadow position={[0, 0.36, 0]}>
            <cylinderGeometry args={[0.06, 0.11, 0.12, 16]} />
            <meshStandardMaterial color={color} roughness={0.25} metalness={0.15} />
          </mesh>
        </group>
      ) : category === 'metal' ? (
        <mesh castShadow receiveShadow position={[0, 0.15, 0]}>
          <cylinderGeometry args={[0.15, 0.15, 0.34, 24]} />
          <meshStandardMaterial color={color} metalness={0.88} roughness={0.22} />
        </mesh>
      ) : category === 'organic' ? (
        <mesh castShadow receiveShadow position={[0, 0.16, 0]}>
          <dodecahedronGeometry args={[0.2, 1]} />
          <meshStandardMaterial color={color} roughness={0.62} metalness={0.05} />
        </mesh>
      ) : category === 'paper' ? (
        <RoundedBox args={[0.38, 0.08, 0.28]} radius={0.02} position={[0, 0.06, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={color} roughness={0.75} metalness={0.04} />
        </RoundedBox>
      ) : (
        <RoundedBox args={[0.36, 0.26, 0.3]} radius={0.03} position={[0, 0.14, 0]} castShadow receiveShadow>
          <meshStandardMaterial color={color} roughness={0.58} metalness={0.12} />
        </RoundedBox>
      )}
    </group>
  )
}

const ConveyorAssembly = memo(function ConveyorAssembly({ beltActive, scanning }: { beltActive: boolean; scanning: boolean }) {
  const rollersRef = useRef<THREE.Group>(null)
  const scanBeamRef = useRef<THREE.Mesh>(null)
  const rollerX = useMemo(() => Array.from({ length: 17 }, (_, i) => -5.1 + i * 0.31), [])

  useFrame((state, delta) => {
    if (rollersRef.current && beltActive) {
      rollersRef.current.children.forEach(child => {
        child.rotation.x += delta * 6.5
      })
    }
    if (scanBeamRef.current) {
      if (scanning) {
        const t = state.clock.elapsedTime * 5.2
        scanBeamRef.current.position.x = -0.85 + Math.sin(t) * 0.26
        scanBeamRef.current.visible = true
      } else {
        scanBeamRef.current.visible = false
      }
    }
  })

  return (
    <group>
      {/* Main Conveyor Chassis */}
      <RoundedBox args={[5.5, 0.18, 1.38]} radius={0.04} position={[-2.6, 0.68, -1.85]} castShadow receiveShadow>
        <meshStandardMaterial color="#162033" metalness={0.76} roughness={0.32} />
      </RoundedBox>
      {/* Side Aluminum Guard Rails */}
      <RoundedBox args={[5.55, 0.12, 0.07]} radius={0.02} position={[-2.6, 0.88, -2.51]} castShadow>
        <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
      </RoundedBox>
      <RoundedBox args={[5.55, 0.12, 0.07]} radius={0.02} position={[-2.6, 0.88, -1.19]} castShadow>
        <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
      </RoundedBox>
      {/* Illuminated Emerald Accent Strip */}
      <mesh position={[-2.6, 0.72, -1.15]}>
        <boxGeometry args={[5.35, 0.028, 0.02]} />
        <meshStandardMaterial color="#10E5A0" emissive="#10E5A0" emissiveIntensity={beltActive ? 2.6 : 1.0} />
      </mesh>
      {/* Support Legs */}
      {[-4.9, -2.6, -0.35].map(lx =>
        [-2.35, -1.35].map(lz => (
          <mesh key={`${lx}-${lz}`} position={[lx, 0.34, lz]} castShadow receiveShadow>
            <cylinderGeometry args={[0.06, 0.07, 0.68, 12]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.35} />
          </mesh>
        )),
      )}
      {/* Conveyor Rollers */}
      <group ref={rollersRef}>
        {rollerX.map(rx => (
          <mesh key={rx} position={[rx, 0.82, -1.85]} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.055, 0.055, 1.18, 12]} />
            <meshStandardMaterial color="#475569" metalness={0.82} roughness={0.28} />
          </mesh>
        ))}
      </group>

      {/* C-Frame Cantilevered Optical Vision Scanner Gate */}
      <group position={[-0.85, 0, -1.85]}>
        <mesh position={[0, 1.25, -0.78]} castShadow>
          <boxGeometry args={[0.14, 1.75, 0.14]} />
          <meshStandardMaterial color="#334155" metalness={0.82} roughness={0.26} />
        </mesh>
        <mesh position={[0, 2.08, -0.36]} castShadow>
          <boxGeometry args={[0.16, 0.14, 0.96]} />
          <meshStandardMaterial color="#334155" metalness={0.82} roughness={0.26} />
        </mesh>
        {/* Vision Camera Housing */}
        <RoundedBox args={[0.4, 0.2, 0.34]} radius={0.04} position={[0, 1.98, 0]} castShadow>
          <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.24} />
        </RoundedBox>
        {/* Glowing Optical Lens Ring */}
        <mesh position={[0, 1.87, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.1, 0.02, 12, 24]} />
          <meshStandardMaterial
            color={scanning ? '#10E5A0' : '#38BDF8'}
            emissive={scanning ? '#10E5A0' : '#38BDF8'}
            emissiveIntensity={scanning ? 3 : 1.5}
          />
        </mesh>
        {/* Volumetric Laser Scan Curtain */}
        <mesh ref={scanBeamRef} position={[0, 1.36, 0]} visible={false}>
          <planeGeometry args={[0.04, 1.04]} />
          <meshBasicMaterial color="#10E5A0" transparent opacity={0.55} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  )
})

function RoboticArmAssembly({
  elapsed,
  destinationBin,
  idleDemo,
}: {
  elapsed: number | null
  destinationBin?: Category
  idleDemo: boolean
}) {
  const turretRef = useRef<THREE.Group>(null)
  const upperRef = useRef<THREE.Group>(null)
  const foreRef = useRef<THREE.Group>(null)
  const wristRef = useRef<THREE.Group>(null)
  const jawLeftRef = useRef<THREE.Mesh>(null)
  const jawRightRef = useRef<THREE.Mesh>(null)
  const itemPosRef = useRef<[number, number, number]>([...ENTRY_POS])

  const phase = elapsed === null ? null : phaseAt(elapsed)

  const targetData = useMemo(() => {
    const binTarget: [number, number, number] = destinationBin
      ? [destinationBin.position[0], 1.25, destinationBin.position[2]]
      : [-2.76, 1.25, 2.15]
    const aboveBin: [number, number, number] = [binTarget[0], 1.72, binTarget[2]]
    const dropEnd: [number, number, number] = [binTarget[0], 0.42, binTarget[2]]
    const raisedPickup: [number, number, number] = [PICKUP_POS[0], 2.05, PICKUP_POS[2]]

    const progress = ease(phase?.progress || 0)
    let armTarget: [number, number, number] = HOME_TARGET
    let itemPos: [number, number, number] = ENTRY_POS
    let showItem = false
    let gripperOpen = true

    switch (phase?.id) {
      case 'entering':
        itemPos = lerpVec3(ENTRY_POS, PICKUP_POS, progress)
        showItem = true
        break
      case 'scanning':
      case 'classified':
        itemPos = PICKUP_POS
        showItem = true
        break
      case 'picking':
        armTarget = lerpVec3(HOME_TARGET, [PICKUP_POS[0], PICKUP_POS[1] + 0.12, PICKUP_POS[2]], progress)
        itemPos = PICKUP_POS
        showItem = true
        gripperOpen = progress < 0.82
        break
      case 'moving':
        armTarget =
          progress < 0.3
            ? lerpVec3([PICKUP_POS[0], PICKUP_POS[1] + 0.12, PICKUP_POS[2]], raisedPickup, progress / 0.3)
            : lerpVec3(raisedPickup, aboveBin, (progress - 0.3) / 0.7)
        itemPos = [armTarget[0], armTarget[1] - 0.12, armTarget[2]]
        showItem = true
        gripperOpen = false
        break
      case 'dropping':
        armTarget = aboveBin
        itemPos = lerpVec3([aboveBin[0], aboveBin[1] - 0.12, aboveBin[2]], dropEnd, progress)
        showItem = progress < 0.92
        gripperOpen = true
        break
      case 'returning':
        armTarget = lerpVec3(aboveBin, HOME_TARGET, progress)
        showItem = false
        gripperOpen = true
        break
    }

    itemPosRef.current = itemPos
    return { armTarget, itemPos, showItem, gripperOpen }
  }, [phase, destinationBin])

  useFrame(state => {
    let target = targetData.armTarget
    if (elapsed === null && idleDemo) {
      const t = state.clock.elapsedTime
      target = [
        Math.sin(t * 0.55) * 1.15,
        1.92 + Math.sin(t * 1.1) * 0.16,
        -1.15 + Math.cos(t * 0.55) * 0.45,
      ]
    }
    const ik = solveArmIK(target)
    if (turretRef.current) turretRef.current.rotation.y = THREE.MathUtils.lerp(turretRef.current.rotation.y, ik.yaw, 0.28)
    if (upperRef.current) upperRef.current.rotation.x = THREE.MathUtils.lerp(upperRef.current.rotation.x, -ik.theta1, 0.28)
    if (foreRef.current) foreRef.current.rotation.x = THREE.MathUtils.lerp(foreRef.current.rotation.x, -ik.delta2, 0.28)
    if (wristRef.current) wristRef.current.rotation.x = THREE.MathUtils.lerp(wristRef.current.rotation.x, -ik.wristLocal, 0.28)

    const jawSpread = targetData.gripperOpen ? 0.14 : 0.065
    if (jawLeftRef.current) jawLeftRef.current.position.x = THREE.MathUtils.lerp(jawLeftRef.current.position.x, -jawSpread, 0.25)
    if (jawRightRef.current) jawRightRef.current.position.x = THREE.MathUtils.lerp(jawRightRef.current.position.x, jawSpread, 0.25)
  })

  return (
    <>
      <group position={[0, 0, 0]}>
        {/* Heavy Industrial Base Plate */}
        <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.82, 0.94, 0.16, 36]} />
          <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.28} />
        </mesh>
        {/* Glowing Base Telemetry Ring */}
        <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.74, 0.022, 12, 48]} />
          <meshStandardMaterial color="#10E5A0" emissive="#10E5A0" emissiveIntensity={1.6} />
        </mesh>

        {/* Rotating Turret */}
        <group ref={turretRef} position={[0, 0.16, 0]}>
          <mesh position={[0, 0.38, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.46, 0.56, 0.76, 28]} />
            <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.25} />
          </mesh>
          {/* Shoulder Clevis Housing */}
          <group position={[0, SHOULDER_Y - 0.16, 0]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.28, 0.28, 0.62, 24]} />
              <meshStandardMaterial color="#334155" metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh position={[0.33, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <torusGeometry args={[0.21, 0.025, 12, 28]} />
              <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={1.4} />
            </mesh>
            <mesh position={[-0.33, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <torusGeometry args={[0.21, 0.025, 12, 28]} />
              <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={1.4} />
            </mesh>

            {/* Upper Arm Boom (+Z axis) */}
            <group ref={upperRef}>
              <RoundedBox args={[0.28, 0.3, L1]} radius={0.07} position={[0, 0, L1 / 2]} castShadow receiveShadow>
                <meshStandardMaterial color="#e2e8f0" metalness={0.65} roughness={0.22} />
              </RoundedBox>
              <mesh position={[0, 0.16, L1 * 0.5]}>
                <boxGeometry args={[0.07, 0.02, L1 * 0.72]} />
                <meshStandardMaterial color="#10E5A0" emissive="#10E5A0" emissiveIntensity={1.5} />
              </mesh>

              {/* Elbow Joint at (0, 0, L1) */}
              <group position={[0, 0, L1]}>
                <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                  <cylinderGeometry args={[0.22, 0.22, 0.46, 24]} />
                  <meshStandardMaterial color="#1e293b" metalness={0.86} roughness={0.22} />
                </mesh>
                <mesh position={[0.25, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <torusGeometry args={[0.16, 0.02, 12, 24]} />
                  <meshStandardMaterial color="#8B5CF6" emissive="#8B5CF6" emissiveIntensity={1.5} />
                </mesh>

                {/* Forearm Boom (+Z axis) */}
                <group ref={foreRef}>
                  <RoundedBox args={[0.2, 0.22, L2]} radius={0.055} position={[0, 0, L2 / 2]} castShadow receiveShadow>
                    <meshStandardMaterial color="#cbd5e1" metalness={0.7} roughness={0.24} />
                  </RoundedBox>
                  <mesh position={[0, 0.12, L2 * 0.5]}>
                    <boxGeometry args={[0.05, 0.02, L2 * 0.65]} />
                    <meshStandardMaterial color="#38BDF8" emissive="#38BDF8" emissiveIntensity={1.4} />
                  </mesh>

                  {/* Wrist Gimbal & Dual Pneumatic Gripper at (0, 0, L2) */}
                  <group position={[0, 0, L2]}>
                    <mesh castShadow>
                      <sphereGeometry args={[0.16, 20, 20]} />
                      <meshStandardMaterial color="#0f172a" metalness={0.85} roughness={0.24} />
                    </mesh>
                    <group ref={wristRef}>
                      {/* Wrist Extension along local +Z (which points -Y when wristLocal sets world elevation = -pi/2) */}
                      <mesh position={[0, 0, 0.16]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                        <cylinderGeometry args={[0.1, 0.12, 0.24, 18]} />
                        <meshStandardMaterial color="#334155" metalness={0.88} roughness={0.2} />
                      </mesh>
                      <RoundedBox args={[0.38, 0.12, 0.09]} radius={0.025} position={[0, 0, 0.31]} castShadow>
                        <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.26} />
                      </RoundedBox>
                      <mesh ref={jawLeftRef} position={[-0.14, 0, 0.44]} castShadow>
                        <boxGeometry args={[0.045, 0.11, 0.24]} />
                        <meshStandardMaterial color="#10E5A0" metalness={0.55} roughness={0.25} />
                      </mesh>
                      <mesh ref={jawRightRef} position={[0.14, 0, 0.44]} castShadow>
                        <boxGeometry args={[0.045, 0.11, 0.24]} />
                        <meshStandardMaterial color="#10E5A0" metalness={0.55} roughness={0.25} />
                      </mesh>
                    </group>
                  </group>
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>

      <WasteItemMesh
        category={destinationBin?.id}
        color={destinationBin?.color || '#10E5A0'}
        position={targetData.itemPos}
        visible={targetData.showItem}
      />
    </>
  )
}

function BinLabelPlate({ label, binId, color }: { label: string; binId: string; color: string }) {
  const texture = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 96
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.fillStyle = '#090f1e'
      ctx.fillRect(0, 0, 256, 96)
      ctx.strokeStyle = color
      ctx.lineWidth = 4
      ctx.strokeRect(4, 4, 248, 88)
      ctx.fillStyle = color
      ctx.font = 'bold 20px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(binId, 128, 34)
      ctx.fillStyle = '#f8fafc'
      ctx.font = 'bold 26px sans-serif'
      ctx.fillText(label, 128, 70)
    }
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    return tex
  }, [label, binId, color])

  useEffect(() => () => texture.dispose(), [texture])

  return (
    <mesh position={[0, 0.36, 0.53]}>
      <planeGeometry args={[0.78, 0.29]} />
      <meshBasicMaterial map={texture} />
    </mesh>
  )
}

function DestinationBins({
  bins,
  destination,
  lit,
  compact,
}: {
  bins: Category[]
  destination?: string
  lit: boolean
  compact: boolean
}) {
  return (
    <group>
      {bins.map(bin => {
        const active = lit && bin.id === destination
        const [bx, by, bz] = bin.position
        return (
          <group key={bin.id} position={[bx, by, bz]}>
            {/* Translucent Bin Body */}
            <RoundedBox args={[1.04, 0.72, 1.04]} radius={0.07} position={[0, 0.36, 0]} castShadow receiveShadow>
              <meshPhysicalMaterial
                color={bin.color}
                roughness={0.25}
                metalness={0.18}
                transparent
                opacity={active ? 0.62 : 0.28}
                clearcoat={0.8}
              />
            </RoundedBox>
            {/* Inner Dark Core */}
            <mesh position={[0, 0.38, 0]}>
              <boxGeometry args={[0.88, 0.66, 0.88]} />
              <meshStandardMaterial color="#06080f" roughness={0.8} />
            </mesh>
            {/* Glowing Top Indicator Rim */}
            <mesh position={[0, 0.74, 0]}>
              <boxGeometry args={[1.08, 0.05, 1.08]} />
              <meshStandardMaterial
                color={bin.color}
                emissive={bin.color}
                emissiveIntensity={active ? 2.8 : 0.45}
                roughness={0.3}
              />
            </mesh>
            {/* Floor Glow Pad when Targeted */}
            {active && (
              <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.62, 0.76, 32]} />
                <meshBasicMaterial color={bin.color} transparent opacity={0.75} />
              </mesh>
            )}
            {!compact && (
              <BinLabelPlate
                label={bin.id === 'unknown' ? 'REVIEW' : bin.name.toUpperCase()}
                binId={bin.bin_id}
                color={bin.color}
              />
            )}
          </group>
        )
      })}
    </group>
  )
}

function CameraRig({ preset, interactive }: { preset: CameraPreset; interactive: boolean }) {
  const controlsRef = useRef<OrbitControlsImpl>(null)
  const userInteracting = useRef(false)
  const desiredPos = useMemo(() => new THREE.Vector3(...CAMERA_PRESETS[preset].pos), [preset])
  const desiredTarget = useMemo(() => new THREE.Vector3(...CAMERA_PRESETS[preset].target), [preset])
  const lastPreset = useRef<CameraPreset>(preset)

  useFrame((state, delta) => {
    if (lastPreset.current !== preset) {
      userInteracting.current = false
      lastPreset.current = preset
    }
    if (!userInteracting.current && controlsRef.current) {
      const alpha = 1 - Math.exp(-delta * 4.5)
      state.camera.position.lerp(desiredPos, alpha)
      controlsRef.current.target.lerp(desiredTarget, alpha)
      controlsRef.current.update()
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      enableZoom={interactive}
      enablePan={false}
      minDistance={3.4}
      maxDistance={13.5}
      minPolarAngle={0.2}
      maxPolarAngle={Math.PI / 2 - 0.08}
      onStart={() => {
        userInteracting.current = true
      }}
    />
  )
}

export default function RobotCell3D({
  bins,
  destination,
  elapsed = null,
  compact = false,
  preset = 'iso',
  idleDemo = true,
}: {
  bins: Category[]
  destination?: string
  elapsed?: number | null
  compact?: boolean
  preset?: CameraPreset
  idleDemo?: boolean
}) {
  const phase = elapsed === null ? null : phaseAt(elapsed)
  const lit = Boolean(phase && !['entering', 'scanning'].includes(phase.id))
  const destinationBin = bins.find(b => b.id === destination)

  return (
    <Canvas
      shadows
      dpr={[1, 1.5]}
      camera={{ position: CAMERA_PRESETS[preset].pos, fov: 42, near: 0.1, far: 60 }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping }}
      style={{ width: '100%', height: '100%' }}
    >
      <color attach="background" args={['#060913']} />
      <fog attach="fog" args={['#060913', 11, 24]} />

      {/* Studio Lighting */}
      <ambientLight intensity={0.48} />
      <hemisphereLight args={['#38bdf8', '#0b1020', 0.65]} />
      <directionalLight
        position={[5.5, 9.5, 6]}
        intensity={2.1}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-near={1}
        shadow-camera-far={25}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
      />
      <pointLight position={[-3.5, 4.2, -2]} intensity={1.8} color="#10E5A0" distance={14} />
      <pointLight position={[3.5, 3.6, 3.5]} intensity={1.5} color="#38BDF8" distance={14} />

      {/* Studio Floor & Tech Grid */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[28, 28]} />
        <meshStandardMaterial color="#080d1a" roughness={0.45} metalness={0.35} />
      </mesh>
      <gridHelper args={[18, 28, '#1e3a5f', '#111b30']} position={[0, 0.002, 0]} />
      <ContactShadows position={[0, 0.01, 0]} opacity={0.42} scale={16} blur={2.2} far={5} frames={1} resolution={256} />

      <ConveyorAssembly beltActive={phase?.id === 'entering'} scanning={phase?.id === 'scanning'} />
      <RoboticArmAssembly elapsed={elapsed} destinationBin={destinationBin} idleDemo={idleDemo} />
      <DestinationBins bins={bins} destination={destination} lit={lit} compact={compact} />
      <CameraRig preset={preset} interactive={!compact} />
    </Canvas>
  )
}
