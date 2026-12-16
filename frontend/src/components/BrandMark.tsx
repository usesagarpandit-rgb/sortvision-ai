export function BrandMark({ size = 38 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="sv-mark-bg" x1="6" y1="4" x2="58" y2="60" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0B1328" />
          <stop offset="100%" stopColor="#06080F" />
        </linearGradient>
        <linearGradient id="sv-mark-prism" x1="16" y1="14" x2="48" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10E5A0" />
          <stop offset="55%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#8B5CF6" />
        </linearGradient>
        <linearGradient id="sv-mark-rim" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#10E5A0" stopOpacity="0.72" />
          <stop offset="50%" stopColor="#38BDF8" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.65" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="18" fill="url(#sv-mark-bg)" stroke="url(#sv-mark-rim)" strokeWidth="2" />
      <path
        d="M16 23V16H23M41 16H48V23M48 41V48H41M23 48H16V41"
        stroke="url(#sv-mark-prism)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 20L42 25.8V37.4L32 43.2L22 37.4V25.8L32 20Z"
        fill="url(#sv-mark-prism)"
        fillOpacity="0.18"
        stroke="url(#sv-mark-prism)"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M22 25.8L32 31.6L42 25.8M32 31.6V43.2"
        stroke="#F8FAFC"
        strokeOpacity="0.92"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="31.6" r="2.3" fill="#10E5A0" />
    </svg>
  )
}
