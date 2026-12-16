import { useId } from 'react'
import type { Category } from '../types'
import { ease, interpolate, phaseAt, type Point } from './machine'

const home = { x: 465, y: 142 }
const pickup = { x: 320, y: 225 }
const entry = { x: 88, y: 250 }
const raised = { x: 320, y: 129 }
const root = { x: 515, y: 207 }

function segment(start: Point, end: Point) {
  return `M${start.x} ${start.y} L${end.x} ${end.y}`
}

export function RobotScene({
  bins,
  destination,
  elapsed = null,
  compact = false,
}: {
  bins: Category[]
  destination?: string
  elapsed?: number | null
  compact?: boolean
}) {
  const prefix = useId()
  const phase = elapsed === null ? null : phaseAt(elapsed)
  const progress = ease(phase?.progress || 0)
  const targetIndex = bins.findIndex(bin => bin.id === destination)
  const binPosition = (bin?: Category) => ({
    x: 476 + (bin?.position[0] ?? -4.14) * (74 / 1.38),
    y: 296 + ((bin?.position[2] ?? 2.15) - 2.15) * 39 - (bin?.position[1] ?? 0) * 45,
  })
  const target = binPosition(bins[targetIndex])
  const release = { x: target.x + 24, y: target.y - 8 }
  const aboveBin = { x: release.x, y: release.y - 72 }
  let wrist = home
  let item: Point | null = null
  let open = true
  switch (phase?.id) {
    case 'entering':
      item = interpolate(entry, pickup, progress)
      break
    case 'scanning':
    case 'classified':
      item = pickup
      break
    case 'picking':
      wrist = interpolate(home, pickup, progress)
      item = pickup
      open = progress < 0.85
      break
    case 'moving':
      wrist =
        progress < 0.32
          ? interpolate(pickup, raised, progress / 0.32)
          : interpolate(raised, aboveBin, (progress - 0.32) / 0.68)
      item = wrist
      open = false
      break
    case 'dropping':
      wrist = aboveBin
      item = interpolate(aboveBin, release, progress)
      break
    case 'returning':
      wrist = interpolate(aboveBin, home, progress)
      break
  }
  const elbow = { x: (root.x + wrist.x) / 2 - 12, y: Math.min(root.y, wrist.y) - 71 }
  const lit = phase && !['entering', 'scanning'].includes(phase.id)
  const activeColor = bins[targetIndex]?.color || '#10E5A0'

  return (
    <svg
      className={`robot-scene ${compact ? 'robot-compact' : ''}`}
      viewBox="0 0 800 365"
      role="img"
      aria-label={`Virtual sorting cell. ${phase?.label || 'Ready'}`}
    >
      <defs>
        <pattern id={`${prefix}grid`} width="26" height="26" patternUnits="userSpaceOnUse">
          <path d="M26 0H0V26" fill="none" stroke="rgba(56, 189, 248, 0.2)" strokeWidth=".7" opacity=".7" />
        </pattern>
        <linearGradient id={`${prefix}metal`} x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#334155" />
          <stop offset="1" stopColor="#0B1020" />
        </linearGradient>
        <linearGradient id={`${prefix}arm`} x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#10E5A0" />
          <stop offset="0.55" stopColor="#38BDF8" />
          <stop offset="1" stopColor="#8B5CF6" />
        </linearGradient>
        <radialGradient id={`${prefix}glow`}>
          <stop stopColor="#10E5A0" stopOpacity=".24" />
          <stop offset="0.6" stopColor="#38BDF8" stopOpacity=".08" />
          <stop offset="1" stopColor="#06080F" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="463" cy="215" rx="346" ry="150" fill={`url(#${prefix}glow)`} />
      <path d="M120 173H766L739 337H15Z" fill={`url(#${prefix}grid)`} opacity=".65" />
      <path d="M35 317H748M62 291H765M118 238H779" stroke="rgba(148, 163, 184, 0.24)" strokeDasharray="5 7" opacity=".7" />
      <path d="M75 222 393 192l85 45-332 37z" fill="#0B1020" stroke="#475569" strokeWidth="2" />
      <path d="m146 274 332-37v20l-332 39-71-49v-25z" fill={`url(#${prefix}metal)`} stroke="#334155" />
      <path d="m143 292 2 23m308-55v23m-354-39v37" stroke="#334155" strokeWidth="10" />
      {Array.from({ length: 22 }, (_, index) => (
        <path
          key={index}
          className={phase?.id === 'entering' ? 'roller moving-roller' : 'roller'}
          style={{ animationDelay: `${index * -45}ms` }}
          d={`M${82 + index * 14.1} ${224 - index * 1.35}l74 45`}
          strokeWidth="5"
          strokeLinecap="round"
        />
      ))}
      <path d="m83 218 319-32m-255 89 330-37" stroke="#64748B" strokeWidth="3" opacity=".65" />
      <path d="M275 250v-93l44-20 64 37v55" fill="none" stroke="#06080F" strokeWidth="14" />
      <path d="M275 250v-93l44-20 64 37v55" fill="none" stroke="#38BDF8" strokeOpacity="0.65" strokeWidth="6" />
      <path d="M295 161l25-11 30 17-25 12z" fill="#0F172A" stroke="#38BDF8" />
      <path d="M322 169v8" stroke="#10E5A0" strokeWidth="5" strokeLinecap="round" />
      {phase?.id === 'scanning' && <path className="scan-beam" d="m321 177-34 75 82-16z" fill="#10E5A0" opacity=".36" />}
      <ellipse cx="521" cy="247" rx="65" ry="16" fill="#06080F" />
      <path d="m466 231 53-17 62 16-59 21z" fill="#1E293B" stroke="#38BDF8" strokeOpacity="0.5" />
      <path d="M466 231v13l56 17 59-19v-12l-59 21z" fill="#0F172A" stroke="#334155" />
      <ellipse cx="516" cy="223" rx="35" ry="12" fill="#0F2928" stroke="#10E5A0" />
      <path d="M493 223v-18h46v18" fill="#1E293B" stroke="#10E5A0" strokeWidth="2" />
      <path d={segment(root, elbow)} stroke="#06080F" strokeWidth="39" strokeLinecap="round" />
      <path d={segment(root, elbow)} stroke={`url(#${prefix}arm)`} strokeWidth="28" strokeLinecap="round" />
      <path d={segment(elbow, wrist)} stroke="#06080F" strokeWidth="28" strokeLinecap="round" />
      <path d={segment(elbow, wrist)} stroke={`url(#${prefix}arm)`} strokeWidth="18" strokeLinecap="round" />
      <path
        d={segment({ x: root.x - 1, y: root.y - 3 }, { x: elbow.x - 1, y: elbow.y - 3 })}
        stroke="#F8FAFC"
        strokeWidth="2"
        opacity=".45"
      />
      {[root, elbow, wrist].map((joint, index) => (
        <g key={index}>
          <circle cx={joint.x} cy={joint.y} r={index === 2 ? 9 : 14} fill="#0B1020" stroke="#10E5A0" strokeWidth="2" />
          <circle cx={joint.x} cy={joint.y} r={index === 2 ? 3 : 5} fill="#38BDF8" />
        </g>
      ))}
      <path
        d={`M${wrist.x - 5} ${wrist.y + 4}l${open ? -11 : -5} 14 5 8m${open ? 16 : 4} -22l${open ? 11 : 5} 14-5 8`}
        fill="none"
        stroke="#cbd5e1"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {item && (
        <g transform={`translate(${item.x - 9} ${item.y + 12})`}>
          <path d="m0 1 10-6 13 5-9 7z" fill={activeColor} />
          <path d="m0 1 14 6v12L0 12z" fill={activeColor} opacity=".78" />
          <path d="m14 7 9-7v11l-9 8z" fill={activeColor} opacity=".55" />
        </g>
      )}
      {bins.map(bin => {
        const { x, y } = binPosition(bin)
        const active = lit && bin.id === destination
        return (
          <g key={bin.id} transform={`translate(${x} ${y})`} opacity={active ? 1 : 0.85}>
            {active && <rect x="-7" y="-15" width="68" height="68" rx="12" fill={bin.color} opacity=".22" />}
            <path d="m0 0 7 36h43l6-36z" fill={bin.color} fillOpacity={active ? 0.56 : 0.22} stroke={bin.color} />
            <path d="m0 0 14-9h53L56 0z" fill="#0B1020" stroke={bin.color} strokeWidth="1.5" />
            <path d="M56 0 67-9l-8 36-9 9z" fill={bin.color} fillOpacity=".35" stroke={bin.color} />
            <path d="M17 12h20m-16 7h13" stroke={bin.color} strokeWidth="1.25" opacity=".85" />
            {!compact && (
              <text x="28" y="52" fill={bin.color} textAnchor="middle" fontSize="9" fontWeight="600">
                {bin.id === 'unknown' ? 'REVIEW' : bin.name.toUpperCase()}
              </text>
            )}
          </g>
        )
      })}
    </svg>
  )
}
