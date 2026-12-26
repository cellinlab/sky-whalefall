import * as T from 'three/webgpu'
import { rng } from './wharf.js'

// A bank of rising thermal plumes. Distance, optical depth along the sun
// and the sky aperture are stored separately so a lobe can shade another.
export const box = [-288, -96, -370],
  span = [594, 204, 522]
export function convection(level) {
  const rand = rng(12395)
  const nx = [114, 198, 286][level],
    ny = Math.round((nx * span[1]) / span[0]),
    nz = Math.round((nx * span[2]) / span[0])
  const dx = span[0] / nx,
    dy = span[1] / ny,
    dz = span[2] / nz
  const phi = new Float32Array(nx * ny * nz).fill(-41)
  const lobes = (x, y, z, rx, ry, rz, depth) => {
    const r = Math.min(rx, ry, rz),
      blend = Math.min(5, r * 0.45)
    const lo = [x, y, z].map((a, i) =>
      Math.max(0, Math.floor((a - box[i] - [rx, ry, rz][i] - 12) / [dx, dy, dz][i])),
    )
    const hi = [x, y, z].map((a, i) =>
      Math.min([nx, ny, nz][i], Math.ceil((a - box[i] + [rx, ry, rz][i] + 12) / [dx, dy, dz][i])),
    )
    for (let k = lo[2]; k < hi[2]; k++) {
      const h = (((k + 0.5) * dz + box[2] - z) / rz) ** 2
      for (let j = lo[1]; j < hi[1]; j++) {
        const d = h + (((j + 0.5) * dy + box[1] - y) / ry) ** 2
        let id = nx * (k * ny + j) + lo[0]
        for (let i = lo[0]; i < hi[0]; i++, id++) {
          const v = r * (1 - Math.sqrt(d + (((i + 0.5) * dx + box[0] - x) / rx) ** 2))
          const p = phi[id],
            b = Math.max(0, blend - Math.abs(p - v))
          phi[id] = Math.max(p, v) + (b * b) / (4 * blend)
        }
      }
    }
    if (depth === 0) return
    for (let i = 0; i < (depth === 2 ? 13 : 6); i++) {
      const a = (i + rand() * 0.43) * 2.399,
        b = rand() * 1.69 - 0.72
      const f = 0.19 + rand() * 0.27,
        reach = 1 - 0.31 * f,
        w = reach * Math.sqrt(1 - b * b)
      lobes(
        x + rx * w * Math.cos(a),
        y + ry * b * reach,
        z + rz * w * Math.sin(a),
        rx * f,
        ry * f * (0.72 + rand() * 0.52),
        rz * f,
        depth - 1,
      )
    }
  }
  for (let i = -4; i <= 4; i++)
    for (let j = -5; j < 3; j++) {
      const x = i * 66 + rand() * 24,
        z = j * 65 + rand() * 32
      lobes(x, -52 + rand() * 17, z, 36 + rand() * 31, 17 + rand() * 19, 34 + rand() * 25, 1)
    }
  for (const plume of [
    [-92, -36, 33, 31, 28, 28],
    [-126, -17, 9, 26, 54, 32],
    [-95, -16, 63, 28, 36, 18],
    [-59, -26, -30, 28, 38, 22],
    [-75, -19, -62, 32, 64, 32],
    [-19, -36, -68, 25, 45, 34],
    [48, -26, -61, 37, 39, 27],
    [104, -16, 30, 38, 61, 33],
    [126, -7, 66, 46, 72, 40],
    [80, -25, 118, 36, 37, 32],
    [-124, -12, -147, 46, 76, 56],
    [3, -6, -194, 46, 59, 62],
    [52, -22, -180, 38, 54, 41],
    [192, -7, -112, 59, 85, 62],
    [-14, -24, 85, 25, 31, 19],
    [-70, -8, 124, 37, 55, 29],
    [-88, -20, 37, 16, 23, 13],
    [-44, -22, 57, 25, 31, 19],
    [69, -15, 8, 21, 24, 15],
  ])
    lobes(...plume, 2)
  const data = new Uint8Array(phi.length * 4)
  // March from -Z towards the viewer. Four subtexel neighbours propagate
  // transmittance along the low, slanting light. B stores a vertical column.
  const row = nx * 4,
    plane = ny * row
  for (let k = 0; k < nz; k++)
    for (let j = ny - 1; j >= 0; j--)
      for (let i = 0; i < nx; i++) {
        const id = (k * ny + j) * nx + i,
          a = id * 4
        const pad = Math.min(i, nx - i - 1, j, ny - j - 1, k, nz - k - 1)
        const v = Math.min(phi[id], (pad - 4) * dx)
        const alpha = Math.min(1, Math.max(0, (v + 2.6) * 0.204))
        const q = a - plane + 1
        const direct =
          k && i + 1 < nx && j + 1 < ny
            ? (data[q] + data[q + 4]) * 0.395 + (data[q + row] + data[q + row + 4]) * 0.105
            : 0
        const sky = j + 1 < ny ? data[a + row + 2] : 0
        data[a] = Math.min(255, Math.max(0, 128 + 3.18 * v))
        data[a + 1] = Math.min(255, direct + dz * alpha * 5.8 + 0.5)
        data[a + 2] = Math.min(255, sky + dy * alpha * 3.21 + 0.5)
        data[a + 3] = 255
      }
  const map = new T.Data3DTexture(data, nx, ny, nz)
  map.format = T.RGBAFormat
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}
