import { MathUtils, PerspectiveCamera, Vector2, Vector3 } from 'three'
import { seat, spawn, waterLevel } from './layout.ts'

const bearing = new Vector3(-0.70, 0.155, 1).normalize()
export const forward = new Vector2(-bearing.x, -bearing.z).normalize()
export const right = new Vector2(-forward.y, forward.x)
export const exteriorFov = 31
export const zoom = { near: 1.65, initial: 2.20, far: 20.5 }
const focus = new Vector3()
export function frameExterior(camera: PerspectiveCamera, target: Vector3, distance: number) {
  const wide = MathUtils.smoothstep(distance, 3.7, 11.5)
  // Compose the opening shot on the counter. At close zoom the focus follows the traveller.
  const framing = wide * MathUtils.smoothstep(camera.aspect, 0.65, 1.65)
  const offset = Math.max(0, 1 - Math.abs(target.x - spawn.x) / 4.3)
  focus.copy(target)
  focus.x += 3.14 * framing * offset
  focus.z -= 0.92 * framing * offset
  focus.y += 0.86 + 0.40 * wide + .34 * (1 - MathUtils.smoothstep(distance, 2.20, 3.7))
  focus.y += .06 * (1 - MathUtils.smoothstep(distance, zoom.near, zoom.initial))
  camera.position.copy(focus).addScaledVector(bearing, distance)
  camera.lookAt(focus)
}
export function frameSeat(camera: PerspectiveCamera, side: boolean) {
  if (side) {
    camera.position.set(seat.x - 1.8, 0.9, seat.z + 0.55)
    camera.lookAt(seat.x, 0.72, seat.z)
  } else {
    camera.position.set(seat.x - 0.32, 1.35, seat.z - 0.42)
    camera.lookAt(seat.x, waterLevel, 10)
  }
}
