import {
  Color, DirectionalLight, Fog, HemisphereLight, PerspectiveCamera,
  Scene, Vector2, WebGLRenderer,
} from 'three'
import { exteriorFov, forward, frameExterior, frameSeat, right, zoom } from './camera.ts'
import { seat, spawn } from './layout.ts'
import { buildCharacter } from './mannequin.ts'
import { buildWeather } from './environment.ts'
import { canalGarden } from './garden.ts'
import { neighbourhood } from './neighbourhood.ts'
import { travellerMotion } from './movement.ts'
import { buildShop } from './shop.ts'
import './style.css'

const container = document.querySelector<HTMLElement>('#scene')!
const hint = document.querySelector<HTMLElement>('#hint')!
const scene = new Scene()
scene.background = new Color(0x4a6289)
scene.fog = new Fog(0x4a6289, 14, 79)
const weather = buildWeather()
const district = neighbourhood()
scene.add(buildShop(), canalGarden(), district.group, weather.group, new HemisphereLight(0xd4e2ff, 0x9c767f, 1.12))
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
const seated = view === 'seat' || view === 'seat-side'
const traveller = buildCharacter(seated)
const model = traveller.root
if (!seated) model.scale.setScalar(1.21)
const motion = travellerMotion()
model.position.set(seated ? seat.x : spawn.x, 0, seated ? seat.z : spawn.z)
model.rotation.y = seated ? seat.yaw : 0
scene.add(model)

const renderer = new WebGLRenderer({ antialias: true })
renderer.shadowMap.enabled = true
container.append(renderer.domElement)
const camera = new PerspectiveCamera(exteriorFov, 1, 0.05, 165)
const target = model.position.clone()
const input = new Vector2()
const pressed = new Set<string>()
let distance = zoom.initial
if (seated) {
  hint.textContent = view === 'seat-side' ? '尺度检查 · 座面与足底接触' : '尺度检查 · 坐姿窗外视线'
  frameSeat(camera, view === 'seat-side')
}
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
  if (!seated && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) {
    event.preventDefault()
    pressed.add(event.key)
  }
})
window.addEventListener('keyup', event => pressed.delete(event.key))
renderer.domElement.addEventListener('wheel', event => {
  event.preventDefault()
  if (seated) return
  const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? container.clientHeight : 1
  distance = Math.max(zoom.near, Math.min(zoom.far, distance * Math.exp(event.deltaY * units * 0.001)))
}, { passive: false })

let previous: number | undefined
resize()
renderer.setAnimationLoop((now: number) => {
  const dt = previous === undefined ? 0 : Math.min((now - previous) / 1000, 0.05)
  previous = now
  const horizontal = Number(pressed.has('ArrowRight')) - Number(pressed.has('ArrowLeft'))
  const vertical = Number(pressed.has('ArrowUp')) - Number(pressed.has('ArrowDown'))
  input.copy(right).multiplyScalar(horizontal).addScaledVector(forward, vertical).normalize()
  if (!seated) {
    const { distance: travelled, yaw } = motion.step(input, dt)
    model.position.set(motion.position.x, 0, motion.position.y)
    model.rotation.y = yaw
    traveller.pose(dt, travelled)
    target.lerp(model.position, 1 - Math.exp(-12 * dt))
    frameExterior(camera, target, distance)
  }
  district.update(now / 1000)
  weather.update(dt)
  renderer.render(scene, camera)
})
