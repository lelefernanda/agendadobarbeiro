import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import ffmpegPath from 'ffmpeg-static'

const ROOT = process.cwd()
const INPUT_DIR = path.join(ROOT, 'video-origem')
const OUTPUT_DIR = path.join(ROOT, 'public', 'frames')

const TARGET_FPS = 6
const TARGET_WIDTH = 1440
const XFADE_DURATION = 0.35

function probeDuration(filePath) {
  try {
    execFileSync(ffmpegPath, ['-i', filePath], { stdio: 'pipe' })
  } catch (err) {
    const stderr = err.stderr?.toString() ?? ''
    const match = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/)
    if (match) {
      return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3])
    }
  }
  throw new Error(`Não foi possível ler a duração de ${filePath}`)
}

function main() {
  const files = fs
    .readdirSync(INPUT_DIR)
    .filter((f) => /\.(mp4|mov|webm)$/i.test(f))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

  if (files.length === 0) {
    throw new Error(`Nenhum vídeo encontrado em ${INPUT_DIR}`)
  }

  const inputPaths = files.map((f) => path.join(INPUT_DIR, f))
  const durations = inputPaths.map(probeDuration)

  console.log('Vídeos encontrados:')
  files.forEach((f, i) => console.log(`  ${i + 1}. ${f} (${durations[i].toFixed(2)}s)`))

  fs.rmSync(OUTPUT_DIR, { recursive: true, force: true })
  fs.mkdirSync(OUTPUT_DIR, { recursive: true })

  // Build ffmpeg filter_complex: normalize fps/scale/timebase per input, then xfade smoothly
  const args = []
  inputPaths.forEach((p) => {
    args.push('-i', p)
  })

  const filterParts = []
  inputPaths.forEach((_, i) => {
    filterParts.push(
      `[${i}:v]fps=24,scale=${TARGET_WIDTH}:-2:flags=lanczos,format=yuv420p,settb=AVTB,setpts=PTS-STARTPTS[v${i}]`,
    )
  })

  let lastLabel = 'v0'
  let elapsed = durations[0]
  const chapterBoundaries = [0]

  for (let i = 1; i < inputPaths.length; i++) {
    const offset = Math.max(0, elapsed - XFADE_DURATION)
    const outLabel = i === inputPaths.length - 1 ? 'vmerged' : `vx${i}`
    filterParts.push(
      `[${lastLabel}][v${i}]xfade=transition=fade:duration=${XFADE_DURATION}:offset=${offset.toFixed(3)}[${outLabel}]`,
    )
    chapterBoundaries.push(offset)
    elapsed = offset + durations[i]
    lastLabel = outLabel
  }

  if (inputPaths.length === 1) {
    filterParts.push(`[v0]fps=${TARGET_FPS}[vout]`)
  } else {
    filterParts.push(`[${lastLabel}]fps=${TARGET_FPS}[vout]`)
  }

  const outPattern = path.join(OUTPUT_DIR, 'frame_%04d.webp')
  args.push(
    '-filter_complex',
    filterParts.join(';'),
    '-map',
    '[vout]',
    '-c:v',
    'libwebp',
    '-quality',
    '78',
    '-compression_level',
    '4',
    '-an',
    outPattern,
  )

  console.log('\nExtraindo quadros WebP com transições suaves...')
  execFileSync(ffmpegPath, args, { stdio: 'inherit' })

  const frames = fs
    .readdirSync(OUTPUT_DIR)
    .filter((f) => f.endsWith('.webp'))
    .sort()

  const totalBytes = frames.reduce(
    (sum, f) => sum + fs.statSync(path.join(OUTPUT_DIR, f)).size,
    0,
  )

  const chapters = chapterBoundaries.map((startSec, idx) => {
    const endSec = idx + 1 < chapterBoundaries.length ? chapterBoundaries[idx + 1] : elapsed
    return {
      index: idx,
      start: Number((startSec / elapsed).toFixed(4)),
      end: Number((endSec / elapsed).toFixed(4)),
    }
  })

  const manifest = {
    frameCount: frames.length,
    width: TARGET_WIDTH,
    height: Math.round((TARGET_WIDTH * 9) / 16),
    fps: TARGET_FPS,
    totalDuration: Number(elapsed.toFixed(2)),
    chapters,
  }

  fs.writeFileSync(path.join(OUTPUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2))

  console.log(
    `\nConcluído! ${frames.length} quadros WebP gerados (${(totalBytes / 1024 / 1024).toFixed(2)} MB no total).`,
  )
  console.log('Capítulos normalizados:', chapters)
}

main()
