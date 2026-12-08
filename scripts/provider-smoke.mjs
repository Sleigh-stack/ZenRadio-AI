/* Provider smoke test — exercises the real Radio Browser directory
   through Vite's SSR module runner (no extra deps, real network). */
import { createServer } from 'vite'

const server = await createServer({ server: { middlewareMode: true }, logLevel: 'error' })
const t0 = Date.now()
const line = (label, v) => console.log(label.padEnd(30), typeof v === 'string' ? v : JSON.stringify(v))

try {
  const rb = await server.ssrLoadModule('/src/services/providers/radioBrowser.ts')
  const { radioBrowser, countryTopTags } = rb

  const countries = await radioBrowser.countries()
  line('countries', countries.length)
  line('top countries', countries.slice(0, 6).map((c) => `${c.code}:${c.count}`))

  const tags = await radioBrowser.tags()
  line('tags', tags.length)
  line('top tags', tags.slice(0, 10).map((t) => `${t.name}:${t.count}`))

  const langs = await radioBrowser.languages()
  line('languages', langs.length)
  line('top langs', langs.slice(0, 6).map((l) => `${l.name}:${l.count}`))

  const de = await radioBrowser.search({ tags: ['techno'], countryCode: 'DE', limit: 5 })
  line('DE techno', de.stations.map((s) => `${s.name} [${s.country}] fav=${!!s.favicon}`))

  const jp = await radioBrowser.search({ text: 'tokyo', limit: 5 })
  line('name~tokyo', jp.stations.map((s) => `${s.name} (${s.countryCode})`))

  const hindi = await radioBrowser.search({ language: 'hindi', anyTags: ['news'], limit: 5 })
  line('hindi news', hindi.stations.map((s) => `${s.name} [${s.language}]`))

  const sports = await radioBrowser.search({ tags: ['sports'], countryCode: 'US', limit: 4 })
  line('US sports', sports.stations.map((s) => s.name))

  const top = await radioBrowser.top('votes', 8)
  line('top by votes', top.map((s) => `${s.name}(${s.votes})`))

  const sim = await radioBrowser.similar(top[0], 5)
  line('similar to #1', sim.map((s) => `${s.name} [${s.tags[0] ?? '-'}]`))

  const regions = await radioBrowser.regions('JP')
  line('JP regions', regions.slice(0, 6).map((r) => `${r.name}:${r.count}`))

  const ctags = await countryTopTags('IN', 120)
  line('IN top tags', ctags.slice(0, 8).map((t) => `${t.name}:${t.count}`))

  const geo = await radioBrowser.search({ geo: { lat: 52.52, lng: 13.405, distanceKm: 60 }, limit: 5 })
  line('geo berlin', geo.stations.map((s) => `${s.name} (${s.countryCode ?? '?'})`))

  console.log('\nOK — elapsed', ((Date.now() - t0) / 1000).toFixed(1) + 's')
} catch (err) {
  console.error('FAILED:', err)
  process.exitCode = 1
} finally {
  await server.close()
}
