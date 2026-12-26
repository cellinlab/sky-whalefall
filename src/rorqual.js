import { orbit } from './orbit.js'
import * as T from 'three/webgpu'
import { V, tau, Batch, rng, mesh, texture, alloy } from './wharf.js'

const { sin, cos, abs, sqrt, PI } = Math
const smooth = T.MathUtils.smoothstep
const sections = [
  // x, horizontal radius, height, centre of the vertebral column
  [-50, 0.01, 0.015, 1.79],
  [-49.8, 1.46, 0.59, 1.81],
  [-48.7, 3.56, 1.36, 1.69],
  [-46, 4.91, 2.07, 1.36],
  [-40, 6.21, 3.75, 0.96],
  [-34, 7.08, 5.36, 0.64],
  [-29, 7.69, 6.59, 0.24],
  [-23, 7.98, 7.59, -0.04],
  [-14, 7.86, 7.95, -0.19],
  [-4, 6.95, 7.46, -0.07],
  [7, 5.48, 6.38, 0.3],
  [16, 3.5, 5.01, 0.59],
  [27, 1.95, 3.55, 0.78],
  [37, 0.92, 2.05, 0.32],
  [42, 0.88, 1.22, 0.08],
  [45, 1.49, 0.76, 0],
  [47, 0.08, 0.03, 0],
]
function jaw(u) {
  return 0.246 - 0.026 * sin(PI * Math.min(1, u / 0.256)) + 0.027 * smooth(u, 0.175, 0.247)
}
function profile(x) {
  let k = 0
  while (k < sections.length - 2 && x > sections[k + 1][0]) k++
  const a = sections[Math.max(0, k - 1)],
    b = sections[k],
    c = sections[k + 1],
    d = sections[Math.min(k + 2, sections.length - 1)]
  const u = (x - b[0]) / (c[0] - b[0]),
    v = 1 - u
  return [1, 2, 3].map(
    (i) =>
      b[i] * v * v * (1 + 2 * u) +
      c[i] * u * u * (1 + 2 * v) +
      (c[0] - b[0]) * u * v * ((v * (c[i] - a[i])) / (c[0] - a[0]) - (u * (d[i] - b[i])) / (d[0] - b[0])),
  )
}
export function surface(u, v) {
  const x = 97 * u - 50,
    a = tau * v,
    [w, h, b] = profile(x)
  const lateral = Math.min(v, 1 - v)
  const inside = smooth(lateral, 0.253, 0.301) * (1 - smooth(u, 0.415, 0.612))
  const lower = smooth(lateral, 0.232, 0.304)
  const lip = jaw(u)
  const delta = lateral - lip
  const line = Math.exp(-((delta / 0.0058) ** 2)) * (1 - smooth(u, 0.229, 0.26))
  const mandible = Math.exp(-(((delta - 0.011) / 0.015) ** 2)) * (1 - smooth(u, 0.19, 0.27))
  const groove = (0.5 + 0.5 * cos(a * 60 + sin(u * 12) * 0.14)) ** 1.7
  const fluting = 1 - inside * groove * 0.016
  const wrinkle =
    sin(17 * a + u * 24) * sin(43 * u - 3 * a) * 0.004 + sin(31 * a + u * 55) * sin(27 * u - 7 * a) * 0.0035
  const chisel = 1 - 0.033 * line + wrinkle + 0.028 * mandible
  const skull = (1 - smooth(u, 0.14, 0.26)) * (1 - lower)
  const keel = smooth(u, 0.44, 0.85) * cos(a) ** 12
  const y =
    b +
    cos(a) * h * fluting * chisel * (1 - 0.19 * skull + 0.12 * keel) +
    (0.22 * Math.exp(-((lateral / 0.026) ** 2)) - 0.12 * Math.exp(-(((lateral - 0.053) / 0.02) ** 2))) * skull
  const z = sin(a) * w * fluting * chisel * (1 - 0.064 * skull + 0.035 * lower)
  return [x, y, z, line, inside * (1 - 0.65 * groove) + mandible * 0.41]
}
// One pair of quadrature targets transports a travelling wave down the spine.
function bend(x, y, z, phase) {
  const u = smooth(x, -13, 51)
  const f = phase - 3.37 * u
  const twist = 0.22 * u * cos(f + 0.36)
  return [
    y * u * 0.29 * cos(f + 0.56),
    u * (3.8 + 6.8 * u) * sin(f) + y * 0.018 * (1 - u) * sin(phase) - z * twist,
    u * 1.8 * cos(f) + z * 0.014 * (1 - u) * sin(phase) + y * twist,
  ]
}
function strip(n, m, sample, kind = 'body') {
  const g = new T.BufferGeometry(),
    pos = [],
    uv = [],
    ix = [],
    rgb = [],
    morph = [[], []]
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        v = j / m
      const [x, y, z, line = 0, pleats = 0] = sample(u, v)
      pos.push(x, y, z)
      const lum = (1 - 0.985 * line) ** 1.92
      const flank = smooth(Math.min(v, 1 - v), 0.177, 0.27)
      const salt = pleats * (0.8 + 0.2 * sin(79 * u + v * 22) * sin(105 * v + u * 14))
      rgb.push(
        (1.11 + flank * 0.12 + salt * 11.5) * lum,
        (0.72 + flank * 0.16 + salt * 6.1) * lum,
        (0.57 + flank * 0.09 + salt * 3.3) * lum,
      )
      const uvX = kind === 'body' ? u : (x + 50) / 97
      const uvY =
        kind === 'body'
          ? v + 0.0031 * sin(u * 31 + v * tau) * sin(v * tau)
          : 0.34 + Math.abs(z) * 0.016 + 0.018 * sin(tau * v)
      uv.push(uvX, uvY)
      for (let a = 0; a < 2; a++) {
        const p = PI * a * 0.5
        const wave = bend(x, y, z, p)
        if (kind === 'fin') {
          const stroke = sin(p + 1.33 - 1.17 * u + 0.25 * Math.sign(z))
          wave[1] += stroke * u * (3.7 + 2.9 * u)
          wave[2] += stroke * u * 2.2 * Math.sign(z)
          wave[0] += 0.94 * u * cos(p - u)
        }
        if (kind === 'fluke') wave[1] += u * u * 2.2 * sin(p - 3.96)
        morph[a].push(...wave)
      }
      if (i && j) {
        const k = j * (n + 1) + i,
          h = k - n - 1
        ix.push(h - 1, k - 1, h, k - 1, k, h)
      }
    }
  const attr = (values, n = 3) => new T.Float32BufferAttribute(values, n)
  g.setAttribute('position', attr(pos))
  g.setAttribute('color', attr(rgb))
  g.setAttribute('uv', attr(uv, 2))
  // Sort triangles by the time the phosphorescent swarm frees itself.
  // The draw interval then changes without rebuilding topology or changing UVs.
  const noise = rng(247)
  const faces = []
  for (let k = 0; k < ix.length; k += 3) {
    const a = ix[k]
    const start = 0.02 + 0.77 * uv[a * 2] + 0.045 * sin(uv[a * 2 + 1] * 63 + uv[a * 2] * 22) + noise() * 0.12
    faces.push([start, ix[k], ix[k + 1], ix[k + 2]])
  }
  faces.sort((a, b) => b[0] - a[0])
  g.release = new Float32Array(faces.length)
  faces.forEach(([start, a, b, c], i) => {
    g.release[i] = start
    ix[i * 3] = a
    ix[i * 3 + 1] = b
    ix[i * 3 + 2] = c
  })
  g.setIndex(ix)
  g.morphTargetsRelative = true
  g.morphAttributes.position = morph.map((a) => attr(a))
  g.computeVertexNormals()
  const normals = g.getAttribute('normal')
  // Preserve the dorsal tangent through the UV seam.
  if (kind === 'body')
    for (let i = 0; i <= n; i++) {
      const k = i + m * (n + 1),
        p = V().fromBufferAttribute(normals, i).add(V().fromBufferAttribute(normals, k)).normalize()
      normals.setXYZ(i, p.x, p.y, p.z)
      normals.setXYZ(k, p.x, p.y, p.z)
    }
  // Deform the normal field with the pectorals and the fluke planes.
  g.morphAttributes.normal = morph.map((target) => {
    const h = new T.BufferGeometry()
    h.setIndex(g.index)
    h.setAttribute('position', attr(pos.map((v, i) => v + target[i])))
    h.computeVertexNormals()
    const a = h.attributes.normal.array
    for (let i = 0; i < a.length; i++) a[i] -= normals.array[i]
    return attr(a)
  })
  return g
}
function markings(size) {
  const rand = rng(7478)
  const a = new Float32Array((size * size) / 2)
  const dot = (x, y, r, p) => {
    for (let j = Math.floor(y - r); j <= y + r; j++)
      for (let i = Math.floor(x - r); i <= x + r; i++) {
        const d = ((x - i) ** 2 + (y - j) ** 2) / r ** 2
        if (d < 1 && j >= 0 && j < size / 2 && i >= 0 && i < size) a[j * size + i] += p * (1 - d) ** 2
      }
  }
  for (let i = 0; i < 7950; i++) {
    const u = 0.015 + rand() * 0.965,
      band = Math.floor(rand() * 5)
    const v =
      0.128 +
      0.023 * band +
      0.029 * sin(18 * u + band * 1.4) +
      0.015 * sin(41 * u + 5 * band) +
      (rand() - 0.5) * (0.004 + 0.12 * rand() ** 2)
    const x = u * size,
      y = (rand() > 0.5 ? v : 1 - v) * size * 0.5
    const r = (0.00053 + 0.00125 * rand() ** 7) * size
    const distance = Math.hypot((u - 0.253) * 1.5, v - 0.247)
    if (rand() > smooth(distance, 0.051, 0.137)) continue
    dot(x, y, r, 0.41 + 0.55 * rand())
    dot(x, y, r * 2.6, 0.039)
  }
  return texture(
    size,
    size / 2,
    (x, y) => {
      const s = Math.min(1, a[y * size + x])
      return [70 * s * s, 207 * s, 255 * s]
    },
    false,
  )
}
export function pod(scene, level, skin) {
  const luminous = markings(level ? 2048 : 1024)
  const rand = rng(1850)
  const base = alloy(0xe4eced, 0.018, 0.55, {
    map: skin,
    bumpMap: skin,
    bumpScale: 0.073,
    emissive: 0x69efff,
    emissiveMap: luminous,
    side: T.DoubleSide,
    vertexColors: true,
  })
  const geo = (detail) => {
    const n = detail ? 264 : 88,
      m = detail ? 356 : 66
    const gs = [strip(n, m, surface)]
    for (const s of [-1, 1]) {
      gs.push(
        strip(
          detail ? 48 : 18,
          detail ? 24 : 8,
          (u, v) => {
            const a = tau * v * s,
              r = (1 - u) ** 0.57 * (0.82 + 0.48 * sin(PI * u))
            return [
              -18.9 + 10.3 * u + 4.6 * u * u + 3.1 * r * cos(a) + 0.07 * sin(47 * u) * r,
              -1.96 - 8.66 * u + 1.6 * u ** 3 + r * (sin(a) * 0.88 + cos(a) * 0.74),
              s * (6.16 + u * (17.7 - 5.9 * u)),
              0,
              0.54 * (0.5 - 0.5 * sin(a)),
            ]
          },
          'fin',
        ),
      )
      gs.push(
        strip(
          detail ? 40 : 16,
          detail ? 24 : 8,
          (u, v) => {
            const a = tau * v * s,
              r = (1 - u) ** 0.54 * (0.82 + sin(u * PI) * 0.35)
            return [
              43.2 + 9.45 * u ** 1.7 + cos(a) * 6.5 * r - 1.34 * Math.exp(-u * 27),
              sin(a) * 1.01 * r + 2.2 * u ** 3 - cos(a) * 0.72 * r,
              s * u * 17.3,
            ]
          },
          'fluke',
        ),
      )
    }
    gs.push(
      strip(
        22,
        10,
        (u, v) => [
          22 + 5.97 * u + cos(tau * v) * 4.38 * (1 - u) ** 1.59,
          4.52 + u * 2.59,
          sin(tau * v) * 0.8 * (1 - u),
        ],
        'dorsal',
      ),
    )
    return gs
  }
  const far = geo(false)
  function animal(hero = false) {
    const node = new T.Group()
    scene.add(node)
    const mat = base.clone()
    const parts = (hero ? geo(level > 0) : far).map((g) => mesh(node, g, mat))
    const details = new T.Group()
    node.add(details)
    if (hero) {
      const b = new Batch()

      for (const s of [-1, 1]) {
        const [x, y, z] = surface(0.253, s > 0 ? 0.247 : 0.753)
        orbit(details, V(x, y, z), s, skin)
      }
      const tree = new T.CylinderGeometry(0.032, 0.51, 1, 7, 6)
      const twig = tree.attributes.position
      for (let j = 0; j < twig.count; j++) {
        const y = twig.getY(j)
        const scale = (0.38 + rand() * 0.92) * (1 - 0.72 * Math.exp(-(((y + 0.5) / 0.1) ** 2)))
        twig.setXYZ(j, twig.getX(j) * scale + 0.17 * (1 + y), y + rand() * 0.16, twig.getZ(j) * scale)
      }
      tree.computeVertexNormals()
      const pine = alloy(0x142e33),
        mist = alloy(0x266466)
      for (let i = 0; i < (level ? 1030 : 320); i++) {
        const u = 0.224 + rand() * 0.3,
          v = (rand() - 0.5) * 0.158
        const [x, y, z] = surface(u, v < 0 ? 1 + v : v)
        const h =
          (0.14 + 0.93 * rand() ** 3) *
          (0.36 + 0.75 * sin(21 * u) ** 2) *
          sin(((u - 0.224) * PI) / 0.3) ** 0.47
        const foliage = rand() > 0.67 ? mist : pine
        b.add(foliage, V(x, y + h * 0.29, z), 0.57 * h, h, 0.55 * h, 0, tree)
        b.add(foliage, V(x, y + h * 0.53, z), 0.38 * h, h * 0.65, 0.43 * h, 0, tree)
      }
      b.finish(details)
    }
    return {
      node,
      mat,
      swim(phase, loss = 0, glow = 3) {
        mat.emissiveIntensity = glow
        if (hero)
          for (const o of parts) {
            const g = o.geometry
            let a = 0,
              b = g.release.length
            while (a < b) {
              const m = (a + b) >> 1
              if (g.release[m] > loss) a = m + 1
              else b = m
            }
            o.visible = a > 0
            g.setDrawRange(0, a * 3)
          }
        details.visible = loss === 0 || loss < 0.192
        details.scale.set(1, 1 + 0.018 * sin(phase), 1 + 0.014 * sin(phase))
        for (const o of parts) {
          o.morphTargetInfluences[0] = sin(phase)
          o.morphTargetInfluences[1] = cos(phase)
        }
      },
    }
  }
  return { elder: animal(true), others: Array.from({ length: level ? 10 : 6 }, () => animal()) }
}
