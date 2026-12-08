import type { SVGProps } from 'react'

/* ============================================================
   ZENRADIO-AI · ICONS
   One visual voice: 24px grid, 1.7 stroke, round joins.
   ============================================================ */

type P = SVGProps<SVGSVGElement> & { size?: number }

function Base({ size = 20, children, ...rest }: P) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...rest}
    >
      {children}
    </svg>
  )
}

export const IconPlay = (p: P) => (
  <Base {...p}>
    <path d="M8 5.5v13l11-6.5-11-6.5Z" fill="currentColor" stroke="none" />
  </Base>
)

export const IconPause = (p: P) => (
  <Base {...p}>
    <rect x="7" y="5.5" width="3.4" height="13" rx="1.4" fill="currentColor" stroke="none" />
    <rect x="13.6" y="5.5" width="3.4" height="13" rx="1.4" fill="currentColor" stroke="none" />
  </Base>
)

export const IconNext = (p: P) => (
  <Base {...p}>
    <path d="M6 6.5v11l8-5.5-8-5.5Z" fill="currentColor" stroke="none" />
    <path d="M17.5 6v12" />
  </Base>
)

export const IconPrev = (p: P) => (
  <Base {...p}>
    <path d="M18 6.5v11l-8-5.5 8-5.5Z" fill="currentColor" stroke="none" />
    <path d="M6.5 6v12" />
  </Base>
)

export const IconShuffle = (p: P) => (
  <Base {...p}>
    <path d="M4 7h3.2c4.8 0 6.8 10 11.6 10H21" />
    <path d="M4 17h3.2c2 0 3.4-1.9 4.6-3.9" />
    <path d="M13.6 10.6c1.2-1.9 2.6-3.6 4.6-3.6H21" />
    <path d="m18.6 4.4 2.6 2.6-2.6 2.6" />
    <path d="m18.6 14.4 2.6 2.6-2.6 2.6" />
  </Base>
)

export const IconRepeat = (p: P) => (
  <Base {...p}>
    <path d="M17.5 4.5 20 7l-2.5 2.5" />
    <path d="M20 7H7.5A3.5 3.5 0 0 0 4 10.5v1" />
    <path d="m6.5 19.5-2.5-2.5 2.5-2.5" />
    <path d="M4 17h12.5A3.5 3.5 0 0 0 20 13.5v-1" />
  </Base>
)

export const IconRepeatOne = (p: P) => (
  <Base {...p}>
    <path d="M17.5 4.5 20 7l-2.5 2.5" />
    <path d="M20 7H7.5A3.5 3.5 0 0 0 4 10.5v1" />
    <path d="m6.5 19.5-2.5-2.5 2.5-2.5" />
    <path d="M4 17h12.5A3.5 3.5 0 0 0 20 13.5v-1" />
    <path d="M11.5 10.5 13 9.8V15" />
  </Base>
)

export const IconVolume = ({ level = 2, ...p }: P & { level?: 0 | 1 | 2 | 3 }) => (
  <Base {...p}>
    <path d="M4 9.5v5h3l4.5 3.8V5.7L7 9.5H4Z" fill="currentColor" stroke="none" />
    {level >= 1 && <path d="M14.5 9.2a4.2 4.2 0 0 1 0 5.6" />}
    {level >= 2 && <path d="M17 7a7.6 7.6 0 0 1 0 10" />}
    {level >= 3 && <path d="M19.4 4.9a11 11 0 0 1 0 14.2" />}
    {level === 0 && <path d="m15 9.5 5 5m0-5-5 5" />}
  </Base>
)

export const IconExpand = (p: P) => (
  <Base {...p}>
    <path d="m6.5 14.5-3 3 3 3" />
    <path d="M3.5 17.5h7a7 7 0 0 0 7-7v-7" />
    <path d="m14.5 6.5 3-3 3 3" transform="rotate(90 17 5)" />
  </Base>
)

export const IconChevronDown = (p: P) => (
  <Base {...p}>
    <path d="m6 9.5 6 6 6-6" />
  </Base>
)

export const IconChevronRight = (p: P) => (
  <Base {...p}>
    <path d="m9 5.5 6.5 6.5L9 18.5" />
  </Base>
)

export const IconChevronLeft = (p: P) => (
  <Base {...p}>
    <path d="M15 5.5 8.5 12l6.5 6.5" />
  </Base>
)

export const IconHeart = ({ filled = false, ...p }: P & { filled?: boolean }) => (
  <Base {...p}>
    <path
      d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"
      fill={filled ? 'currentColor' : 'none'}
    />
  </Base>
)

export const IconSearch = (p: P) => (
  <Base {...p}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </Base>
)

export const IconSparkle = (p: P) => (
  <Base {...p}>
    <path d="M12 3.5c.6 3.8 2.7 5.9 6.5 6.5-3.8.6-5.9 2.7-6.5 6.5-.6-3.8-2.7-5.9-6.5-6.5 3.8-.6 5.9-2.7 6.5-6.5Z" fill="currentColor" stroke="none" />
    <path d="M18.5 14.5c.3 1.9 1.4 3 3.2 3.2-1.8.3-2.9 1.4-3.2 3.2-.3-1.8-1.4-2.9-3.2-3.2 1.8-.2 2.9-1.3 3.2-3.2Z" fill="currentColor" stroke="none" opacity="0.75" />
  </Base>
)

export const IconHome = (p: P) => (
  <Base {...p}>
    <path d="m4 11 8-7 8 7" />
    <path d="M6 9.8V20h12V9.8" />
    <path d="M10 20v-5.5h4V20" />
  </Base>
)

export const IconRadio = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none" />
    <path d="M7.8 7.8a6 6 0 0 0 0 8.4" />
    <path d="M16.2 16.2a6 6 0 0 0 0-8.4" />
    <path d="M5 5a10 10 0 0 0 0 14" />
    <path d="M19 19a10 10 0 0 0 0-14" />
  </Base>
)

export const IconCompass = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="m15.2 8.8-1.8 4.6-4.6 1.8 1.8-4.6 4.6-1.8Z" fill="currentColor" stroke="none" opacity="0.9" />
  </Base>
)

export const IconLibrary = (p: P) => (
  <Base {...p}>
    <path d="M5 4.5v15" />
    <path d="M9.5 4.5v15" />
    <path d="m14 5.5 4.6 13.4" />
  </Base>
)

export const IconQueue = (p: P) => (
  <Base {...p}>
    <path d="M4 6.5h11" />
    <path d="M4 12h11" />
    <path d="M4 17.5h7" />
    <circle cx="17.5" cy="16" r="2.8" />
    <path d="M20.3 16V8.5l-2.8 1" />
  </Base>
)

export const IconMore = (p: P) => (
  <Base {...p}>
    <circle cx="5.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    <circle cx="18.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
  </Base>
)

export const IconClose = (p: P) => (
  <Base {...p}>
    <path d="m6.5 6.5 11 11m0-11-11 11" />
  </Base>
)

export const IconPlus = (p: P) => (
  <Base {...p}>
    <path d="M12 5.5v13M5.5 12h13" />
  </Base>
)

export const IconCheck = (p: P) => (
  <Base {...p}>
    <path d="m5.5 12.5 4.2 4.2 8.8-9.4" />
  </Base>
)

export const IconDice = (p: P) => (
  <Base {...p}>
    <rect x="4.5" y="4.5" width="15" height="15" rx="4" />
    <circle cx="9" cy="9" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="15" cy="15" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="15" cy="9" r="1.2" fill="currentColor" stroke="none" />
    <circle cx="9" cy="15" r="1.2" fill="currentColor" stroke="none" />
  </Base>
)

export const IconWave = (p: P) => (
  <Base {...p}>
    <path d="M3 12h2.2l1.6-5 2.4 10 2.4-13 2.4 16 2.2-10 1.6 2H21" strokeWidth={1.5} />
  </Base>
)

/** Shazam-style flutter: two circles + crossing arc. */
export const IconIdentify = (p: P) => (
  <Base {...p}>
    <circle cx="9.5" cy="12.5" r="6.5" />
    <circle cx="14.5" cy="11.5" r="6.5" opacity={0.55} />
    <path d="M8.2 12.4c.9-1.2 2-1.4 2.9-.4s2 1 2.9-.4" />
  </Base>
)

export const IconMic = (p: P) => (
  <Base {...p}>
    <rect x="9" y="3.5" width="6" height="11" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
    <path d="M12 18v2.5" />
  </Base>
)

export const IconMoon = (p: P) => (
  <Base {...p}>
    <path d="M20 13.5A8 8 0 0 1 10.5 4 8 8 0 1 0 20 13.5Z" />
  </Base>
)

export const IconGlobe = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M3.5 12h17" />
    <path d="M12 3.5c2.6 2.4 3.9 5.2 3.9 8.5s-1.3 6.1-3.9 8.5c-2.6-2.4-3.9-5.2-3.9-8.5s1.3-6.1 3.9-8.5Z" />
  </Base>
)

export const IconClock = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Base>
)

export const IconAlert = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.8v5" />
    <circle cx="12" cy="16.2" r="1" fill="currentColor" stroke="none" />
  </Base>
)

export const IconInfo = (p: P) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 11v5.5" />
    <circle cx="12" cy="7.8" r="1" fill="currentColor" stroke="none" />
  </Base>
)

export const IconSend = (p: P) => (
  <Base {...p}>
    <path d="M5 12 20 5l-6 15-2.8-6.2L5 12Z" />
  </Base>
)

export const IconExternal = (p: P) => (
  <Base {...p}>
    <path d="M14 4.5h5.5V10" />
    <path d="M19 5 11.5 12.5" />
    <path d="M18 13.5v4A2.5 2.5 0 0 1 15.5 20h-9A2.5 2.5 0 0 1 4 17.5v-9A2.5 2.5 0 0 1 6.5 6h4" />
  </Base>
)

export const IconPin = (p: P) => (
  <Base {...p}>
    <path d="M12 21s-6.5-5.4-6.5-10.2A6.5 6.5 0 0 1 12 4.3a6.5 6.5 0 0 1 6.5 6.5C18.5 15.6 12 21 12 21Z" />
    <circle cx="12" cy="10.8" r="2.4" />
  </Base>
)

export const IconTag = (p: P) => (
  <Base {...p}>
    <path d="M4 11.5V5.5A1.5 1.5 0 0 1 5.5 4h6l8.6 8.6a1.8 1.8 0 0 1 0 2.6l-5 5a1.8 1.8 0 0 1-2.6 0L4 11.5Z" />
    <circle cx="8.4" cy="8.4" r="1.3" fill="currentColor" stroke="none" />
  </Base>
)

export const IconSignal = (p: P) => (
  <Base {...p}>
    <path d="M5 18.5v-4" />
    <path d="M9.7 18.5v-7.6" />
    <path d="M14.3 18.5v-11" />
    <path d="M19 18.5v-14" />
  </Base>
)

export const IconRefresh = (p: P) => (
  <Base {...p}>
    <path d="M20 12a8 8 0 1 1-2.4-5.7" />
    <path d="M20 4.5V9h-4.5" />
  </Base>
)
