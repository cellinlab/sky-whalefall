import * as T from 'three/webgpu'
import { V, mesh, rng, tau, texture, alloy } from './wharf.js'

// A recessed cornea, the limbus and the weathered skin around the eyelids.
// Angles are sampled on a sloping almond so the lid meets the wet surface.
export function orbit(node, center, side, skin) {
  const rand = rng(852)
  const socket = new T.Group()
  socket.position.copy(center)
  socket.rotation.y = side > 0 ? -0.068 : Math.PI - 0.068
  node.add(socket)
  const folds = (a, q) =>
    Math.sin(9 * a + 8 * q) * 0.004 + Math.sin(23 * a + 11 * q) * 0.002 + Math.sin(46 * a + 14 * q) * 0.0009
  const layers = [
    // lateral and vertical radii, elevation, relative albedo
    [0.39, 0.145, 0.162, 0.08],
    [0.41, 0.161, 0.181, 0.23],
    [0.46, 0.196, 0.208, 0.76],
    [0.515, 0.223, 0.196, 0.57],
    [0.59, 0.241, 0.135, 0.14],
    [0.67, 0.291, 0.178, 0.56],
    [0.786, 0.342, 0.145, 0.74],
    [0.91, 0.368, 0.091, 0.21],
    [1.04, 0.448, 0.121, 0.98],
    [1.27, 0.535, 0.094, 0.95],
    [1.53, 0.61, 0.049, 0.85],
    [1.75, 0.69, 0.021, 0.79],
    [1.96, 0.81, -0.045, 0.83],
    [2.13, 1.03, -0.18, 1],
  ]
  function shell(n, m, point, mat) {
    const g = new T.BufferGeometry(),
      p = [],
      c = [],
      uv = [],
      index = []
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const [x, y, z, u, v, h] = point((i * tau) / n, j / m)
        p.push(x, y, z)
        uv.push(u, v)
        c.push(h, h, h)
        const k = j * (n + 1) + i
        if (i && j) index.push(k - n - 2, k - 1, k - n - 1, k - 1, k, k - n - 1)
      }
    g.setIndex(index)
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3))
    g.computeVertexNormals()
    mesh(socket, g, mat)
  }
  const hide = skin.clone()
  hide.repeat.copy(skin.repeat)
  hide.needsUpdate = true
  shell(
    152,
    (layers.length - 1) * 3,
    (a, r) => {
      const t = r * (layers.length - 1),
        i = Math.min(layers.length - 2, Math.floor(t))
      const [w, h, z, lum] = layers[i].map((x, k) => T.MathUtils.lerp(x, layers[i + 1][k], t - i))
      const x = w * Math.cos(a),
        y = h * Math.sin(a) * (1 - 0.27 * Math.cos(a) ** 2) + x * 0.11 * side
      const crease = folds(a, r) * (1 + r * 5.7) + r * 0.009 * Math.sin(x * 27 + y * 19)
      // Blend into the exact UV chart and pigment of the rostrum.
      const u = 0.253 + (x * side) / 97,
        v = side > 0 ? 0.247 - y / 46.3 : 0.753 + y / 46.3
      const edge = T.MathUtils.smoothstep(r, 0.34, 0.87)
      const brightness = T.MathUtils.lerp(lum, 1.19, edge)
      return [
        x,
        y + crease,
        z + crease * 0.86 - 0.033 * (x * x + y * y),
        u,
        v + 0.0031 * Math.sin(u * 31 + v * tau) * Math.sin(v * tau),
        brightness,
      ]
    },
    alloy(0xf8d9b7, 0.02, 0.54, {
      map: hide,
      bumpMap: hide,
      bumpScale: 0.021,
      side: T.DoubleSide,
      vertexColors: true,
    }),
  )
  const iris = texture(512, 256, (x, y) => {
    const u = (x - 256) / 198,
      v = (y - 128) / 130,
      angle = Math.atan2(v, u)
    const radius = Math.hypot(u, v)
    const bands =
      Math.sin(angle * 69 + 0.38 * Math.cos(radius * 24)) * 0.39 +
      Math.cos(angle * 122 + radius * 8) * 0.41 +
      rand() * 0.42
    const pigment =
      Math.max(0, 0.65 + 0.42 * bands) *
      Math.max(0, 0.57 - 0.46 * v + 0.25 * u) *
      T.MathUtils.smoothstep(Math.hypot(u * 0.84, v * 0.95), 0.574, 0.72) *
      (1 - T.MathUtils.smoothstep(radius, 0.765, 1.03))
    // A dim sky band over the upward-facing part of the cornea.
    const glint =
      Math.exp(-(((v - 0.29 - 0.13 * u + 0.12 * u * u) / 0.094) ** 2)) * Math.exp(-(((u + 0.19) / 0.35) ** 2))
    const point = Math.exp(-(((v - 0.314) / 0.046) ** 2 + ((u + 0.286) / 0.051) ** 2))
    const b = glint * 94 + point * 126
    return [5 + 102 * pigment + b, 10 + 77 * pigment + b, 15 + 51 * pigment + b]
  })
  shell(
    144,
    25,
    (a, q) => {
      const x = Math.cos(a) * q * 0.406,
        y = Math.sin(a) * q * 0.151 * (1 - 0.27 * Math.cos(a) ** 2)
      return [x, y + x * 0.11 * side, 0.157 + 0.115 * (1 - q * q), 0.5 + x * 1.22, 0.5 + y * 2.45, 1]
    },
    alloy(0xffffff, 0.21, 0.08, {
      map: iris,
      emissiveMap: iris,
      emissive: 0xffe8d4,
      emissiveIntensity: 1.09,
      side: T.DoubleSide,
    }),
  )
}
