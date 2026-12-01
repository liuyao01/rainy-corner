import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, Vector3 } from 'three'
import { paint, randomSource, workshop } from './art.ts'
import { roofCover as e, shop } from './layout.ts'

// Straight ridge and two shallow pitches over a timber gable.
export function slateRoof() {
  const positions: number[] = [], colors: number[] = []
  const random = randomSource(230)
  const zMid = (e.front + e.back) / 2
  const corners = [[e.left, e.front], [e.right, e.front], [e.right, e.back], [e.left, e.back]]
  const rise = 1.07
  const ridge = [[e.left, zMid], [e.right, zMid], [e.right, zMid], [e.left, zMid]]
  const slates = [0x343d50, 0x40495b, 0x3b4356, 0x454d60, 0x51576a]
  function quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, tint: number) {
    const color = new Color(tint)
    for (const p of [a, b, c, a, c, d]) { positions.push(p.x, p.y, p.z); colors.push(color.r, color.g, color.b) }
  }
  for (const side of [0, 2]) {
    const next = (side + 1) % 4
    function point(u: number, t: number, lift = 0) {
      const x0 = corners[side][0] * (1 - u) + corners[next][0] * u
      const z0 = corners[side][1] * (1 - u) + corners[next][1] * u
      const x1 = ridge[side][0] * (1 - u) + ridge[next][0] * u
      const z1 = ridge[side][1] * (1 - u) + ridge[next][1] * u
      return new Vector3(x0 * (1 - t) + x1 * t, shop.height + rise * t + lift, z0 * (1 - t) + z1 * t)
    }
    for (let row = 0; row < 9; row++) {
      const lo = row / 9, hi = (row + 1) / 9
      quad(point(0, lo), point(1, lo), point(1, hi), point(0, hi), 0x202b39)
      const pieces = Math.max(2, Math.round(point(0, lo).distanceTo(point(1, lo)) / 0.37))
      const shift = row % 2 * 0.5
      for (let i = -1; i < pieces; i++) {
        const l = Math.max(0, (i + shift) / pieces) + 0.0015, r = Math.min(1, (i + 1 + shift) / pieces) - 0.0015
        if (r <= l) continue
        const lift = 0.035 + random() * 0.014
        const pigment=slates[Math.floor(random()*slates.length)]
        for(let strip=0;strip<4;strip++){
          const x0=l+(r-l)*strip/4,x1=l+(r-l)*(strip+1)/4
          const curve=(u:number)=>.009*(1+Math.cos(u*Math.PI/2))
          const c0=curve(strip),c1=curve(strip+1)
          const a=point(x0,lo,lift+c0),b=point(x1,lo,lift+c1)
          quad(a,b,point(x1,hi-.002,.032+c1),point(x0,hi-.002,.032+c0),pigment)
          quad(point(x0,lo),point(x1,lo),b,a,0x313a47)
        }
      }
    }
    quad(point(0, 0, -0.11), point(1, 0, -0.11), point(1, 0), point(0, 0), 0x343139)
  }
  for (const x of [shop.left, shop.right]) {
    quad(new Vector3(x, shop.height - 0.08, e.front), new Vector3(x, shop.height + rise, zMid),
      new Vector3(x, shop.height - 0.08, e.back), new Vector3(x, shop.height - 0.08, e.front), 0xa68e74)
  }
  quad(new Vector3(e.left, shop.height + rise + 0.055, zMid + 0.08), new Vector3(e.right, shop.height + rise + 0.055, zMid + 0.08),
    new Vector3(e.right, shop.height + rise + 0.055, zMid - 0.08), new Vector3(e.left, shop.height + rise + 0.055, zMid - 0.08), 0x505774)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.computeVertexNormals()
  const material = paint(0xffffff)
  material.side = DoubleSide
  material.vertexColors = true
  const roof = new Mesh(geometry, material)
  roof.name = 'gabled-tile-roof'
  roof.castShadow = roof.receiveShadow = true
  const trim=workshop()
  const angle=Math.atan2(rise,(e.front-e.back)/2)
  for(let j=0;j<31;j++){
    const x=e.left+(j+.5)*(e.right-e.left)/31
    trim.part('pole',0x535d6d,x,shop.height+rise+.069,zMid,.142,.181,.14,0,0,Math.PI/2)
  }
  for(let i=0;i<260;i++){
    const x=e.left+random()*(e.right-e.left), z=zMid+random()*(e.front-zMid)
    if(random()>.31+(x-e.left)*.10) continue
    const y=shop.height+rise*(e.front-z)/(e.front-zMid)+.063
    trim.part('flower',i%3?0xd39cb5:0xf1c0cd,x,y,z,.031+random()*.034,.054,.04,-Math.PI/2+angle,0,random()*6)
  }
  roof.add(trim.finish('wet-tile-rolls-and-petals'))
  return roof
}
