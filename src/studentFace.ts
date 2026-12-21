import { skinTones, studentToon } from './studentToon.ts'
import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Group, LatheGeometry, MathUtils, Mesh, MeshLambertMaterial, Vector2, Vector3 } from 'three'

// Radius at each height, from the chin to the crown.
const outline = [
  [-.142, 0], [-.128, .034], [-.106, .061], [-.083, .079], [-.057, .098],
  [-.031, .112], [0, .118], [.032, .12], [.078, .115], [.119, .089], [.142, .042], [.148, 0],
]

function radius(y: number) {
  const i = outline.findIndex(([height]) => height >= y)
  if (i <= 0) return 0
  const [bottom, a] = outline[i - 1], [top, b] = outline[i]
  const slope = (left: number, right: number) =>
    (outline[right][1] - outline[left][1]) / (outline[right][0] - outline[left][0])
  const span = top - bottom, t = (y - bottom) / span
  const m0 = span * slope(Math.max(0, i - 2), i)
  const m1 = span * slope(i - 1, Math.min(outline.length - 1, i + 1))
  return (1 - t) * a + t * b + t * (1 - t) * ((1 - t) * (m0 - b + a) + t * (b - a - m1))
}

function relief(x: number, y: number) {
  const hill = (cx: number, cy: number, w: number, h: number) =>
    Math.exp(-(((Math.abs(x) - cx) / w) ** 2 + ((y - cy) / h) ** 2))
  // Keep the tip narrow, but spread the bridge into the brow above eye level.
  // Use the same surface for the skin, brows and eyelids.
  const spread = MathUtils.smoothstep(y, -.043, .005)
  const bridgeWidth = .014 + .008 * spread + .027 * MathUtils.smoothstep(y, -.009, .022)
  const bridge = .014 * hill(0, -.022, bridgeWidth, .037)
    * (1 - .18 * spread * hill(0, -.016, .070, .017))
  const brow = .0027 * hill(0, .011, bridgeWidth, .027)
  const forehead = .0065 * hill(0, .035, .058, .036)
  const rootDip = .0052 * hill(0, -.002, bridgeWidth, .020)
  const profile = (forehead - rootDip) * MathUtils.smoothstep(y,-.034,-.019)
    * (1 - MathUtils.smoothstep(y,.055,.082))
  const tip = .014 * hill(0, -.046, .012, .011)
  return bridge + brow + profile + tip + .002 * hill(.012, -.048, .009, .009)
    + .0045 * hill(.047, .015, .031, .014) - .003 * hill(.045, -.012, .029, .016)
    + .0075 * hill(.061, -.033, .040, .032) + .002 * hill(0, -.073, .024, .018)
}

// Width and profile depth are independent: the cheeks can narrow towards
// the mouth while the lip and chin still follow one shallow convex arc.
function frontDepth(y: number) {
  const lowerFace = .025 * Math.exp(-(((y + .080) / .046) ** 2))
  const forehead = .007 * Math.exp(-(((y - .024) / .062) ** 2))
  return .89 * radius(y) + lowerFace - forehead
}

function cheekWidth(y: number) {
  return radius(y) + .009 * Math.exp(-(((y + .068) / .033) ** 2))
}

function orbitalDepth(cosine: number, y: number) {
  // A shallow front plane carries both eyes; its sides turn back to the temples.
  const flatten = .52 * Math.exp(-(((y + .005) / .052) ** 2))
  return frontDepth(y) * cosine * (1 + flatten * (1 - cosine))
}

function surface(x: number, y: number) {
  const cosine = Math.sqrt(Math.max(0, 1 - (x / cheekWidth(y)) ** 2))
  return .018 + orbitalDepth(cosine, y) + relief(x, y)
}

// Compress the depth behind the temples while leaving the facial plane fixed.
export function posteriorDepth(z: number) {
  return z + .11 * Math.max(0, .070 - z)
}

export function buildStudentFace(skin: number) {
  const face = new Group()
  face.name = 'student-face'
  // At each section the front follows the chin and the sides rise toward
  // the ears. The underside turns back to meet the existing neck.
  const lowerSections = [
    [-.200, .054, .047, -.004, 0],
    [-.163, .044, .039, -.006, 0],
    [-.135, .043, .039, -.008, 0],
    [-.101, .049, .046, -.005, .003],
    [-.098, .056, .064, .007, .017],
    [-.095, .063, .075, .019, .027],
    [-.092, .071, .083, .023, .025],
    [-.088, .079, .089, .023, .018],
    [-.083, .086, .095, .022, .010],
  ]
  const jawSteps = lowerSections.length * 3
  const upperHeights = Array.from({length: 57}, (_, i) => -.077 + .225 * i / 56)
  const rings = [
    ...Array.from({length: jawSteps}, (_, i) => new Vector2(.05, -.200 + .123 * i / jawSteps)),
    ...upperHeights.map(y => new Vector2(radius(y), y)),
  ]
  const segments = 112
  const head = new LatheGeometry(rings, segments)
  const vertices = head.attributes.position
  for (let column = 0; column <= segments; column++) {
    const angle = column * Math.PI * 2 / segments
    const side = Math.sin(angle), forward = Math.cos(angle)
    const upperPoint = (y: number) => {
      const x = cheekWidth(y) * side
      const z = forward > 0 ? orbitalDepth(forward, y) + relief(x, y) : .89 * radius(y) * forward
      return new Vector3(x, y, .018 + z)
    }
    const jaw = lowerSections.map(([y, width, depth, center, drop]) =>
      new Vector3(width * side, y - drop * Math.max(0, forward) ** 1.5, center + depth * forward))
    jaw.push(upperPoint(upperHeights[0]), upperPoint(upperHeights[1]))
    const curve = new CatmullRomCurve3(jaw)
    for (let row = 0; row < rings.length; row++) {
      const point = row < jawSteps ? curve.getPoint(row / (3 * (jaw.length - 1))) : upperPoint(upperHeights[row - jawSteps])
      const {x,y,z} = point
      const outer = MathUtils.smoothstep(Math.abs(x), .074, .104)
      const cheek = Math.exp(-(((y+.042)/.036)**2))
      const taperedX = x * (1 - .035*outer*cheek)
      const headWeight = MathUtils.smoothstep(y,-.143,-.082)
      const shapedZ = MathUtils.lerp(z,posteriorDepth(z),headWeight)
      vertices.setXYZ(column * rings.length + row, taperedX, y, shapedZ)
    }
    // Fair each meridian across the join between the jaw and cheek. Keep
    // the lip line and the neck fixed, tapering the smoothing at both ends.
    const first = column * rings.length
    const current = new Vector3(), next = new Vector3(), previous = new Vector3()
    for (let pass=0; pass<8; pass++) {
      previous.fromBufferAttribute(vertices, first+12)
      for (let row=13; row<=jawSteps+3; row++) {
        const index = first+row
        current.fromBufferAttribute(vertices,index)
        next.fromBufferAttribute(vertices,index+1)
        const weight = .42 * MathUtils.smoothstep(row,12,20)
          * (1-MathUtils.smoothstep(row,jawSteps,jawSteps+4))
        previous.add(next).multiplyScalar(.5).lerp(current,1-weight)
        vertices.setXYZ(index,previous.x,previous.y,previous.z)
        previous.copy(current)
      }
    }
    // Shape the diagonal between the cheekbone and the jaw. Fade out at
    // the lips, the temples and the chin so their silhouettes stay fixed.
    for (let row = 0; row < rings.length; row++) {
      const index = first + row
      const x = vertices.getX(index), y = vertices.getY(index), z = vertices.getZ(index)
      const mask = MathUtils.smoothstep(Math.abs(x), .028, .058)
        * MathUtils.smoothstep(z, .024, .082)
        * MathUtils.smoothstep(y, -.114, -.098)
        * (1 - MathUtils.smoothstep(y, -.032, -.017))
      if (!mask) continue
      const fullness = .0048 * Math.exp(-(((y + .078) / .022) ** 2))
      const cheekbone = .0016 * Math.exp(-(((y + .037) / .019) ** 2))
      const offset = mask * (fullness - cheekbone)
      vertices.setXYZ(index, x + Math.sign(x) * .72 * offset, y, z + .69 * offset)
    }
  }
  head.computeVertexNormals()
  // LatheGeometry duplicates the front meridian for UVs. Smooth its normals
  // after sculpting so light crosses the nose and lips continuously.
  const normals = head.attributes.normal
  const seam = vertices.count - rings.length
  for (let i = 0; i < rings.length; i++) {
    const y = normals.getY(i) + normals.getY(seam+i)
    const z = normals.getZ(i) + normals.getZ(seam+i)
    const length = Math.hypot(y,z) || 1
    normals.setXYZ(i, 0, y/length, z/length)
    normals.setXYZ(seam+i, 0, y/length, z/length)
  }
  const skinColors:number[]=[]
  const baseColor=new Color(skin), cheekColor=new Color(0xe89d93), tint=new Color()
  const neckNormal = new Vector3()
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i), y=vertices.getY(i), z=vertices.getZ(i)-.018
    // Use a broad cheek normal for diffuse light; retain local definition
    // at the nose and under the jaw where the silhouette turns away.
    const underNoseAndLip = Math.exp(-((x/.030)**2 + ((y+.055)/.030)**2))
    const noseLight = Math.exp(-((x/.013)**2 + ((y+.040)/.026)**2))
    const blend = (.53 + .22 * underNoseAndLip - .39 * noseLight) * Math.exp(-(((y+.049)/.087)**4)) * Math.min(1, Math.max(0,z/.049))
    const broad = new Vector3(x/.118, (y+.008)/.150, z/.112).normalize()
    // Carry one continuous skin normal across the outer cheek rings.
    const outerCheek = MathUtils.smoothstep(Math.abs(x), .052, .088)
      * MathUtils.smoothstep(y, -.112, -.081)
      * (1 - MathUtils.smoothstep(y, .005, .045))
    const normal = new Vector3().fromBufferAttribute(normals,i)
      .lerp(broad, MathUtils.lerp(blend, 1, outerCheek)).normalize()
    // The underside is one sloping plane of soft light. Blend across the
    // bend into the throat so closely spaced jaw rings do not draw stripes.
    const underside = Math.exp(-(((y+.119)/.027)**2 + ((z-.056)/.053)**2))
    broad.set(x/.095, -.88, (z-.030)/.105).normalize()
    normal.lerp(broad, .72*underside).normalize()
    // Use the neck axis below the mandible; the blend ends higher at the nape.
    const front = Math.max(0, Math.min(1, z/.072))
    const neckWeight = Math.max(0, Math.min(1, (-.081-.046*front-y)/.030))
    neckNormal.set(x, -.004, vertices.getZ(i)+.006).normalize()
    normal.lerp(neckNormal, neckWeight*neckWeight*(3-2*neckWeight)).normalize()
    normals.setXYZ(i, normal.x, normal.y, normal.z)
    const warmth=.44*MathUtils.smoothstep(z,0,.04)*Math.exp(-(((Math.abs(x)-.068)/.035)**2+((y+.031)/.023)**2))
    tint.copy(baseColor).lerp(cheekColor,warmth)
    // Soft local colour keeps the nose and eye sockets readable in diffuse rain light.
    const faceWeight = MathUtils.smoothstep(z, .005, .07)
    if (faceWeight > 0) {
      const patch = (cx:number, cy:number, width:number, height:number) =>
        Math.exp(-(((Math.abs(x)-cx)/width)**2 + ((y-cy)/height)**2))
      const bridge = patch(0,-.039,.011,.012)
      const tip = patch(0,-.045,.009,.006)
      const underTip = patch(0,-.053,.011,.005)
      const socket = patch(.049,.002,.027,.011)
      tint.multiplyScalar(1 + .07*bridge + .15*tip - .24*underTip - .10*socket)
      const jawShade = MathUtils.smoothstep(-y,.075,.125)
      const sideShade = MathUtils.smoothstep(Math.abs(x),.063,.118)
      tint.multiplyScalar(1 - faceWeight*(.11*jawShade + .09*sideShade))
      tint.g *= 1 - .055*underTip
      tint.b *= 1 - .07*underTip
    }
    skinColors.push(tint.r,tint.g,tint.b)
  }
  head.setAttribute('color',new Float32BufferAttribute(skinColors,3))
  const complexion = new Mesh(head, studentToon({ vertexColors:true, emissive:0x352424, gradientMap:skinTones }))
  complexion.castShadow = complexion.receiveShadow = true
  face.add(complexion)

  // Build the coloured features as one mesh. Each section spans two curved
  // boundaries and has a raised centre, like a lens or a tapered lip.
  const positions: number[] = [], colors: number[] = [], indices: number[] = []
  const closed:number[]=[]
  const featureMaterial = new MeshLambertMaterial({ vertexColors: true })
  function feature(tint: number, center: number, width: number,
    crossSection: (t: number) => [number, number], depth: (x: number, y: number, t: number, v: number) => number) {
    const color = featureMaterial.color.clone().setHex(tint)
    if (tint === 0xffefe1) color.multiplyScalar(1.8)
    const first = positions.length / 3
    const rows = 16, bands = 4
    for (let i = 0; i <= rows; i++) {
      const t = -Math.cos(Math.PI * i / rows), x = center + width * t
      const [low, high] = crossSection(t)
      for (let j = 0; j <= bands; j++) {
        const v = j / bands, y = low + v * (high - low)
        positions.push(x, y, depth(x, y, t, v))
        const intensity = tint === 0x865342 ? 1.32 - .97*v : 1
        colors.push(color.r*intensity, color.g*intensity, color.b*intensity)
        const a = first + i * (bands + 1) + j
        if (i < rows && j < bands) indices.push(a, a + bands + 1, a + 1, a + 1, a + bands + 1, a + bands + 2)
      }
    }
  }
  const arc = (t: number) => Math.sqrt(Math.max(0, 1 - t * t))
  for (const side of [-1, 1]) {
    const start=positions.length
    const eyeScale = .80
    const width = .0335 * eyeScale
    const center = side * .049
    const yaw = side * 17.5 * Math.PI / 180
    const eyeY = (t: number) => -.014 + side * .0024 * eyeScale * t
    const gaze = center - side * .0045 * eyeScale
    const gazeT = (gaze - center) / width
    const irisHeight = .024 * eyeScale
    const irisY = -.014 + .002 * eyeScale
    const covered = .22
    const lidHeight = (irisY + irisHeight * (1 - 2 * covered) - eyeY(gazeT)) / arc(gazeT)
    const top = (t: number) => eyeY(t) + lidHeight * arc(t)
    const bottom = (t: number) => eyeY(t) - .018 * eyeScale * arc(t)
    const eyeDepth = (x: number, y: number) => {
      const t = (x - center) / width
      return surface(x, y) + .00065 + .0015 * Math.max(0, 1 - t*t - ((y-eyeY(t))/.016)**2)
    }
    feature(0xf5e8d9, center, width, t => [bottom(t), top(t)], eyeDepth)
    for (const [w, h, tint, offset] of [[.0175 * eyeScale, irisHeight, 0x865342, .0008], [.009 * eyeScale, .015 * eyeScale, 0x38232b, .0015]]) {
      feature(tint, gaze, w, t => {
        const eyeT = (gaze + w*t - center)/width
        return [Math.max(bottom(eyeT), irisY-h*arc(t)),
          Math.min(top(eyeT), irisY+h*arc(t))]
      }, (x,y) => eyeDepth(x,y) + offset)
    }
    feature(0xffefe1, gaze - .004*eyeScale, .0035*eyeScale, t => [irisY+eyeScale*(.005-.003*arc(t)), irisY+eyeScale*(.005+.003*arc(t))], (x,y) => eyeDepth(x,y)+.0023)
    feature(0x39242a, center, width, t => [top(t), top(t)+.0047*eyeScale*arc(t)*(1+.35*side*t)], (x,y) => eyeDepth(x,y)+.0014)
    // Fold all eye layers onto the lower lid together. Keep the lash visible
    // at closure, and let the brow and mouth retain their resting shapes.
    // Rotate the shallow eye shell about its centre, then seat its base
    // on the cheek at the rotated position. Both blink poses use this frame.
    function seatEye(x:number, y:number, depth:number) {
      const localX = x - center
      const seatedX = center + localX*Math.cos(yaw) + depth*Math.sin(yaw)
      const tangentZ = surface(center,y) - localX*Math.sin(yaw)
      const skinZ = surface(seatedX,y)
      const tilt = .0003*Math.tanh((tangentZ-skinZ)/.0008)
      return [seatedX,y,skinZ + depth*Math.cos(yaw) + tilt]
    }
    for(let i=start;i<positions.length;i+=3){
      const x=positions[i], y=positions[i+1], t=(x-center)/width
      const lidY=eyeY(t)-.005*arc(t)
      const depth=positions[i+2]-surface(x,y)
      const shutY=lidY+.085*(y-eyeY(t))
      const open=seatEye(x,y,depth), shut=seatEye(x,shutY,.0008+depth*.30)
      for(let axis=0;axis<3;axis++){
        positions[i+axis]=open[axis]
        closed[i+axis]=shut[axis]
      }
    }
    feature(0x513638, center, .026, t => {
      const y = .022 + .0035*(1-t*t) - .002*side*t
      return [y-.0023*arc(t), y+.0023*arc(t)]
    }, (x,y,t,v) => surface(x,y)+.0015+.001*arc(t)*Math.sin(Math.PI*v))
  }
  // Fit the smile to the finished jaw, including the softened cheek rings.
  function lipSurface(x:number,y:number) {
    const angle = Math.asin(Math.abs(x)/cheekWidth(y))
    const column = angle*segments/(2*Math.PI)
    const left = Math.floor(column)
    function atHeight(i:number) {
      let index = i*rings.length+jawSteps-5
      while (vertices.getY(index+1)<y) index++
      const t=(y-vertices.getY(index))/(vertices.getY(index+1)-vertices.getY(index))
      return MathUtils.lerp(vertices.getZ(index),vertices.getZ(index+1),t)
    }
    return MathUtils.lerp(atHeight(left),atHeight(left+1),column-left)
  }
  const smile = (t: number) => -.080 + .0035*t*t + .00025*t
  feature(0xe2b2a6, 0, .024, t => [smile(t)-.0013*arc(t), smile(t)+.0014*arc(t)],
    (x,y,t,v) => lipSurface(x,y)+.0009+.00035*arc(t)*Math.sin(Math.PI*v))
  feature(0xb16455, 0, .024, t => [smile(t)-.0011*arc(t), smile(t)+.0011*arc(t)],
    (x,y,t) => lipSurface(x,y)+.00135+.00035*arc(t))
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  for(let i=0;i<positions.length;i++) closed[i]??=positions[i]
  geometry.morphAttributes.position=[new Float32BufferAttribute(closed,3)]
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const features = new Mesh(geometry, featureMaterial)
  features.name='facial-features'
  features.receiveShadow = true
  face.add(features)
  return face
}
