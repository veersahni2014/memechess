// Research helper (dev only): download Mixkit candidates, extract 6 frames each, compose contact sheets.
// Requires: ffmpeg/ffprobe + @napi-rs/canvas installed in TOOLS_DIR (see env FFMPEG_DIR).
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'

const TOOLS = process.env.FFMPEG_DIR || 'C:/Users/kunal/AppData/Local/Temp/opencode/tools/ff/node_modules'
const FFMPEG = join(TOOLS, 'ffmpeg-static/ffmpeg.exe')
const FFPROBE = join(TOOLS, 'ffprobe-static/bin/win32/x64/ffprobe.exe')
const require = createRequire(TOOLS + '/')
const { createCanvas, loadImage, Image } = require('@napi-rs/canvas')

const ROOT = process.env.CLIPS_DIR || 'C:/Users/kunal/AppData/Local/Temp/opencode/clips'
const SRC = join(ROOT, 'src')
const FRAMES = join(ROOT, 'frames')
const SHEETS = join(ROOT, 'sheets')
for (const d of [SRC, FRAMES, SHEETS]) mkdirSync(d, { recursive: true })

const candidates = JSON.parse(readFileSync(join(ROOT, 'candidates.json'), 'utf8'))
const only = process.argv.slice(2)
const list = only.length ? candidates.filter((c) => only.includes(c.id)) : candidates
const FRAME_COUNT = 6
const W = 300
const H = 169
const LABEL_W = 250
const PER_SHEET = 6

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'

function probe(file) {
  const out = execFileSync(
    FFPROBE,
    ['-v', 'error', '-print_format', 'json', '-show_entries', 'format=duration:stream=codec_type,width,height', file],
    { encoding: 'utf8' },
  )
  const j = JSON.parse(out)
  return {
    duration: Number(j.format?.duration || 0),
    video: (j.streams || []).find((s) => s.codec_type === 'video'),
    audio: (j.streams || []).some((s) => s.codec_type === 'audio'),
  }
}

const info = []
for (const c of list) {
  const file = join(SRC, `${c.id}.mp4`)
  if (!existsSync(file) || !probe(file).video) {
    let ok = false
    for (const res of ['720', '1080', '360']) {
      const url = `https://assets.mixkit.co/videos/${c.id}/${c.id}-${res}.mp4`
      try {
        const r = await fetch(url, { headers: { 'User-Agent': UA } })
        if (!r.ok) continue
        const buf = Buffer.from(await r.arrayBuffer())
        writeFileSync(file, buf)
        ok = true
        break
      } catch {
        /* try next */
      }
    }
    if (!ok) {
      console.log(`FAILED download ${c.id}`)
      continue
    }
  }
  const p = probe(file)
  info.push({ ...c, ...p, width: p.video?.width, height: p.video?.height })
  console.log(`${c.id} | ${c.name} | ${p.duration.toFixed(1)}s | ${p.video?.width}x${p.video?.height} | audio=${p.audio}`)
}
writeFileSync(join(ROOT, 'probe.json'), JSON.stringify(info, null, 2))

// Extract frames
for (const c of info) {
  const dir = join(FRAMES, c.id)
  rmSync(dir, { recursive: true, force: true })
  mkdirSync(dir, { recursive: true })
  for (let i = 0; i < FRAME_COUNT; i++) {
    const t = (c.duration * (i + 0.5)) / FRAME_COUNT
    execFileSync(
      FFMPEG,
      ['-v', 'error', '-y', '-ss', t.toFixed(2), '-i', join(SRC, `${c.id}.mp4`), '-frames:v', '1', '-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`, '-q:v', '4', join(dir, `f${i}.jpg`)],
      { stdio: 'ignore' },
    )
  }
}

// Compose sheets
const font = '700 18px Arial'
let sheetIdx = 0
for (let s = 0; s < info.length; s += PER_SHEET) {
  const chunk = info.slice(s, s + PER_SHEET)
  const canvas = createCanvas(LABEL_W + W * FRAME_COUNT, H * chunk.length)
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#181210'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  for (let r = 0; r < chunk.length; r++) {
    const c = chunk[r]
    const y = r * H
    ctx.fillStyle = '#ffd23f'
    ctx.font = '800 22px Arial'
    ctx.fillText(c.id, 10, y + 30)
    ctx.fillStyle = '#fff8ea'
    ctx.font = '600 15px Arial'
    const words = c.name.split(' ')
    let line = ''
    let ly = y + 56
    for (const w of words) {
      const test = line ? line + ' ' + w : w
      if (ctx.measureText(test).width > LABEL_W - 20 && line) {
        ctx.fillText(line, 10, ly)
        ly += 19
        line = w
      } else line = test
    }
    if (line) ctx.fillText(line, 10, ly)
    ctx.fillStyle = '#bda98f'
    ctx.font = '600 13px Arial'
    ctx.fillText(`${c.duration.toFixed(1)}s  ${c.width}x${c.height}`, 10, ly + 26)
    for (let i = 0; i < FRAME_COUNT; i++) {
      const img = await loadImage(join(FRAMES, c.id, `f${i}.jpg`))
      ctx.drawImage(img, LABEL_W + i * W, y, W, H)
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.fillRect(LABEL_W + i * W + 4, y + 4, 42, 18)
      ctx.fillStyle = '#fff'
      ctx.font = '700 12px Arial'
      ctx.fillText(`${((c.duration * (i + 0.5)) / FRAME_COUNT).toFixed(1)}s`, LABEL_W + i * W + 8, y + 17)
    }
  }
  const out = join(SHEETS, `sheet-${String(++sheetIdx).padStart(2, '0')}.jpg`)
  writeFileSync(out, canvas.toBuffer('image/jpeg', 82))
  console.log('sheet', out, chunk.map((c) => c.id).join(','))
}
