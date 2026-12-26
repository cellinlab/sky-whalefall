import { filmPipeline } from './shutter.js'
import * as T from 'three/webgpu'
import {
  pass,
  Fn,
  If,
  Loop,
  Break,
  texture3D,
  perspectiveDepthToViewZ,
  texture as sample,
  uniform,
  vec3,
  vec4,
  vec2,
  mix,
  float,
  uv,
} from 'three/tsl'
import { bloom } from 'three/addons/tsl/display/BloomNode.js'
import { convection, box, span } from './convection.js'
import { weather } from './weather.js'
import { V, rng, texture } from './wharf.js'

export function horizon(renderer, scene, camera, level) {
  const view = pass(scene, camera),
    beauty = view.getTextureNode()
  view.renderTarget.texture.userData.threeRTMainView = true
  const glare = bloom(beauty, 0.33, 0.55, 0.72)
  const eye = uniform(V()),
    right = uniform(V()),
    up = uniform(V()),
    front = uniform(V())
  const clock = uniform(0),
    dawn = uniform(1),
    fade = uniform(1),
    deck = uniform(0),
    haze = uniform(0.002)
  const field = weather(level ? 96 : 64),
    seed = rng(55)
  const grain = texture(256, 256, () => [255 * seed(), 0, 0], false)
  const steps = [34, 59, 89][level],
    towers = convection(level),
    top = uniform(0)
  const distance = view.getViewZNode().negate()
  const render = Fn(() => {
    const ray = front
      .add(right.mul(uv().x.sub(0.5)))
      .sub(up.mul(uv().y.sub(0.5)))
      .toVar()
    const d = ray.normalize().toVar(),
      stop = distance.mul(ray.length()).toVar()
    const sun = vec3(0.438, 0.184, -0.88).normalize()
    const sep = sun.sub(d).length().toVar()
    const horizon = d.y.abs().mul(-6).exp().toVar()
    const sunset = mix(vec3(0.021, 0.081, 0.145), vec3(0.99, 0.52, 0.27), horizon)
      .add(vec3(1.97, 1.02, 0.48).mul(sep.mul(-5.8).exp()))
      .add(vec3(7, 4.9, 2.6).mul(sep.mul(-23).exp()))
      .add(
        vec3(22, 13, 6)
          .mul(sep.smoothstep(0.024, 0.028).oneMinus())
          .mul(clock.sub(13.46).abs().smoothstep(0.14, 1.18)),
      )
    const sky = mix(vec3(0.018, 0.056, 0.104).mul(horizon.add(0.38)), sunset, dawn).toVar()
    const fog = stop.mul(haze).negate().exp().oneMinus()
    // Sample the depth gradient at two sides of the pleats. Weight nearby
    // samples first so the background sky never paints a line over a fin.
    const depthMap = view.getTextureNode('depth')
    const h = vec2(0.0026, 0.0062)
    const slope = (offset) => {
      const read = (side) =>
        perspectiveDepthToViewZ(depthMap.sample(uv().add(side)).r, float(0.21), float(2400))
          .negate()
          .sub(distance)
          .div(distance.max(1))
          .clamp(-0.13, 0.13)
          .toVar()
      const a = read(offset),
        b = read(offset.negate())
      const aw = a.abs().add(0.03).reciprocal(),
        bw = b.abs().add(0.03).reciprocal()
      return a.mul(aw).sub(b.mul(bw)).div(aw.add(bw))
    }
    const tx = right.mul(h.x).add(ray.mul(slope(vec2(h.x, 0))))
    const ty = up.mul(h.y).sub(ray.mul(slope(vec2(0, h.y))))
    const normal = tx.cross(ty).normalize().toVar()
    const graze = d.dot(normal).abs().saturate().oneMinus().pow(2.7)
    const side = normal.dot(sun).smoothstep(-0.27, 0.83)
    const scatterSun = graze.mul(side).mul(sep.mul(-1.15).exp().mul(0.72).add(0.32))
    const bright = vec3(0.76, 0.395, 0.15)
      .mul(scatterSun)
      .add(vec3(0.019, 0.032, 0.05).mul(graze))
    const shadow = normal.y.mul(0.28).add(0.92)
    const key = beauty.rgb
      .mul(shadow)
      .mul(vec3(1.06, 1.01, 0.965))
      .add(bright)
    const surface = mix(beauty.rgb, key, top)
    const light = mix(
      surface,
      mix(
        vec3(0.016, 0.051, 0.12),
        vec3(0.119, 0.215, 0.38).add(vec3(0.47, 0.143, 0.068).mul(sep.mul(-3).exp())),
        dawn,
      ),
      fog,
    )
      .add(glare.rgb.mul(fog.mul(0.64).oneMinus()))
      .toVar()
    If(distance.greaterThan(1600), () => {
      light.assign(sky.add(beauty.rgb).add(glare.rgb))
    })
    const y = eye.y.sub(deck),
      dy = d.y.abs().lessThan(0.0001).select(float(0.0001), d.y)
    const a = float(-95).sub(y).div(dy),
      b = float(107).sub(y).div(dy)
    const start = a.min(b).max(0).toVar()
    const end = a.max(b).min(stop).min(530).toVar()
    const jitter = sample(grain, uv().mul(vec2(8, 4)))
      .level(0)
      .r.toVar()
    const energy = vec3(0).toVar(),
      trans = float(1).toVar()
    If(end.greaterThan(start), () => {
      const first = end.sub(start).div(steps).min(1.66).toVar()
      const t = start.add(jitter.mul(first)).toVar()
      const dirBoost = sep.mul(-3.3).exp().toVar()
      Loop(steps, () => {
        If(trans.lessThan(0.006).or(t.greaterThanEqual(end)), () => {
          Break()
        })
        const p = eye
          .add(d.mul(t))
          .sub(vec3(0, deck, 0))
          .toVar()
        const flow = clock.sub(22)
        const drift = p.add(vec3(flow.mul(0.93), flow.mul(-0.66), flow.mul(-0.38))).toVar()
        const n = texture3D(field, drift.div(144)).level(0).rgb.sub(0.5).toVar()
        const wind = drift.add(n.zxy.mul(vec3(19, 24, 14))).toVar()
        const q = p
          .add(vec3(flow.mul(0.39), flow.mul(-0.17), 0))
          .add(n.mul(vec3(24, 17, 13)))
          .add(vec3(n.z, n.z, n.x).mul(6))
        const shape = texture3D(towers, q.sub(vec3(...box)).div(vec3(...span)))
          .level(0)
          .toVar()
        const coarse = shape.r.sub(0.502).mul(80).toVar()
        const mist = texture3D(field, wind.div(75)).level(0).toVar()
        const fine = texture3D(field, wind.yzx.div(23).add(mist.b.mul(0.08)))
          .level(0)
          .toVar()
        const dust = texture3D(field, wind.zxy.div(8)).level(0).toVar()
        const detail = mist.r
          .sub(0.52)
          .mul(17)
          .add(fine.r.sub(0.52).mul(6))
          .add(dust.r.sub(0.5).mul(2.47))
          .add(dust.b.sub(0.5).mul(0.43))
          .toVar()
        const depth = coarse.add(detail).toVar()
        const stride = t.mul(0.019).add(0.74).max(coarse.negate().sub(4.7).mul(0.64)).min(end.sub(t)).toVar()
        const alpha = depth.add(1.56).mul(0.29).saturate().mul(stride).mul(-0.383).exp().oneMinus().toVar()
        const skyLight = shape.b.mul(-5.55).exp()
        const sunlight = shape.g
          .mul(10.9)
          .add(n.g.sub(n.r).mul(4.1))
          .add(mist.g.sub(mist.r).mul(4.9))
          .add(fine.g.sub(fine.r).mul(2.7))
          .add(detail.mul(0.143))
          .max(0)
          .negate()
          .exp()
          .toVar()
        const shell = depth.max(0).mul(-0.35).exp()
        // Project the curved spine along the grazing sun, and attenuate
        // incoming skylight immediately underneath the migrating lead whale.
        const offset = p.sub(vec3(0, 21, 0))
        const beam = offset.add(vec3(0.497, 0.209, -1).mul(offset.z))
        const occlusion = beam.xy
          .sub(vec2(beam.x.clamp(-39, 29), 0))
          .length()
          .smoothstep(6, 17)
        const overhead = offset.xz
          .sub(vec2(offset.x.clamp(-36, 27), 0))
          .length()
          .smoothstep(0, 38)
        const shadow = mix(float(1), occlusion, top.mul(p.z.smoothstep(-2, 7)))
        const ambient = vec3(0.021, 0.042, 0.085)
          .add(vec3(0.105, 0.17, 0.263).mul(skyLight))
          .mul(mix(float(1), overhead.mul(0.49).add(0.51), top))
        const forward = dirBoost.mul(3.9).add(1)
        const direct = sunlight.mul(shell.mul(0.63).add(0.31)).mul(forward).mul(shadow)
        const color = ambient.add(vec3(1.18, 0.752, 0.427).mul(direct))
        const shade = vec3(0.01, 0.026, 0.056).add(
          vec3(0.037, 0.065, 0.09).mul(skyLight.add(sunlight).add(n.r)),
        )
        const vapor = mix(shade, color, dawn)
        const scatter = mix(vapor, sky, t.mul(-0.00185).exp().oneMinus())
        energy.addAssign(scatter.mul(alpha).mul(trans))
        trans.mulAssign(alpha.oneMinus())
        t.addAssign(stride)
      })
    })
    const vig = uv().sub(0.5).length().pow(2).mul(1.15).oneMinus()
    return vec4(light.mul(trans).add(energy).mul(vig).mul(fade), 1)
  })
  const pipeline = filmPipeline(renderer, camera, view, render(), [8, 13.5, 26, 36, 44, 51])
  return (time, day, ceiling, air, exposure) => {
    const size = 2 * Math.tan((camera.fov * Math.PI) / 360),
      m = camera.matrixWorld
    eye.value.copy(camera.position)
    front.value.setFromMatrixColumn(m, 2).negate()
    right.value.setFromMatrixColumn(m, 0).multiplyScalar(size * camera.aspect)
    up.value.setFromMatrixColumn(m, 1).multiplyScalar(size)
    clock.value = time
    top.value = ceiling === 0 ? 1 : 0
    dawn.value = day
    deck.value = ceiling
    haze.value = air
    fade.value = exposure
    pipeline.render()
  }
}
