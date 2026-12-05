import {
  Color, DirectionalLight, Fog, HemisphereLight, PerspectiveCamera,
  Scene, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { exteriorFov, forward, frameExterior, frameSeat, right, zoom } from './camera.ts'
import { door, seat, spawn } from './layout.ts'
import { buildCharacter } from './mannequin.ts'
import { buildWeather } from './environment.ts'
import { canalGarden } from './garden.ts'
import { neighbourhood } from './neighbourhood.ts'
import { travellerMotion } from './movement.ts'
import { buildShop } from './shop.ts'
import { rainAudio } from './rainAudio.ts'
import { createSandtable } from './sandtable.ts'
import './style.css'

const container = document.querySelector<HTMLElement>('#scene')!
const hint = document.querySelector<HTMLElement>('#hint')!
const scene = new Scene()
scene.background = new Color(0x4a6289)
scene.fog = new Fog(0x4a6289, 14, 79)
const weather = buildWeather()
const district = neighbourhood()
const shopScene = buildShop(), garden = canalGarden()
scene.add(shopScene, garden, district.group, weather.group, new HemisphereLight(0xd4e2ff, 0x9c767f, 1.12))
const daylight = new DirectionalLight(0xcad8ff, 1.38)
daylight.position.set(-5, 8, 4)
daylight.castShadow = true
// The stair lane climbs toward the upper-left corner in light space.
Object.assign(daylight.shadow.camera, { left: -16, right: 9, top: 19, bottom: -8, far: 30 })
daylight.shadow.camera.updateProjectionMatrix()
daylight.shadow.mapSize.set(2048, 2048)
daylight.shadow.normalBias = 0.018
scene.add(daylight)

// Private development viewpoints share the production geometry and proportions.
const view = import.meta.env.DEV ? new URLSearchParams(location.search).get('view') : null
const inspection = view === 'seat' || view === 'seat-side'
const traveller = buildCharacter(inspection)
const model = traveller.root
if (!inspection) model.scale.setScalar(1.21)
const motion = travellerMotion()
model.position.set(inspection ? seat.x : spawn.x, 0, inspection ? seat.z : spawn.z)
model.rotation.y = inspection ? seat.yaw : 0
scene.add(model)

const renderer = new WebGLRenderer({ antialias: true })
renderer.shadowMap.enabled = true
container.append(renderer.domElement)
const camera = new PerspectiveCamera(exteriorFov, 1, 0.05, 165)
const target = model.position.clone()
const input = new Vector2()
const pressed = new Set<string>()
let distance = zoom.initial
if (inspection) {
  hint.textContent = view === 'seat-side' ? '尺度检查 · 座面与足底接触' : '尺度检查 · 坐姿窗外视线'
  frameSeat(camera, view === 'seat-side')
}
let seated = false, inside = false, doorRequested = false, doorAngle = 0
const fullSwing = Math.PI / 2
let lookYaw = 0, lookPitch = 0, seatFov = 67
const rain = rainAudio()
const soundButton = document.querySelector<HTMLButtonElement>('#rain-switch')!
let soundOn = localStorage.getItem('rainy-corner-audio') !== 'off'
function showSoundState() {
  soundButton.setAttribute('aria-pressed', String(soundOn))
  soundButton.textContent = soundOn ? '声音 · 开' : '声音 · 关'
}
showSoundState()
if (!soundOn) rain.setEnabled(false, inside)
soundButton.addEventListener('click', () => {
  soundOn = !soundOn
  rain.setEnabled(soundOn, inside)
  localStorage.setItem('rainy-corner-audio', soundOn ? 'on' : 'off')
  showSoundState()
})
function startAudio(event: Event) {
  if (soundOn && event.target !== soundButton) rain.start(inside)
}
window.addEventListener('pointerdown', startAudio)
window.addEventListener('keydown', startAudio)
document.addEventListener('visibilitychange', () => rain.setHidden(document.hidden))
if (import.meta.hot) import.meta.hot.dispose(() => {
  window.removeEventListener('pointerdown', startAudio)
  window.removeEventListener('keydown', startAudio)
  rain.dispose()
})
function inDoorSwing(x: number, z: number) {
  const dx = x - door.x, dz = z - (door.z - door.width / 2)
  return dx > -.22 && dz > -.28 && Math.hypot(dx, dz) < door.width + .26
}
const roomCamera = new PerspectiveCamera()
const handle = new Vector3()
const action = document.createElement('button')
action.id = 'interact'
action.hidden = true
document.body.append(action)
const shade = document.createElement('div')
shade.id = 'door-transition'
document.body.append(shade)

function availableAction() {
  if (inspection) return ''
  if (seated) return '起身'
  const { x, y: z } = motion.position
  shopScene.catAnchor(handle)
  if (shopScene.catResting() && Math.hypot(x - handle.x, z - handle.z) < .84) return '摸摸猫'
  const seatRange = Math.hypot(x - seat.x, z - seat.z)
  shopScene.doorHandle(handle)
  const latchRange = Math.hypot(x - handle.x, z - handle.z)
  const jambRange = Math.hypot(x - door.x, z - door.z)
  const doorRange = Math.min(latchRange, jambRange)
  const canUseDoor = doorRange < (inside ? 1.4 : .95) && !inDoorSwing(x, z)
  if (canUseDoor && (!inside || seatRange >= .80 || latchRange < seatRange))
    return doorRequested ? '关门' : '开门'
  if (inside && seatRange < .80) return '坐下看雨'
  return ''
}
function interact() {
  const choice = availableAction()
  if (!choice) return
  if (choice === '摸摸猫') {
    petCat()
    return
  }
  if (choice === '开门' || choice === '关门') {
    doorRequested = !doorRequested
    return
  }
  seated = !seated
  motion.velocity.set(0, 0)
  pressed.clear()
  if (seated) {
    lookYaw = 0; lookPitch = 0; seatFov = 67
    model.position.set(seat.x, 0, seat.z)
    model.rotation.y = seat.yaw
    model.scale.setScalar(1)
    traveller.pose(0, 0, true)
  } else {
    model.scale.setScalar(1.21)
    model.position.set(motion.position.x, 0, motion.position.y)
  }
}
let strokeStarted = -10
function petCat() {
  if (!shopScene.catResting()) return
  shopScene.pet(ambientTime)
  strokeStarted = ambientTime
  motion.velocity.set(0, 0)
}
action.addEventListener('click', () => { interact(); action.blur() })
const tableButton = document.querySelector<HTMLButtonElement>('#table-switch')!
let tabletop: ReturnType<typeof createSandtable> | undefined
let viewingTable = false
let savedHint = ''
function toggleTable() {
  resetInput()
  viewingTable = !viewingTable
  weather.setMiniature(viewingTable)
  if (viewingTable) {
    tabletop ??= createSandtable(scene, renderer, weather.water, [shopScene, garden, district.group])
    savedHint = hint.textContent ?? ''
    tabletop.enter(camera)
    district.setMiniature(true)
    model.visible = true
    shopScene.setCutaway(false)
    action.hidden = true
    hint.textContent = '拖动旋转　·　滚轮缩放　·　Esc 返回'
  } else {
    tabletop!.leave()
    district.setMiniature(false)
    model.visible = inspection || !seated
    shopScene.setCutaway(inside && !seated)
    hint.textContent = savedHint
  }
  tableButton.textContent = viewingTable ? '返回场景' : '沙盘'
  tableButton.setAttribute('aria-pressed', String(viewingTable))
  container.classList.toggle('orbit', viewingTable)
}
tableButton.addEventListener('click', toggleTable)
function resize() {
  const { clientWidth: width, clientHeight: height } = container
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.setSize(width, height, false)
  camera.aspect = width / Math.max(1, height)
  camera.updateProjectionMatrix()
}
function resetInput() {
  pressed.clear()
  motion.velocity.set(0, 0)
  previous = undefined
}
window.addEventListener('resize', resize)
window.addEventListener('blur', resetInput)
document.addEventListener('visibilitychange', resetInput)
window.addEventListener('keydown', event => {
  if (viewingTable) {
    if (event.key === 'Escape' && !event.repeat) toggleTable()
    return
  }
  if (!inspection && seated && event.code === 'KeyR' && !event.repeat) petCat()
  if (!inspection && event.code === 'KeyE' && !event.repeat) interact()
  if (!inspection && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
    event.preventDefault()
    pressed.add(event.key)
  }
})
window.addEventListener('keyup', event => pressed.delete(event.key))
renderer.domElement.addEventListener('wheel', event => {
  event.preventDefault()
  if (inspection || viewingTable) return
  const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? container.clientHeight : 1
  if (seated) {
    seatFov = Math.max(28, Math.min(86, seatFov * Math.exp(event.deltaY * units * .001)))
    return
  }
  distance = Math.max(zoom.near, Math.min(zoom.far, distance * Math.exp(event.deltaY * units * 0.001)))
}, { passive: false })

let ambientTime = 0
let previous: number | undefined
resize()
renderer.setAnimationLoop((now: number) => {
  const dt = previous === undefined ? 0 : Math.min((now - previous) / 1000, 0.05)
  previous = now
  if (viewingTable && tabletop) {
    tabletop.update(dt, camera.aspect)
  } else {
    const horizontal = Number(pressed.has('ArrowRight')) - Number(pressed.has('ArrowLeft'))
    const vertical = Number(pressed.has('ArrowUp')) - Number(pressed.has('ArrowDown'))
    if (!doorRequested && doorAngle > 0 && inDoorSwing(motion.position.x, motion.position.y)) doorRequested = true
    doorAngle = doorRequested ? Math.min(fullSwing, doorAngle + dt * 2.3) : Math.max(0, doorAngle - dt * 2.3)
    shopScene.setDoor(doorAngle)
    input.copy(right).multiplyScalar(horizontal)
      .addScaledVector(forward, vertical).normalize()
    if (!inspection && !seated) {
      const strokeAge = ambientTime - strokeStarted
      const stroking = strokeAge < .68
      if (stroking) input.set(0, 0)
      const { distance: travelled, yaw } = motion.step(input, dt, doorAngle >= fullSwing)
      model.position.set(motion.position.x, 0, motion.position.y)
      if (stroking) {
        shopScene.catAnchor(handle)
        model.rotation.y = Math.atan2(handle.x - model.position.x, handle.z - model.position.z)
      } else model.rotation.y = yaw
      traveller.pose(dt, travelled, false, stroking ? Math.sin(Math.PI * strokeAge / .68) : 0)
      const inRoom = motion.position.x > door.x + (inside ? -.14 : .14)
        && motion.position.y < 0 && motion.position.y > -3.1
      if (inRoom !== inside) {
        inside = inRoom
        rain.shelter(inside)
        shade.animate([{ opacity: .8 }, { opacity: 0 }], { duration: 280 })
        target.copy(model.position)
      }
      if (!inside) {
        target.lerp(model.position, 1 - Math.exp(-12 * dt))
        frameExterior(camera, target, distance)
      }
    }
    if (inside) {
      if (seated) {
        frameSeat(roomCamera, false)
        lookYaw = Math.max(-1.33, Math.min(1.33, lookYaw - horizontal * dt * 1.15))
        lookPitch = Math.max(-.72, Math.min(.72, lookPitch + vertical * dt * .95))
        const yaw = .45 + lookYaw, pitch = -.15 + lookPitch
        const eye = roomCamera.position
        roomCamera.lookAt(eye.x + Math.sin(yaw) * Math.cos(pitch), eye.y + Math.sin(pitch),
          eye.z + Math.cos(yaw) * Math.cos(pitch))
      } else {
        const scale = .7 + distance / zoom.far
        roomCamera.position.set(model.position.x - 1.35 * scale, 3.7 * scale, model.position.z + 1.93 * scale)
        roomCamera.lookAt(model.position.x, .76, model.position.z)
      }
      const blend = 1 - Math.exp(-6 * dt)
      camera.position.lerp(roomCamera.position, blend)
      camera.quaternion.slerp(roomCamera.quaternion, blend)
    }
    if (!inspection) {
      shopScene.setCutaway(inside && !seated)
      model.visible = !seated
      const cameraFov = seated ? seatFov : inside ? 54 : exteriorFov
      camera.fov += (cameraFov - camera.fov) * (1 - Math.exp(-7 * dt))
      camera.updateProjectionMatrix()
      const choice = availableAction()
      action.hidden = !choice
      if (choice && action.textContent !== 'E · ' + choice) action.textContent = 'E · ' + choice
      if (choice) {
        if (choice === '开门' || choice === '关门') shopScene.doorHandle(handle)
        else if (choice === '摸摸猫') shopScene.catAnchor(handle)
        else handle.set(seat.x, seat.height + .19, seat.z)
        camera.updateMatrixWorld()
        handle.project(camera)
        action.hidden = seated || Math.abs(handle.x) > 1 || Math.abs(handle.y) > 1 || Math.abs(handle.z) > 1
        action.style.left = (handle.x + 1) * 50 + '%'
        action.style.top = (1 - handle.y) * 50 + '%'
      }
      hint.textContent = seated ? '方向键环顾　·　滚轮缩放　·　R 摸猫　·　E 起身' : inside
        ? '方向键走动　·　靠近窗边木椅可坐下　·　从侧门走出'
        : doorRequested ? '方向键漫步　·　滚轮缩放　·　侧门已打开' : '方向键漫步　·　滚轮缩放　·　靠近小铺侧门可开门'
    }
  }
  district.update(now / 1000)
  ambientTime += dt
  const call = shopScene.update(ambientTime)
  if (call) rain.meow(call)
  garden.update(ambientTime, dt)
  weather.update(dt)
  renderer.render(scene, viewingTable && tabletop ? tabletop.camera : camera)
})
