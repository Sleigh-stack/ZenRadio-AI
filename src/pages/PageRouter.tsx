import { AnimatePresence, motion } from 'framer-motion'
import { HomePage } from './Home'
import { RadioPage } from './Radio'
import { StationPage } from './Station'
import { DiscoverPage } from './Discover'
import { SearchPage } from './Search'
import { LibraryPage } from './Library'
import { AlbumPage } from './Album'
import { ArtistPage } from './Artist'
import { MoodsPage } from './Moods'
import { ExplorePage } from './Explore'
import { CountryPage, GenrePage, LanguagePage, RegionPage } from './Directory'
import { RadioStationPage } from './RadioStation'
import type { Page } from '../lib/types'

/* ============================================================
   ZENRADIO-AI · PAGE ROUTER
   Blur+rise page transitions across the navigation stack.
   ============================================================ */

const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1]

export function PageRouter({ page }: { page: Page }) {
  return (
    <main className="page">
      <AnimatePresence mode="wait">
        <motion.div
          key={`${page.name}:${'id' in page ? page.id : ''}${'code' in page ? page.code : ''}${'tag' in page ? page.tag : ''}${'lang' in page ? page.lang : ''}${'state' in page ? page.state : ''}${page.name === 'radioStation' ? page.station.id : ''}`}
          initial={{ opacity: 0, y: 18, filter: 'blur(8px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -12, filter: 'blur(8px)' }}
          transition={{ duration: 0.45, ease: EASE_OUT }}
          style={{ willChange: 'transform, opacity, filter' }}
        >
          <div className="page-inner">
            <Switch page={page} />
          </div>
        </motion.div>
      </AnimatePresence>
    </main>
  )
}

function Switch({ page }: { page: Page }) {
  switch (page.name) {
    case 'home': return <HomePage />
    case 'radio': return <RadioPage />
    case 'station': return <StationPage id={page.id} />
    case 'discover': return <DiscoverPage />
    case 'search': return <SearchPage />
    case 'library': return <LibraryPage />
    case 'album': return <AlbumPage id={page.id} />
    case 'artist': return <ArtistPage id={page.id} />
    case 'moods': return <MoodsPage />
    case 'explore': return <ExplorePage />
    case 'country': return <CountryPage code={page.code} name={page.countryName} />
    case 'genre': return <GenrePage tag={page.tag} siblings={page.siblings} />
    case 'language': return <LanguagePage lang={page.lang} />
    case 'region': return <RegionPage country={page.country} state={page.state} />
    case 'radioStation': return <RadioStationPage station={page.station} />
    default: return <HomePage />
  }
}
