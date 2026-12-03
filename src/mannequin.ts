import { Group, LatheGeometry, Mesh, Object3D, Vector2 } from 'three'
import { paint, shapes } from './art.ts'
import { seat } from './layout.ts'

export function buildCharacter(seated = false) {
  const root = new Group(), hips = new Group(), chest = new Group(), head = new Group()
  root.name = 'short-haired-student'
  root.add(hips); hips.add(chest); chest.add(head)
  function piece(parent: Object3D, shape: keyof typeof shapes, color: number, x: number, y: number, z: number,
    w: number, h: number, d: number) {
    const mesh = new Mesh(shapes[shape], paint(color))
    mesh.scale.set(w, h, d); mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
  function silhouette(parent:Object3D,color:number,profile:number[][],depth:number) {
    const geometry=new LatheGeometry(profile.map(([radius,y])=>new Vector2(radius,y)),32)
    const mesh=new Mesh(geometry,paint(color))
    mesh.scale.z=depth
    mesh.castShadow=mesh.receiveShadow=true
    parent.add(mesh)
    return mesh
  }
  const coat = 0xd5bda3, hair = 0x302a32, skin = 0xf1c3a9, boot = 0x433d44, navy = 0x41465c
  const hem = new LatheGeometry([[0.04, -0.09], [0.182, -0.08], [0.194, -0.042], [0.16, 0.20],
  [0.167, 0.33], [0.136, 0.38], [0.075, 0.39]].map(([r, y]) => new Vector2(r, y)), 24)
  const jacket = new Mesh(hem, paint(coat))
  jacket.scale.z = 0.78
  jacket.castShadow = jacket.receiveShadow = true; chest.add(jacket)
  const skirtShape = new LatheGeometry([[0.12, -0.004], [0.164, -0.03], [0.215, -0.235], [0.21, -0.248]]
    .reverse().map(([r, y]) => new Vector2(r, y)), 48)
  const vertices = skirtShape.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i), z = vertices.getZ(i)
    const pleat = 1 + 0.075 * Math.cos(12 * Math.atan2(x, z))
    vertices.setXYZ(i, x * pleat, vertices.getY(i), z * pleat * 0.81)
  }
  skirtShape.computeVertexNormals()
  const skirt = new Mesh(skirtShape, paint(navy))
  skirt.castShadow = true
  hips.add(skirt)
  piece(chest, 'round', skin, 0, 0.389, 0, 0.115, 0.13, 0.12)
  for (const side of [-1, 1]) {
    piece(chest, 'block', navy, side * 0.064, 0.313, 0.107, 0.079, 0.19, 0.042).rotation.z = -side * 0.63
    piece(chest, 'block', 0xe7d5bb, side * 0.080, 0.307, 0.132, 0.011, 0.175, 0.012).rotation.z = -side * 0.63
    piece(chest, 'round', 0xab514e, side * 0.037, 0.225, 0.139, 0.089, 0.051, 0.04).rotation.z = side * 0.32
    piece(chest, 'block', 0xa44b49, side * 0.025, 0.177, 0.143, 0.038, 0.097, 0.02).rotation.z = side * 0.31
    piece(chest, 'block', 0xb29c84, side * 0.12, 0.028, 0.11, 0.062, 0.011, 0.023).rotation.z = side * 0.27
  }
  for (const y of [0.03, 0.105]) piece(chest, 'round', 0x81705d, 0, y, 0.139, 0.016, 0.016, 0.012)
  head.position.y = 0.54
  piece(head, 'round', hair, 0, 0.013, -0.023, 0.287, 0.310, 0.253)
  const face=silhouette(head,skin,[[.008,-.141],[.052,-.122],[.092,-.087],[.119,-.036],
    [.126,.023],[.122,.064],[.101,.102],[.04,.133],[.004,.135]],.88)
  face.position.z=.028
  for(let k=0;k<13;k++){
    const a=.96+k*(Math.PI*2-1.92)/12
    const lock=piece(head,'round',k%3?hair:0x42373b,Math.sin(a)*.12,-.022,
      Math.cos(a)*.104-.014,.063,.249,.071)
    lock.rotation.z=-Math.sin(a)*.085
  }
  piece(head, 'round', hair, 0, 0.079, -0.005, 0.284, 0.185, 0.244)
  for (const side of [-1, 1]) {
    piece(head, 'round', hair, side * 0.117, -0.018, 0.032, 0.057, 0.225, 0.119).rotation.z = side * 0.08
    piece(head, 'round', 0xffe9da, side * 0.053, 0.001, 0.123, 0.054, 0.035, 0.015)
    piece(head, 'round', 0x51404a, side * 0.053, 0.002, 0.137, 0.032, 0.036, 0.012)
    piece(head, 'round', 0xfff4dc, side * 0.053 - 0.004, 0.008, 0.145, 0.010, 0.009, 0.006)
    piece(head, 'round', hair, side * 0.054, 0.019, 0.139, 0.050, 0.009, 0.009).rotation.z = side * 0.08
    piece(head, 'round', 0xd89587, side * 0.083, -0.034, 0.109, 0.036, 0.012, 0.011)
  }
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.031
    piece(head, 'round', i % 2 ? hair : 0x403844, x, 0.088 - Math.abs(i) * 0.004, 0.102 - Math.abs(i) * 0.008,
      0.054, 0.119, 0.051).rotation.z = -0.32 + i * 0.07
  }
  piece(head, 'round', skin, 0, -0.03, 0.14, 0.023, 0.027, 0.017)
  piece(head, 'round', 0xa26766, 0, -0.067, 0.12, 0.030, 0.008, 0.008)
  const legs: Group[] = [], knees: Group[] = [], arms: Group[] = []
  for (const side of [-1, 1]) {
    const leg = new Group(), knee = new Group(), arm = new Group()
    hips.add(leg); leg.add(knee); chest.add(arm)
    leg.position.set(side * 0.074, 0, 0); knee.position.y = -0.385
    arm.position.set(side * 0.161, 0.304, 0)
    silhouette(leg,skin,[[.043,-.40],[.049,-.37],[.054,-.31],[.067,-.16],[.060,-.035],[.040,.01]],1.08)
    silhouette(knee,skin,[[.039,-.19],[.054,-.127],[.047,-.046],[.048,-.018],[.046,.02]],1.08)
    silhouette(knee,navy,[[.035,-.352],[.037,-.276],[.048,-.205],[.053,-.148],[.051,-.117]],1.08)
    piece(knee, 'round', boot, 0, -0.355, 0.033, 0.114, 0.115, 0.197)
    const sleeve=silhouette(arm,coat,[[.044,-.30],[.062,-.28],[.069,-.20],[.065,-.14],
      [.058,-.08],[.065,-.02],[.047,.018],[.015,.029]],.97)
    sleeve.rotation.x=-.20
    piece(arm,'pole',0xb79c82,side*.006,-.282,.063,.094,.034,.10)
    piece(arm,'round',skin,side*.006,-.308,.072,.076,.081,.081)
    legs.push(leg); knees.push(knee); arms.push(arm)
  }
  let time = 0, stride = 0, blend = 0
  function pose(dt: number, distance: number, sitting = seated, stroke = 0) {
    time += dt
    chest.rotation.x = .21 * stroke
    skirt.rotation.x = sitting ? -.62 : 0
    skirt.position.z = sitting ? .08 : 0
    if (sitting) {
      hips.position.y = seat.height + 0.083
      const angle = Math.acos((hips.position.y - 0.4125) / 0.385)
      legs.forEach((leg, i) => { leg.rotation.x = -angle; knees[i].rotation.x = angle; arms[i].rotation.x = -0.48 })
      return
    }
    const speed = dt > 0 ? distance / dt : 0
    blend += (Math.min(1, speed / 1.24) - blend) * (1 - Math.exp(-14 * dt))
    stride += distance * Math.PI * 2 / 1.08
    chest.rotation.z = Math.sin(stride) * 0.034 * blend
    chest.position.y = 0.006 * Math.sin(time * 2.3) * (1 - blend)
    head.rotation.y = 0.13 * (1-blend) + 0.055 * Math.sin(time * 0.95) * (1 - blend)
    let stanceHeight = 0
    for (let i = 0; i < 2; i++) {
      const phase = stride + i * Math.PI
      legs[i].rotation.x = -0.51 * Math.sin(phase) * blend
      knees[i].rotation.x = (0.05 + 0.67 * Math.max(0, Math.cos(phase))) * blend
      arms[i].rotation.z = (i === 0 ? 1 : -1)*0.15*(1-blend)
      arms[i].rotation.x = 0.39 * Math.sin(phase) * blend - 0.06
      if (i === 1) arms[i].rotation.x -= 1.23 * stroke
      // Use the lower boot's rotated elliptical sole as the ground contact.
      const shin = legs[i].rotation.x + knees[i].rotation.x
      const soleRadius = Math.hypot(0.0575 * Math.cos(shin), 0.0985 * Math.sin(shin))
      const heelDepth = 0.385 * Math.cos(legs[i].rotation.x) + 0.355 * Math.cos(shin) + 0.033 * Math.sin(shin)
      stanceHeight = Math.max(stanceHeight, heelDepth + soleRadius)
    }
    hips.position.y = stanceHeight
  }
  pose(0, 0)
  return { root, pose }
}
