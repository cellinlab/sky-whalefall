import * as T from 'three/webgpu'
import { V, rng, texture, mesh, light } from './wharf.js'
import { pod, surface } from './rorqual.js'
import { city } from './harbor.js'
import { horizon } from './horizon.js'

const { sin, cos, PI } = Math,
  { smoothstep: s, lerp: L, clamp } = T.MathUtils
// Use real-time tangents to carry the frame into, then under the port fin.
// The close pass stays with the eye for a beat before dropping to the belly.
const flight = [
  [13.5, -118, -47, 36, -70, -18, -8, 49, 0.15],
  [14.48, -109, -6, 31, -58, 14, -1, 45, 0.05],
  [15, -103, 5, 29, -44, 22, -1, 43, 0.02],
  [17, -70, 9, 23, -36, 20, 1, 39, -0.08],
  [18.4, -47, 14.5, 18, -28, 20.1, 5, 39, -0.14],
  [19.7, -30.5, 18.8, 15.93, -25, 19.34, 8, 43, -0.08],
  [20.55, -25.88, 19.98, 14.91, -24.88, 20.46, 9.42, 45, 0.016],
  [21.17, -23.19, 19.94, 15.31, -24.87, 21.19, 9.44, 49, 0.12],
  [22.15, -21.1, 11.38, 14.38, -16, 20, 7, 61, 0.52],
  [23.35, -12.1, 5.1, 7.43, 7, 21, 0, 64, 0.68],
  [24.65, 10, 6, 1.8, 35, 23, -2, 58, 0.25],
  [26, 33, 8, -5, 54, 23, 0, 55, -0.16],
]
function fly(t) {
  let i = 0
  while (i < flight.length - 2 && flight[i + 1][0] < t) i++
  const a = flight[Math.max(i - 1, 0)],
    b = flight[i],
    c = flight[i + 1],
    d = flight[Math.min(i + 2, flight.length - 1)]
  const h = c[0] - b[0],
    u = (t - b[0]) / h,
    v = 1 - u
  const values = b.map(
    (q, k) =>
      q * v * v * (1 + 2 * u) +
      c[k] * u * u * (1 + 2 * v) +
      h * u * v * ((v * (c[k] - a[k])) / (c[0] - a[0]) - (u * (d[k] - q)) / (d[0] - b[0])),
  )
  const [, x, y, z, tx, ty, tz, fov, roll] = values
  return [V(x, y, z), V(tx, ty, tz), fov, roll]
}
export function lens(t) {
  const u = (a, b) => clamp((t - a) / (b - a), 0, 1)
  if (t < 8) {
    const f = s(t, 0.5, 7.87),
      pitch = -0.065 + 1.18 * f
    const p = V(0.12 * sin(0.65 * t), 1.47 + 0.15 * f, 5.1 - 0.16 * t)
    return [p, p.clone().add(V(0.045, sin(pitch), -cos(pitch))), 56, 0.03 * sin(t)]
  }
  if (t < 13.5) {
    const w = u(8, 15),
      f = s(t, 10.2, 15)
    const p = V(-3 * sin(w * PI), 2.2 + 192.8 * w ** 1.56, 3.82 - 14 * w)
    const pitch = 1.17 - 0.918 * f,
      pan = 0.07 + 1.035 * f
    return [
      p,
      p.clone().add(V(cos(pitch) * sin(pan), sin(pitch), -cos(pitch) * cos(pan))),
      57 - 13 * f,
      0.14 * sin(PI * w),
    ]
  }
  if (t < 26) return fly(t)
  if (t < 36) {
    const a = u(26, 36),
      w = s(a, 0, 1)
    const p = V(-29 + 49 * a, 32 + 14 * sin(a * PI), 10 + 107 * a)
    return [p, V(-6 + 12 * a, 26 - 5 * w, -7), 47 - 14 * a, -0.22 * (1 - w) + 0.083 * w]
  }
  if (t < 44) {
    const a = u(36, 44)
    return [
      V(-40 + 60 * a, 128 - 24 * a, 56 - 44 * a),
      V(-5, 139 - 42 * a, -82),
      37 - 4 * a,
      0.042 - 0.16 * a,
    ]
  }
  if (t < 51) {
    const a = u(44, 51)
    return [V(-18 + 15 * a, 24 - 18 * a, -44), V(-9 + 12 * a, 78 - 57 * a, -81), 55 - 5 * a, -0.12 + 0.17 * a]
  }
  const a = u(51, 56)
  return [
    V(0.16 - 0.44 * a, 1.62 - 0.73 * a, 4.61 - 0.67 * a),
    V(0.54 - 1.16 * a, 0.082, 3.5),
    46 - 4 * a,
    0.018 * sin(PI * a),
  ]
}

function weatherFX(scene, level) {
  const rand = rng(5443),
    n = level ? 4700 : 1500
  const rainGeo = new T.BufferGeometry()
  const lines = new T.BufferAttribute(new Float32Array(n * 6), 3)
  rainGeo.setAttribute('position', lines)
  const rain = new T.LineSegments(
    rainGeo,
    new T.LineBasicMaterial({
      color: 0x93ccff,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  rain.frustumCulled = false
  scene.add(rain)
  const count = level ? 62000 : 18000
  const g = new T.BufferGeometry(),
    dots = new T.BufferAttribute(new Float32Array(count * 3), 3)
  g.setAttribute('position', dots)
  const seeds = Array.from({ length: count }, () => {
    const u = rand(),
      v = rand(),
      [x, y, z] = surface(u, v),
      speed = rand()
    return [x, y, z, 0.05 + 0.77 * u + rand() * 0.17, speed, rand(), rand()]
  })
  const snow = new T.Points(
    g,
    new T.PointsMaterial({
      color: new T.Color(0.16, 3.5, 7.4),
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  )
  scene.add(snow)
  // Bright suspended cores write depth, so the cloud pass never erases a
  // flake in the foreground. Their positions are a function of release time.
  const pearls = new T.InstancedMesh(new T.OctahedronGeometry(1), light(0xffffff, 1.9), level ? 15800 : 3700)
  pearls.frustumCulled = false
  const m = new T.Matrix4()
  const fleckColor = new T.Color()
  scene.add(pearls)
  const flakes = level ? 10500 : 2800
  const shape = new T.BufferGeometry(),
    wings = new T.BufferAttribute(new Float32Array(flakes * 18), 3)
  shape.setAttribute('position', wings)
  const plankton = mesh(
    scene,
    shape,
    light(0x84ffff, 6, {
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
    }),
  )
  plankton.frustumCulled = false
  snow.frustumCulled = false
  return (t, cam, whale, loss) => {
    rain.visible = t < 13 || t >= 43
    if (rain.visible) {
      const r = rng(3491),
        h = t >= 51 ? 3 : 22
      rain.material.opacity = t < 13 ? 0.17 * (1 - s(t, 9, 13)) : t >= 51 ? 0.12 : 0.075
      const eye = cam.position
      for (let i = 0; i < n; i++) {
        const z = r() * h * 1.7
        const y = ((r() + t * (0.8 + r() * 0.4)) % 1) * h
        const x = eye.x + (r() - 0.5) * h * 1.5 + y * 0.11
        const length = h * (0.002 + 0.022 * r())
        lines.setXYZ(i * 2, x, eye.y + h * 0.64 - y, eye.z - z)
        lines.setXYZ(i * 2 + 1, x + length * 0.11, eye.y + h * 0.64 - y - length, eye.z - z)
      }
      lines.needsUpdate = true
    }
    snow.visible = t > 43.8 && t < 51
    pearls.visible = t >= 44 && t < 51
    plankton.visible = snow.visible
    if (!snow.visible) return
    whale.updateMatrixWorld()
    const p = V()
    snow.material.opacity = 0.98 - 0.19 * s(t, 49, 51)
    const right = V().setFromMatrixColumn(cam.matrixWorld, 0),
      up = V().setFromMatrixColumn(cam.matrixWorld, 1)
    let nFlakes = 0,
      cores = 0
    const corner = (x, y, z, k, u, v) =>
      wings.setXYZ(k, x + right.x * u + up.x * v, y + right.y * u + up.y * v, z + right.z * u + up.z * v)
    for (let i = 0; i < count; i++) {
      const [x, y, z, start, speed, phase, r] = seeds[i]
      const elapsed = (loss - start) * 4.4
      if (elapsed < 0) {
        dots.setXYZ(i, 0, -1100, 0)
        continue
      }
      p.set(x, y, z).applyMatrix4(whale.matrixWorld)
      p.x += elapsed * ((r - 0.45) * 12 + sin(t + phase * 125) * 2)
      p.y -= elapsed * (speed * 15 + 1 + 3 * sin(t * 0.5 + phase * 35))
      p.z += elapsed * ((r - 0.25) * 18 + cos(phase * 32) * 6)
      dots.setXYZ(i, p.x, p.y, p.z)
      if (i < pearls.instanceMatrix.count && t >= 44) {
        // Once released, eddies carry some lights toward the street camera,
        // while others hang in the exact wake of the departing animal.
        const life = Math.max(0, elapsed)
        const posX = p.x + life * (4.4 * sin(phase * 6.28 + life * 0.6) - 2.8)
        const posY = p.y + life * (5.7 + 4.4 * sin(phase * 33 + life * 0.8))
        const posZ = p.z + life * (2.4 + 2.3 * sin(phase * 55))
        const flicker = 0.67 + 0.33 * sin(phase * 227 + t * (1.7 + speed * 3))
        const scale =
          (0.032 + 0.105 * speed ** 4 + 0.048 * r) *
          flicker *
          s(life, 0, 0.35) *
          (1 - s(t, 50.32, 51)) *
          s(posY, 0, 6) *
          s(cam.position.z - posZ, 1.8, 9)
        if (scale > 0.002 && posZ < cam.position.z - 1.8) {
          m.makeScale(scale, scale * (1.2 + 0.75 * r), scale).setPosition(posX, posY, posZ)
          pearls.setMatrixAt(cores, m)
          fleckColor.setRGB(0.034 + 0.21 * speed ** 5, 0.51 + phase * 1.2, 1.65 + phase)
          pearls.setColorAt(cores++, fleckColor)
        }
      }
      if (i < flakes && p.y > 0) {
        const size = (0.024 + 0.091 * r ** 3) * Math.min(1, elapsed * 1.5)
        const flicker = size * (0.68 + 0.75 * sin(phase * 500 + t * 7))
        const k = nFlakes * 6
        for (const side of [-1, 1]) {
          const j = k + (side > 0 ? 3 : 0)
          corner(p.x, p.y, p.z, j, 0, size * 0.28)
          corner(p.x, p.y, p.z, j + 1, 0, -size * 0.67)
          corner(p.x, p.y, p.z, j + 2, side * size, flicker + size * 0.13 * side)
        }
        nFlakes++
      }
    }
    pearls.count = cores
    pearls.instanceMatrix.needsUpdate = true
    if (pearls.instanceColor) pearls.instanceColor.needsUpdate = true
    shape.setDrawRange(0, nFlakes * 6)
    wings.needsUpdate = true
    dots.needsUpdate = true
  }
}
async function materials() {
  const loader = new T.TextureLoader()
  const names = ['lobby', 'balcony', 'tower', 'diagrid', 'street', 'skin']
  const maps = {}
  await Promise.all(
    names.map(async (key) => {
      const map = await loader.loadAsync('./art/' + key + (key === 'skin' ? '.png' : '.jpg'))
      map.colorSpace = T.SRGBColorSpace
      map.wrapS = map.wrapT = T.RepeatWrapping
      map.anisotropy = 4
      maps[key] = map
    }),
  )
  maps.skin.repeat.set(3.4, 2)
  return maps
}
const caravan = [
  [-66, 15, -111, 0.65, 0.25],
  [68, 24, -76, 0.57, 0.43],
  [-4, 39, -154, 0.93, -0.22],
  [133, 53, -146, 0.78, 0.14],
  [-120, 60, -160, 0.51, 0.38],
  [-84, 10, -38, 0.41, 0.08],
  [7, -1, -60, 0.33, -0.18],
  [116, 37, 0, 0.53, -0.16],
  [-143, 22, -232, 0.75, 0.7],
  [42, 47, -236, 0.46, 0.25],
]
export async function createScene({ renderer, scene, camera, native, level }) {
  scene.background = new T.Color(0x000000)
  const maps = await materials()
  const { town, update: harbor } = city(scene, maps, level)
  const { elder, others } = pod(scene, level, maps.skin)
  const fx = weatherFX(scene, level)
  const fill = new T.HemisphereLight(0xc3e6ff, 0x94adc2, 1.4),
    sun = new T.DirectionalLight(0xffbd80, 5.1)
  const rim = new T.DirectionalLight(0x7ab5d8, 1.6)
  sun.position.set(46, 18, -86)
  sun.castShadow = true
  rim.position.set(-66, 12, 41)
  scene.add(fill, sun, rim)
  const paint = horizon(renderer, scene, camera, level)
  let drawArgs,
    prev = -1
  return {
    update(t) {
      const shot = [8, 13.5, 26, 36, 44, 51].filter((a) => a <= t).length
      if (shot !== prev) renderer.pass?.resetHistory?.()
      prev = shot
      const day = s(t, 11.7, 14.7) * (1 - s(t, 35.9, 42.6)),
        high = shot === 2 || shot === 3
      const [eye, aim, fov, roll] = lens(t)
      camera.position.copy(eye)
      camera.up.set(0, 1, 0)
      camera.lookAt(aim)
      camera.rotateZ(roll)
      camera.fov = (2 * Math.atan(Math.tan((fov * PI) / 360) * Math.max(1, 1.76 / camera.aspect)) * 180) / PI
      camera.near = t < 9 || t >= 51 ? 0.014 : 0.21
      camera.far = 2400
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      town.visible = !high
      if (town.visible) harbor(t, camera)
      fill.intensity = 0.68 + 1.25 * day
      sun.intensity = 0.32 + 6.2 * day
      rim.intensity = 0.57 + 0.56 * day
      const whale = elder.node
      whale.visible = t < 10 || t >= 13.5
      whale.scale.setScalar(1)
      whale.rotation.set(0, 0, 0)
      const loss = t < 44 ? 0 : (t - 44) / 4.35
      if (t < 13.5) {
        whale.position.set(65 - 13 * t, 82, -50)
        whale.rotation.set(-0.15, 0.21, 0.05)
        whale.scale.setScalar(1.38)
      } else if (high) {
        whale.position.set(0, 21 + 1.3 * sin(0.58 * t), 0)
        whale.rotation.set(-0.21 + 0.19 * sin(t * 0.44), 0.052, 0.057 * sin(t * 0.71))
      } else if (t < 51) {
        const a = t - 36
        whale.position.set(21 - a * 3.2, 157 - 7.96 * a, -82)
        whale.rotation.set(0.31 * sin(0.52 * t), 0.28 * sin(0.25 * t), 0.18 + 0.21 * sin(0.24 * a))
        whale.scale.setScalar(1.17)
      } else {
        whale.position.set(0.77 - (t - 51) * 0.343, 0.047 + 0.029 * sin(t * 3), 3.5 + 0.12 * sin(1.23 * t))
        whale.scale.setScalar(0.0115 * s(t, 51, 52))
        whale.rotation.set(-0.32, sin(t * 1.27) * 0.24, -0.04)
      }
      elder.swim(
        t < 51 ? t * 0.792 : t * 3.65,
        t < 51 ? loss : 0,
        t < 15 ? 1.16 : t < 43 ? 1.29 : t < 51 ? 12 + 42 * loss : 25,
      )
      if (t >= 48.35 && t < 51) whale.visible = false
      others.forEach((o, i) => {
        const [x, y, z, scale, yaw] = caravan[i]
        o.node.visible = high
        if (!high) return
        o.node.position.set(
          x - (t - 28) * (2 + i * 0.17),
          y + 7 * sin(0.38 * t + i),
          z + 7 * sin(i + 0.13 * t),
        )
        o.node.scale.setScalar(scale)
        o.node.rotation.set(0.47 * sin(0.62 * t + i), yaw, 0.12 * sin(t * 0.43 + i))
        o.swim(t * (0.63 + 0.04 * i) + i, 0, 0.56)
      })
      fx(t, camera, whale, loss)
      const air = high ? 0.0033 : t < 15 ? 0.006 * (1 - 0.56 * day) : t < 51 ? 0.0056 : 0.038
      drawArgs = [t, day, high ? 0 : shot === 4 ? 252 : 190, air, 1 - s(t, 54.6, 55.96)]
    },
    draw() {
      paint(...drawArgs)
    },
  }
}
