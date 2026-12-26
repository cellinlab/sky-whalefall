import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { duration } from '../src/film.js'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('../', import.meta.url)))
const info = {
  key: 'whale',
  music: '1.02+0.52*clip((9-t)/2.5,0,1)',
  cues: [
    [0, 0.02, 8.85, 10, 0.95, 1],
    [4.95, 9.18, 14, -10, 0.73, 0.93],
    [7.72, 19.15, 24.74, -8, 0.91, 1],
    [14.85, 9.02, 15.7, -6, 0.9, 1],
    [18.9, 19.06, 24.8, -12, 0.81, 1.4],
    [26.8, 12.4, 18, 7, 0.77, 0.8],
    [29.3, 9.11, 16.9, -9, 1.22, 0.9],
    [34.88, 19.04, 24.86, -9, 0.95, 0.5],
    [38.9, 9.11, 15.66, -5, 0.68, 1],
    [43.22, 19.12, 24.85, -11, 1.04, 0.75],
    [44.3, 0, 8.91, 7, 0.82, 1.15],
    [50.98, 24.95, 28.9, -5, 1.02, 0.3],
    [52.24, 13.2, 17.48, 9, 1.45, 0.4],
  ],
}
// Original music, location effects and (on Lunar Surgery) a dry intercom take.
// These local stems are optional. The playable mix ships with the film.
const tracks = [info.key, info.key + 'fx']
// Close perspective foley, in seconds. Pitch changes also scale the tail.
const detail = tracks.length
tracks.push('breath')
const near = [
  [3.97, 11.7, 16.86, 4, 0.67, 1.33, 'lowpass=f=930'],
  [11.43, 0, 5.29, 5, 0.89, 1.15, 'extrastereo=m=1.45'],
  [14.04, 11.55, 16.97, 10, 0.91, 0.8],
  [19.97, 5.97, 9.56, -5, 0.65, 0.81, 'pan=stereo|c0=c0|c1=0.72*c1'],
  [21.62, 0, 5.76, 8, 0.8, 1.5, 'extrastereo=m=1.5'],
  [25.94, 6.01, 9.56, -6, 0.83, 0.55, 'highpass=f=380'],
  [29.83, 11.51, 16.96, 9, 1.06, 1.2],
  [37.71, 0, 5.33, 7, 0.72, 1.3, 'lowpass=f=1200'],
  [43.09, 11.54, 16.99, 8, 0.76, 1.4],
  [51.61, 11.6, 16.93, 6, 1.41, 1.36],
]
const inputs = tracks.flatMap((key) => ['-i', 'out/stems/' + key + '.wav'])
const filters = [],
  layers = []
function layer(index, filter) {
  const name = 's' + layers.length
  filters.push('[' + index + ':a]' + filter + '[' + name + ']')
  layers.push('[' + name + ']')
}
layer(
  0,
  "volume='" + info.music + "':eval=frame,afade=t=in:d=0.1,afade=t=out:st=" + (duration - 0.65) + ':d=0.63',
)
function spot(index, [at, from, to, db, rate = 1, fade = 0.19, fx = '']) {
  const n = (to - from) / rate
  const envelope = 'afade=t=in:d=' + Math.min(0.05, fade / 2) + ',afade=t=out:st=' + (n - fade) + ':d=' + fade
  layer(
    index,
    'atrim=start=' +
      from +
      ':end=' +
      to +
      ',asetpts=PTS-STARTPTS,asetrate=' +
      Math.round(48000 * rate) +
      ',aresample=48000,' +
      (fx ? fx + ',' : '') +
      'volume=' +
      db +
      'dB,' +
      envelope +
      ',adelay=' +
      Math.round(at * 1000) +
      ':all=1',
  )
}
for (const cue of info.cues) spot(1, cue)
for (const cue of near) spot(detail, cue)
filters.push(
  layers.join('') +
    'amix=inputs=' +
    layers.length +
    ':normalize=0:duration=first,highpass=f=22,volume=-1.2dB,alimiter=limit=0.8:attack=4:release=130:level=false:latency=true,atrim=duration=' +
    duration +
    '[mix]',
)
const out = process.argv[2] || 'public/audio/score.m4a'
if (existsSync(out)) throw Error('Output exists. Choose a new filename.')
const p = spawnSync(
  'ffmpeg',
  [
    '-nostdin',
    '-n',
    '-v',
    'error',
    ...inputs,
    '-filter_complex',
    filters.join(';'),
    '-map',
    '[mix]',
    '-c:a',
    'aac',
    '-b:a',
    '288k',
    '-ar',
    '48000',
    '-movflags',
    '+faststart',
    out,
  ],
  { stdio: 'inherit' },
)
if (p.status !== 0) process.exit(1)
const probe = spawnSync(
  'ffprobe',
  ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=duration', '-of', 'csv=p=0', out],
  { encoding: 'utf8' },
)
if (probe.status !== 0 || !(Math.abs(Number(probe.stdout) - duration) < 1 / 240))
  throw Error('Mix length must match the picture')
