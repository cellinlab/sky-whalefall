import * as T from 'three/webgpu'
import { V, tau, Batch, mesh, rng, alloy, light, ball, pin, cube, halo } from './wharf.js'

const { sin, cos } = Math
export function city(scene, maps, level) {
  const town = new T.Group(),
    pier = new T.Group()
  scene.add(town)
  town.add(pier)
  const windows = new Batch(),
    details = new Batch(),
    r = rng(271),
    steel = alloy(0x162535, 0.66, 0.33)
  const face = ['balcony', 'tower', 'diagrid', 'lobby'].map((key, i) => {
    const map = maps[key]
    map.repeat.set(i === 3 ? 1 : 2, i === 3 ? 1 : 9)
    return alloy(0x839cb4, 0.39, 0.25, {
      map,
      emissiveMap: map,
      emissive: i === 2 ? 0x78c6ff : 0xffd8ab,
      emissiveIntensity: i === 3 ? 2.4 : 1.24,
    })
  })
  const copper = light(0xff9c52, 4),
    blue = light(0x6de7ff, 2),
    ruby = light(0xff321a, 5),
    white = light(0xffdaaf, 6)
  for (let j = 0; j < 19; j++)
    for (let i = -12; i <= 12; i++) {
      const z = 52 - j * 22,
        x = i * 20
      if ((Math.abs(x) < 17 && z > -124) || (Math.abs(x) < 94 && z < -45 && z > -126)) continue
      const nearby = Math.abs(x) < 44 && z > -66
      const h = (nearby ? 36 : 8) + (nearby ? 69 : 68) * r() ** 1.56,
        w = 10 + r() * 6,
        d = 9 + r() * 7
      const kind = Math.floor(r() * 3),
        round = kind === 2 && r() > 0.5
      const geo = round ? pin : cube
      windows.add(face[kind], V(x, h / 2, z), w, h, d, 0, geo)
      windows.add(steel, V(x, h, z), w + 0.13, 0.49, d + 0.13, 0, geo)
      windows.add(steel, V(x, h + 1.15, z), w * 0.62, 2, d * 0.69)
      windows.add(steel, V(x, h + 3.35, z), 0.19, 6, 0.19)
      windows.add(ruby, V(x, h + 6.4, z), 0.275, 0.32, 0.275)
      const neon = r() > 0.48 ? blue : copper
      if (!round) {
        for (const a of [-1, 1]) {
          windows.add(steel, V(x + (a * w) / 2, h / 2, z), 0.28, h, d + 0.2)
          windows.add(neon, V(x + a * (w / 2 + 0.2), h * 0.83, z + d * 0.47), 0.086, h * 0.32, 0.09)
        }
        windows.add(neon, V(x, h - 0.7, z + d * 0.5), w, 0.105, 0.15)
      }
      if (!nearby) continue
      for (let k = 1; k * 5 < h; k++) windows.add(steel, V(x, k * 5, z), w + 0.21, 0.24, d + 0.21, 0, geo)
      windows.add(face[3], V(x, 2.3, z), w + 1, 4.6, d + 1)
      windows.add(steel, V(x, 4.6, z), w + 2, 0.25, d + 2)
    }
  windows.finish(town)
  // Quay rails and the mooring lights along a narrow reflective inlet.
  for (const s of [-1, 1]) {
    details.add(steel, V(10 * s, -0.17, -8), 8, 0.48, 80)
    details.add(steel, V(6 * s, 1.04, -8), 0.077, 0.083, 80)
    details.add(blue, V(6 * s, 0.098, -8), 0.051, 0.047, 80)
    for (let z = -48; z <= 26; z += 2) details.add(steel, V(s * 6, 0.54, z), 0.061, 1, 0.061)
    for (let z = -42; z < 18; z += 12) {
      details.add(steel, V(s * 6.3, 3, z), 0.15, 6, 0.15)
      details.beam(steel, V(s * 6.3, 5.4, z), V(s * 4, 6.1, z), 0.12)
      const lamp = V(s * 4, 6, z)
      details.add(white, lamp, 1.31, 0.12, 0.31)
      halo(pier, 0xff9142, 2, 5, lamp)
    }
  }
  for (let k = 0; k < 2; k++) {
    const z = -32 - 26 * k,
      y = 10 + k * 9
    details.add(steel, V(0, y, z), 36, 0.71, 3.3)
    details.add(face[3], V(0, y + 1.49, z), 36, 2.54, 2.71)
    details.add(steel, V(0, y + 2.85, z), 36, 0.22, 3.23)
    details.add(copper, V(0, y - 0.32, z + 1.65), 36, 0.085, 0.12)
    for (let i = -14; i <= 14; i++) details.beam(steel, V(i, y, z + 1.41), V(i + 1, y + 2.8, z + 1.41), 0.08)
  }
  details.finish(pier)
  const ground = mesh(town, new T.PlaneGeometry(720, 760), alloy(0x17324c, 0.55, 0.18), V(0, -0.16, 0))
  ground.rotation.x = -Math.PI / 2
  maps.street.repeat.set(5, 15)
  const floor = mesh(
    pier,
    new T.PlaneGeometry(12, 64),
    alloy(0x435265, 0.66, 0.177, { map: maps.street, bumpMap: maps.street, bumpScale: 0.016 }),
    V(0, 0, -8),
  )
  floor.rotation.x = -Math.PI / 2
  const waterGeo = new T.PlaneGeometry(5, 5, level ? 180 : 90, level ? 180 : 90)
  waterGeo.rotateX(-Math.PI / 2)
  const puddle = mesh(pier, waterGeo, alloy(0x345271, 0.78, 0.11), V(0, 0.017, 3.5))
  // Translucent umbrella, ten steel gores and droplets trapped against the hem.
  const umbrella = new T.Group()
  pier.add(umbrella)
  const canopy = mesh(
    umbrella,
    new T.SphereGeometry(0.98, 80, 20, 0, tau, 0, 1.21),
    alloy(0x8ad8ff, 0.34, 0.11, { transparent: true, opacity: 0.18, side: T.DoubleSide, depthWrite: false }),
  )
  canopy.scale.y = 0.77
  const b = new Batch(),
    trim = alloy(0x314250, 0.74, 0.22)
  const glass = alloy(0x8ab9cd, 0.77, 0.08, { emissive: 0x0e3443 })
  b.add(trim, V(0, 0.09, 0), 0.023, 1.45, 0.023, 0, pin)
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10
    const arc = (q) => V(0.98 * sin(q) * cos(a), 0.755 * cos(q), 0.98 * sin(q) * sin(a))
    for (let j = 0; j < 10; j++) b.beam(trim, arc(j * 0.121), arc((j + 1) * 0.121), 0.0065)
    b.beam(trim, V(0, 0.23, 0), arc(0.62), 0.004)
  }
  for (let i = 0; i < 1680; i++) {
    const q = i < 365 ? 1.21 : 0.25 + r() * 0.96,
      a = r() * tau
    const p = V(0.98 * sin(q) * cos(a), 0.755 * cos(q), 0.98 * sin(q) * sin(a))
    const d = 0.002 + 0.012 * r() ** 4
    b.add(glass, p, d, i < 365 ? d * 1.9 : d, d, 0, ball)
  }
  b.finish(umbrella)
  mesh(umbrella, new T.TorusGeometry(0.916, 0.004, 6, 128), trim, V(0, 0.266, 0)).rotation.x = Math.PI / 2
  // Narrow concentric impact ripples on the flooded pavement.
  const impacts = new T.InstancedMesh(
    new T.RingGeometry(0.968, 1, 24),
    light(0x6991aa, 0.34, {
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
    level ? 265 : 120,
  )
  pier.add(impacts)
  impacts.frustumCulled = false
  const transform = new T.Object3D()
  transform.rotation.x = -Math.PI * 0.5
  const lamp = new T.PointLight(0xff9148, 8, 8)
  lamp.position.set(-1.45, 2.92, 4)
  const pool = new T.PointLight(0x4ce8ff, 1, 3)
  pier.add(lamp, pool)
  return {
    town,
    update(t, camera) {
      pier.visible = t < 12.4 || t >= 51
      if (!pier.visible) return
      umbrella.visible = t < 8 || t >= 51
      umbrella.position.copy(camera.position).add(V(-0.42, 0.025, 0.006))
      umbrella.rotation.z = 0.052 * sin(t) - 0.075
      lamp.intensity = t < 51 ? 8 : 1.4
      pool.position.set(0.8 - (t - 51) * 0.342, 0.31, 3.45)
      pool.intensity = t > 51 ? 0.55 : 0
      puddle.visible = t >= 51
      const seeds = rng(47316)
      for (let i = 0; i < impacts.count; i++) {
        const length = t < 51 ? 10 : 2.45
        const age = (seeds() + t * (1.23 + seeds())) % 1
        const radius = length * (0.019 + 0.011 * seeds()) * age
        transform.position.set((seeds() - 0.5) * length, t < 51 ? 0.006 : 0.024, 4.6 - length * seeds() * 1.1)
        transform.scale.setScalar(radius)
        transform.updateMatrix()
        impacts.setMatrixAt(i, transform.matrix)
      }
      impacts.instanceMatrix.needsUpdate = true
      if (puddle.visible) {
        const p = waterGeo.attributes.position
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            z = p.getZ(i)
          const radius = Math.hypot(x - pool.position.x, z)
          p.setY(
            i,
            0.0034 * sin(42 * radius - 9 * t) * Math.exp(-1.8 * radius) +
              0.0008 * sin(x * 10 + z * 29 - 5 * t) +
              0.00043 * sin(x * 43 - z * 26 + 4 * t),
          )
        }
        p.needsUpdate = true
        waterGeo.computeVertexNormals()
      }
    },
  }
}
