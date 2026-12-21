import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  Group, MathUtils, Mesh, MeshLambertMaterial, Shape, SphereGeometry, Vector3,
} from 'three'
import { workshop } from './art.ts'

const cream = 0xffead1, ginger = 0xd78348, cocoa = 0x49363a
const tau = Math.PI * 2

function coatMaterial() {
  return new MeshLambertMaterial({ vertexColors: true, side: DoubleSide, emissive: 0x160e09 })
}

function catEar(outerFur: number) {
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
  const rings = [[.01,-.033,outerFur],[.69,-.026,outerFur],[1,.005,outerFur],
    [.95,.022,outerFur],[.77,.026,0xe9a38a],[.62,.014,0xe49388],[.01,.001,0xb96a65]]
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
  const material=coatMaterial()
  const ear=new Mesh(geometry,material)
  ear.castShadow=ear.receiveShadow=true
  return ear
}

// Each station carries its centre, profile radius and optional lateral radius.
// Interpolating whole poses keeps markings attached as the spine bends.
type Station = [number, number, number, number, number?]
type Pose = Station[]
type Pigment = (t:number, up:number, side:number) => number

function coat(parent:Group, poses:Pose[], pigment:Pigment, sides=16, tail=false) {
  const count=poses[0].length
  const rows=(count-1)*(sides>32 ? 10 : 5)+1
  const spline=new CatmullRomCurve3(Array.from({length:count},()=>new Vector3()),false,'catmullrom',.45)
  const radii=new CatmullRomCurve3(spline.points.map(()=>new Vector3()),false,'catmullrom',.45)
  const positions=new Float32BufferAttribute(new Float32Array(rows*sides*3),3)
  const colors:number[]=[], triangles:number[]=[]
  const color=new Color()
  for(let row=0;row<rows;row++) for(let i=0;i<sides;i++){
    const a=tau*i/sides
    color.setHex(pigment(row/(rows-1),Math.cos(a),Math.sin(a)))
    color.multiplyScalar(.93+.07*Math.cos(a))
    colors.push(color.r,color.g,color.b)
    if(row===rows-1) continue
    const first=row*sides+i, next=row*sides+(i+1)%sides
    triangles.push(first,next,first+sides,next,next+sides,first+sides)
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',positions)
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  geometry.setIndex(triangles)
  const mesh=new Mesh(geometry,coatMaterial())
  mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
  const center=new Vector3(), tangent=new Vector3(), size=new Vector3()
  const up=new Vector3(), lateral=new Vector3()
  return (weights:number[])=>{
    for(let i=0;i<count;i++){
      const point=spline.points[i].setScalar(0), radius=radii.points[i].setScalar(0)
      for(let k=0;k<poses.length;k++){
        const [x,y,z,height,width=height]=poses[k][i], w=weights[k]
        point.x+=x*w
        point.y+=y*w
        point.z+=z*w
        radius.x+=height*w
        radius.y+=width*w
      }
    }
    lateral.set(0,0,1)
    for(let row=0;row<rows;row++){
      const t=row/(rows-1)
      spline.getPoint(t,center)
      spline.getTangent(t,tangent)
      radii.getPoint(t,size)
      if(!tail) lateral.set(0,0,1)
      up.crossVectors(lateral,tangent).normalize()
      lateral.crossVectors(tangent,up).normalize()
      for(let i=0;i<sides;i++){
        const a=tau*i/sides, h=size.x*Math.cos(a), w=size.y*Math.sin(a)
        positions.setXYZ(row*sides+i,center.x+h*up.x+w*lateral.x,
          Math.max(.001,center.y+h*up.y+w*lateral.y),center.z+h*up.z+w*lateral.z)
      }
    }
    positions.needsUpdate=true
    geometry.computeVertexNormals()
    geometry.computeBoundingSphere()
  }
}

function buildHead() {
  const head=new Group()
  head.name='cat-head'
  const skull=new SphereGeometry(1,96,64)
  const points=skull.attributes.position, colors:number[]=[]
  const pigment=new Color()
  for(let i=0;i<points.count;i++){
    const x=points.getX(i), y=points.getY(i), z=points.getZ(i)
    const cheek=Math.exp(-(((y+.23)/.39)**2))
    points.setXYZ(i,x*(.141+.011*cheek),y*.119,z*(.126+.006*cheek))
    const blaze=.135+.26*Math.max(0,-y)+.014*Math.sin(6*y)
    const mask=y>-.035-.39*Math.abs(x) && (Math.abs(x+.065*y)>blaze || z<0)
    pigment.setHex(mask ? (x<0 ? ginger : 0x574144) : cream)
    pigment.multiplyScalar(.92+.08*y)
    colors.push(pigment.r,pigment.g,pigment.b)
  }
  skull.setAttribute('color',new Float32BufferAttribute(colors,3))
  skull.computeVertexNormals()
  const face=new Mesh(skull,coatMaterial())
  face.castShadow=true
  head.add(face)
  const detail=workshop(0), lids=workshop(0)
  const eyes=new Group(), ears:Mesh[]=[]
  const mouth=workshop(0), smile=workshop(0)
  mouth.part('round',0x572e34,0,-.008,0,.058,.037,.015)
  mouth.part('round',0xec8e87,0,-.016,.006,.031,.015,.008)
  mouth.part('round',cream,0,-.023,-.022,.072,.028,.054)
  const jaw=mouth.finish('cat-meow')
  jaw.position.set(0,-.065,.130)
  for(const side of [-1,1]){
    const ear=catEar(side<0?ginger:cocoa)
    ear.position.set(side*.088,.078,-.007)
    ear.scale.set(side*.90,1.02,1)
    ear.rotation.y=side*.29
    ears.push(ear)
    head.add(ear)
    detail.part('round',0xffecd5,side*.035,-.046,.116,.090,.062,.071)
    const lid=(t:number)=>{
      const x=.030+.080*t, y=-.013+.021*t-.008*Math.sin(Math.PI*t)
      return new Vector3(side*x,y,.130*Math.sqrt(1-(x/.149)**2-(y/.119)**2)+.002)
    }
    for(let i=0;i<10;i++) lids.twig(0x20161a,lid(i/10),lid((i+1)/10),.0045)
    const iris=workshop(0)
    iris.part('round',0x37232a,0,0,0,.079,.049,.023)
    iris.part('round',0xe6a044,0,-.002,.003,.071,.041,.024)
    iris.part('round',0x352329,0,-.001,.013,.024,.040,.010)
    iris.part('round',0xfff2d7,-.008,.008,.018,.008,.008,.004)
    const eye=iris.finish('cat-eye')
    eye.position.set(side*.067,0,.110)
    eye.rotation.y=side*.46
    eye.rotation.z=side*.15
    eyes.add(eye)
    for(let i=0;i<3;i++){
      const y=-.041-i*.011
      const start=new Vector3(side*.053,y,.144)
      const mid=new Vector3(side*.121,y+.012-i*.008,.151)
      const end=new Vector3(side*(.190-i*.008),y+.012-i*.022,.141)
      detail.twig(0xe0c2a1,start,mid,.0016)
      detail.twig(0xe0c2a1,mid,end,.0011)
    }
    smile.twig(0x86554a,new Vector3(0,-.051,.151),new Vector3(side*.017,-.058,.149),.002)
  }
  detail.part('round',0xb96962,0,-.028,.151,.040,.022,.019)
  detail.part('round',0x99524e,0,-.035,.152,.023,.015,.014)
  smile.twig(0x774542,new Vector3(0,-.039,.152),new Vector3(0,-.051,.152),.002)
  const closed=lids.finish('cat-lids')
  const lips=smile.finish('cat-closed-mouth')
  head.add(detail.finish('cat-muzzle'),eyes,closed,lips,jaw)
  return {head, expression(open:number,call:number) {
    eyes.visible=open>.08
    eyes.scale.y=Math.max(.01,open)
    closed.visible=open<=.08
    jaw.visible=call>.01
    lips.visible=!jaw.visible
    jaw.scale.y=Math.max(.01,call)
    ears[0].rotation.z=.09*open
    ears[1].rotation.z=-.08*open
  }}
}

// In order: asleep, waking, forelegs extended, sitting upright.
const spine:Pose[]=[
  [[-.265,.158,.041,0],[-.20,.148,.015,.092],[-.13,.136,0,.119,.133],[0,.135,0,.131,.142],[.15,.134,0,.132,.145],[.24,.129,0,.107],[.302,.135,0,0]],
  [[-.26,.267,.024,0],[-.216,.225,.01,.092],[-.14,.183,0,.122,.132],[0,.148,0,.132,.14],[.15,.135,0,.133,.145],[.24,.129,0,.108],[.302,.135,0,0]],
  [[-.32,.162,.015,0],[-.24,.154,0,.091],[-.15,.156,0,.114,.128],[.012,.242,0,.109,.122],[.155,.345,0,.121,.132],[.232,.352,0,.096],[.297,.347,0,0]],
  [[-.137,.507,.014,0],[-.115,.43,0,.093],[-.094,.345,0,.125,.133],[-.022,.255,0,.131,.139],[.108,.168,0,.144,.144],[.198,.127,0,.113],[.254,.096,0,0]],
]
const curled:Pose=[[.23,.127,0,.044],[.314,.107,.047,.045],[.327,.062,.123,.043],
  [.266,.043,.181,.041],[.173,.041,.199,.038],[.088,.039,.185,.035],[.054,.04,.166,.027],[.042,.04,.155,0]]
const tailPoses:Pose[]=[curled,curled,
  [[.232,.352,0,.044],[.33,.423,.022,.044],[.371,.524,.033,.042],[.337,.608,.04,.041],
    [.25,.64,.045,.039],[.182,.61,.055,.036],[.157,.58,.057,.029],[.146,.561,.058,0]],
  [[.185,.126,0,.044],[.26,.072,.09,.044],[.221,.047,.176,.042],[.11,.043,.209,.041],
    [-.019,.041,.21,.038],[-.121,.038,.194,.036],[-.171,.036,.169,.027],[-.188,.035,.153,0]],
]

function leg(parent:Group,side:number,front:boolean) {
  const foot=workshop(0)
  foot.part('round',cream,0,.028,0,.103,.056,.079)
  for(const toe of [-1,0,1]) {
    foot.part('round',0xffe5c9,-.035+.005*Math.abs(toe),.021,toe*.022,.046,.041,.030)
  }
  const paw=foot.finish('cat-paw')
  const pawMaterial = new MeshLambertMaterial()
  paw.traverse(part=>{
    if(part instanceof Mesh) part.material=pawMaterial
  })
  parent.add(paw)
  const folded:Pose=[[.181,.176,.06,.036],[.168,.137,.084,.054],[.146,.092,.102,.052],
    [.118,.053,.105,.038],[.081,.034,.097,.032],[.04,.028,.096,.018]]
  const poses:Pose[]=front ? [
    [[-.141,.16,.064,.042],[-.119,.112,.09,.057],[-.12,.058,.118,.045],[-.20,.034,.116,.034],[-.268,.031,.086,.03],[-.315,.028,.075,.019]],
    [[-.15,.20,.074,.044],[-.14,.144,.099,.056],[-.157,.061,.114,.045],[-.225,.036,.105,.035],[-.295,.033,.094,.031],[-.334,.028,.09,.02]],
    [[-.171,.17,.068,.045],[-.218,.12,.092,.056],[-.279,.072,.108,.043],[-.362,.042,.113,.036],[-.45,.031,.115,.031],[-.49,.028,.115,.02]],
    [[-.09,.362,.067,.042],[-.084,.299,.092,.057],[-.080,.218,.092,.044],[-.101,.122,.081,.034],[-.11,.056,.068,.03],[-.135,.028,.067,.019]],
  ] : [folded,folded,
    [[.173,.377,.061,.046],[.153,.31,.083,.063],[.147,.232,.093,.052],[.197,.14,.095,.036],[.195,.059,.093,.028],[.174,.028,.094,.022]],
    [[.112,.216,.065,.044],[.103,.16,.095,.062],[.085,.102,.112,.06],[.063,.057,.112,.042],[.025,.033,.112,.032],[-.014,.028,.112,.019]]]
  // Fold the thigh over the hock as the cat settles onto its haunches.
  const thigh = front ? undefined : new Mesh(new SphereGeometry(1,32,24),coatMaterial())
  if(thigh){
    const vertices=thigh.geometry.attributes.position
    const colors:number[]=[]
    const color=new Color()
    for(let i=0;i<vertices.count;i++){
      const border=vertices.getY(i)+.52*vertices.getX(i)
      color.setHex(border>.67 ? ginger : cream)
      colors.push(color.r,color.g,color.b)
    }
    thigh.geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
    thigh.castShadow=true
    parent.add(thigh)
  }
  const mirrored=poses.map(pose=>pose.map(([x,y,z,r]):Station=>[x,y,side*z,r]))
  if(front && side<0) {
    // One paw slides ahead first as the cat wakes.
    const reaching=mirrored[1]
    for(let i=2;i<reaching.length;i++) reaching[i][0]-=.021*(i-1)
  }
  const bend=coat(parent,mirrored,()=>cream)
  return (weights:number[])=>{
    if(thigh){
      const stretch=weights[2], sit=weights[3]
      thigh.position.set(.149-.066*sit+.010*stretch,.116+.195*stretch+.013*sit,side*(.09-.016*stretch))
      thigh.scale.set(.119-.045*stretch,.108-.005*stretch,.081-.020*stretch)
      thigh.rotation.z=.24+.025*stretch
    }
    bend(weights)
    paw.position.set(0,0,0)
    mirrored.forEach((pose,i)=>{
      const [x,,z]=pose[pose.length-1]
      paw.position.x+=weights[i]*x
      paw.position.z+=weights[i]*z
    })
  }
}

export function buildCounterCat() {
  const root=new Group()
  root.name='counter-cat'
  root.position.set(-.09,.9,.105)
  root.scale.setScalar(.76)
  const {head,expression}=buildHead()
  root.add(head)
  const body=coat(root,spine,(t,up,side)=>{
    if(t>.68+.044*Math.sin(6*side) && up>-.54) return ginger
    return t>.26+.041*side && up>.36+.11*Math.sin(t*18)+.09*side ? cocoa : cream
  },64)
  const tail=coat(root,tailPoses,t=>t>.68 ? cocoa : ginger,16,true)
  const legs=[leg(root,1,true),leg(root,-1,true),leg(root,1,false),leg(root,-1,false)]
  const calls=[3.38,4.64]
  const weights=[1,0,0,0]
  let started:number|undefined, called=0
  let posed=false
  let bodyTurn=0, seatedYaw=-.29
  function update(time:number) {
    const age=started===undefined ? 0 : time-started
    const ease=(from:number,to:number)=>MathUtils.smoothstep(age,from,to)
    const awake=ease(.08,.85)*(1-ease(5.86,6.85))
    const stretch=ease(.80,1.84)*(1-ease(2.22,3.25))
    const sit=ease(2.22,3.25)*(1-ease(5.52,6.35))
    const breath=(1-Math.cos(time*1.65))*.5
    if(!posed || started!==undefined){
      weights[0]=1-awake
      weights[1]=awake*(1-stretch-sit)
      weights[2]=awake*stretch
      weights[3]=awake*sit
      body(weights)
      tail(weights)
      for(const place of legs) place(weights)
      head.position.set(0,0,0)
      spine.forEach((pose,i)=>{
        const [x,y,z]=pose[0]
        head.position.x+=weights[i]*x
        head.position.y+=weights[i]*y
        head.position.z+=weights[i]*z
      })
      const call=calls.reduce((sum,start)=>sum+ease(start,start+.18)*(1-ease(start+.49,start+.86)),0)
      // Turn through the forward axis of the spine (-X), then unwind before lying down.
      root.rotation.y=bodyTurn*weights[3]
      const look=ease(2.16,3.27)*(1-ease(5.52,6.40))
      const yaw=MathUtils.lerp(-.58-.30*stretch,seatedYaw,look)
      head.rotation.set(.10-.19*awake-.16*sit-.09*call,yaw,-.035+.12*sit,'YXZ')
      expression(ease(.18,.63)*(1-ease(6.04,6.66))*(.64+.36*sit),call)
      posed=true
    }
    root.scale.y=.76*(1+.023*breath*(1-awake))
    if(started!==undefined && age>=6.85) started=undefined
    if(called<calls.length && age>=calls[called]) return ++called
    return 0
  }
  return {
    root,update,
    anchor(target:Vector3) { return head.localToWorld(target.set(0,.127,0)) },
    resting:()=>started===undefined,
    pet(time:number, visitor?:Vector3) {
      if(started!==undefined) return
      const indoors=visitor && visitor.z<root.position.z
      bodyTurn=indoors ? -.72 : 0
      seatedYaw=-.29
      if(indoors){
        const [x,,z]=spine[3][0]
        const headX=root.position.x+root.scale.x*(x*Math.cos(bodyTurn)+z*Math.sin(bodyTurn))
        const headZ=root.position.z+root.scale.z*(z*Math.cos(bodyTurn)-x*Math.sin(bodyTurn))
        const bearing=-Math.PI-Math.atan2(visitor.x-headX,headZ-visitor.z)
        seatedYaw=MathUtils.clamp(bearing-bodyTurn,-2.94,-1.6)
      }
      started=time
      called=0
    },
  }
}
