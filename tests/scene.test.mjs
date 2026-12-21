import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Mesh, PerspectiveCamera, Raycaster, Scene, Vector2, Vector3 } from 'three'
import { exteriorFov, frameExterior, frameSeat, zoom } from '../src/camera.ts'
import { buildWeather } from '../src/environment.ts'
import { canStand, clearance, pier, seat, spawn, walkway } from '../src/layout.ts'
import { buildCharacter } from '../src/mannequin.ts'
import { travellerMotion } from '../src/movement.ts'
import { buildShop } from '../src/shop.ts'
import { createSandtable } from '../src/sandtable.ts'

test('sandtable returns only when the original camera framing is restored', () => {
  const domElement = Object.assign(new EventTarget(), {
    ownerDocument: new EventTarget(), style: {}, getRootNode() { return this },
  })
  const table = createSandtable(new Scene(), {domElement}, new Mesh(), [])
  const camera = new PerspectiveCamera(exteriorFov, 1.6, .05, 165)
  frameExterior(camera, new Vector3(spawn.x, 0, spawn.z), zoom.initial)
  const previous = globalThis.matchMedia
  try {
    for (const [frames, reduced] of [[70, false], [10, false], [1, true]]) {
      globalThis.matchMedia = () => ({matches: reduced})
      table.enter(camera)
      for (let i = 0; i < frames; i++) table.update(1/60, camera.aspect)
      if (frames === 70) {
        table.camera.position.set(14, 10, -70)
        table.camera.lookAt(4, 1, -9)
      }
      table.returnTo(camera)
      let done = table.update(0, camera.aspect)
      assert.equal(done, reduced)
      for (let i = 0; !done && i < 90; i++) done = table.update(1/60, camera.aspect)
      assert.ok(done)
      assert.ok(table.camera.position.distanceTo(camera.position) < 1e-6)
      assert.ok(table.camera.quaternion.angleTo(camera.quaternion) < 1e-6)
      assert.equal(table.camera.fov, camera.fov)
      assert.equal(table.camera.view.offsetY, 0)
      table.leave()
    }
  } finally {
    if (previous) globalThis.matchMedia = previous
    else delete globalThis.matchMedia
  }
})

test('the quay joins the dock, with the shop walls and the canal outside the walkable area', () => {
  for (let x = spawn.x; x >= walkway.left + 0.23; x -= 0.05) assert.ok(canStand(x, spawn.z))
  for (const [x,z] of [[0,-1],[0,2.1],[-6,0],[3,-0.5]]) assert.equal(canStand(x,z), false)
})

test('walking distance follows actual displacement and drops to zero at the bank and on release', () => {
  const motion = travellerMotion()
  const forward = new Vector2(0,1)
  let result
  for (let i=0; i<180; i++) {
    const previous = motion.position.clone()
    result = motion.step(forward,1/60)
    assert.equal(result.distance, previous.distanceTo(motion.position))
    assert.ok(canStand(motion.position.x,motion.position.y))
  }
  assert.equal(result.distance,0)
  for(let i=0;i<90;i++) motion.step(new Vector2(),1/60)
  assert.equal(motion.velocity.length(),0)
})

test('walk from the quay to the pier tip and stop at its edges', () => {
  assert.ok(canStand(pier.right+.17,walkway.front+.18))
  assert.ok(canStand(-3.97,1.60))
  const motion = travellerMotion()
  const west = new Vector2(-1,0), along = new Vector2(0,1)
  while (motion.position.x > (pier.left+ pier.right)/2) {
    assert.ok(motion.step(west,1/60).distance > 0)
  }
  for(let i=0;i<240;i++) motion.step(along,1/60)
  assert.ok(Math.abs(motion.position.y - (pier.front-clearance)) < .03)
  assert.equal(motion.step(along,1/60).distance,0)
  assert.equal(canStand(pier.left+.1,pier.front-.5),false)
  assert.equal(canStand(pier.right-.1,pier.front-.5),false)
})

test('stationary and walking poses are finite, animated and share a stable world root', () => {
  const actor = buildCharacter()
  const matrices = () => {
    actor.root.updateMatrixWorld(true)
    const values = []
    actor.root.traverse(o => values.push(...o.matrixWorld.elements))
    assert.ok(values.every(Number.isFinite))
    return values
  }
  const still = matrices()
  actor.pose(0.04,0)
  assert.notDeepEqual(matrices(),still)
  const idle = matrices()
  actor.pose(1/60,0.027)
  assert.notDeepEqual(matrices(),idle)
  assert.equal(actor.root.position.length(),0)
})

test('zoom keeps the spawn and dock traveller in frame at desktop aspect ratios', () => {
  for (const aspect of [4/3,16/9]) for (const distance of Object.values(zoom)) {
    const camera = new PerspectiveCamera(exteriorFov,aspect,0.05,65)
    for (const [x,z] of [[spawn.x,spawn.z],[-5.45,0],[3.7,1.32],[(pier.left+pier.right)/2,pier.front-clearance]]) {
      frameExterior(camera,new Vector3(x,0,z),distance)
      camera.updateMatrixWorld()
      for (const y of distance < 3.7 ? [.86,1.67] : [0,1.82]) {
        const screen=new Vector3(x,y,z).project(camera)
        assert.ok(Math.abs(screen.x)<1 && Math.abs(screen.y)<1,`clipped at ${x}, ${distance}, ${aspect}`)
      }
    }
  }
})

test('seated inspection clears the avatar, counter and banks and reaches the water', () => {
  const actor=buildCharacter(true).root
  actor.position.set(seat.x,0,seat.z)
  actor.updateMatrixWorld(true)
  assert.ok(Math.abs(new Box3().setFromObject(actor,true).min.y)<0.004)
  const shop=buildShop(), weather=buildWeather()
  shop.updateMatrixWorld(true)
  weather.group.updateMatrixWorld(true)
  const camera=new PerspectiveCamera(36,16/9,0.05,65)
  frameSeat(camera,false)
  const ray=new Raycaster(camera.position,camera.getWorldDirection(new Vector3()))
  const hit=ray.intersectObjects([actor,shop,weather.group.getObjectByName('canal-water')])[0]
  assert.equal(hit?.object.name,'canal-water')
})

test('the wide view frames the student left of the counter and keeps the waterside corner visible', () => {
  const camera = new PerspectiveCamera(exteriorFov, 16/9, 0.05, 165)
  frameExterior(camera, new Vector3(spawn.x, 0, spawn.z), 11.5)
  camera.updateMatrixWorld()
  function screen(x, y, z) {
    const p = new Vector3(x,y,z).project(camera)
    return [(1+p.x)/2,(1-p.y)/2]
  }
  const [girl, feet] = screen(spawn.x, 0, spawn.z)
  const [, head] = screen(spawn.x, 1.82, spawn.z)
  const [bank, edge] = screen(4.2, 0, 1.86)
  assert.ok(girl > .23 && girl < .33 && feet > .74 && feet < .86)
  assert.ok(head > .38 && head < .51)
  assert.ok(bank > .78 && bank < .94 && edge > .55 && edge < .73)
})

test('the opening frames the head and thighs while cropping the feet', () => {
  const camera = new PerspectiveCamera(exteriorFov, 16/9, .05, 165)
  frameExterior(camera, new Vector3(spawn.x, 0, spawn.z), zoom.initial)
  camera.updateMatrixWorld()
  const projectedY = y => new Vector3(spawn.x, y, spawn.z).project(camera).y
  assert.ok(projectedY(1.71) < 1 && projectedY(1.71) > .65)
  assert.ok(projectedY(.70) > -1 && projectedY(.70) < -.65)
  assert.ok(projectedY(0) < -1)
})
