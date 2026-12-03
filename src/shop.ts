import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, Shape, TorusGeometry, PointLight, Vector3 } from 'three'
import { lampHalo, paint, randomSource, shapes, workshop, type Workshop } from './art.ts'
import { crateRack, door, pier, platform, seat, shop, walkway, waterLevel, windowOpening } from './layout.ts'
import { slateRoof } from './roof.ts'

const beam = 0x493e32, plank = 0x65583e
const boards = [0x5a503c, 0x665943, 0x726349, 0x544d3a, 0x696347]
const slate = [0x83776c, 0x8d8073, 0x7b7776, 0x68686b, 0x918579]
const masonry = [0x586563, 0x655f52, 0x6d7267, 0x50625e, 0x707065]

function waterfront(s: Workshop) {
  const random = randomSource(763)
  const b = s.part
  const width = platform.right - platform.left, depth = platform.front - platform.back
  b('block', 0x384a49, 0.2, waterLevel / 2 - 0.04, -0.995, width, -waterLevel + 0.04, depth)
  for (let row = 0; row < 14; row++) {
    const z = platform.back + (row + 0.5) * depth / 14
    let left = platform.left
    while (left < platform.right - 0.01) {
      const size = Math.min(platform.right - left, 0.38 + random() * 0.49)
      const x = left + size / 2
      b('block', slate[Math.floor(random() * slate.length)], x, -0.048, z, size - 0.015, 0.096, depth / 14 - 0.014)
      left += size
    }
  }
  for (let i = 0; i < 13; i++) {
    const x = platform.left + (i + 0.5) * width / 13
    b('block', masonry[i % 5], x, -0.76, platform.front - 0.045, width / 13 - 0.017, 1.43, 0.14, 0, 0, (random() - 0.5) * 0.016)
  }
  for (let i = 0; i < 10; i++) b('block', masonry[(i + 2) % 5], platform.left + 0.045, -0.76,
    platform.back + (i + 0.5) * depth / 10, 0.14, 1.43, depth / 10 - 0.016)
  // Staggered river-facing courses and a coping line break up the high stone face.
  for (let row = 0; row < 3; row++) {
    for (let i = -1; i < 12; i++) {
      const start = Math.max(platform.left, platform.left + (i + 0.5 * (row % 2)) * width / 12)
      const end = Math.min(platform.right, platform.left + (i + 1 + 0.5 * (row % 2)) * width / 12)
      if (end - start < 0.02) continue
      b('block', masonry[(i + 4 + row) % 5], (start + end) / 2, -0.30 - row * 0.37, platform.front + 0.026,
        end - start - 0.017, 0.352, 0.095)
    }
  }
  b('block', 0x817d70, 0.2, -0.07, platform.front + 0.025, width, 0.095, 0.13)
  // The old stone path continues to the foot of the lane.
  const widthWest = walkway.right-walkway.left
  b('block',0x575954,walkway.left+widthWest/2,-0.41,-.1,widthWest,.72,3.0)
  for(let row=0;row<7;row++) for(let col=0;col<3;col++)
    b('block',slate[(row+col)%5],walkway.left+(col+.5)*widthWest/3,-.053,walkway.back+(row+.5)*3/7,
      widthWest/3-.013,.106,3/7-.013)
  const span = pier.right - pier.left, run = pier.front - pier.back
  const infill = platform.left-pier.right, inset = platform.front-walkway.front
  const midZ = walkway.front + inset/2
  b('block',masonry[1],pier.right+infill/2,-.58,midZ,infill,1.06,inset)
  for(let i=0;i<2;i++)
    b('block',slate[i],pier.right+(i+.5)*infill/2,-.048,midZ,infill/2-.008,.096,inset-.006)
  b('block',0x817d70,pier.right+infill/2,-.07,platform.front+.025,infill,.095,.13)
  const center = (pier.left + pier.right) / 2, spacing = run / 20
  for (const x of [pier.left + .16, pier.right - .16]) {
    b('block', beam, x, -.16, pier.back + run / 2, .14, .19, run)
    for (const t of [.08, .55, .94])
      b('pole', 0x524238, x, -.61, pier.back + run*t, .18, 1.14, .18)
  }
  for (let i = 0; i < 20; i++) {
    const z = pier.back + (i + .5)*spacing
    b('block', boards[Math.floor(random()*boards.length)], center, -.041, z, span, .082, spacing-.007)
    for (const x of [pier.left+.16, pier.right-.16])
      b('pole', 0x494648, x, .001, z, .022, .004, .022)
  }
  for(let i=0;i<150;i++) {
    const x=platform.left+random()*width, y=-.16-random()*.56
    if(Math.sin(x*3.4+y*5)>0.2) b('stone',i%3?0x4e6648:0x708057,x,y,platform.front+.074,.13+random()*.17,.06+random()*.08,.04,0,0,random())
  }

}

function sideDoor() {
  const panel = workshop(), glazing = workshop()
  const b = panel.part, w = glazing.part
  const pivot = new Group()
  pivot.name = 'side-door'
  pivot.position.set(door.x, 0, door.z - door.width / 2)
  const center = door.width / 2
  b('block', 0x74533e, 0, 1.04, center, 0.12, 2.08, door.width)
  w('block', 0xe8b87a, -0.067, 1.41, center, 0.018, 1.06, 0.78)
  for (const dz of [-0.46, -0.15, 0.15, 0.46]) b('block', beam, -0.087, 1.44, center + dz, 0.05, 1.11, 0.045)
  for (const y of [0.88, 1.25, 1.64, 1.98]) b('block', beam, -0.092, y, center, 0.05, 0.048, 0.93)
  b('round', 0xe7bc79, -0.145, 0.96, center + 0.37, 0.074, 0.072, 0.074)
  pivot.add(panel.finish('door-panel'), glazing.finish('door-glass', 0x3b271a))
  return pivot
}

function joinery(s: Workshop, warm: Workshop) {
  const b = s.part, w = warm.part
  b('block', beam, 0, 1.22, shop.back, 4.8, 2.44, 0.14)
  b('block', 0x746247, shop.right, 1.22, -1.55, 0.15, 2.44, 3.1)
  // Alternate the board direction in adjacent parquet squares.
  b('block', 0x44392f, 0, -.025, -1.55, 4.8, .064, 3.1)
  const floorTones = [0x896e53, 0x92775b, 0x84694f, 0x8d7255, 0x967b60]
  const tileWidth = (shop.right - shop.left) / 6, tileDepth = (shop.front - shop.back) / 4
  for (let row = 0; row < 4; row++) for (let col = 0; col < 6; col++) {
    const alongX = (row + col) % 2 === 0
    for (let strip = 0; strip < 3; strip++) {
      const offset = (strip - 1) / 3
      const x = shop.left + (col + .5 + (alongX ? 0 : offset)) * tileWidth
      const z = shop.back + (row + .5 + (alongX ? offset : 0)) * tileDepth
      b('block', floorTones[(row * 3 + col * 2 + strip) % floorTones.length], x, .012, z,
        alongX ? tileWidth - .014 : (tileWidth - .014) / 3 - .002, .010,
        alongX ? (tileDepth - .014) / 3 - .002 : tileDepth - .014)
    }
  }
  for (let i = 0; i < 25; i++) b('block', boards[i % 5], -2.3 + i * 0.192, 0.39, 0, 0.185, 0.78, 0.13)
  for (let i = 0; i < 16; i++) {
    const z = -0.1 - i * 0.194
    if (Math.abs(z - door.z) > door.width / 2) b('block', boards[(i + 2) % 5], shop.left, 0.39, z, 0.14, 0.78, 0.185)
  }
  for (const x of [shop.left, shop.right]) b('block', beam, x, 1.2, 0, 0.16, 2.4, 0.18)
  for (const y of [0.08, 0.82, 2.27, 2.43]) {
    b('block', beam, 0, y, 0, 4.92, 0.105, 0.17)
    for (const [start, end] of [[shop.back, door.z - door.width / 2], [door.z + door.width / 2, shop.front]]) {
      b('block', beam, shop.left, y, (start + end) / 2, 0.16, 0.09, end - start)
    }
  }
  b('block', 0xab8550, 0, windowOpening.sill, -.02, 4.65, .09, .68)
  // A recessed, glazed entrance in the west gable, framed from sill to lintel.
  for (const sign of [-1, 1]) b('block', beam, door.x - 0.08, 1.07, door.z + sign * 0.57, 0.17, 2.14, 0.11)
  b('block', beam, door.x - 0.09, 2.20, door.z, 0.25, 0.15, 1.31)
  for (const z of [-2.64, -0.52]) {
    w('block', 0xca9e6b, shop.left, 1.55, z, 0.085, 1.29, 0.87)
    b('block', beam, shop.left - 0.063, 1.55, z, 0.055, 1.3, 0.045)
    for (const y of [1.12, 1.68, 2.18]) b('block', beam, shop.left - 0.065, y, z, 0.056, 0.045, 0.92)
  }
  for (const x of [-2.16, 2.16]) {
    b('block', beam, x, 1.56, 0, 0.09, 1.42, 0.15)
    b('block', beam, x - Math.sign(x) * 0.19, 2.03, 0, 0.07, 0.63, 0.12, 0, 0, -Math.sign(x) * 0.7)
  }
  // A lit rear wall, staggered shelves and individually shaped stock give both windows depth.
  const interiorWood = 0xc29469
  w('block', interiorWood, shop.right - .084, 1.29, -1.55, .024, 2.34, 2.96)
  w('block', interiorWood, 0, 1.29, -2.99, 4.51, 2.34, 0.08)
  for (let row = 0; row < 3; row++) {
    w('block', 0xa36d3f, 0, 0.72 + row * 0.55, -2.68, 4.45, 0.08, 0.51)
    for (let i = 0; i < 16; i++) {
      const x = -2.0 + i * 0.267, base = 0.76 + row * 0.55
      const tint = [0x748e72, 0xc0784d, 0xcdbb86, 0x718e94, 0x996254][(row * 3 + i) % 5]
      w('pot', tint, x, base + 0.12, -2.62, 0.15, 0.24, 0.15)
      w('pole', 0xc9a777, x, base + 0.265, -2.62, 0.10, 0.055, 0.10)
    }
  }
  // Two little prints above the wall shelf: the counter cat and a river fish.
  for (const [index, z] of [-1.65, -.91].entries()) {
    const y = 2.01, x = shop.right - .12
    b('block', beam, x, y, z, .04, .46, .50)
    b('block', index ? 0xb7d0c4 : 0xe5cba4, x - .024, y, z, .013, .40, .44)
    const face = x - .039
    if (index === 0) {
      for (const side of [-1, 1])
        b('cone', 0xb2815e, face, y + .073, z + side * .082, .019, .11, .102, side * .19)
      b('round', 0xc59369, face - .009, y, z, .026, .19, .25)
      for (const side of [-1, 1])
        b('round', beam, face - .024, y + .012, z + side * .052, .011, .025, .020)
      b('round', 0x975952, face - .025, y - .028, z, .012, .025, .035)
    } else {
      b('cone', 0xbc765b, face, y, z - .109, .022, .12, .115, Math.PI / 2)
      b('round', 0xd89569, face - .007, y, z + .018, .028, .15, .23)
      b('round', beam, face - .023, y + .018, z + .078, .011, .023, .023)
      for (let n = 0; n < 2; n++)
        b('round', 0xf0dfbb, face, y + .048 + n * .046, z + .144, .014, .026, .026)
    }
  }
  const rackX = (crateRack.left + crateRack.right) / 2
  const rackZ = (crateRack.back + crateRack.front) / 2
  const rackDepth = crateRack.front - crateRack.back
  for (const x of [crateRack.left + .02, crateRack.right - .02])
    for (const z of [crateRack.back + .025, crateRack.front - .025])
      b('block', beam, x, .79, z, .04, 1.55, .05)
  for (const height of [.07, .94, 1.48]) {
    b('block', plank, rackX, height, rackZ, crateRack.right - crateRack.left, .055, rackDepth)
    if (height < .1) continue
    for (let i = 0; i < 7; i++) {
      const z = crateRack.back + (i + .5) * rackDepth / 7
      const tint = [0x738f8b, 0xb86e4e, 0x8d985f, 0xc3a371][(i + Math.round(height * 10)) % 4]
      w('pot', tint, rackX, height + .123, z, .135, .19, .14)
      w('pole', 0xc4ab77, rackX, height + .235, z, .09, .032, .095)
    }
  }
  for (let i = 0; i < 5; i++) {
    const z = crateRack.back + (i + .5) * rackDepth / 5
    b('block', 0xa67c4e, rackX, .3175, z, .35, .44, rackDepth / 5 - .016)
    b('block', 0x674b36, rackX - .185, .3775, z, .024, .029, .071)
  }
  // Sliding glazed lights at the ends leave a clear serving bay in the middle.
  for(const sign of [-1,1]){
    const cx=sign*1.92
    for(const dx of [-.39,0,.39]) b('block',beam,cx+dx,1.55,.065,.045,1.32,.07)
    for(const y of [.95,1.40,1.87,2.19]) b('block',beam,cx,y,.065,.81,.044,.07)
  }
  for(let i=0;i<4;i++){
    const x=-1.35+i*.29
    b('pole',0xa89c84,x,1.94,-2.30,.021,.36,.021)
    b('round',0x998c75,x,1.72,-2.30,.095,.135,.04)
  }
  for(let i=0;i<8;i++){
    const x=-1.82+i*.47
    b('block',0xede0b4,x,1.74,-2.39,.14,.083,.014)
    b('block',0x65584d,x,1.75,-2.379,.09,.008,.009)
  }
  const stock=randomSource(938)
  for(let row=0;row<3;row++) for(let i=0;i<12;i++){
    const x=-1.90+i*.33+(stock()-.5)*.12,y=.76+row*.55,h=.15+stock()*.14
    const tint=[0x98aaa0,0xbb8c69,0x8b8b71,0xbdab8d,0x987261][i%5]
    b('pole',tint,x,y+h/2,-2.42,.11,h,.11)
    b('pole',0x705848,x,y+h+.018,-2.42,.09,.036,.09)
    b('block',0xe6d7ac,x,y+h*.47,-2.36,.084,h*.39,.009)
  }
  b('block', 0x995947, 0.58, 0.91, 0.11, 0.44, 0.018, 0.45)
  b('block', 0x8f5141, 0.58, 0.66, 0.337, 0.44, 0.50, 0.025)
  b('block', 0xd0a568, 0.58, 0.46, 0.357, 0.40, 0.019, 0.01)
  for (const [x, color] of [[-1.79, 0x709ca4], [1.64, 0x668e9a], [1.94, 0xb57250]]) {
    w('pot', color, x, 1.015, 0.09, 0.21, 0.23, 0.21)
    w('pole', 0xdbbb82, x, 1.15, 0.09, 0.15, 0.05, 0.15)
  }
  b('block', 0x997951, seat.x, seat.height - 0.03, seat.z, 0.51, 0.06, 0.48)
  b('block', 0x80664a, seat.x, 0.68, seat.z - 0.22, 0.49, 0.38, 0.06)
  for (const dx of [-0.19, 0.19]) for (const dz of [-0.18, 0.18])
    b('block', beam, seat.x + dx, 0.21, seat.z + dz, 0.055, 0.42, 0.055)
}

function catEar() {
  const outline = new Shape()
  outline.moveTo(-.064, -.025)
  outline.bezierCurveTo(-.036, -.048, .040, -.046, .061, -.022)
  outline.bezierCurveTo(.065, .005, .048, .050, .043, .079)
  outline.bezierCurveTo(.042, .089, .036, .092, .030, .087)
  outline.bezierCurveTo(.004, .072, -.052, .030, -.064, -.025)
  const rim = outline.getPoints(7)
  rim.pop() // The final curve returns to the first vertex.
  const vertices:number[] = [], colors:number[] = [], triangles:number[] = []
  // Follow the convex back over the rolled fur rim and into the shallow ear bowl.
  const rings = [[.01,-.033,0x524640],[.69,-.026,0x524640],[1,.005,0x69564c],
    [.95,.022,0x997d69],[.77,.026,0xc7a38c],[.62,.014,0xbd9185],[.01,.001,0x9e726c]]
  for(const [scale,depth,tint] of rings){
    const pigment = new Color(tint)
    for(const point of rim){
      const y=.018+(point.y-.018)*scale
      vertices.push(point.x*scale, y, depth-y*.20)
      colors.push(pigment.r,pigment.g,pigment.b)
    }
  }
  for(let ring=0;ring<rings.length-1;ring++){
    for(let i=0;i<rim.length;i++){
      const a=ring*rim.length+i, b=ring*rim.length+(i+1)%rim.length
      triangles.push(a,b,b+rim.length,a,b+rim.length,a+rim.length)
    }
  }
  const last=(rings.length-1)*rim.length
  for(let i=1;i<rim.length-1;i++) triangles.push(0,i+1,i,last,last+i,last+i+1)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3))
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  geometry.setIndex(triangles)
  geometry.computeVertexNormals()
  const material=paint(0xffffff)
  material.vertexColors=true
  const ear=new Mesh(geometry,material)
  ear.castShadow=ear.receiveShadow=true
  return ear
}

// A continuous tapered skin follows each bent limb from its socket to its paw.
function catFurCurve(radii: number[], tint: number, guide: Vector3) {
  const sides = 10, rings = radii.length
  const positions = new Float32BufferAttribute(new Float32Array(rings * sides * 3), 3)
  const indices: number[] = []
  for (let row = 0; row < rings - 1; row++) for (let side = 0; side < sides; side++) {
    const a = row * sides + side, b = row * sides + (side + 1) % sides
    indices.push(a, b, a + sides, b, b + sides, a + sides)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', positions)
  geometry.setIndex(indices)
  const mesh = new Mesh(geometry, paint(tint))
  mesh.castShadow = mesh.receiveShadow = true
  const tangent = new Vector3(), normal = new Vector3(), across = new Vector3(), point = new Vector3()
  function bend(root: Vector3, joint: Vector3, tip: Vector3) {
    for (let row = 0; row < rings; row++) {
      const t = row / (rings - 1), u = 1 - t
      point.copy(root).multiplyScalar(u*u).addScaledVector(joint, 2*u*t).addScaledVector(tip, t*t)
      tangent.subVectors(joint, root).multiplyScalar(u).addScaledVector(tip, t).addScaledVector(joint, -t).normalize()
      normal.crossVectors(guide, tangent).normalize()
      across.crossVectors(tangent, normal)
      for (let side = 0; side < sides; side++) {
        const angle = 2 * Math.PI * side / sides
        const x = radii[row] * Math.cos(angle), y = radii[row] * Math.sin(angle)
        positions.setXYZ(row*sides + side, point.x + x*normal.x + y*across.x,
          point.y + x*normal.y + y*across.y, point.z + x*normal.z + y*across.z)
      }
    }
    positions.needsUpdate = true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
  }
  return { mesh, bend }
}

export function buildShop() {
  const world = new Group(), s = workshop(), warm = workshop(), shore = workshop()
  const entrance = sideDoor()
  world.add(entrance)
  waterfront(shore)
  joinery(s, warm)
  const b = s.part
  b('block', 0x505261, door.x - 0.17, 2.29, door.z, 0.56, 0.07, 1.45, 0, 0, 0.15)
  // Service-window lamp and a small bracket light by the shop door.
  for (const [x, z, y] of [[2.19, 0.22, 2.12], [door.x - 0.20, -0.76, 1.95]]) {
    b('block', beam, x, y + 0.39, z - 0.12, 0.08, 0.065, 0.42)
    b('pole', beam, x, y + 0.24, z, 0.025, 0.3, 0.025)
    b('cone', 0x393831, x, y + 0.11, z, 0.38, 0.14, 0.38)
    warm.part('pot', 0xffc86d, x, y - 0.02, z, 0.25, 0.18, 0.25)
    b('pole', beam, x, y - 0.14, z, 0.17, 0.05, 0.17)
  }
  // A curled shop cat has its own transform for later interaction.
  const cat = workshop()
  const cream = 0xe4cbb0, patch = 0x413a38
  const ribs = workshop()
  ribs.part('round', cream, 0.025, 0.14, 0, 0.58, 0.26, 0.30)
  ribs.part('round', patch, 0.094, 0.194, -0.032, 0.40, 0.20, 0.25)
  ribs.part('round', 0xbb8057, 0.21, 0.13, 0.022, 0.20, 0.18, 0.25)
  cat.part('round', cream, -0.20, 0.17, 0.055, 0.252, 0.225, 0.23)
  for (const x of [-0.29, -0.12]) {
    cat.part('round', patch, x * 0.57 - 0.091, 0.182, 0.159, 0.042, 0.009, 0.012)
  }
  cat.part('round', 0xa66a63, -0.21, 0.156, 0.172, 0.031, 0.020, 0.023)
  for (const side of [-1, 1]) {
    const cheek = -.208 + side * .036
    cat.part('round', 0xf0dac0, cheek, .145, .155, .077, .050, .051)
    for (let line = 0; line < 3; line++) {
      const y = .149 - line * .009
      cat.twig(0xcbb7a0, new Vector3(cheek + side*.014, y, .172),
        new Vector3(cheek + side*(.086 + line*.005), y + .010 - line*.009, .180), .0024)
    }
  }
  const sleepingCat = new Group()
  sleepingCat.name = 'counter-cat'
  const head = cat.finish('cat-head')
  const limbs: {front: boolean; side: number; curve: ReturnType<typeof catFurCurve>; paw: Group}[] = []
  for (const front of [true, false]) for (const side of [-1, 1]) {
    const curve = catFurCurve(front ? [.047,.053,.049,.041,.034,.029,.024,.019] :
      [.064,.073,.068,.056,.042,.032,.026,.020], !front && side < 0 ? patch : cream, new Vector3(0,0,1))
    const foot = workshop()
    foot.part('round', cream, -.014, 0, 0, .097, .046, .064)
    for (const toe of [-1,0,1]) foot.part('round', 0xead3b8, -.043, -.004, toe*.016, .040,.029,.023)
    const paw = foot.finish('cat-paw')
    sleepingCat.add(curve.mesh, paw)
    limbs.push({ front, side, curve, paw })
  }
  const tail = catFurCurve([.040,.043,.042,.040,.038,.036,.034,.031,.028,.024,.017,.004],
    0x946d53, new Vector3(0,1,0))
  sleepingCat.add(tail.mesh)
  const socket = new Vector3(), joint = new Vector3(), ankle = new Vector3()
  const rightEar=catEar(), leftEar=rightEar.clone()
  rightEar.position.set(-.133,.249,.064)
  leftEar.position.set(-.267,.249,.064)
  leftEar.scale.x=-1
  rightEar.rotation.y=.12
  leftEar.rotation.y=-.26
  const chest = ribs.finish('sleeping-cat-ribcage')
  head.add(leftEar, rightEar)
  sleepingCat.add(head, chest)
  let petStarted: number | undefined
  let callCount = 0
  let limbsAtRest = false
  sleepingCat.position.set(-0.09, 0.9, 0.12)
  sleepingCat.scale.setScalar(1.19)
  // Freestanding menu easel, drawn in chalk strokes on both the board and the door plaque.
  function cafeSign(x:number,y:number,z:number,w:number,h:number,angle:number) {
    const plate=workshop(), ink=0xe4dbc0, front=.045
    plate.part('block',0x977957,0,0,0,w,h,.065)
    plate.part('block',0x34373a,0,0,.034,w-.055,h-.056,.015)
    function stroke(ax:number,ay:number,bx:number,by:number) {
      plate.twig(ink,new Vector3(ax*w,ay*h,front),new Vector3(bx*w,by*h,front),w*.020)
    }
    const cup=[[-.21,.07],[-.16,-.10],[-.10,-.15],[.09,-.15],[.16,-.10],[.20,.07],[-.21,.07]]
    for(let i=1;i<cup.length;i++)stroke(cup[i-1][0],cup[i-1][1],cup[i][0],cup[i][1])
    stroke(.18,.045,.27,.04);stroke(.27,.04,.25,-.045);stroke(.25,-.045,.17,-.07)
    stroke(-.24,-.19,.23,-.19);stroke(-.02,.12,.026,.195);stroke(.026,.195,-.025,.255)
    for(let i=0;i<6;i++)stroke(-.23+i*.085,-.33,-.19+i*.085,-.32)
    const sign=plate.finish('chalk-cup-sign');sign.position.set(x,y,z);sign.rotation.y=angle;world.add(sign)
  }
  cafeSign(-1.41,.44,.49,.55,.70,-.12)
  for(const dx of [-.23,.23]){
    b('block',plank,-1.41+dx,.23,.40,.046,.47,.057,-.16)
    b('block',plank,-1.41+dx,.22,.30,.048,.49,.05,.29)
  }
  cafeSign(door.x-.12,1.43,door.z-.89,.47,.60,-Math.PI/2)
  const sideLight=new PointLight(0xffac5f,5,4)
  sideLight.position.set(-2.83,1.93,-1.42)
  const glowByDoor=lampHalo(0xffbe71,.71)
  glowByDoor.position.set(door.x-.25,1.95,-.72)
  world.add(sideLight,glowByDoor)
  // Exposed bargeboards and the king post define the west gable from the quay.
  for(const sign of [-1,1]) {
    s.twig(beam,new Vector3(shop.left-.13,3.49,-1.5),
      new Vector3(shop.left-.13,2.47,-1.5+sign*1.96),.11)
  }
  b('block',beam,shop.left-.11,2.92,-1.5,.15,.89,.14)
  b('block',beam,shop.left-.12,2.49,-1.5,.16,.16,3.79)
  const cupMaterial=paint(0xd5cbb2)
  for(const [x,z] of [[-1.19,.11],[1.37,.15]]){
    const cup=new Mesh(shapes.pot,cupMaterial)
    cup.scale.set(.14,.13,.14);cup.position.set(x,.961,z);world.add(cup)
    const rim=new Mesh(new TorusGeometry(.045,.009,6,12),cupMaterial)
    rim.scale.x=.79;rim.position.set(x+.067,.97,z);world.add(rim)
    const tea=new Mesh(shapes.pole,paint(0x513829))
    tea.scale.set(.12,.006,.12);tea.position.set(x,1.028,z);world.add(tea)
  }
  const light = new PointLight(0xffbd76, 10, 6)
  light.position.set(0.6, 1.76, -1.37)
  const glow = new Mesh(shapes.round, paint(0xffebad, 0xffc478))
  glow.scale.set(0.33, 0.15, 0.33)
  glow.position.copy(new Vector3(0.6, 2.22, -1.35))
  const roof = slateRoof()
  world.add(shore.finish('stone-quay', 0, true), s.finish('shop-joinery'), warm.finish('window-display', 0x3b271a),
    roof, sleepingCat, light, glow)
  const shopScene = Object.assign(world, {
    setCutaway(active: boolean) { roof.visible = !active },
    doorHandle(target: Vector3) {
      return entrance.localToWorld(target.set(-.145, .96, door.width / 2 + .37))
    },
    setDoor(angle: number) { entrance.rotation.y = angle },
    catAnchor(target: Vector3) { return sleepingCat.localToWorld(target.set(0, .36, 0)) },
    catResting() { return petStarted === undefined },
    pet(time: number) {
      if (petStarted !== undefined) return
      petStarted = time
      callCount = 0
    },
    update(time: number) {
      const age = petStarted === undefined ? 0 : time - petStarted
      const ease = (value: number) => {
        const t = Math.max(0, Math.min(1, value))
        return t * t * (3 - 2 * t)
      }
      const standing = ease(age / .90) * (1 - ease((age - 5.15) / 1.0))
      const stretch = ease((age - .65) / .95) * (1 - ease((age - 2.28) / .78))
      const breath = (1 - Math.cos(time * 1.55)) / 2
      chest.scale.set(1 + .10 * stretch, 1 + .045 * breath, 1 + .025 * breath)
      chest.position.set(-.020 * stretch, .127 * standing - .047 * stretch, 0)
      chest.rotation.z = .34 * stretch
      if (limbsAtRest && petStarted === undefined) return 0
      limbsAtRest = petStarted === undefined || age >= 6.15
      chest.updateMatrix()
      head.position.set(-.086 * stretch, .135 * standing - .132 * stretch, 0)
      head.rotation.z = .07 * stretch
      rightEar.rotation.z = -.09 * standing
      leftEar.rotation.z = .08 * standing
      // Sleeping limbs are tucked into the coat. As the hips rise, the same skin unfolds.
      for (const {front, side, curve, paw} of limbs) {
        const reach = ease((age - .70 - (side + 1) * .10) / .88) * (1 - ease((age - 2.35) / .75))
        socket.set(front ? -.145 : .178, front ? .142 : .150, side * .081).applyMatrix4(chest.matrix)
        const x = front ? -.196 - .145 * reach : .156 + .046 * standing
        paw.position.set(x + side*.012, .023, side * (front ? .095 : .083))
        ankle.copy(paw.position)
        ankle.x += .015
        ankle.y += .012
        joint.set(front ? socket.x + .035 - .061 * reach : socket.x - .113 + .030 * standing,
          ankle.y + (socket.y - ankle.y) * (front ? .42 : .53), socket.z + side*.034)
        curve.bend(socket, joint, ankle)
      }
      socket.set(.237,.144,.025).applyMatrix4(chest.matrix)
      joint.set(.40 + .10*standing, .067 + .49*standing, .17)
      ankle.set(.083 + .29*standing, .051 + .45*standing, .139)
      tail.bend(socket, joint, ankle)
      if (petStarted !== undefined && age >= 6.15) petStarted = undefined
      if (callCount < 2 && age >= (callCount === 0 ? 2.68 : 4.04)) {
        callCount++
        return callCount
      }
      return 0
    },
  })
  shopScene.update(0)
  return shopScene
}
