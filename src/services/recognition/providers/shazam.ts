/* ============================================================
   ZENRADIO-AI · RECOGNITION PROVIDER · SHAZAM (RapidAPI)
   Community Shazam APIs on RapidAPI do not expose a stable,
   verified raw-audio upload endpoint — so this provider stays
   honest: it reports itself as unavailable rather than guessing
   a request shape. The provider interface is ready for a real
   contract the day one ships (e.g. a hosted Shazam-compatible
   proxy); no half-made requests are ever sent.
   ============================================================ */

import type { RecognitionProvider } from '../types'

export const shazamProvider: RecognitionProvider = {
  id: 'shazam',
  label: 'Shazam (via proxy)',
  isConfigured: () => !!import.meta.env?.VITE_SHAZAM_PROXY_URL,

  async recognize(): Promise<never> {
    throw new Error('VITE_SHAZAM_PROXY_URL is not set — set it to a Shazam-compatible upload proxy to enable')
  },
}
