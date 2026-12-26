import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three/webgpu'
import { pod, surface } from '../src/rorqual.js'
import { lens } from '../src/scene.js'

test('All 1344 camera positions and view directions are finite', () => {
  for (let frame = 0; frame < 56 * 24; frame++) {
    const [eye, aim, fov, roll] = lens(frame / 24)
    assert.ok([...eye, ...aim, fov, roll].every(Number.isFinite))
    assert.ok(eye.distanceTo(aim) > 0.1 && fov > 20 && fov < 85)
  }
})
test('Closed dorsal seam and measurable taper at the caudal peduncle', () => {
  for (let i = 0; i <= 200; i++) {
    const sample = (v) => new T.Vector3(...surface(i / 200, v))
    assert.ok(sample(0).distanceTo(sample(1)) < 0.0001)
  }
  assert.ok(surface(0.31, 0.25)[2] > 6 * surface(0.89, 0.25)[2])
})
test('Both blades and flukes deform. Dissolution can be reversed by seeking.', () => {
  const { elder } = pod(new T.Scene(), 0, new T.Texture())
  const parts = elder.node.children.filter((m) => m.isMesh)
  assert.equal(parts.length, 6)
  const pose = (loss) => {
    elder.swim(1.2, loss)
    return parts.map((m) => [m.visible, m.geometry.drawRange.count, ...m.morphTargetInfluences])
  }
  const intact = pose(0)
  for (const m of parts) {
    assert.ok(m.geometry.attributes.position.array.every(Number.isFinite))
    assert.equal(m.geometry.morphAttributes.position.length, 2)
  }
  assert.ok(pose(0.5)[0][1] < intact[0][1])
  assert.ok(pose(1).every(([visible]) => !visible))
  assert.deepEqual(pose(0), intact)
})

test('The tracking shot keeps continuous headings and passes below the fluke', () => {
  let previous
  for (let frame = 13.5 * 24; frame < 26 * 24; frame++) {
    const [eye, aim] = lens(frame / 24)
    const direction = aim.sub(eye).normalize()
    if (previous) assert.ok(direction.angleTo(previous) < T.MathUtils.degToRad(3.25))
    previous = direction
  }
  const [close, target] = lens(20.55)
  assert.ok(close.distanceTo(target) < 6)
  assert.ok(lens(23.35)[0].y < 6)
})

test('Cloud towers have separate solar and skylight depth fields above the migration corridor', async () => {
  const { convection, box, span } = await import('../src/convection.js')
  const grid = convection(0)
  const { width, height, depth, data } = grid.image
  let high = 0,
    shadow = 0,
    crest = 0
  for (let k = 0; k < depth; k++) {
    for (let j = 0; j < height; j++) {
      for (let i = 0; i < width; i++) {
        const at = 4 * (i + width * (j + height * k))
        if (data[at] <= 128) continue
        if ((j / height) * span[1] + box[1] > 39) high++
        if (data[at + 1] > 155 && data[at + 2] < 60) shadow++
        if (data[at + 1] < 70 && data[at + 2] < 70) crest++
      }
    }
  }
  assert.ok(high > 100 && shadow > 100 && crest > 100)
  grid.dispose()
})
