import { studentToon } from './studentToon.ts'
import { buildStudentFace, posteriorDepth } from './studentFace.ts'
import { CatmullRomCurve3, Vector3, BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshLambertMaterial, MeshToonMaterial } from 'three'
import { seat } from './layout.ts'

type Point = [number, number, number]
// Sections run from bottom to top: height, half-width, half-depth, centre x/z.
type Ring = [number, number, number, number?, number?]
const tau = Math.PI * 2
const faceTone = 0xf2c5ab, ivory = 0xefdaca, navy = 0x3f4059
const hair = 0x382f3a, scarf = 0xa64e4a
const palette = new Map<number, MeshLambertMaterial | MeshToonMaterial>()

function joint(parent: Group, x=0, y=0, z=0) {
  const part = new Group()
  part.position.set(x,y,z)
  parent.add(part)
  return part
}
function piece(parent: Group, tint: number, vertices: Point[], indices: number[]) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices.flat(),3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  let material = palette.get(tint)
  if (!material) {
    material = [faceTone, hair, 0x393441, 0x302d38, navy, 0xdfd4c6, 0xd89e89].includes(tint)
      ? studentToon({ color:tint, side:DoubleSide }) : new MeshLambertMaterial({ color:tint, flatShading:true, side:DoubleSide })
    palette.set(tint,material)
  }
  const mesh = new Mesh(geometry,material)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}
function loft(parent: Group, tint: number, rings: Ring[], sides=10,
  shape?: (point:Point, angle:number, row:number, column:number)=>Point, capBottom=true) {
  const points:Point[]=[], indices:number[]=[]
  for (const [row,[y,rx,rz,x=0,z=0]] of rings.entries()) {
    for (let i=0;i<sides;i++) {
      const a=tau*i/sides
      const p:Point=[x+rx*Math.sin(a),y,z+rz*Math.cos(a)]
      points.push(shape ? shape(p,a,row,i) : p)
      if(row>0) {
        const k=(row-1)*sides+i, next=(row-1)*sides+(i+1)%sides
        indices.push(k,next,k+sides,next,next+sides,k+sides)
      }
    }
  }
  const top=(rings.length-1)*sides
  for(let i=1;i<sides-1;i++) {
    if(capBottom) indices.push(0,i+1,i)
    indices.push(top,top+i,top+i+1)
  }
  return piece(parent,tint,points,indices)
}
function panel(parent:Group,tint:number,rows:Point[][]) {
  const indices:number[]=[]
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<rows[i].length-1;j++){
    const width=rows[i].length,k=i*width+j
    indices.push(k,k+1,k+width,k+1,k+width+1,k+width)
  }
  return piece(parent,tint,rows.flat(),indices)
}

// Cross sections in the head frame. The hair separates into locks below the crown.
function buildHair(head: Group) {
  const count = 12
  const section = (lock: number, t: number, row: number): Point => {
    const u = (lock + t) / count
    const angle = 1.51 + u * (tau - 3.02)
    const swell = Math.sin(Math.PI * t)
    const back = Math.sin(Math.PI * u)
    const end = -.166 - .047 * back - .009 * Math.cos((lock+t) * 4)
    const sections = [
      [.162,0,0], [.155,.036,.038], [.143,.068,.072],
      [.121,.096,.101], [.086,.118,.128], [.043,.129,.144],
      [-.014,.132,.149], [-.076,.135,.151], [-.126,.143,.155],
      [end+.024,.139,.146], [end-.017*swell,.121,.119],
    ]
    const [y, width, depth] = sections[row]
    const ridge = swell * Math.min(.006, row*.0009)
    const a = angle + (u-.5)*.27*Math.exp(-(((y+.017)/.042)**2)) + .035*Math.sin(row*.68+(lock+t)*.3)*row/10
    return [(width+ridge)*Math.sin(a), y, (depth+ridge)*Math.cos(a)-.007]
  }
  for (let lock=0; lock<count; lock++) {
    const rows = Array.from({length:11}, (_,row) =>
      Array.from({length:7}, (_,i) => section(lock,i/6,row)))
    rows.push(rows[10].map(([x,y,z]) => [x*.91,y+.012,z*.91]))
    panel(head, lock%3===1 ? 0x403543 : hair, rows)
  }
  // Front cap curves down to the temples underneath the swept fringe.
  panel(head,hair,Array.from({length:14},(_,j) =>
    Array.from({length:37},(_,i):Point => {
      const a=(i/18-1)*1.74
      const v=j/13*(1.13+.53*(Math.abs(a)/1.74)**3)
      return [.135*Math.sin(v)*Math.sin(a),.005+.158*Math.cos(v),.142*Math.sin(v)*Math.cos(a)]
    })))
  // The two rails of each lock describe its silhouette. A curved cross-section
  // catches a continuous highlight as the strand passes over the forehead.
  function lock(tint:number, left:Point[], right:Point[], bulge:number) {
    const rail=(points:Point[])=>new CatmullRomCurve3(points.map(p=>new Vector3(...p)))
    const l=rail(left), r=rail(right)
    panel(head,tint,Array.from({length:17},(_,i)=>
      Array.from({length:9},(_,j):Point=>{
        const t=j/8, v=i/16
        const point=l.getPoint(v).lerp(r.getPoint(v),t)
        point.z+=bulge*Math.sin(Math.PI*t)*Math.sin(Math.PI*v)
        return point.toArray()
      })))
  }
  lock(0x403542,[[.045,.144,.063],[-.039,.133,.091],[-.107,.084,.090],[-.122,.031,.072],[-.108,.009,.056]],
    [[.055,.141,.069],[.014,.125,.104],[-.050,.087,.131],[-.095,.044,.105],[-.108,.009,.056]],.019)
  lock(hair,[[.045,.138,.078],[-.038,.122,.108],[-.090,.071,.117],[-.083,.015,.103]],
    [[.052,.135,.077],[.038,.111,.125],[-.020,.061,.148],[-.083,.015,.103]],.015)
  lock(0x392f3a,[[.052,.134,.079],[.013,.104,.132],[-.012,.064,.150],[-.027,.027,.133]],
    [[.052,.134,.079],[.056,.105,.124],[.031,.064,.148],[-.027,.027,.133]],.012)
  lock(0x3e3340,[[.047,.139,.078],[.042,.089,.136],[.083,.045,.118],[.109,-.007,.078]],
    [[.047,.139,.078],[.098,.108,.074],[.124,.057,.061],[.109,-.007,.078]],.018)
  for(const side of [-1,1]){
    const edge=(x:number,y:number,z:number):Point=>[side*x,y,z]
    lock(hair,[edge(.089,.061,.101),edge(.094,-.015,.089),edge(.089,-.105,.074),edge(.074,-.151,.058)],
      [edge(.115,.067,.074),edge(.110,-.011,.060),edge(.104,-.096,.041),edge(.074,-.151,.058)],.008)
  }
  lock(hair,[[-.045,.105,.119],[-.106,.063,.092],[-.105,.007,.074]],
    [[.016,.112,.121],[-.065,.068,.120],[-.105,.007,.074]],.009)
  const clasp:Point[]=[[.088,.078,.114],[.100,.075,.105],[.106,.065,.100],[.104,.055,.103],[.096,.055,.111]]
  panel(head,0xffbd50,clasp.map(([x,y,z],i)=>[[x,y,z],[x-(i===2?.006:0),y+(i<2?-.007:i===2?0:.007),z+.004]]))
}

export function buildCharacter(seated=false) {
  const root=new Group(), hips=joint(root,0,.89), chest=joint(hips)
  const neckPivot=joint(chest,0,.374), head=joint(neckPivot,0,.155)
  loft(chest,ivory,[[.034,.092,.060],[.066,.099,.071],[.084,.100,.073],
    [.142,.099,.078],[.213,.110,.092,0,.007],[.266,.126,.084,0,.004],
    [.307,.138,.067],[.320,.095,.048],[.316,.047,.039]],16,
    ([x,y,z],a,row)=>row < 4 ? [x,y,z] :
      [x,y+.003*Math.sin(5*a+row+1),z+.003*Math.cos(6*a+row+1)])
  loft(chest,faceTone,[[.310,.057,.064],[.327,.052,.060],[.344,.039,.041],[.386,.032,.032],[.412,.035,.033]],24)
  // Sailor collar wraps over each shoulder into a square back flap.
  for (const side of [-1,1]) {
    const p=(x:number,y:number,z:number):Point=>[side*x,y,z]
    const collar=[
      [p(0,.245,.113),p(.006,.229,.122)],
      [p(.024,.292,.093),p(.110,.265,.074)],
      [p(.041,.344,.055),p(.147,.308,.041)],
      [p(.045,.357,0),p(.144,.315,-.009)],
      [p(.035,.344,-.049),p(.128,.301,-.057)],
      [p(0,.316,-.072),p(.122,.267,-.082)],
      [p(0,.217,-.093),p(.112,.217,-.093)],
    ]
    panel(chest,navy,collar)
    const piping=collar.map(([a,b],row)=>(row<2?[.29,.42]:[.62,.73]).map(t=>p(
      Math.abs(a[0]+(b[0]-a[0])*t),a[1]+(b[1]-a[1])*t+.002,
      a[2]+(b[2]-a[2])*t+(row<3?.006:-.003))))
    panel(chest,0xe5d6c9,piping)
    panel(chest,scarf,[[p(.007,.225,.115),p(.082,.275,.067)],
      [p(.011,.210,.112),p(.062,.223,.098)],[p(.016,.203,.119),p(.030,.208,.117)]])
    panel(chest,scarf,[[p(.002,.202,.123),p(.017,.207,.117)],
      [p(.001,.156,.094),p(.044,.158,.085)],[p(.031,.091,.084),p(.033,.092,.083)]])
  }
  panel(chest,navy,[[[-.043,.319,.075],[.043,.319,.075]],[[-.036,.286,.085],[.036,.286,.085]],
    [[-.003,.227,.111],[.003,.227,.111]]])
  panel(chest,0xe5d6c9,[[[-.079,.233,-.096],[.079,.233,-.096]],[[-.079,.240,-.096],[.079,.240,-.096]]])
  loft(chest,0xb34742,[[.194,.021,.012,0,.113],[.198,.026,.016,0,.113],
    [.225,.026,.016,0,.113],[.228,.021,.012,0,.113]],8)
  loft(hips,navy,[[.044,.110,.086],[.047,.111,.087],[.062,.108,.085],[.066,.106,.084]],32)
  const skirtRings:Ring[]=[[-.327,.180,.149],[-.240,.170,.140],
    [-.095,.148,.116],[.006,.118,.093],[.048,.106,.082]]
  const skirt=loft(hips,0x424259,skirtRings,96,
    ([,y],a,row,i)=>{
      const fold=[.948,1,1,.997][i%4]
      const depth=1-(1-fold)*(1-row*.18)
      const pleatAngle=a+[0,-.048,-.012,.045][i%4]
      const [,radiusX,radiusZ]=skirtRings[row]
      return [radiusX*Math.sin(pleatAngle)*depth,y+.014*Math.sin(a)**2*(1-row/4),radiusZ*Math.cos(pleatAngle)*depth]
    })
  const skirtPoints=skirt.geometry.getAttribute('position')
  const skirtRest=skirtPoints.clone()
  const pleatColors:number[]=[]
  for(let i=0;i<skirtPoints.count;i++){
    const shade=[.49,.97,1,.98][i%4]
    pleatColors.push(shade,shade,shade)
  }
  skirt.geometry.setAttribute('color',new Float32BufferAttribute(pleatColors,3))
  skirt.material.vertexColors=true

  const face=buildStudentFace(faceTone)
  face.scale.set(.94,.97,.93)
  head.add(face)
  const eyelids=face.getObjectByName('facial-features') as Mesh
  for(const side of [-1,1]){
    // A close-fitting layer beneath the outer locks covers the temple and nape.
    const lining = [[-.172,1.87],[-.133,1.67],[-.096,1.35],[-.054,1.12],[-.022,1.10],[.003,1.05],[.015,.96],[.018,.96],[.065,.86],[.092,.84]]
    panel(head,hair,lining.map(([y,start]) => Array.from({length:17},(_,i):Point => {
      const a = start + (Math.PI-start)*i/16
      const rx = .120 - .014*Math.max(0,(y-.035)/.06)
        - .008*Math.exp(-(((y+.022)/.023)**2))*Math.sin(a)**4
      return [side*rx*Math.sin(a), y, posteriorDepth(.010+.119*Math.cos(a))]
    })))
    // A swept outer rim tapers into the lobe. Offset the inner bowl
    // toward the cheek so the fold is deeper at the back of the ear.
    const earRows = [
      [1,.101],[.99,.112],[.93,.119],[.82,.124],[.70,.125],
      [.61,.123],[.53,.121],[.42,.120],[.27,.119],[0,.118],
    ].map(([radius,x]) => Array.from({length:41}, (_,i):Point => {
      const angle=tau*i/40
      const up=radius*Math.sin(angle)
      const forward=radius*Math.cos(angle)
      const lobe=Math.max(0,-up)
      const y=-.022+.029*up+.003*forward
      const z=.037+.019*forward*(1+.20*up)-.007*up+.005*(1-radius)
      const rim=x-.003*forward-.005*lobe+.003*Math.max(0,up)
      return [side*rim,y,z]
    }))
    panel(head,faceTone,earRows.slice(0,6))
    panel(head,0xd89e89,earRows.slice(5))
    const fold = [[.044,-.030],[.037,-.023],[.033,-.016],[.034,-.011],[.038,-.008]]
    panel(head,0xe8b19a,fold.map(([z,y],i)=>{
      const width=.0035*Math.sin(Math.PI*i/(fold.length-1))
      return [[side*.117,y,z-width],[side*.123,y,z],[side*.117,y,z+width]]
    }))
  }
  buildHair(head)
  const limbs=[-1,1].map(side=>{
    const thigh=joint(hips,side*.073,-.025),shin=joint(thigh,0,-.386),foot=joint(shin,0,-.40)
    loft(thigh,faceTone,[[-.393,.044,.046],[-.355,.048,.052],[-.325,.049,.052],[-.145,.063,.069],[0,.059,.062]],9)
    loft(shin,faceTone,[[-.141,.043,.045],[-.080,.041,.043],[-.025,.044,.046],[.014,.043,.045]],9)
    loft(shin,navy,[[-.411,.029,.033],[-.330,.027,.032],[-.247,.036,.041],[-.169,.046,.049],[-.133,.045,.048]],10)
    loft(shin,navy,[[-.145,.047,.050],[-.131,.046,.049]],10)
    // A loafer has a flat outsole, a broad toe box and a higher heel counter.
    loft(foot,0x34292c,[[-.078,.050,.095,0,.028],[-.067,.052,.097,0,.028]],10)
    loft(foot,0x59403b,[[-.066,.051,.094,0,.028],[-.048,.051,.092,0,.028],
      [-.030,.047,.069,0,.010],[.002,.039,.050,0,-.009]],10)
    loft(foot,0x4b3534,[[-.052,.042,.076,0,.036],[-.039,.040,.068,0,.036],
      [-.026,.035,.044,0,.025],[-.012,.032,.030,0,.018]],16)
    panel(foot,0x36272a,[[[-.043,-.041,.045],[-.032,-.022,.046],[0,-.015,.046],[.032,-.022,.046],[.043,-.041,.045]],
      [[-.043,-.045,.068],[-.032,-.032,.068],[0,-.026,.068],[.032,-.032,.068],[.043,-.045,.068]]])
    const arm=joint(chest,side*.121,.291),forearm=joint(arm,0,-.19)
    loft(arm,ivory,[[-.202,.044,.047],[-.151,.039,.043],[-.061,.044,.053],
      [-.010,.041,.048],[.014,.031,.038],[.026,.014,.022]],10)
    loft(forearm,ivory,[[-.172,.028,.032],[-.151,.043,.046],[-.129,.054,.055],
      [-.086,.043,.048],[-.044,.041,.043],[.009,.043,.046]],10,
      ([x,y,z],a,row)=>[x,y+(row===0?0:.007*Math.sin(a*3+row)),z+.003*Math.sin(a*4+row)])
    loft(forearm,navy,[[-.216,.026,.033],[-.164,.031,.038]],12)
    loft(forearm,0xe5d6c9,[[-.198,.028,.035],[-.188,.029,.036]],12)
    const hand=joint(forearm,0,-.213)
    loft(hand,faceTone,[[-.072,.015,.025],[-.054,.020,.032],[-.026,.018,.025],[.006,.017,.022]],12)
    for (let digit=0;digit<4;digit++) {
      const length=[.121,.131,.124,.106][digit]
      const z=.023-digit*.015
      loft(hand,faceTone,[[-length,.003,.004,-side*.017,z],
        [-length+.006,.006,.006,-side*.015,z],[-.094,.007,.007,-side*.004,z],
        [-.063,.009,.008,0,z]],8)
    }
    loft(hand,faceTone,[[-.092,.004,.005,-side*.017,.032],[-.083,.008,.008,-side*.019,.033],
      [-.055,.011,.012,-side*.015,.025],[-.029,.009,.010,-side*.006,.015]],9)
    return {thigh,shin,foot,arm,forearm}
  })
  let time=0, stride=0, walking=0
  function pose(dt:number,distance:number,sitting=seated,stroke=0) {
    time+=dt
    const cycle=time%8.3
    const sinceBlink=cycle-(cycle<5.5?3.15:7.58)
    if(eyelids.morphTargetInfluences) {
      const progress=Math.max(0,Math.min(1,sinceBlink/.18))
      eyelids.morphTargetInfluences[0]=Math.sin(Math.PI*progress)**2
    }
    stride+=distance*2*Math.PI/1.08
    walking+=(Math.min(1,distance/Math.max(.001,dt*1.24))-walking)*(1-Math.exp(-14*dt))
    const seatedHip=seat.height+.075
    const sitAngle=Math.acos((seatedHip-.025-.40-.078)/.386)
    let hipHeight=0
    for(const [i,{thigh,shin,foot,arm,forearm}] of limbs.entries()){
      const phase=stride+i*Math.PI, swing=walking*Math.sin(phase)
      thigh.rotation.x=sitting ? -sitAngle : -.48*swing
      shin.rotation.x=sitting ? sitAngle : .62*walking*Math.max(0,Math.cos(phase))
      const lower=thigh.rotation.x+shin.rotation.x
      foot.rotation.x=-lower
      hipHeight=Math.max(hipHeight,.025+.386*Math.cos(thigh.rotation.x)+.40*Math.cos(lower)+.078)
      const armClearance = sitting ? .065 : .065 + .097*(1-walking)*(1-stroke)
      arm.rotation.set(sitting ? -.45 : .23*swing-(i===1?1.07*stroke:0),0,(i===0?-1:1)*armClearance)
      forearm.rotation.x=sitting ? -.40 : -.11-.09*Math.max(0,-swing)
    }
    // Give each side of the hem room for the thigh passing underneath it.
    for(let i=0;i<skirtPoints.count;i++) {
      const x=skirtRest.getX(i),y=skirtRest.getY(i),z=skirtRest.getZ(i)
      const sideBlend=Math.min(1,Math.max(0,.5+x/.14))
      const sway=(1-sideBlend)*Math.sin(limbs[0].thigh.rotation.x)+sideBlend*Math.sin(limbs[1].thigh.rotation.x)
      skirtPoints.setZ(i,z+(sitting?0:sway*Math.min(0,y)*1.12))
    }
    skirtPoints.needsUpdate=true
    hips.position.y=sitting ? seatedHip : hipHeight
    skirt.rotation.x=sitting ? -.83 : 0
    chest.position.y=sitting ? 0 : .002*Math.sin(time*2.1)*(1-walking)
    chest.rotation.x=.17*stroke
    chest.rotation.z=sitting ? 0 : .021*walking*Math.sin(stride)
    neckPivot.rotation.x=.095*stroke
  }
  pose(0,0)
  return { root,pose }
}
