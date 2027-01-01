// Research helper: list Mixkit free-stock-video clips for one or more category slugs.
// Usage: node scripts/mixkit-list.mjs funny cat dog [--json out.json]
import { writeFileSync } from 'node:fs'

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
const args = process.argv.slice(2)
let outFile = null
const jsonIdx = args.indexOf('--json')
if (jsonIdx >= 0) {
  outFile = args[jsonIdx + 1]
  args.splice(jsonIdx, 2)
}
const slugs = args
const all = []

for (const slug of slugs) {
  const url = `https://mixkit.co/free-stock-video/${slug}/`
  let html
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' } })
    if (!res.ok) {
      console.log(`## ${slug}: HTTP ${res.status}`)
      continue
    }
    html = await res.text()
  } catch (e) {
    console.log(`## ${slug}: fetch failed ${e.message}`)
    continue
  }
  const scripts = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1])
  const items = []
  for (const s of scripts) {
    try {
      const data = JSON.parse(s)
      const nodes = Array.isArray(data) ? data : data['@graph'] ? data['@graph'] : [data]
      for (const n of nodes) {
        if (n['@type'] === 'VideoObject' && n['@id'] && n.name) {
          const idm = /-(\d+)\/#video$/.exec(n['@id'])
          items.push({
            slug,
            id: idm ? idm[1] : null,
            name: n.name,
            description: n.description || '',
            contentUrl: typeof n.contentUrl === 'string' ? n.contentUrl : '',
            duration: n.duration || null,
            page: n['@id'].replace(/#video$/, ''),
          })
        }
      }
    } catch {
      /* ignore malformed blocks */
    }
  }
  const seen = new Set()
  const unique = items.filter((it) => (seen.has(it.id) ? false : (seen.add(it.id), true)))
  console.log(`## ${slug}: ${unique.length} clips`)
  for (const it of unique) {
    console.log(`${it.id} | ${it.name} | ${it.description.slice(0, 110)}`)
    all.push(it)
  }
}
if (outFile) {
  writeFileSync(outFile, JSON.stringify(all, null, 2))
  console.log(`saved ${all.length} -> ${outFile}`)
}
