// Research helper: search Wikimedia Commons for candidate clips and print compact info.
// Usage: node scripts/commons.mjs "search terms" [limit]
const q = process.argv[2] || 'cat funny'
const limit = Number(process.argv[3] || 20)
const params = new URLSearchParams({
  action: 'query',
  format: 'json',
  generator: 'search',
  gsrsearch: `filetype:video ${q}`,
  gsrnamespace: '6',
  gsrlimit: String(limit),
  prop: 'videoinfo',
  viprop: 'url|size|mime|derivatives|extmetadata|canonicaltitle',
})
const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
  headers: { 'User-Agent': 'MemeChessDev/1.0 (local dev asset research)' },
})
const json = await res.json()
if (!json.query) {
  console.log('no results', JSON.stringify(json).slice(0, 400))
  process.exit(0)
}
const pages = Object.values(json.query.pages)
for (const p of pages) {
  const vi = (p.videoinfo || [])[0]
  if (!vi) continue
  const em = vi.extmetadata || {}
  const lic = em.LicenseShortName?.value
  const author = (em.Artist?.value || '').replace(/<[^>]+>/g, '').trim().slice(0, 40)
  const dur = vi.duration != null ? Number(vi.duration).toFixed(1) + 's' : '?'
  const size = (vi.size / 1048576).toFixed(1) + 'MB'
  console.log(`${p.title} | ${vi.width}x${vi.height} | ${dur} | ${size} | ${lic} | ${author}`)
  const derivs = (vi.derivatives || []).filter((d) => /webm|mp4|ogv/.test(d.type || ''))
  for (const d of derivs.slice(0, 6)) console.log(`    ${d.type} ${d.width}x${d.height} ${d.src}`)
  console.log(`    original: ${vi.url}`)
}
