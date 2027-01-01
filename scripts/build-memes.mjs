// Dev-time asset pipeline: cut meme clips (with their ORIGINAL audio) out of YouTube sources,
// normalise + encode them into public/memes, and emit manifest.json + CREDITS.md.
//
// Usage: node scripts/build-memes.mjs [--clean] [--manifest-only] [ids...]
//   --clean          wipe public/memes/<deck> folders + manifest/credits before building
//   --manifest-only  only regenerate manifest.json + CREDITS.md (no encoding)
//   ids...           build only these clip ids (manifest is still regenerated for all clips)
//
// Requires:
//   - ffmpeg / ffprobe in FFMPEG_DIR (default: %TEMP%/opencode/tools/ff/node_modules with ffmpeg-static/ffprobe-static)
//   - yt-dlp in YTDLP (default: %TEMP%/opencode/tools/yt/yt-dlp.exe) — only used if a source is not cached
//   - source videos cached in MEMES_DIR/src/<anything>__<youtubeId>/<name>.mp4 (default: %TEMP%/opencode/memes)
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { CLIPS, PACK_NOTE, deckOrder } from './memes.spec.mjs'

const TMP = process.env.OPENCODE_TMP || 'C:/Users/kunal/AppData/Local/Temp/opencode'
const TOOLS = process.env.FFMPEG_DIR || `${TMP}/tools/ff/node_modules`
const FFMPEG = join(TOOLS, 'ffmpeg-static/ffmpeg.exe')
const FFPROBE = join(TOOLS, 'ffprobe-static/bin/win32/x64/ffprobe.exe')
const YTDLP = process.env.YTDLP || `${TMP}/tools/yt/yt-dlp.exe`
const ROOT = process.env.MEMES_DIR || `${TMP}/memes`
const SRC = join(ROOT, 'src')
const OUT = resolve('public/memes')
const YT_URL = (id) => `https://www.youtube.com/watch?v=${id}`
const LICENSE = '© its creators — personal, local use only'
/** Clips longer than this are discarded: not built, not listed in the manifest. */
const MAX_CLIP_MS = 6500
const isTooLong = (c) => c.duration * 1000 > MAX_CLIP_MS

const args = process.argv.slice(2)
const clean = args.includes('--clean')
const manifestOnly = args.includes('--manifest-only')
const onlyIds = args.filter((a) => !a.startsWith('--'))
const clips = onlyIds.length ? CLIPS.filter((c) => onlyIds.includes(c.id)) : CLIPS

function run(bin, argv, label) {
  try {
    return execFileSync(bin, argv, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024 })
  } catch (e) {
    console.error(`FAILED ${label}\n${String(e.stderr || e.message).slice(-1800)}`)
    throw e
  }
}

function probe(file) {
  const j = JSON.parse(
    run(FFPROBE, ['-v', 'error', '-print_format', 'json', '-show_entries', 'format=duration,size:stream=codec_type,codec_name,width,height', file], file),
  )
  return {
    duration: Number(j.format?.duration || 0),
    size: Number(j.format?.size || 0),
    video: (j.streams || []).find((s) => s.codec_type === 'video'),
    audio: (j.streams || []).find((s) => s.codec_type === 'audio'),
  }
}

/** Find the cached source video for a YouTube id. */
function findSource(ytId) {
  if (!existsSync(SRC)) return null
  for (const d of readdirSync(SRC)) {
    if (!d.endsWith(`__${ytId}`)) continue
    const dir = join(SRC, d)
    if (!statSync(dir).isDirectory()) continue
    const mp4 = readdirSync(dir).find((f) => f.toLowerCase().endsWith('.mp4'))
    if (mp4) return join(dir, mp4)
  }
  return null
}

function downloadSource(c) {
  const dir = join(SRC, `${c.id}__${c.sourceId}`)
  mkdirSync(dir, { recursive: true })
  const out = join(dir, `${c.id}.mp4`)
  if (existsSync(out)) return out
  if (!existsSync(YTDLP)) throw new Error(`No cached source for ${c.sourceId} and yt-dlp not found at ${YTDLP}`)
  console.log(`downloading ${c.sourceId} (${c.channel})…`)
  run(
    YTDLP,
    [
      '--no-warnings', '--no-playlist', '--ffmpeg-location', join(TOOLS, 'ffmpeg-static'),
      '-f', 'bv*[height<=720]+ba/b[height<=720]/b', '-S', 'res:720,ext:mp4:m4a', '--merge-output-format', 'mp4',
      '--no-progress', '-o', `${dir}/${c.id}.%(ext)s`, YT_URL(c.sourceId),
    ],
    `download ${c.sourceId}`,
  )
  return out
}

// ---------------------------------------------------------------- build
if (clean) {
  for (const d of deckOrder) rmSync(join(OUT, d), { recursive: true, force: true })
  rmSync(join(OUT, 'manifest.json'), { force: true })
  rmSync(join(OUT, 'CREDITS.md'), { force: true })
  console.log('cleaned old clips from public/memes')
}

if (!manifestOnly) {
  for (const c of clips) {
    if (isTooLong(c)) {
      console.log(`discarded ${c.id} | ${c.duration.toFixed(1)}s is longer than the ${MAX_CLIP_MS / 1000}s cap`)
      rmSync(join(OUT, c.deck, `${c.id}.mp4`), { force: true })
      rmSync(join(OUT, c.deck, `${c.id}.webm`), { force: true })
      continue
    }
    const src = findSource(c.sourceId) || downloadSource(c)
    const dir = join(OUT, c.deck)
    mkdirSync(dir, { recursive: true })
    const mp4 = join(dir, `${c.id}.mp4`)
    const webm = join(dir, `${c.id}.webm`)
    const D = c.duration.toFixed(3)
    const fadeOutStart = Math.max(0, c.duration - 0.16).toFixed(3)
    // Picture: square centre-crop at 25 fps. Sound: the video's own audio track, loudness-normalised, short fades.
    const filter = [
      `[0:v]fps=25,scale=512:512:force_original_aspect_ratio=increase:flags=lanczos,crop=512:512,setsar=1,format=yuv420p[v]`,
      `[0:a]loudnorm=I=-15:TP=-1.5:LRA=11,aresample=44100,apad=whole_dur=${D},atrim=0:${D},afade=t=in:st=0:d=0.02,afade=t=out:st=${fadeOutStart}:d=0.15[aout]`,
    ].join(';')
    run(
      FFMPEG,
      [
        '-v', 'error', '-y', '-ss', String(c.start), '-t', D, '-i', src,
        '-filter_complex', filter, '-map', '[v]', '-map', '[aout]',
        '-c:v', 'libx264', '-preset', 'slow', '-crf', '23', '-profile:v', 'high', '-level', '4.0', '-pix_fmt', 'yuv420p', '-g', '50',
        '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2', '-t', D, '-movflags', '+faststart', mp4,
      ],
      `${c.id} mp4`,
    )
    // WebM derived from the finished MP4 so both files carry identical timing and audio.
    run(
      FFMPEG,
      [
        '-v', 'error', '-y', '-i', mp4, '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', '-deadline', 'good', '-cpu-used', '2', '-row-mt', '1',
        '-pix_fmt', 'yuv420p', '-c:a', 'libopus', '-b:a', '96k', '-ar', '48000', '-t', D, webm,
      ],
      `${c.id} webm`,
    )
    const p = probe(mp4)
    const pw = probe(webm)
    console.log(
      `built ${c.id} | src ${c.start.toFixed(1)}s +${c.duration.toFixed(1)}s | mp4 ${(p.size / 1024).toFixed(0)}KB ${p.duration.toFixed(2)}s a=${p.audio?.codec_name} | webm ${(pw.size / 1024).toFixed(0)}KB ${pw.duration.toFixed(2)}s a=${pw.audio?.codec_name}`,
    )
  }
}

// ---------------------------------------------------------------- manifest + credits
{
  const decks = Object.fromEntries(deckOrder.map((d) => [d, []]))
  const missing = []
  const discarded = []
  for (const c of CLIPS) {
    const mp4 = join(OUT, c.deck, `${c.id}.mp4`)
    const webm = join(OUT, c.deck, `${c.id}.webm`)
    if (!existsSync(mp4) || !existsSync(webm)) {
      missing.push(c.id)
      continue
    }
    const p = probe(mp4)
    if (p.duration * 1000 > MAX_CLIP_MS) {
      discarded.push(`${c.id} (${(p.duration * 1000).toFixed(0)} ms)`)
      continue
    }
    decks[c.deck].push({
      id: c.id,
      title: c.title,
      mp4: `memes/${c.deck}/${c.id}.mp4`,
      webm: `memes/${c.deck}/${c.id}.webm`,
      durationMs: Math.round(p.duration * 1000),
      volume: 0.85,
      caption: c.caption,
      license: LICENSE,
      author: c.channel,
      source: YT_URL(c.sourceId),
      notes: `YouTube ${c.sourceId} · cut ${c.start.toFixed(1)}s–${(c.start + c.duration).toFixed(1)}s · ${c.note}`,
    })
  }
  mkdirSync(OUT, { recursive: true })
  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    notes:
      `${PACK_NOTE} Each clip keeps its original sound (loudness-normalised), is centre-cropped to 1:1 at 512×512 / 25 fps, and is encoded as MP4 (H.264/AAC) + WebM (VP9/Opus). Clips longer than ${MAX_CLIP_MS / 1000} s are discarded. Square overrides are optional.`,
    decks,
    squareOverrides: {},
  }
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')

  const esc = (s) => String(s).replace(/\*/g, '\\*')
  const lines = [
    '# Meme clip pack — credits & sources',
    '',
    'Every clip in this folder is a real internet meme **with its original audio**, cut from a public YouTube upload.',
    'Copyright in the footage, sound and characters remains with the original creators; the uploads linked below are',
    'credited for each clip. This pack is bundled for **personal, local use only** — do not redistribute it commercially.',
    '',
    'Each file is a plain edit: the chosen moment is trimmed from the source, centre-cropped to 1:1 (512×512, 25 fps),',
    'its original audio is loudness-normalised to about -15 LUFS with short fades, and it is encoded as MP4 (H.264/AAC)',
    'and WebM (VP9/Opus) with identical picture and sound. The clip titles and captions are the meme names, not claims',
    'of authorship.',
    '',
  ]
  for (const d of deckOrder) {
    if (!decks[d].length) continue
    lines.push(`## ${d} (${decks[d].length})`, '')
    for (const c of decks[d]) {
      lines.push(
        `- **${c.id}** — ${esc(c.title)} · ${esc(c.notes)} · [${c.author}](${c.source}) · ${c.durationMs} ms · \`${c.mp4}\` / \`${c.webm}\``,
      )
    }
    lines.push('')
  }
  writeFileSync(join(OUT, 'CREDITS.md'), lines.join('\n'))
  const counts = deckOrder.map((d) => `${decks[d].length} ${d}`).join(', ')
  console.log(
    'manifest written:',
    counts,
    missing.length ? `MISSING: ${missing.join(', ')}` : 'all clips present' + (discarded.length ? `, discarded >${MAX_CLIP_MS / 1000}s: ${discarded.join(', ')}` : ''),
  )
}
