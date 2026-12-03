import { MathUtils, Vector2 } from 'three'
import { canStand, spawn } from './layout.ts'

export function travellerMotion() {
  const position = new Vector2(spawn.x, spawn.z), velocity = new Vector2()
  let yaw = 0.03
  function step(input: Vector2, dt: number, doorOpen?: boolean) {
    const ease = 1 - Math.exp(-(input.lengthSq() ? 9 : 16) * dt)
    velocity.x = MathUtils.lerp(velocity.x, input.x * 1.65, ease)
    velocity.y = MathUtils.lerp(velocity.y, input.y * 1.65, ease)
    if (velocity.lengthSq() < 0.000025) velocity.set(0, 0)
    const prevX = position.x, prevZ = position.y
    if (canStand(prevX + velocity.x * dt, prevZ, doorOpen)) position.x += velocity.x * dt
    if (canStand(position.x, prevZ + velocity.y * dt, doorOpen)) position.y += velocity.y * dt
    const dx = position.x - prevX, dz = position.y - prevZ
    const distance = Math.hypot(dx, dz)
    if (distance > dt * 0.035) {
      const diff = Math.atan2(dx, dz) - yaw
      yaw += Math.atan2(Math.sin(diff), Math.cos(diff)) * (1 - Math.exp(-14 * dt))
    }
    return { distance, yaw }
  }
  return { position, velocity, step }
}
