// Dev-time asset pipeline: download SFX previews, cut/crop/normalise clips and emit public/memes + manifest.
// Usage: node scripts/build-clips.mjs [pages] [sfx] [preview] [build] [manifest] [ids...]
// Requires ffmpeg/ffprobe + @napi-rs/canvas in FFMPEG_DIR (see scripts/clip-research.mjs) and source videos in CLIPS_DIR/src.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { createRequire } from 'node:module'
import { CLIPS, SFX, VIDEO_LICENSE, SFX_LICENSE } from './clips.spec.mjs'

const TOOLS = process.env.FFMPEG_DIR || 'C:/Users/kunal/AppData/Local/Temp/opencode/tools/ff/node_modules'
const FFMPEG = join(TOOLS, 'ffmpeg-static/ffmpeg.exe')
const FFPROBE = join(TOOLS, 'ffprobe-static/bin/win32/x64/ffprobe.exe')
const ROOT = process.env.CLIPS_DIR || 'C:/Users/kunal/AppData/Local/Temp/opencode/clips'
const SRC = join(ROOT, 'src')
const SFX_DIR = join(ROOT, 'sfx')
const BUILD = join(ROOT, 'build')
const PREVIEW = join(ROOT, 'preview')
const OUT = resolve('public/memes')
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'

const args = process.argv.slice(2)
const flags = args.filter((a) => ['pages', 'sfx', 'preview', 'build', 'manifest'].includes(a))
const onlyIds = args.filter((a) => !flags.includes(a))
const want = (f) => flags.includes(f) || flags.length === 0
const clips = onlyIds.length ? CLIPS.filter((c) => onlyIds.includes(c.id) || onlyIds.includes(c.sourceId)) : CLIPS

for (const d of [SFX_DIR, BUILD, PREVIEW, OUT]) mkdirSync(d, { recursive: true })

function run(bin, argv, label) {
  try {
    return execFileSync(bin, argv, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 })
  } catch (e) {
    console.error(`FAILED ${label}\n${String(e.stderr || e.message).slice(-1800)}`)
    throw e
  }
}
function probe(file) {
  const j = JSON.parse(run(FFPROBE, ['-v', 'error', '-print_format', 'json', '-show_entries', 'format=duration,size:stream=codec_type,codec_name,width,height,channels,sample_rate', file], file))
  return {
    duration: Number(j.format?.duration || 0),
    size: Number(j.format?.size || 0),
    video: (j.streams || []).find((s) => s.codec_type === 'video'),
    audio: (j.streams || []).find((s) => s.codec_type === 'audio'),
    streams: j.streams || [],
  }
}

// ---------------------------------------------------------------- pages
if (want('pages')) {
  const candFile = join(ROOT, 'mixkit-candidates.json')
  const cand = existsSync(candFile) ? JSON.parse(readFileSync(candFile, 'utf8')) : []
  const slugById = new Map(cand.map((c) => [c.id, c.slug]))
  const pagesFile = join(ROOT, 'pages.json')
  const pages = existsSync(pagesFile) ? JSON.parse(readFileSync(pagesFile, 'utf8')) : {}
  for (const c of clips) {
    if (pages[c.sourceId]) continue
    const slug = slugById.get(c.sourceId) || 'funny'
    try {
      const res = await fetch(`https://mixkit.co/free-stock-video/${slug}/`, { headers: { 'User-Agent': UA } })
      const html = await res.text()
      const m = new RegExp(`href="(/free-stock-video/[a-z0-9-]+-${c.sourceId}/)"`).exec(html)
      if (m) pages[c.sourceId] = `https://mixkit.co${m[1]}`
    } catch {
      /* ignore */
    }
    if (!pages[c.sourceId]) pages[c.sourceId] = `https://mixkit.co/free-stock-video/`
    console.log('page', c.sourceId, '->', pages[c.sourceId])
  }
  writeFileSync(pagesFile, JSON.stringify(pages, null, 2))
}

// ---------------------------------------------------------------- sfx
if (want('sfx')) {
  const ids = new Set(clips.flatMap((c) => (c.sfx || []).map((s) => s.id)))
  for (const id of ids) {
    const file = join(SFX_DIR, `${id}.mp3`)
    if (!existsSync(file)) {
      const res = await fetch(`https://assets.mixkit.co/active_storage/sfx/${id}/${id}-preview.mp3`, { headers: { 'User-Agent': UA } })
      if (!res.ok) {
        console.log('SFX download failed', id, res.status)
        continue
      }
      writeFileSync(file, Buffer.from(await res.arrayBuffer()))
    }
    const p = probe(file)
    console.log(`sfx ${id} | ${SFX[id] || '?'} | ${p.duration.toFixed(2)}s | ${(p.size / 1024).toFixed(0)}KB`)
  }
}

// ---------------------------------------------------------------- preview contact sheets
if (want('preview')) {
  const require = createRequire(TOOLS + '/')
  const { createCanvas, loadImage } = require('@napi-rs/canvas')
  const FR = 6
  const W = 256
  const LABEL_W = 240
  const PER_SHEET = 4
  const framesDir = join(PREVIEW, 'frames')
  mkdirSync(framesDir, { recursive: true })
  for (const c of clips) {
    for (let i = 0; i < FR; i++) {
      const t = c.start + (c.duration * (i + 0.5)) / FR
      run(FFMPEG, ['-v', 'error', '-y', '-ss', t.toFixed(3), '-i', join(SRC, `${c.sourceId}.mp4`), '-frames:v', '1', '-vf', `scale=512:512:force_original_aspect_ratio=increase:flags=lanczos,crop=512:512,scale=${W}:${W}`, '-q:v', '3', join(framesDir, `${c.id}-${i}.jpg`)], c.id)
    }
  }
  let n = 0
  for (let s = 0; s < clips.length; s += PER_SHEET) {
    const chunk = clips.slice(s, s + PER_SHEET)
    const canvas = createCanvas(LABEL_W + W * FR, W * chunk.length)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#181210'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    for (let r = 0; r < chunk.length; r++) {
      const c = chunk[r]
      const y = r * W
      ctx.fillStyle = '#ffd23f'
      ctx.font = '800 20px Arial'
      ctx.fillText(c.id, 10, y + 28)
      ctx.fillStyle = '#fff8ea'
      ctx.font = '600 14px Arial'
      const words = (c.title || '').split(' ')
      let line = ''
      let ly = y + 52
      for (const w of words) {
        const t = line ? line + ' ' + w : w
        if (ctx.measureText(t).width > LABEL_W - 20 && line) {
          ctx.fillText(line, 10, ly)
          ly += 17
          line = w
        } else line = t
      }
      if (line) ctx.fillText(line, 10, ly)
      ctx.fillStyle = '#bda98f'
      ctx.font = '600 12px Arial'
      ctx.fillText(`${c.start.toFixed(1)}s +${c.duration.toFixed(1)}s`, 10, ly + 24)
      ctx.fillText(`sfx: ${(c.sfx || []).map((x) => x.id).join(', ')}`, 10, ly + 42)
      for (let i = 0; i < FR; i++) {
        const img = await loadImage(join(framesDir, `${c.id}-${i}.jpg`))
        ctx.drawImage(img, LABEL_W + i * W, y, W, W)
        ctx.fillStyle = 'rgba(0,0,0,0.6)'
        ctx.fillRect(LABEL_W + i * W + 4, y + 4, 88, 18)
        ctx.fillStyle = '#fff'
        ctx.font = '700 12px Arial'
        ctx.fillText(`${(c.start + (c.duration * (i + 0.5)) / FR).toFixed(2)}s`, LABEL_W + i * W + 8, y + 17)
        ctx.fillStyle = 'rgba(0,0,0,0.35)'
        ctx.fillRect(LABEL_W + i * W, y + W - 18, 40, 18)
        ctx.fillStyle = '#fff'
        ctx.fillText(`f${i}`, LABEL_W + i * W + 6, y + W - 5)
      }
    }
    const out = join(PREVIEW, `final-${String(++n).padStart(2, '0')}.jpg`)
    writeFileSync(out, canvas.toBuffer('image/jpeg', 82))
    console.log('preview', out, chunk.map((c) => c.id).join(','))
  }
}

// ---------------------------------------------------------------- build
if (want('build')) {
  for (const c of clips) {
    const dir = join(OUT, c.deck)
    mkdirSync(dir, { recursive: true })
    const src = join(SRC, `${c.sourceId}.mp4`)
    const mp4 = join(dir, `${c.id}.mp4`)
    const webm = join(dir, `${c.id}.webm`)
    const sfx = c.sfx || []
    const inputs = ['-ss', String(c.start), '-t', String(c.duration), '-i', src]
    for (const s of sfx) inputs.push('-i', join(SFX_DIR, `${s.id}.mp3`))
    const parts = []
    parts.push(`[0:v]fps=25,scale=512:512:force_original_aspect_ratio=increase:flags=lanczos,crop=512:512,setsar=1,format=yuv420p[v]`)
    const labels = []
    sfx.forEach((s, i) => {
      const delay = Math.round((s.at || 0) * 1000)
      const len = s.len || Math.max(0.2, c.duration - (s.at || 0))
      parts.push(`[${i + 1}:a]atrim=0:${len.toFixed(3)},asetpts=PTS-STARTPTS,volume=${s.gain ?? 1},adelay=${delay}|${delay}[a${i}]`)
      labels.push(`[a${i}]`)
    })
    const fadeOutStart = Math.max(0, c.duration - 0.28).toFixed(3)
    if (labels.length === 0) {
      parts.push(`anullsrc=r=44100:cl=stereo,atrim=0:${c.duration}[aout]`)
    } else {
      parts.push(`${labels.join('')}amix=inputs=${labels.length}:normalize=0:dropout_transition=0,apad=whole_dur=${c.duration},atrim=0:${c.duration},loudnorm=I=-15:TP=-1.5:LRA=11,aresample=44100,afade=t=in:st=0:d=0.02,afade=t=out:st=${fadeOutStart}:d=0.26[aout]`)
    }
    const filter = parts.join(';')
    run(FFMPEG, [
      '-v', 'error', '-y', ...inputs, '-filter_complex', filter, '-map', '[v]', '-map', '[aout]',
      '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-profile:v', 'high', '-level', '4.0', '-pix_fmt', 'yuv420p', '-g', '50',
      '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', '-t', String(c.duration), '-movflags', '+faststart', mp4,
    ], `${c.id} mp4`)
    // WebM derived from the finished MP4 so both files carry identical timing and audio.
    run(FFMPEG, [
      '-v', 'error', '-y', '-i', mp4, '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', '-deadline', 'good', '-cpu-used', '2', '-row-mt', '1',
      '-pix_fmt', 'yuv420p', '-c:a', 'libopus', '-b:a', '96k', '-ar', '48000', '-t', String(c.duration), webm,
    ], `${c.id} webm`)
    const p = probe(mp4)
    const pw = probe(webm)
    console.log(`built ${c.id} | mp4 ${(p.size / 1024).toFixed(0)}KB ${p.duration.toFixed(2)}s a=${p.audio?.codec_name} | webm ${(pw.size / 1024).toFixed(0)}KB ${pw.duration.toFixed(2)}s a=${pw.audio?.codec_name}`)
  }
}

// ---------------------------------------------------------------- manifest
if (want('manifest')) {
  const pages = existsSync(join(ROOT, 'pages.json')) ? JSON.parse(readFileSync(join(ROOT, 'pages.json'), 'utf8')) : {}
  const deckOrder = ['capture', 'check', 'castle', 'enPassant', 'promotion', 'checkmate', 'result']
  const decks = Object.fromEntries(deckOrder.map((d) => [d, []]))
  const missing = []
  for (const c of CLIPS) {
    const mp4 = join(OUT, c.deck, `${c.id}.mp4`)
    const webm = join(OUT, c.deck, `${c.id}.webm`)
    if (!existsSync(mp4) || !existsSync(webm)) {
      missing.push(c.id)
      continue
    }
    const p = probe(mp4)
    decks[c.deck].push({
      id: c.id,
      title: c.title,
      mp4: `memes/${c.deck}/${c.id}.mp4`,
      webm: `memes/${c.deck}/${c.id}.webm`,
      durationMs: Math.round(p.duration * 1000),
      volume: 0.85,
      caption: c.caption,
      license: `${VIDEO_LICENSE} / ${SFX_LICENSE}`,
      author: 'Mixkit (mixkit.co)',
      source: pages[c.sourceId] || 'https://mixkit.co/free-stock-video/',
      notes: `Footage: Mixkit clip ${c.sourceId}. Silent stock clip paired with Mixkit sound effect${(c.sfx || []).length > 1 ? 's' : ''} ${(c.sfx || []).map((s) => `${s.id} (${SFX[s.id] || 'sfx'})`).join(' + ')}.`,
    })
  }
  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    notes:
      'Openly licensed / free-license clip pack. Footage and sound effects are from Mixkit (free licenses, commercial use allowed, attribution recorded here as a courtesy). Each clip is an original edit: centre-cropped to 1:1, trimmed to 2.4s (checkmate 3.4-3.6s), loudness-normalised, and muxed with a sound effect because the stock footage is silent. Square overrides are optional.',
    decks,
    squareOverrides: {},
  }
  mkdirSync(OUT, { recursive: true })
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')

  // Human-readable attribution file that ships next to the clips.
  const lines = [
    '# Clip pack credits',
    '',
    'All footage and sound effects in this folder come from [Mixkit](https://mixkit.co) and are used under:',
    '',
    '- **Mixkit Stock Video Free License** — https://mixkit.co/license/#videoFree',
    '- **Mixkit Sound Effects Free License** — https://mixkit.co/license/#sfxFree',
    '',
    'Both licenses allow free use in commercial and non-commercial projects, including modification, with no attribution',
    'required. Attribution is recorded here and in the in-game credits screen as a courtesy.',
    '',
    'Each file is an original edit: the stock footage was centre-cropped to 1:1 (512×512), trimmed to a short window,',
    'loudness-normalised and paired with a Mixkit sound effect, because the source clips are silent stock footage.',
    'MP4 (H.264/AAC) and WebM (VP9/Opus) contain the same picture and audio.',
    '',
  ]
  for (const d of deckOrder) {
    if (!decks[d].length) continue
    lines.push(`## ${d} (${decks[d].length})`, '')
    for (const c of decks[d]) {
      lines.push(`- **${c.id}** — ${c.title} · [source](${c.source}) · ${c.notes}`)
    }
    lines.push('')
  }
  writeFileSync(join(OUT, 'CREDITS.md'), lines.join('\n'))
  const counts = deckOrder.map((d) => `${decks[d].length} ${d}`).join(', ')
  console.log('manifest written:', counts, missing.length ? `MISSING: ${missing.join(', ')}` : 'all clips present')
}
