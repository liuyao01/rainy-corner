export interface Footprint { left: number; right: number; back: number; front: number }

// Metres; the counter looks across +Z water and the glazed side faces -X.
export const shop = { left: -2.4, right: 2.4, back: -3.1, front: 0, height: 2.48 }
export const door = { x: shop.left, z: -1.53, width: 1.03, height: 2.15 }
export const windowOpening = { x: 0, width: 4.35, sill: 0.85, top: 2.22, z: 0 }
export const seat = { x: -0.45, z: -0.98, height: 0.45, yaw: 0 }
export const platform = { left: -3.8, right: 4.2, back: -3.85, front: 1.86 }
export const walkway = { left: -5.85, right: platform.left, back: -1.6, front: 1.4 }
export const pier = { left: -5.83, right: -4.50, back: walkway.front, front: walkway.front + 3.25 }
export const roofCover = { left: -2.88, right: 2.88, back: -3.54, front: 0.54 }
export const spawn = { x: -3.05, z: 0.58 }
export const waterLevel = -0.61
export const clearance = 0.22

export function contains(area: Footprint, x: number, z: number, margin = 0) {
  return x >= area.left + margin && x <= area.right - margin &&
    z >= area.back + margin && z <= area.front - margin
}
export function canStand(x: number, z: number) {
  const r = clearance
  const onStone = contains(platform, x, z, r)
  const onDock = x >= walkway.left + r && x <= platform.left + r &&
    z >= walkway.back + r && z <= walkway.front - r
  const onPier = x >= pier.left + r && x <= pier.right - r &&
    z >= pier.back - r && z <= pier.front - r
  const onLanding = x >= pier.left+r && x <= platform.left+r &&
    z >= walkway.front-r && z <= platform.front-r
  if (!onStone && !onDock && !onPier && !onLanding) return false
  if (Math.abs(x + 1.41) < 0.29 + r && Math.abs(z - 0.42) < 0.12 + r) return false
  return !contains(shop, x, z, -r) && z > -3.28 &&
    !(x > shop.right && z < 0.24)
}

