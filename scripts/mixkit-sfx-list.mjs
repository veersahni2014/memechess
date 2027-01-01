// Research helper: list Mixkit free sound effects for category slugs.
// Usage: node scripts/mixkit-sfx-list.mjs fail laugh boing ...
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
for (const slug of process.argv.slice(2)) {
  const res = await fetch(`https://mixkit.co/free-sound-effects/${slug}/`, { headers: { 'User-Agent': UA } })
  if (!res.ok) {
    console.log(`## ${slug}: HTTP ${res.status}`)
    continue
  }
  const html = await res.text()
  const re = /data-audio-player-preview-url-value="https:\/\/assets\.mixkit\.co\/active_storage\/sfx\/(\d+)\/\d+-preview\.mp3"[\s\S]{0,900}?<h2 class="item-grid-card__title">\s*([^<]+?)\s*<\/h2>/g
  const seen = new Set()
  const items = []
  for (const m of html.matchAll(re)) {
    if (seen.has(m[1])) continue
    seen.add(m[1])
    items.push({ id: m[1], title: m[2] })
  }
  console.log(`## ${slug}: ${items.length}`)
  for (const it of items.slice(0, 16)) console.log(`${it.id} | ${it.title}`)
}
