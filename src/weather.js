// Tileable multi-channel weather field adapted from Three Body Atlas RT (MIT).
import * as T from 'three/webgpu'
import { rng } from './wharf.js'
export function weather(size = 96) {
  const rand = rng(135865)
  const n = size ** 3,
    data = new Uint8Array(n * 4),
    sum = new Float32Array(n)
  for (let level = 0; level < 5; level++) {
    const f = 4 << level,
      values = Float32Array.from({ length: f ** 3 }, rand)
    const indices = Array.from({ length: size }, (_, i) => {
      const x = (f * i) / size,
        a = Math.floor(x),
        t = x - a
      return [a, (a + 1) % f, t * t * (3 - 2 * t)]
    })
    const scale = [0.51, 0.275, 0.14, 0.078, 0.043][level]
    for (let z = 0, k = 0; z < size; z++) {
      const [a, b, w] = indices[z]
      for (let y = 0; y < size; y++) {
        const [c, d, v] = indices[y],
          p = f * (a * f + c),
          q = f * (a * f + d),
          r = f * (b * f + c),
          s = f * (b * f + d)
        for (let x = 0; x < size; x++, k++) {
          const [i, j, u] = indices[x]
          const bottom =
            (1 - v) * ((1 - u) * values[p + i] + u * values[p + j]) +
            v * ((1 - u) * values[q + i] + u * values[q + j])
          const top =
            (1 - v) * ((1 - u) * values[r + i] + u * values[r + j]) +
            v * ((1 - u) * values[s + i] + u * values[s + j])
          sum[k] += scale * (bottom * (1 - w) + top * w)
          if (level === 3) data[4 * k + 2] = Math.round(255 * (bottom * (1 - w) + top * w))
        }
      }
    }
  }
  for (let z = 0, k = 0; z < size; z++)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++, k++) {
        const above = (j) => sum[(((z + size - j) % size) * size + ((y + j) % size)) * size + x]
        data[4 * k] = Math.min(255, Math.round(sum[k] * 244))
        data[4 * k + 1] = Math.min(
          255,
          Math.round(244 * (0.51 * above(2) + 0.32 * above(5) + 0.17 * above(9))),
        )
        data[4 * k + 3] = 255
      }
  const map = new T.Data3DTexture(data, size, size, size)
  map.format = T.RGBAFormat
  map.wrapR = map.wrapS = map.wrapT = T.RepeatWrapping
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}
