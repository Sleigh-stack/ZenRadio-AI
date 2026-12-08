import type { Artist, Album, Track, Station, MoodPreset, Mode, InstrumentKey, TrackRecipe } from '../lib/types'
import { PALETTES } from './palettes'

/* ============================================================
   ZENRADIO-AI · CATALOG
   An original, editorially curated music world. Every track
   carries a deterministic generative "recipe" the audio engine
   performs live — plus a palette that lights the environment.
   ============================================================ */

/** Compact track spec: [title, durationSec, tags, scene] */
type T = [string, number, string, string]

interface AlbumSpec {
  id: string
  title: string
  year: number
  palette: string
  desc: string
  bpm: number
  root: number
  mode: Mode
  energy: number
  brightness: number
  tracks: T[]
}

interface ArtistSpec {
  id: string
  name: string
  tagline: string
  bio: string
  genres: string[]
  era: string
  palette: string
  instruments: InstrumentKey[]
  albums: AlbumSpec[]
}

/* ————— Deterministic randomness ————— */

function hashStr(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))

/* ————— The roster ————— */

const ARTIST_SPECS: ArtistSpec[] = [
  {
    id: 'kaito',
    name: 'Kaito Nakamura',
    tagline: 'Minimal piano for wide-open rooms',
    bio: 'A Tokyo-born composer who records piano in empty studios at dawn, letting room noise and tape hiss become part of the score. His records feel like standing at a window while weather moves.',
    genres: ['Ambient', 'Modern Classical', 'Minimal'],
    era: 'Contemporary',
    palette: 'dawn',
    instruments: ['pad', 'keys', 'strings', 'noise'],
    albums: [
      {
        id: 'light-falls-first', title: 'Light Falls First', year: 2025, palette: 'dawn',
        desc: 'Solo piano recorded against first light — eleven quiet arguments that morning is an instrument.',
        bpm: 68, root: 57, mode: 'major', energy: 0.14, brightness: 0.58,
        tracks: [
          ['First Light, East Window', 262, 'ambient piano calm hopeful morning organic minimal instrumental', 'A piano wakes the room before the sun does.'],
          ['Snowlight', 244, 'ambient piano calm cool minimal instrumental peaceful', 'Notes fall slower than the weather outside.'],
          ['Ryokan Morning', 298, 'piano organic calm warm gentle instrumental', 'Steam, cedar, and a simple two-note figure.'],
          ['Hands, Empty', 221, 'melancholic piano minimal sparse instrumental moody', 'The space between chords does the talking.'],
          ['Kotatsu', 276, 'warm piano cozy intimate organic instrumental', 'A lullaby for staying indoors.'],
          ['Light Falls First', 331, 'ambient piano hopeful cinematic bright instrumental', 'The title track — sunrise rendered in resonance.'],
        ],
      },
      {
        id: 'snow-country-radio', title: 'Snow Country Radio', year: 2022, palette: 'glacial',
        desc: 'Field recordings from a northern winter, scored for piano and long reverbs.',
        bpm: 62, root: 55, mode: 'minor', energy: 0.1, brightness: 0.44,
        tracks: [
          ['Station ID, 4AM', 198, 'ambient cool hazy quiet minimal instrumental nocturnal', 'Radio static tuning itself toward a melody.'],
          ['Hokkaido Drift', 287, 'ambient piano cool drift calm instrumental', 'A theme repeated until it becomes weather.'],
          ['Icebreaker', 233, 'melancholic strings piano cinematic instrumental', 'Cello under the ice, piano above it.'],
          ['Hot Spring Interlude', 176, 'warm calm ambient gentle instrumental', 'The shortest piece — breath and decay.'],
          ['Snow Country Radio', 314, 'ambient piano melancholic nostalgic instrumental', 'A broadcast from somewhere quieter than here.'],
        ],
      },
    ],
  },
  {
    id: 'velvet-arcade',
    name: 'Velvet Arcade',
    tagline: 'Neon-lit synth pop after midnight',
    bio: 'A duo built around vintage synthesizers and drum machines from a decade that never quite happened. Their records sound like cities seen through rain on windshields.',
    genres: ['Synthwave', 'Electronic', 'Night Pop'],
    era: 'Retro-futurist',
    palette: 'violet',
    instruments: ['pad', 'keys', 'pluck', 'bass', 'drums'],
    albums: [
      {
        id: 'chrome-lagoon', title: 'Chrome Lagoon', year: 2024, palette: 'violet',
        desc: 'Wet chrome, slow horizons — synthwave with the engine idling.',
        bpm: 104, root: 57, mode: 'minor', energy: 0.62, brightness: 0.66,
        tracks: [
          ['Chrome Lagoon', 254, 'electronic synth energetic nocturnal driving retro instrumental', 'Arpeggios surface like reflections on black water.'],
          ['Midnight Toll', 231, 'driving synth electronic nocturnal retro energetic', 'Pay the gate, keep the windows down.'],
          ['Palisade', 276, 'dreamy synth hazy nostalgic electronic instrumental', 'A melody that keeps looking in the rearview.'],
          ['Velvet Static', 219, 'electronic synth moody nocturnal smooth instrumental', 'Half song, half signal loss — on purpose.'],
          ['Lagoon (Reprise)', 187, 'ambient synth calm dreamy instrumental', 'The city from across the water, still humming.'],
          ['Aurora Merge', 268, 'energetic synth driving electronic bright instrumental', 'Two lanes, one arpeggio, full commitment.'],
        ],
      },
      {
        id: 'neon-meridian', title: 'Neon Meridian', year: 2021, palette: 'midnight',
        desc: 'Their love letter to the long way home — five cities, five tempos.',
        bpm: 112, root: 59, mode: 'minor', energy: 0.7, brightness: 0.6,
        tracks: [
          ['Neon Meridian', 249, 'energetic synth driving electronic nocturnal dance', 'The title cut runs the whole grid at once.'],
          ['Skyline Compromise', 236, 'moody synth electronic urban nocturnal instrumental', 'Negotiating with a city that never blinks.'],
          ['Overpass Glow', 258, 'driving synth energetic electronic retro', 'Streetlights strobing at exactly the right tempo.'],
          ['Last Train Text', 224, 'melancholic synth electronic nocturnal romantic', 'Typed at 2am, sent at 2:01.'],
          ['Meridian Line', 291, 'dreamy synth hazy electronic instrumental', 'The horizon as a chord progression.'],
        ],
      },
    ],
  },
  {
    id: 'marlowe-fields',
    name: 'Marlowe Fields',
    tagline: 'Folk songs with the windows open',
    bio: 'A songwriter who demos everything on a porch and keeps the birds in the final mix. Warm fingerpicked guitar, close-mic vocals, and lyrics that leave room for weather.',
    genres: ['Folk', 'Indie', 'Acoustic'],
    era: 'Contemporary',
    palette: 'honey',
    instruments: ['pluck', 'strings', 'keys', 'bass'],
    albums: [
      {
        id: 'harbor-songs', title: 'Harbor Songs', year: 2023, palette: 'honey',
        desc: 'Written between tides — acoustic portraits of a town that measures time in boats.',
        bpm: 92, root: 60, mode: 'major', energy: 0.4, brightness: 0.62,
        tracks: [
          ['Harbor Song', 246, 'acoustic folk warm organic hopeful vocals', 'Guitar, gulls, and a promise to come back.'],
          ['Salt & Cedar', 223, 'warm acoustic folk organic cozy vocals', 'A love song that smells like a workday.'],
          ['North Pier', 268, 'melancholic folk acoustic organic vocals', 'Watching someone else sail out.'],
          ['Tide Tables', 204, 'gentle acoustic folk calm instrumental', 'Fingerpicking like water finding its level.'],
          ['The Long Dock', 257, 'hopeful folk warm acoustic vocals uplifting', 'Every end of a pier is a beginning.'],
          ['Low Season', 289, 'melancholic folk quiet organic vocals moody', 'The town in November, still singing.'],
        ],
      },
      {
        id: 'winter-bloom', title: 'Winter Bloom', year: 2020, palette: 'moss',
        desc: 'Sessions from a cabin winter — sparse, forgiving, quietly hopeful.',
        bpm: 84, root: 58, mode: 'dorian', energy: 0.32, brightness: 0.5,
        tracks: [
          ['Winter Bloom', 274, 'calm acoustic folk organic gentle vocals hopeful', 'Something green insisting on February.'],
          ['Cabin Arithmetic', 231, 'cozy acoustic folk warm intimate vocals', 'Counting firewood like blessings.'],
          ['Thaw', 252, 'hopeful folk organic bright acoustic vocals', 'The first soft day, documented.'],
          ['Frost Against Glass', 218, 'melancholic folk sparse cool vocals', 'Fingerprints in condensation, fading.'],
          ['Ember Watch', 296, 'warm calm folk gentle acoustic instrumental', 'Keeping the fire honest until morning.'],
        ],
      },
    ],
  },
  {
    id: 'novaa9',
    name: 'NOVAA-9',
    tagline: 'Machine gardens & patient electronics',
    bio: 'An electronic producer who grows melodies like plants under full-spectrum lamps — modular patches tended daily until they bloom. Precise, organic, strangely emotional.',
    genres: ['Electronic', 'IDM', 'Ambient Techno'],
    era: 'Contemporary',
    palette: 'teal',
    instruments: ['pad', 'pluck', 'bass', 'sub', 'drums', 'bell'],
    albums: [
      {
        id: 'signal-garden', title: 'Signal Garden', year: 2025, palette: 'teal',
        desc: 'Synthesis as horticulture — nine patches grown, pruned, and released into the wild.',
        bpm: 122, root: 62, mode: 'dorian', energy: 0.68, brightness: 0.64,
        tracks: [
          ['Seed Pattern', 264, 'electronic futuristic minimal organic instrumental', 'A four-note motif planted in fertile delay.'],
          ['Greenhouse Protocol', 248, 'energetic electronic driving futuristic instrumental', 'Humidity at 100%, tempo at 124.'],
          ['Photosynthesis Dub', 281, 'electronic hazy organic instrumental chill', 'Light converted directly into bass.'],
          ['Pollinator', 232, 'energetic electronic bright dance instrumental', 'Bees, but they are arpeggios.'],
          ['Root Access', 259, 'moody electronic deep futuristic instrumental', 'The underground of the garden, audible.'],
          ['Signal Garden', 305, 'ambient electronic organic dreamy instrumental', 'The whole garden recorded at golden hour.'],
        ],
      },
      {
        id: 'dissolve-patterns', title: 'Dissolve Patterns', year: 2022, palette: 'slate',
        desc: 'Experiments in controlled decay — rhythms that forget themselves beautifully.',
        bpm: 116, root: 61, mode: 'phrygian', energy: 0.58, brightness: 0.42,
        tracks: [
          ['Dissolve Pattern 01', 272, 'electronic minimal moody experimental instrumental', 'A beat erasing itself, bar by bar.'],
          ['Fading Orbits', 246, 'ambient electronic hazy dreamy instrumental', 'Two melodies orbiting, slowly falling.'],
          ['Static Bloom', 229, 'electronic futuristic minimal instrumental', 'Noise learning to be a flower.'],
          ['Low Orbit Lull', 293, 'calm ambient electronic instrumental sleepy', 'Gravity is just a very slow song.'],
          ['Dissolve Pattern 09', 267, 'electronic experimental moody instrumental', 'The last pattern, refusing to fully end.'],
        ],
      },
    ],
  },
  {
    id: 'aria-lumiere',
    name: 'Aria Lumière',
    tagline: 'Cinematic scores for imaginary films',
    bio: 'A classically trained composer who writes for films that do not exist yet — strings, choir, and piano arranged with the patience of someone who trusts the picture to arrive.',
    genres: ['Cinematic', 'Neoclassical', 'Orchestral'],
    era: 'Contemporary',
    palette: 'lavender',
    instruments: ['keys', 'strings', 'choir', 'pad'],
    albums: [
      {
        id: 'cartographies', title: 'Cartographies', year: 2024, palette: 'lavender',
        desc: 'Seven maps of places that only exist while the strings are playing.',
        bpm: 76, root: 55, mode: 'minor', energy: 0.28, brightness: 0.55,
        tracks: [
          ['Cartography I — Coast', 288, 'cinematic strings calm emotional instrumental', 'A coastline surveyed entirely in violins.'],
          ['Cartography II — Interior', 274, 'cinematic piano melancholic emotional instrumental', 'The country inside a long-distance letter.'],
          ['Cartography III — Ascent', 262, 'cinematic strings hopeful epic instrumental', 'Switchbacks scored for rising violas.'],
          ['Cartography IV — Night', 241, 'cinematic nocturnal moody strings instrumental', 'The map at night, read by flashlight.'],
          ['Cartography V — Coast (Reprise)', 256, 'cinematic strings calm peaceful instrumental', 'The coast again — older, kinder.'],
          ['Marginalia', 227, 'gentle piano minimal emotional instrumental', 'Notes written in the margins of the map.'],
        ],
      },
      {
        id: 'rivers-of-light', title: 'Rivers of Light', year: 2021, palette: 'dawn',
        desc: 'Choral, wide, and bright — music for the moment a landscape opens up.',
        bpm: 72, root: 57, mode: 'lydian', energy: 0.34, brightness: 0.7,
        tracks: [
          ['Rivers of Light', 312, 'cinematic hopeful epic choir strings uplifting', 'The title theme — every window open at once.'],
          ['Confluence', 268, 'cinematic strings emotional bright instrumental', 'Two rivers arguing, then agreeing.'],
          ['Paper Boats', 234, 'gentle hopeful choir piano instrumental', 'Small departures, carried on big water.'],
          ['Aurora Vault', 291, 'cinematic ethereal dreamy strings instrumental', 'The sky, opened like a vault.'],
          ['Estuary', 276, 'calm cinematic strings peaceful instrumental', 'Where the river admits it is the sea.'],
        ],
      },
    ],
  },
  {
    id: 'low-tide-collective',
    name: 'Low Tide Collective',
    tagline: 'Downtempo for the hours that exhale',
    bio: 'A rotating crew of producers and players who record everything near actual water. Their downtempo records creak like piers and swing like hammocks.',
    genres: ['Downtempo', 'Chillhop', 'Lo-fi'],
    era: 'Contemporary',
    palette: 'coral',
    instruments: ['pluck', 'keys', 'bass', 'drums', 'pad'],
    albums: [
      {
        id: 'salt-and-static', title: 'Salt & Static', year: 2024, palette: 'coral',
        desc: 'Beats washed twice in seawater — head-nod downtempo with sand in the grooves.',
        bpm: 88, root: 59, mode: 'mixolydian', energy: 0.5, brightness: 0.56,
        tracks: [
          ['Salt & Static', 251, 'chill beats hazy warm lofi instrumental', 'The catch of the day, played at 88 BPM.'],
          ['Pier Nine', 238, 'chill calm organic beats instrumental', 'A bassline that walks the pier twice.'],
          ['Harbor Haze', 264, 'hazy chill beats dreamy instrumental', 'Fog on the water, dust on the needle.'],
          ['Boardwalk Algebra', 224, 'uplifting beats chill bright instrumental', 'Simple math for complicated afternoons.'],
          ['Undertow Dub', 279, 'moody beats chill deep instrumental', 'The pull beneath the pleasant surface.'],
          ['Low Tide Theme', 297, 'calm beats warm sunset instrumental', 'What the beach sounds like empty.'],
        ],
      },
      {
        id: 'drift-lines', title: 'Drift Lines', year: 2021, palette: 'glacial',
        desc: 'Their colder, wider record — long reverbs, patient loops, northern light.',
        bpm: 82, root: 58, mode: 'minor', energy: 0.42, brightness: 0.48,
        tracks: [
          ['Drift Line', 262, 'ambient chill hazy instrumental calm', 'Where the current gave up and so do you.'],
          ['Cold Front Cocktail', 244, 'cool chill beats moody instrumental', 'Two parts frost, one part swing.'],
          ['North Sea Static', 287, 'ambient chill melancholic instrumental', 'A radio left on between continents.'],
          ['Glasswater', 226, 'calm ambient chill gentle instrumental', 'Still water, finally, after all that weather.'],
          ['Drift Line (Night Mix)', 301, 'nocturnal chill hazy instrumental', 'The same line, after everyone left.'],
        ],
      },
    ],
  },
  {
    id: 'cassette-moon',
    name: 'Cassette Moon',
    tagline: 'Bedroom loops & tape-hiss lullabies',
    bio: 'One person, one four-track, and a window box of herbs. Lo-fi soul built from chord organs, borrowed vinyl, and the specific silence of 6am.',
    genres: ['Lo-fi', 'Chillhop', 'Bedroom Pop'],
    era: 'Contemporary',
    palette: 'rosewood',
    instruments: ['keys', 'pluck', 'noise', 'bass', 'pad'],
    albums: [
      {
        id: 'tape-hiss-lullabies', title: 'Tape Hiss Lullabies', year: 2023, palette: 'rosewood',
        desc: 'Fifteen-second loops stretched into lullabies — hiss included, apologies declined.',
        bpm: 78, root: 60, mode: 'major', energy: 0.3, brightness: 0.5,
        tracks: [
          ['Tape Hiss Lullaby', 242, 'lofi chill calm cozy sleepy instrumental', 'The hiss is doing half the singing.'],
          ['Window Box Herbs', 227, 'cozy lofi warm chill instrumental', 'Basil, thyme, and a Major 7th.'],
          ['Moon Chores', 236, 'lofi chill beats dreamy instrumental', 'Little tasks, done beautifully, for no one.'],
          ['Reel-to-Reel Rain', 258, 'lofi calm rainy cozy instrumental', 'Recorded with the window actually open.'],
          ['Sleep Cycle Sketch', 269, 'sleepy lofi calm minimal instrumental', 'A loop for the hour before the alarm.'],
          ['Morning Static', 214, 'warm lofi hopeful chill instrumental', 'The radio between stations, but friendly.'],
        ],
      },
      {
        id: 'sunday-gravity', title: 'Sunday Gravity', year: 2020, palette: 'amber',
        desc: 'Slower still — records for rooms with afternoon light and nowhere to be.',
        bpm: 74, root: 58, mode: 'major', energy: 0.26, brightness: 0.58,
        tracks: [
          ['Sunday Gravity', 254, 'warm lofi cozy calm instrumental', 'The day pulls gently toward the couch.'],
          ['Fold the Laundry Slowly', 231, 'cozy lofi warm gentle instrumental', 'A housework anthem for non-hurriers.'],
          ['Peach Light', 247, 'warm sunny lofi hopeful instrumental', 'Afternoon, exactly as advertised.'],
          ['Screen Door Summer', 262, 'nostalgic warm lofi chill instrumental', 'The hinge squeak, kept in the mix, forever.'],
          ['Gravity (Reprise)', 199, 'calm lofi sleepy gentle instrumental', 'Letting the day set like syrup.'],
        ],
      },
    ],
  },
  {
    id: 'oko-yara',
    name: 'Oko Yara',
    tagline: 'Desert circuits & monsoon rhythms',
    bio: 'A producer-percussionist pairing West African polyrhythms and monsoon-field recordings with dusty analog synths. Music that is simultaneously a landscape and a machine.',
    genres: ['World Fusion', 'Electronic', 'Organic House'],
    era: 'Contemporary',
    palette: 'ember',
    instruments: ['pluck', 'drums', 'bass', 'pad', 'sub'],
    albums: [
      {
        id: 'sahara-circuit', title: 'Sahara Circuit', year: 2024, palette: 'ember',
        desc: 'Analog heat and desert patience — organic house built from dune-shaped grooves.',
        bpm: 108, root: 62, mode: 'phrygian', energy: 0.66, brightness: 0.6,
        tracks: [
          ['Sahara Circuit', 271, 'organic driving warm rhythmic instrumental', 'A groove with sand in its shoes.'],
          ['Dune Logic', 248, 'rhythmic electronic organic energetic instrumental', 'Polyrhythms that navigate by stars.'],
          ['Caravan Static', 263, 'warm rhythmic hazy instrumental', 'Radio contact across a hot horizon.'],
          ['Oasis Protocol', 236, 'energetic organic driving dance instrumental', 'Finding water at exactly 108 BPM.'],
          ['Sirocco Dub', 289, 'moody warm deep rhythmic instrumental', 'The wind that rearranges everything.'],
          ['Star Field Rest', 254, 'calm nocturnal organic ambient instrumental', 'The desert at night, showing off.'],
        ],
      },
      {
        id: 'monsoon-machine', title: 'Monsoon Machine', year: 2021, palette: 'moss',
        desc: 'Rain on tin roofs, tabla and machines in conversation — their wettest record.',
        bpm: 102, root: 61, mode: 'dorian', energy: 0.58, brightness: 0.52,
        tracks: [
          ['Monsoon Machine', 266, 'rhythmic organic rainy instrumental', 'The first storm of the season, sequenced.'],
          ['Tin Roof Tempo', 243, 'rhythmic cozy organic energetic instrumental', 'Percussion sourced entirely from roofing.'],
          ['Petrichor Dub', 278, 'warm deep organic hazy instrumental', 'The smell of rain, rendered in bass.'],
          ['River Generator', 257, 'rhythmic organic driving instrumental', 'A current you can set your watch to.'],
          ['After the Rain', 292, 'calm organic hopeful ambient instrumental', 'Everything rinsed and glistening.'],
        ],
      },
    ],
  },
  {
    id: 'glass-harbour',
    name: 'Glass Harbour',
    tagline: 'Dream pop with the reverb left wide open',
    bio: 'A four-piece who mix their records to sound like they are being remembered rather than heard — guitars dissolving into chorus, vocals just this side of underwater.',
    genres: ['Dream Pop', 'Shoegaze', 'Indie'],
    era: 'Contemporary',
    palette: 'midnight',
    instruments: ['pad', 'strings', 'keys', 'bass', 'drums'],
    albums: [
      {
        id: 'aurora-signals', title: 'Aurora Signals', year: 2025, palette: 'midnight',
        desc: 'Northern-lights pop — slow builds, wide skies, and vocals used as light sources.',
        bpm: 98, root: 59, mode: 'major', energy: 0.52, brightness: 0.62,
        tracks: [
          ['Aurora Signal', 268, 'dreamy ethereal vocals atmospheric uplifting', 'A chorus that behaves like weather.'],
          ['Harbour Lights', 245, 'dreamy nocturnal romantic vocals', 'The shore, signaling back.'],
          ['Blue Hour Broadcast', 276, 'hazy dreamy atmospheric vocals', 'That unreadable hour between day and night.'],
          ['Signal Fade', 231, 'melancholic dreamy vocals atmospheric', 'Beautiful, and getting fainter on purpose.'],
          ['Polar Chorus', 289, 'uplifting dreamy ethereal vocals', 'Singing in colors only winter has.'],
          ['Return Transmission', 302, 'atmospheric dreamy calm vocals', 'The long echo coming home.'],
        ],
      },
      {
        id: 'slow-waves', title: 'Slow Waves', year: 2022, palette: 'lavender',
        desc: 'Their softest record — tidal, patient, almost entirely underwater.',
        bpm: 92, root: 57, mode: 'minor', energy: 0.44, brightness: 0.54,
        tracks: [
          ['Slow Wave', 258, 'dreamy calm ethereal vocals instrumental', 'A wave that takes four minutes to land.'],
          ['Undertow Choir', 272, 'ethereal moody atmospheric vocals', 'Voices pulled gently out to sea.'],
          ['Lantern Jelly', 244, 'dreamy gentle warm vocals', 'Glowing, drifting, unhurried.'],
          ['Salt Air Recorder', 261, 'hazy dreamy vocals atmospheric', 'Field notes from the surface.'],
          ['Tidal Memory', 295, 'melancholic ethereal dreamy vocals', 'The sea keeps everything, softly.'],
        ],
      },
    ],
  },
  {
    id: 'ember-and-oak',
    name: 'Ember & Oak',
    tagline: 'Americana for porchlight hours',
    bio: 'Two siblings, one ’62 hollowbody, and a rotating cast of session players. Roots music about holding on and letting go, usually in the same verse.',
    genres: ['Americana', 'Folk', 'Country Soul'],
    era: 'Timeless',
    palette: 'rust',
    instruments: ['pluck', 'keys', 'strings', 'bass'],
    albums: [
      {
        id: 'front-porch-sky', title: 'Front Porch Sky', year: 2023, palette: 'honey',
        desc: 'Golden-hour harmonies and mason-jar wisdom — their warmest bottle to date.',
        bpm: 96, root: 60, mode: 'mixolydian', energy: 0.48, brightness: 0.66,
        tracks: [
          ['Front Porch Sky', 249, 'warm hopeful vocals acoustic organic', 'Harmonies calibrated to sunset.'],
          ['Mason Jar Moonlight', 232, 'warm cozy romantic vocals acoustic', 'A love song preserved in glass.'],
          ['County Line Gospel', 264, 'hopeful soulful vocals uplifting acoustic', 'Belief, but make it a chorus.'],
          ['Screened-In Sermon', 246, 'warm gentle vocals acoustic', 'Life advice from a rocking chair.'],
          ['Porchlight Waltz', 227, 'romantic gentle vocals acoustic', 'Three-four time, two people, one porch.'],
          ['Firefly Ledger', 258, 'nostalgic warm vocals acoustic', 'Accounting for every summer light.'],
        ],
      },
      {
        id: 'hollow-pines', title: 'Hollow Pines', year: 2019, palette: 'rust',
        desc: 'Their darker, knottier early record — winter trees, long roads, honest ghosts.',
        bpm: 88, root: 57, mode: 'minor', energy: 0.4, brightness: 0.42,
        tracks: [
          ['Hollow Pines', 262, 'melancholic moody vocals acoustic organic', 'Wind through the trees, keeping score.'],
          ['Gravel & Grace', 244, 'driving vocals acoustic organic', 'A road song with actual gravel in it.'],
          ['Kettle Smoke', 251, 'warm moody vocals acoustic', 'Woodsmoke, coffee, hard decisions.'],
          ['Long Road Ledger', 278, 'melancholic driving vocals acoustic', 'Mileage as autobiography.'],
          ['Pine Box Lullaby', 236, 'melancholic sparse vocals acoustic', 'A lullaby that does not lie to you.'],
        ],
      },
    ],
  },
]

/* ————— Build the catalog ————— */

const tracks: Track[] = []
const albums: Album[] = []
const artists: Artist[] = []

for (const spec of ARTIST_SPECS) {
  const artistAlbums: string[] = []

  for (const a of spec.albums) {
    const albumTrackIds: string[] = []
    const basePalette = PALETTES[a.palette]

    a.tracks.forEach(([title, dur, tags, scene], i) => {
      const id = `${a.id}-${i + 1}`
      const rand = mulberry32(hashStr(id + title))
      const tagList = tags.split(' ')

      const recipe: TrackRecipe = {
        bpm: clamp(a.bpm + Math.round((rand() - 0.5) * 14), 54, 132),
        root: [0, 0, 2, -3, 5, 0][Math.floor(rand() * 6)] + a.root,
        mode: a.mode,
        energy: clamp(a.energy + (rand() - 0.5) * 0.22, 0.05, 0.95),
        brightness: clamp(a.brightness + (rand() - 0.5) * 0.26, 0.12, 0.95),
        swing: a.energy < 0.35 ? rand() * 0.12 : rand() * 0.3,
        instruments: spec.instruments,
        seed: hashStr(id + title + 'recipe'),
      }

      const tagPool = ['atmospheric', 'calm', 'dreamy', 'energetic', 'driving', 'melancholic', 'hopeful', 'warm', 'cool', 'organic', 'electronic', 'minimal', 'lush', 'nocturnal', 'bright', 'hazy', 'focused', 'romantic', 'nostalgic', 'cinematic', 'lofi', 'acoustic', 'instrumental', 'vocals', 'piano', 'synth', 'beats', 'strings', 'ambient', 'chill', 'uplifting', 'moody', 'sleepy', 'dance', 'retro', 'futuristic', 'ethereal', 'cozy', 'sunny', 'gentle', 'smooth', 'epic', 'emotional', 'rhythmic', 'soulful', 'quiet', 'sparse', 'deep', 'urban', 'sunset', 'rainy', 'experimental']
      const palette = {
        ...basePalette,
        angle: (basePalette.angle + (i * 11) % 24 - 12) % 360,
      }

      tracks.push({
        id,
        title,
        artistId: spec.id,
        albumId: a.id,
        durationSec: dur,
        plays: Math.round(42_000 + rand() * 4_600_000),
        tags: [...new Set([...tagList, ...tagPool.filter(() => rand() < 0.05)])],
        recipe,
        palette,
        scene,
      })
      void tagPool
      albumTrackIds.push(id)
    })

    albums.push({
      id: a.id,
      title: a.title,
      artistId: spec.id,
      year: a.year,
      description: a.desc,
      palette: basePalette,
      trackIds: albumTrackIds,
    })
    artistAlbums.push(a.id)
  }

  artists.push({
    id: spec.id,
    name: spec.name,
    tagline: spec.tagline,
    bio: spec.bio,
    genres: spec.genres,
    era: spec.era,
    palette: PALETTES[spec.palette],
    monthlyListeners: Math.round(180_000 + hashStr(spec.id) % 8_400_000),
    albumIds: artistAlbums,
  })
}

/* ————— Stations ————— */

export const STATIONS: Station[] = [
  {
    id: 'zen-radio', name: 'Zen Radio', kind: 'mood', palette: PALETTES.dawn, energy: 0.3,
    tagline: 'The original calm signal',
    description: 'The station that started it all — ambient piano, warm tapes, and wide-open quiet, flowing through the day like slow weather.',
    curator: 'Curated by the ZenRadio Engine',
    tags: ['ambient', 'calm', 'peaceful', 'focus', 'unwind'],
    matchTags: ['ambient', 'calm', 'piano', 'minimal', 'instrumental', 'peaceful', 'gentle', 'warm', 'quiet'],
  },
  {
    id: 'nightdrive', name: 'Nightdrive FM', kind: 'activity', palette: PALETTES.violet, energy: 0.72,
    tagline: 'Empty highways, full hearts',
    description: 'Synths, chrome, and streetlight haze. The perfect companion for the road when the city finally goes quiet.',
    curator: 'Curated by the ZenRadio Engine',
    tags: ['driving', 'night', 'synth', 'neon'],
    matchTags: ['driving', 'synth', 'nocturnal', 'electronic', 'retro', 'energetic', 'urban', 'night'],
  },
  {
    id: 'deep-focus', name: 'Deep Focus', kind: 'activity', palette: PALETTES.slate, energy: 0.24,
    tagline: 'Room-tone for serious work',
    description: 'Low-lit, low-distraction electronics and piano with just enough motion to keep your mind company — never enough to interrupt it.',
    curator: 'Curated by the ZenRadio Engine',
    tags: ['focus', 'study', 'work', 'flow'],
    matchTags: ['minimal', 'ambient', 'calm', 'focused', 'instrumental', 'piano', 'quiet', 'gentle'],
  },
  {
    id: 'slow-mornings', name: 'Slow Mornings', kind: 'activity', palette: PALETTES.honey, energy: 0.36,
    tagline: 'Coffee first, everything else second',
    description: 'Sunlit acoustic warmth and unhurried loops for the first beautiful hour of the day.',
    curator: 'Curated by the ZenRadio Engine',
    tags: ['morning', 'coffee', 'acoustic', 'cozy'],
    matchTags: ['warm', 'acoustic', 'cozy', 'folk', 'lofi', 'morning', 'sunny', 'gentle', 'hopeful'],
  },
  {
    id: 'ethereal-frequencies', name: 'Ethereal Frequencies', kind: 'genre', palette: PALETTES.glacial, energy: 0.2,
    tagline: 'Music at the edge of weather',
    description: 'Long-form ambient, drift, and gentle noise — signals that behave more like atmosphere than songs.',
    curator: 'Curated by the ZenRadio Engine',
    tags: ['ambient', 'ethereal', 'drift'],
    matchTags: ['ambient', 'ethereal', 'hazy', 'dreamy', 'cool', 'minimal', 'instrumental', 'sleepy'],
  },
  {
    id: 'neon-skyline', name: 'Neon Skyline', kind: 'era', palette: PALETTES.midnight, energy: 0.68,
    tagline: 'A decade that never happened',
    description: 'Retro-futurist electronics and chrome pop from the archive of an alternate 1980s.',
    curator: 'Curated by the ZenRadio Engine',
    tags: ['retro', 'synth', '80s'],
    matchTags: ['retro', 'synth', 'electronic', 'nostalgic', 'energetic', 'urban', 'futuristic'],
  },
  {
    id: 'velvet-hours', name: 'Velvet Hours', kind: 'mood', palette: PALETTES.rosewood, energy: 0.42,
    tagline: 'After everyone else has gone home',
    description: 'Late-night soul, hazy keys, and intimate vocals for the quietest, most honest hours.',
    curator: 'Curated by the ZenRadio Engine',
    tags: ['late night', 'soulful', 'intimate'],
    matchTags: ['nocturnal', 'smooth', 'moody', 'romantic', 'lofi', 'chill', 'warm', 'quiet'],
  },
  {
    id: 'paper-lanterns', name: 'Paper Lanterns', kind: 'genre', palette: PALETTES.moss, energy: 0.44,
    tagline: 'Folk light, passed hand to hand',
    description: 'Warm acoustics, open tunings, and voices that sound like old friends.',
    curator: 'Curated by the ZenRadio Engine',
    tags: ['folk', 'acoustic', 'indie'],
    matchTags: ['folk', 'acoustic', 'warm', 'organic', 'vocals', 'gentle', 'hopeful', 'cozy'],
  },
  {
    id: 'monsoon-radio', name: 'Monsoon Radio', kind: 'genre', palette: PALETTES.teal, energy: 0.6,
    tagline: 'Rhythm is a kind of weather',
    description: 'Organic house, world fusion, and percussion-first grooves from everywhere the rain is welcome.',
    curator: 'Curated by the ZenRadio Engine',
    tags: ['world', 'rhythmic', 'organic'],
    matchTags: ['rhythmic', 'organic', 'electronic', 'warm', 'beats', 'dance', 'deep'],
  },
  {
    id: 'sleepwalk', name: 'Sleepwalk', kind: 'activity', palette: PALETTES.noir, energy: 0.12,
    tagline: 'For the last hour of being awake',
    description: 'Near-silent loops, slow pianos, and tape hiss tuned to the frequency of falling asleep.',
    curator: 'Curated by the ZenRadio Engine',
    tags: ['sleep', 'calm', 'quiet'],
    matchTags: ['sleepy', 'calm', 'quiet', 'ambient', 'gentle', 'minimal', 'lofi', 'dreamy'],
  },
  {
    id: 'golden-hour', name: 'Golden Hour', kind: 'mood', palette: PALETTES.amber, energy: 0.5,
    tagline: 'Everything looks better at 6pm',
    description: 'Nostalgic warmth, sunset soul, and easy groove — the day at its most forgiving.',
    curator: 'Curated by the ZenRadio Engine',
    tags: ['sunset', 'nostalgic', 'warm'],
    matchTags: ['sunset', 'warm', 'nostalgic', 'sunny', 'soulful', 'chill', 'smooth', 'uplifting'],
  },
  {
    id: 'signal-garden-station', name: 'Signal Garden', kind: 'genre', palette: PALETTES.teal, energy: 0.56,
    tagline: 'Electronics, grown not built',
    description: 'Patient modular melodies and organic machines — electronic music with a gardener’s patience.',
    curator: 'Curated by the ZenRadio Engine',
    tags: ['electronic', 'organic', 'future'],
    matchTags: ['electronic', 'futuristic', 'organic', 'minimal', 'beats', 'experimental', 'dreamy'],
  },
]

/* ————— Moods ————— */

export const MOODS: MoodPreset[] = [
  {
    id: 'focus', label: 'Focus', hint: 'Deep work, zero friction', tags: ['focus', 'minimal', 'calm'], palette: PALETTES.slate,
    prompts: ['Something atmospheric for studying', 'Music that disappears while I work'],
  },
  {
    id: 'dream', label: 'Dream', hint: 'Soft edges, wide skies', tags: ['dreamy', 'ethereal', 'ambient'], palette: PALETTES.lavender,
    prompts: ['Sounds like floating', 'Make everything soft and far away'],
  },
  {
    id: 'energy', label: 'Energy', hint: 'Forward motion, delivered', tags: ['energetic', 'driving', 'electronic'], palette: PALETTES.coral,
    prompts: ['Give me energetic electronic music', 'I need to move'],
  },
  {
    id: 'melancholy', label: 'Melancholy', hint: 'Beautiful, on purpose', tags: ['melancholic', 'moody', 'piano'], palette: PALETTES.noir,
    prompts: ['Something sad but beautiful', 'Music for staring out of trains'],
  },
  {
    id: 'romance', label: 'Romance', hint: 'Two glasses, dim lights', tags: ['romantic', 'warm', 'smooth'], palette: PALETTES.rosewood,
    prompts: ['Something for a slow evening with someone', 'Warm and intimate, please'],
  },
  {
    id: 'wonder', label: 'Wonder', hint: 'The world, enlarged', tags: ['ethereal', 'cinematic', 'hopeful'], palette: PALETTES.glacial,
    prompts: ['Music that feels like seeing the ocean', 'Make me feel small in a good way'],
  },
  {
    id: 'reset', label: 'Reset', hint: 'Exhale, unclench, begin', tags: ['calm', 'gentle', 'peaceful'], palette: PALETTES.moss,
    prompts: ['Help me come down from today', 'Something quiet and forgiving'],
  },
  {
    id: 'journey', label: 'Journey', hint: 'A road, in audio', tags: ['driving', 'nocturnal', 'cinematic'], palette: PALETTES.violet,
    prompts: ['I want something that sounds like a late-night drive', 'Music for a long road at night'],
  },
]

/* ————— Access helpers ————— */

export const ALL_TRACKS = tracks
export const ALL_ALBUMS = albums
export const ALL_ARTISTS = artists

const trackIndex = new Map(tracks.map((t) => [t.id, t]))
const albumIndex = new Map(albums.map((a) => [a.id, a]))
const artistIndex = new Map(artists.map((a) => [a.id, a]))
const stationIndex = new Map(STATIONS.map((s) => [s.id, s]))

export const getTrack = (id: string) => trackIndex.get(id)
export const getAlbum = (id: string) => albumIndex.get(id)
export const getArtist = (id: string) => artistIndex.get(id)
export const getStation = (id: string) => stationIndex.get(id)

export const tracksOfAlbum = (albumId: string) =>
  (albumIndex.get(albumId)?.trackIds ?? []).map((id) => trackIndex.get(id)!).filter(Boolean)

export const albumsOfArtist = (artistId: string) =>
  (artistIndex.get(artistId)?.albumIds ?? []).map((id) => albumIndex.get(id)!).filter(Boolean)

export const tracksOfArtist = (artistId: string) => ALL_TRACKS.filter((t) => t.artistId === artistId)

export const FEATURED_ARTIST_IDS = ['kaito', 'velvet-arcade', 'aria-lumiere', 'low-tide-collective', 'oko-yara', 'glass-harbour']

export const pickN = <T,>(arr: T[], n: number, seed = Date.now()): T[] => {
  const rand = mulberry32(Math.floor(seed) >>> 0)
  const copy = [...arr]
  const out: T[] = []
  while (out.length < n && copy.length) out.push(copy.splice(Math.floor(rand() * copy.length), 1)[0])
  return out
}
