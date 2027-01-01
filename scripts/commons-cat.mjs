// Research helper: list video files in a Wikimedia Commons category with license + duration info.
// Usage: node scripts/commons-cat.mjs "Category:Videos of cats" [limit]
const cat = process.argv[2]
const limit = Number(process.argv[3] || 50)
const params = new URLSearchParams({
  action: 'query',
  format: 'json',
  generator: 'categorymembers',
  gcmtitle: cat.startsWith('Category:') ? cat : `Category:${cat}`,
  gcmtype: 'file',
  gcmlimit: String(limit),
  prop: 'videoinfo',
  viprop: 'url|size|mime|derivatives|extmetadata',
})
const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, {
  headers: { 'User-Agent': 'MemeChessDev/1.0 (local dev asset research)' },
})
const json = await res.json()
if (!json.query) {
  console.log('no results', JSON.stringify(json).slice(0, 300))
  process.exit(0)
}
const pages = Object.values(json.query.pages).filter((p) => p.videoinfo && p.videoinfo[0] && p.videoinfo[0].mime && p.videoinfo[0].mime.startsWith('video/'))
console.log(`${cat}: ${pages.length} videos`)
for (const p of pages) {
  const vi = p.videoinfo[0]
  const em = vi.extmetadata || {}
  const lic = em.LicenseShortName?.value
  const author = (em.Artist?.value || '').replace(/<[^>]+>/g, '').trim().slice(0, 32)
  const dur = vi.duration != null ? Number(vi.duration).toFixed(1) + 's' : '?'
  const size = (vi.size / 1048576).toFixed(1) + 'MB'
  const d = (vi.derivatives || []).find((x) => x.width && x.width <= 480 && /webm|mp4/.test(x.type || ''))
  console.log(`${p.title.replace('File:', '')} | ${vi.width}x${vi.height} | ${dur} | ${size} | ${lic} | ${author}${d ? ' | ' + d.src : ''}`)
}
