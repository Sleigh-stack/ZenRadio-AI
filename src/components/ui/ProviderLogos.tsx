import type { SVGProps } from 'react'

/* ============================================================
   ZENRADIO-AI · PROVIDER LOGOS
   Colored brand marks for the recognition services. Faithful
   simplified recreations in one stroke language so they sit
   cleanly next to each other at any size.
   ============================================================ */

type P = SVGProps<SVGSVGElement> & { size?: number }

function Frame({ size = 20, children, ...rest }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden {...rest}>
      {children}
    </svg>
  )
}

/** Shazam — the signature two interlocking color arcs (blue + teal/cyan). */
export function ShazamLogo(p: P) {
  return (
    <Frame {...p}>
      <circle cx="12" cy="12" r="9" stroke="#0089CF" strokeWidth="2.6" strokeDasharray="42 14" strokeDashoffset="6" />
      <circle cx="12" cy="12" r="9" stroke="#39C1D6" strokeWidth="2.6" strokeDasharray="42 14" strokeDashoffset="27" transform="rotate(-60 12 12)" />
      <path d="M9.6 13.2c.9-1.5 2.5-1.7 3.3-.5.9 1.2 2.4 1 3.3-.5" stroke="#0A2E5C" strokeWidth="1.7" strokeLinecap="round" opacity="0.9" />
    </Frame>
  )
}

/** AudD — vivid orange-magenta soundwave over a warm gradient blob. */
export function AuddLogo(p: P) {
  return (
    <Frame {...p}>
      <defs>
        <linearGradient id="audd-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF5A3C" />
          <stop offset="1" stopColor="#FF2E88" />
        </linearGradient>
      </defs>
      <circle cx="12" cy="12" r="9" fill="url(#audd-grad)" opacity="0.18" />
      <path d="M3.5 12h1.8l1.4-4 2 9 2.2-11 2.2 14 2-9 1.4 1h4" stroke="#FF5A3C" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="19" cy="12" r="1.6" fill="#FF2E88" stroke="none" />
    </Frame>
  )
}

/** ACRCloud — deep blue cloud-wave arc with an electric blue accent. */
export function AcrCloudLogo(p: P) {
  return (
    <Frame {...p}>
      <defs>
        <linearGradient id="acr-grad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2D7FF9" />
          <stop offset="1" stopColor="#6C4CF1" />
        </linearGradient>
      </defs>
      <path
        d="M7.2 15.2a3.2 3.2 0 0 1 .8-6.3 4.4 4.4 0 0 1 8.6 1c2 .3 3.4 1.5 3.4 3a3 3 0 0 1-3 2.8H8a2.6 2.6 0 0 1-.8-2.5"
        fill="url(#acr-grad)"
        opacity="0.22"
      />
      <path
        d="M5.5 15.5c-.8-2.4.7-4.6 2.6-5.1a4.4 4.4 0 0 1 8.6 1c1.7.2 3.2 1.4 3.2 3a2.9 2.9 0 0 1-3 2.7"
        stroke="url(#acr-grad)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="9.5" cy="14.5" r="1.1" fill="#2D7FF9" stroke="none" />
      <circle cx="12.3" cy="15.5" r="1.1" fill="#4C6BF0" stroke="none" />
      <circle cx="15.1" cy="14.5" r="1.1" fill="#6C4CF1" stroke="none" />
    </Frame>
  )
}

export function providerLogo(id: 'audd' | 'acrcloud' | 'shazam', props: P) {
  const map = { audd: AuddLogo, acrcloud: AcrCloudLogo, shazam: ShazamLogo } as const
  const C = map[id] ?? ShazamLogo
  return <C {...props} />
}

/** Canonical viewbox colors, also used by CSS accents. */
export const PROVIDER_COLORS = {
  shazam: { a: '#0089CF', b: '#39C1D6' },
  audd: { a: '#FF5A3C', b: '#FF2E88' },
  acrcloud: { a: '#2D7FF9', b: '#6C4CF1' },
} as const
