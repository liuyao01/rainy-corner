import {
  BackSide, BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, DoubleSide, ExtrudeGeometry, Group, MathUtils, Mesh, MeshBasicMaterial,
  ShaderMaterial, Shape, SphereGeometry, Vector3,
} from 'three'
import { waterLevel } from './layout.ts'
import { lampHalo, paint, randomSource, workshop } from './art.ts'


function eveningSky() {
  const sky = new Mesh(new SphereGeometry(110, 48, 24), new ShaderMaterial({
    side: BackSide, depthWrite: false,
    vertexShader: `varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 dir;
      float hash(vec2 p){return fract(sin(dot(p,vec2(39.3,17.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
      void main(){vec3 d=normalize(dir); float h=max(d.y,0.);
        vec2 p=d.xz/(h+.24)*3.;float cloud=.55*n(p)+.29*n(p*2.2)+.16*n(p*5.3);
        vec3 sky=mix(vec3(.21,.30,.52),vec3(.029,.058,.13),smoothstep(0.,.48,h));
        sky=mix(sky,vec3(.064,.09,.17),smoothstep(.35,.66,cloud)*.86);
        float alleyMist=(1.-smoothstep(.54,.80,d.x))*(1.-smoothstep(.03,.33,h));
        sky=mix(sky,vec3(.16,.21,.29),alleyMist*(.69+.19*cloud));
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`,
  }))
  sky.renderOrder = -10
  return sky
}

function farBankRidge() {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = []
  const foot = new Color(0x748595), summit = new Color(0x8291a3), pigment = new Color()
  const segments = 128
  for (let i = 0; i <= segments; i++) {
    const angle = -1.86 + 3.92 * i / segments
    const taper = MathUtils.smoothstep(i, 0, 13) * MathUtils.smoothstep(segments - i, 0, 13)
    const relief = 4.9 + 1.75*Math.sin(5*angle) + 1.12*Math.cos(8.7*angle)
      + .56*Math.sin(16*angle) + .19*Math.cos(33*angle)
    const shore = 53 + 2.7*Math.cos(4*angle) + 1.2*Math.sin(9*angle)
    for (const [offset, rise, tint] of [[-2,-1.45,0], [0,.14,.12], [3.5,relief*.44,.49], [8,relief,1]]) {
      const radius = shore + offset
      vertices.push(Math.sin(angle)*radius, waterLevel - 1 + (rise + 1)*taper, Math.cos(angle)*radius)
      pigment.copy(foot).lerp(summit, tint).multiplyScalar(1 + .035*Math.sin(8.7*angle + tint))
      colors.push(pigment.r, pigment.g, pigment.b)
    }
    if (i > 0) for (let row = 0; row < 3; row++) {
      const a = (i-1)*4 + row
      indices.push(a, a+1, a+4, a+1, a+5, a+4)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  const ridge = new Mesh(geometry, new MeshBasicMaterial({vertexColors:true, side:DoubleSide}))
  ridge.name = 'far-bank-ridge'
  return ridge
}

function wornPlaster(color:number, foot:number, halfWidth:number, wearStrength=1) {
  const material=paint(color)
  material.side=DoubleSide
  material.customProgramCacheKey=()=> 'worn-plaster'
  material.onBeforeCompile=shader=>{
    shader.uniforms.wearStrength={value:wearStrength}
    shader.uniforms.plasterFoot={value:foot}
    shader.uniforms.plasterHalfWidth={value:halfWidth}
    shader.vertexShader='varying vec3 plasterPoint;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nplasterPoint=position;')
    shader.fragmentShader=`varying vec3 plasterPoint;
      uniform float plasterFoot, plasterHalfWidth, wearStrength;
      float plasterHash(vec2 p){return fract(sin(dot(p,vec2(83.41,159.25)))*4371.36);}
      float plasterNoise(vec2 p){
        vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(plasterHash(i),plasterHash(i+vec2(1,0)),f.x),
                   mix(plasterHash(i+vec2(0,1)),plasterHash(i+1.),f.x),f.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 uv=vec2(plasterPoint.x+.81*plasterPoint.z,plasterPoint.y);
      float patches=.64*plasterNoise(uv*2.6)+.36*plasterNoise(uv*13.);
      float height=plasterPoint.y-plasterFoot;
      float damp=1.-smoothstep(.02,.39+.31*patches,height);
      float corner=1.-smoothstep(.02,.35,abs(abs(plasterPoint.x)-plasterHalfWidth));
      float worn=smoothstep(.46,.75,patches)*(.16+.38*corner+.34*damp);
      float runoff=plasterNoise(uv*vec2(19.,1.55))*(1.-smoothstep(.0,.22,abs(plasterPoint.x-.65*plasterHalfWidth)))
                   *smoothstep(.0,.3,height)*(1.-smoothstep(.53,.67,height));
      diffuseColor.rgb *= (1.03-wearStrength*(.32*damp+worn+.19*runoff))*(.94+.09*patches);
    `)
  }
  return material
}

export function neighbourhood() {
  const group = new Group(), town = workshop(), lamps = workshop(0)
  let p = town.part, glow = lamps.part
  const rand = randomSource(217)
  const timber = 0x49382e
  const bricks=[0x9b8f80,0xa69a89,0xa19588,0x998e82,0x958a80]
  type Residence = 'waterfront' | 'veranda' | 'gallery' | 'gable' | 'ridge'
  function house(x:number,y:number,z:number,w:number,d:number,h:number,style:Residence,entrySide:number, yaw:number) {
    const shell=workshop(), windows=workshop(0), building=new Group()
    const p=shell.part, glow=windows.part
    const balcony=style==='veranda'||style==='gallery'
    const front=z+d/2, west=x-w/2, floor=h*.51, recess=balcony?.76:0
    const limewash=0xcac6bb
    const plastered=style==='waterfront'||style==='gallery'
    const walls=plastered?wornPlaster(limewash,0,w/2,style==='waterfront'?.46:1):null
    // Continuous mortar behind staggered brick faces; the upper floor steps back over the balcony.
    for(const [bottom,height,depth] of [[y,floor,d],[y+floor,h-floor,d-recess]]){
      if(walls){
        // Use the house foot as the pigment origin across both storeys.
        const geometry=new BoxGeometry(w,height,depth)
        geometry.translate(0,bottom-y+height/2,(depth-d)/2)
        const facade=new Mesh(geometry,walls)
        facade.position.set(x,y,z)
        facade.castShadow=facade.receiveShadow=true
        building.add(facade)
        continue
      }
      const f=z-d/2+depth
      p('block',0x807b70,x,bottom+height/2,z-d/2+depth/2,w,height,depth)
      const rows=Math.ceil(height/.16)
      for(let row=0;row<rows;row++){
        const by=bottom+(row+.5)*height/rows
        for(const [length,side] of [[w,0],[depth,1]]){
          const count=Math.ceil(length/.40), pitch=length/count
          for(let j=-1;j<count;j++){
            const l=Math.max(0,j+(row%2)*.5),r=Math.min(count,j+1+(row%2)*.5)
            if(r<=l) continue
            const offset=(l+r)*pitch/2, bw=(r-l)*pitch-.009
            p('block',bricks[Math.floor(rand()*bricks.length)],side?west:west+offset,by,side?z-d/2+offset:f,
              side?.036:bw,height/rows-.009,side?bw:.036)
          }
        }
      }
    }
    const pitch={waterfront:.29,veranda:.35,gallery:.31,gable:.46,ridge:.38}[style]
    const half=d/2+.24, ridgeY=y+h+d/2*Math.tan(pitch)
    const roofColor=style==='waterfront'?0x475052:style==='gable'?0x505156:0x404953
    if(style==='waterfront'){
      const deck=y+h+.10
      p('block',0x535759,x,deck-.10,z,w+.24,.20,d+.23)
      p('block',0x806850,x,deck+.035,front,w+.16,.09,.15)
      for(const end of [-1,1]){
        const px=x+end*(w/2-.09)
        for(const pz of [front-.18,z-d/2+.12])
          p('block',0x71604f,px,deck+.23,pz,.05,.46,.05)
        for(const lift of [.20,.43])
          p('block',0x796454,px,deck+lift,z,.034,.038,d-.19)
      }
      p('block',0x746351,x,deck+.43,front-.18,w-.12,.036,.037)
      const sprout=randomSource(391)
      const greens=[0x697e50,0x7e8e57,0x859963,0x607650]
      for(const centre of [-.80,.78]){
        const pz=front-.42
        p('block',0x795f49,x+centre,deck+.12,pz,1.14,.24,.46)
        for(let j=0;j<34;j++){
          const u=sprout()-.5, v=sprout()-.5, height=.22+.16*sprout()
          p('stone',greens[j%greens.length],x+centre+u,deck+.26+height*.32-.14*u*u,pz+v*.37,
            .21+.10*sprout(),height,.22,0,sprout()*6)
        }
      }
    }else{
      for(const side of [-1,1]){
        p('block',roofColor,x,ridgeY-half*Math.tan(pitch)/2,z+side*half/2,w+.36,.13,half/Math.cos(pitch),side*pitch)
        const courses=Math.ceil(half/.35)
        for(let i=1;i<=courses;i++){
          const run=i*half/courses
          p('block',roofColor,x,ridgeY-run*Math.tan(pitch)+.060,z+side*run,w+.38,.055,.09,side*pitch)
        }
      }
      p('block',0x566064,x,ridgeY+.08,z,w+.46,.13,.17)
      const gable=new Shape()
      gable.moveTo(-d/2,0);gable.lineTo(0,d/2*Math.tan(pitch));gable.lineTo(d/2,0);gable.closePath()
      const cap=new Mesh(new ExtrudeGeometry(gable,{depth:w,bevelEnabled:false}),paint(0x756b5f))
      cap.rotation.y=Math.PI/2;cap.position.set(west,y+h,z);building.add(cap)
    }
    if(style==='gallery'){
      // A cross gable rises through the street-facing pitch, leaving low eaves to either side.
      const span=w*.59, rise=.72, cx=x-w*.10, face=front+.045, depth=d*.55
      const sill=y+h+.05, cheek=.30
      const outline=new Shape()
      outline.moveTo(-span/2,0);outline.lineTo(span/2,0);outline.lineTo(span/2,cheek)
      outline.lineTo(0,cheek+rise);outline.lineTo(-span/2,cheek);outline.closePath()
      const dormer=new Mesh(new ExtrudeGeometry(outline,{depth,bevelEnabled:false}),wornPlaster(limewash,-h,span/2))
      dormer.position.set(cx,sill,face-depth)
      dormer.castShadow=dormer.receiveShadow=true
      building.add(dormer)
      const slope=Math.atan2(rise,span/2), run=span/2+.09
      for(const side of [-1,1])
        p('block',roofColor,cx+side*run/2,sill+cheek+rise-run*Math.tan(slope)/2,face-depth/2+.05,
          run/Math.cos(slope),.09,depth+.16,0,0,-side*slope)
      for(const side of [-1,1])
        p('block',0x986851,cx+side*run/2,sill+cheek+rise-run*Math.tan(slope)/2,face+.14,
          run/Math.cos(slope),.085,.07,0,0,-side*slope)
      p('block',0x866e58,cx,sill+cheek+rise+.045,face-depth/2+.05,.12,.10,depth+.21)
    }
    const window=(wx:number,wy:number,wz:number,width:number,height:number,lit:boolean)=>{
      p('block',timber,wx,wy,wz+.037,width+.13,height+.13,.10)
      const glass=lit?glow:p
      glass('block',lit?0xb08b68:0x546479,wx,wy,wz+.10,width,height,.027)
      for(const u of [-.25,0,.25]) p('block',timber,wx+width*u,wy,wz+.13,.033,height,.035)
      p('block',timber,wx,wy-.12,wz+.13,width,.034,.036)
      const reveal=style==='waterfront'?.26:.15
      for(const end of [-1,1])
        p('block',0x746b5e,wx+end*(width+.11)/2,wy,wz+reveal/2,.075,height+.10,reveal)
      p('block',0x695e51,wx,wy-height/2-.08,wz+reveal/2,width+.25,.09,reveal+.10)
    }
    window(x+w*.16,y+1.12,front,w*(balcony?.22:.34),balcony?.53:.84,!balcony)
    const upperX=x-w*.13, upperFront=front-recess
    if(style==='waterfront'){
      const wx=x+w*.16, width=w*.34
      p('block',0x505659,wx,y+1.72,front+.25,width+.50,.09,.57,.20)
      for(const end of [-1,1]) p('block',timber,wx+end*width*.46,y+1.59,front+.16,.07,.08,.36,-.40)
    }
    if(h>2.7) window(upperX,y+floor+(balcony?.79:.89),upperFront,w*(balcony?.43:.22),balcony?1.45:.68,balcony)
    if(balcony){
      const bw=w*.66, edge=front+.19
      p('block',0x645246,upperX,y+floor,(upperFront+edge)/2,bw,.14,edge-upperFront+.12)
      const opening=style==='gallery'?.84:0
      for(const ry of [.32,.83]){
        if(opening){
          const rail=(bw-opening)/2
          for(const side of [-1,1]) p('block',timber,upperX+side*(opening+rail)/2,y+floor+ry,edge,rail,.06,.07)
        }else p('block',timber,upperX,y+floor+ry,edge,bw,.06,.07)
      }
      for(let i=0;i<=10;i++) if(!opening||Math.abs((i/10-.5)*bw)>opening/2) p('block',timber,upperX+(i/10-.5)*bw,y+floor+.41,edge,.047,.83,.05)
      for(const end of [-1,1]) p('block',timber,upperX+end*bw/2,y+floor+.83,edge-.36,.065,.06,.77)
      for(const end of [-1,1]) p('block',timber,upperX+end*bw/2,y+(floor+h)/2,edge-.06,.085,h-floor,.085)
      if(style==='veranda'){
        const bx=upperX+bw*.31, blindW=bw*.30
        for(let i=0;i<9;i++) p('block',i%3===0?0x877451:0x998362,bx,y+h-.12-i*.057,edge-.03,blindW,.051,.044)
        for(const end of [-1,1]) p('block',0x594c39,bx+end*blindW*.32,y+h-.35,edge,.022,.53,.021)
      }else{
        for(const side of [-1,1]) p('block',0x756153,upperX+side*(bw+opening)/4,y+floor+.24,edge,(bw-opening)/2,.39,.065)
        for(let i=0;i<6;i++) if(Math.abs(bw*(i/5-.48))>opening/2) p('block',timber,upperX+bw*(i/5-.48),y+floor+.24,edge+.035,.035,.39,.026)
      }
    }
    if(style==='gable'){
      // The stair-facing gable shows timber bearing on the brick below the ridge.
      for(const side of [-1,1])
        p('block',timber,west-.04,y+h+d*Math.tan(pitch)/4,z+side*d/4,.085,.10,d/(2*Math.cos(pitch)),side*pitch)
      p('block',timber,west-.045,(ridgeY+y+h)/2,z,.09,ridgeY-y-h,.095)
    }
    const sideX=x+entrySide*w/2
    p('block',timber,sideX,y+.94,z,.13,1.88,.96)
    glow('block',0xb1916f,sideX+entrySide*.081,y+1.30,z,.032,.76,.72)
    for(const off of [-.24,0,.24]) p('block',timber,sideX+entrySide*.11,y+1.3,z+off,.04,.78,.025)
    p('block',0x545153,sideX+entrySide*.16,y+2.02,z,.43,.09,1.18)
    // A sheltered light beside the entrance is visible around the bend.
    p('block',timber,sideX+entrySide*.12,y+1.62,z+.59,.14,.29,.18)
    glow('block',0xdbad78,sideX+entrySide*.19,y+1.62,z+.59,.072,.19,.11)
    if(balcony){
      const lx=x-w*.37,ly=y+floor+.32
      p('block',timber,lx,ly+.13,front+.13,.20,.055,.22)
      glow('pot',0xffc58c,lx,ly,front+.13,.13,.21,.13)
      const haze=lampHalo(0xfab56e,.40)
      haze.position.set(lx,ly,front+.24);building.add(haze)
    }
    // Exposed eave ends and sill beams break up the brickwork near the stone terraces.
    for(let j=0;j<8;j++) p('block',timber,west+(j+.5)*w/8,y+h-.04,front+.09,.075,.11,.36)
    p('block',0x605044,x,y+.13,front+.035,w,.18,.095)
    building.add(shell.finish('lane-house'),windows.finish('house-windows',0x594434))
    building.position.set(-x,0,-z)
    const pivot=new Group(); pivot.position.set(x,0,z);pivot.rotation.y=yaw
    pivot.add(building);group.add(pivot)
    return pivot
  }

  // The inhabited stair lane rises behind the west gable. Its walls support the houses.
  const stones=[0x575b57,0x687069,0x777a70,0x656259]
  const shade=new Color(), mistTone=new Color(0x373436)
  function stairPigment(color:number,z:number){
    const depth=MathUtils.smoothstep(-z,2.5,15.5)
    shade.setHex(color)
    shade.r*=1-.78*depth
    shade.g*=1-.79*depth
    shade.b*=1-.79*depth
    return shade.lerp(mistTone,.33*MathUtils.smoothstep(-z,9,16)).getHex()
  }
  // Narrow flights change direction on level landings. The upper flight slips behind the terrace.
  let laneX=-4.08,laneZ=-1.52,laneY=0
  const wallNoise=randomSource(871)
  // A cross-section runs from the foot of each rock face up to the inhabited terrace.
  const rockVertices:number[]=[]
  const stairRockVertices:number[]=[]
  function joinSections(a:Vector3[],b:Vector3[],vertices=rockVertices){
    for(let k=1;k<a.length;k++){
      for(const point of [a[k-1],b[k-1],a[k],a[k],b[k-1],b[k]])
        vertices.push(point.x,point.y,point.z)
    }
  }
  // Recessed stone catches diffuse skylight, strongest on upward-facing treads.
  function shelteredStone(tint:number){
    const material=new MeshBasicMaterial({color:tint,side:DoubleSide})
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 lanePoint; varying float skyFacing;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',`#include <project_vertex>
        vec4 site=vec4(transformed,1.);
        vec3 faceNormal=normal;
        #ifdef USE_INSTANCING
          site=instanceMatrix*site;
          faceNormal=mat3(instanceMatrix)*normal;
        #endif
        lanePoint=(modelMatrix*site).xyz;
        skyFacing=abs(normalize(mat3(modelMatrix)*faceNormal).y);`)
      shader.fragmentShader='varying vec3 lanePoint; varying float skyFacing;\n'+shader.fragmentShader.replace(
        '#include <color_fragment>',`#include <color_fragment>
        float u=lanePoint.x+.64*lanePoint.z;
        float strata=sin(24.*lanePoint.y+2.*sin(3.*u)+sin(9.*u));
        float grain=sin(42.*u+sin(19.*lanePoint.y))*sin(34.*lanePoint.y+7.*u);
        diffuseColor.rgb*=vec3(.70,.66,.65)*mix(.60,.98,skyFacing)
          *(.98+.044*strata+.027*grain);`)
      // The narrow lane admits little of the blue aerial haze visible across the canal.
      shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>',
        '#include <fog_vertex>\n#ifdef USE_FOG\nvFogDepth *= .42;\n#endif')
    }
    return material
  }
  const coveredWallVertices:number[]=[]
  const innerFlights=workshop()
  const flights=[[12,0,1.42,2.04],[9,-.42,1.30,3.024],[10,-.67,1.24,4.464],[9,-.78,1.20,5.76]]
  const upperTreeRoot=new Vector3()
  const hollowTreeRoot=new Vector3()
  for(const [flight,[count,yaw,width,landingY]] of flights.entries()){
    const dx=-Math.sin(yaw),dz=-Math.cos(yaw)
    const rise=(landingY-laneY)/count
    const tread=flight===0?p:innerFlights.part
    if(flight===flights.length-1){
      // The planted shoulder follows the outside of the turn, just below the nosings.
      let previous:Vector3[]=[]
      for(let i=0;i<=count+4;i++){
        const along=(i-1)*.30
        const top=laneY+rise*Math.min(i-1,count)-.08
        const across=(distance:number,y:number)=>new Vector3(
          laneX+along*dx-distance*Math.cos(yaw),y,laneZ+along*dz+distance*Math.sin(yaw))
        const brow=across(1.30+.12*Math.sin(i),top-.09)
        // Widen the slope behind the gables where it can carry the tree and undergrowth.
        const terrace=[.80,1,.91,.68,.35][i]??0
        const outerSlope=across(2.22+1.72*terrace,top-.63+.34*terrace)
        const row=[across(.53,top),brow,outerSlope,across(3.12+1.72*terrace,-.85)]
        if(previous.length) joinSections(previous,row,stairRockVertices)
        if(i===5) upperTreeRoot.copy(brow)
        if(i===1) hollowTreeRoot.copy(brow).lerp(outerSlope,.38)
        const planting={1:[.56,1.52],3:[.66,1.23],4:[.26,1.16]}[i]
        if(planting){
          const [placement,height]=planting
          const shrub=brow.clone().lerp(outerSlope,placement)
          p('stone',0x485f50,shrub.x,shrub.y+height*.46,shrub.z,1.12,height,.97,0,i)
          p('stone',0x566a55,shrub.x-.28,shrub.y+.42,shrub.z+.28,.81,.91,.73,0,i+.8)
        }
        previous=row
      }
    }
    for(let i=0;i<count;i++){
      const run=.30
      const x=laneX+dx*run/2,z=laneZ+dz*run/2
      laneY+=rise
      const tintZ=Math.max(z,-5.12)
      tread('block',stairPigment(stones[(flight+i)%4],tintZ),x,(laneY-.64)/2,z,width,laneY+.64,run+.012,0,yaw)
      tread('block',stairPigment(0x79796e,tintZ),x-dx*.11,laneY-.018,z-dz*.11,width,.038,.075,0,yaw)
      laneX+=dx*run;laneZ+=dz*run
    }
    const landing=1.54
    laneX+=dx*landing/2;laneZ+=dz*landing/2
    const landingColor=stairPigment(0x676765,Math.max(laneZ,-5.12))
    innerFlights.part('block',landingColor,laneX,(laneY-.68)/2,laneZ,landing,laneY+.68,landing)
    if(flight===0){
      // Carry the landing across the narrow reveal beneath the right-hand door.
      innerFlights.part('block',landingColor,laneX+.87,laneY-.10,laneZ,.23,.20,1.29)
    }
    if(flight+1<flights.length){
      const nextYaw=flights[flight+1][1]
      laneX-=Math.sin(nextYaw)*landing/2;laneZ-=Math.cos(nextYaw)*landing/2
    }
  }
  group.add(innerFlights.finish('sheltered-stair-flights'))
  // The walls flanking the turns are occupied terraces, with roofs overlapping the far city.
  for(const [x,z,base,w,d,h,style,side,yaw,brickDoorway] of [
    [-6.69,-5.5,1.20,3.5,4.5,3.35,'waterfront',1,-.035,false],
    [-1.54,-5.76,2.12,3.15,3.0,2.92,'veranda',-1,-.075,true],
    [-4.91,-10.62,2.88,3.35,3.05,2.90,'gallery',1,-.29,false],
    [3.86,-11.62,3.65,3.05,3.7,2.85,'gable',-1,.08,false],
    [-1.3,-19.4,4.85,4.1,2.75,2.36,'ridge',-1,-.18,false],
  ] as const){
    p('block',0x535b56,x,(base-.8)/2,z,w+.36,base+.8,d+.38,0,yaw)
    const rows=Math.ceil((base+.80)/.36)
    for(let row=0;row<rows;row++) for(let j=-1;j<7;j++){
      const l=Math.max(0,j+(row%2)*.5),r=Math.min(7,j+1+(row%2)*.5)
      if(l>=r) continue
      const u=((l+r)/14-.5)*(w+.36),v=d/2+.20
      p('block',stones[Math.floor(wallNoise()*4)],x+u*Math.cos(yaw)+v*Math.sin(yaw),base-(row+.5)*.36,
        z-u*Math.sin(yaw)+v*Math.cos(yaw),(r-l)*(w+.36)/7-.018,.346,.10+wallNoise()*.07,0,yaw)
    }
    // Continue the exposed bedrock up the actual gable, leaving the side door in a cut recess.
    // The rock and brick share a footprint and turn together at the house corners.
    let previous:Vector3[]=[]
    for(let i=0;i<=12;i++){
      const v=(i/12-.5)*d
      const shoulder=Math.min(1,Math.max(0,(Math.abs(v)-.49)/.42))
      const seam=brickDoorway?base-.08:base+.10+shoulder*(.85+.35*Math.sin(v*1.7+x)+.19*wallNoise())
      const point=(projection:number,y:number)=>{
        const u=side*(w/2+projection)
        return new Vector3(x+u*Math.cos(yaw)+v*Math.sin(yaw),y,z-u*Math.sin(yaw)+v*Math.cos(yaw))
      }
      const row=[point(.22,-.85),point(.20,base-.12),point(.055+.055*wallNoise(),seam-.10),point(-.025,seam)]
      if(previous.length) joinSections(previous,row)
      previous=row
    }
    house(x,base,z,w,d,h,style,side,yaw)
  }

  const laneWallVertexCount=rockVertices.length/3
  // Join the rear edge of the flat terrace to the gallery's upper landing.
  const terraceEnd=new Vector3(-5.77,4.65,-7.58)
  const galleryEnd=new Vector3(-5.82,4.43,-9.22)
  const span=terraceEnd.distanceTo(galleryEnd)
  const bridgeYaw=Math.atan2(terraceEnd.x-galleryEnd.x,terraceEnd.z-galleryEnd.z)
  for(let i=0;i<9;i++){
    const t=(i+.5)/9, centre=terraceEnd.clone().lerp(galleryEnd,t)
    p('block',0x776453,centre.x,centre.y-.06,centre.z,.78,.13,span/9+.008,0,bridgeYaw)
  }
  for(const offset of [-.37,.37]){
    const start=terraceEnd.clone().add(new Vector3(offset,.78,0))
    const end=galleryEnd.clone().add(new Vector3(offset,.78,0))
    town.twig(timber,start,end,.07)
    for(const point of [start,end])
      p('block',timber,point.x,point.y-.39,point.z,.065,.78,.065)
  }

  // An irregular promontory closes the water horizon on the residential side.
  let lastShore:Vector3[]=[]
  for(let i=0;i<=42;i++){
    const x=-78+i*1.85
    const front=-15.5+2.7*Math.sin(x*.18)-.22*x-Math.max(0,x+10)*.98
    const ridge=2.8+1.35*Math.sin(x*.24)+.65*Math.cos(x*.54)
    const row=[new Vector3(x,-1.5,front+.4),new Vector3(x,.32,front),
      new Vector3(x,ridge*.62,front-.9-wallNoise()),new Vector3(x,ridge,front-3),
      new Vector3(x,ridge+.75,front-7),new Vector3(x,.1,front-15)]
    if(lastShore.length) joinSections(lastShore,row)
    lastShore=row
    if(i%3!==0) p('stone',i%2?0x4d6055:0x52645b,x,ridge+.24,front-3.7,2.8,1.2,2.0,0,i)
  }
  const bedrock=new BufferGeometry()
  bedrock.setAttribute('position',new Float32BufferAttribute(rockVertices,3))
  bedrock.computeVertexNormals()
  const wallColors=new Float32Array(rockVertices.length)
  const wallTone=new Color()
  for(let v=0;v<wallColors.length;v+=3){
    const tint=v/3<laneWallVertexCount?stairPigment(0x616760,rockVertices[v+2]):0x616760
    wallTone.setHex(tint).toArray(wallColors,v)
  }
  bedrock.setAttribute('color',new Float32BufferAttribute(wallColors,3))
  const rockMaterial=paint(0xffffff)
  rockMaterial.vertexColors=true
  rockMaterial.side=DoubleSide
  const rock=new Mesh(bedrock,rockMaterial)
  rock.receiveShadow=true
  const shadedFaces=new BufferGeometry()
  shadedFaces.setAttribute('position',new Float32BufferAttribute(coveredWallVertices.concat(stairRockVertices),3))
  shadedFaces.computeVertexNormals()
  group.add(rock,new Mesh(shadedFaces,shelteredStone(0x494646)))
  const upperVillage = new Group(), upperPlinths = workshop()
  group.add(upperVillage)
  for(const [x,z,y] of [[-8,-24,3.4],[-4,-27,3],[1,-25,3.4]]){
    upperPlinths.part('block',0x56625b,x,(y-1)/2,z,3.85,y+1,3.2)
    upperVillage.add(house(x,y,z,3.6,3,2.35,'ridge',1,-.15))
  }

  upperVillage.add(upperPlinths.finish('upper-village-footings'))
  // Garden trees seen over the tiled roofs, with a spreading near crown and a taller rear crown.
  // Only broad roof planes and a few recessed lights survive the rain beyond the alley.
  const distantHomes=workshop(.14),distantWindows=workshop(0)
  for(const [x,z,w,roofY] of [[5.4,-31.5,5.4,8.55],[9.6,-33.4,4.4,8.98]]){
    distantHomes.part('block',0x77818a,x,roofY/2-.4,z,w,roofY+.8,3.2)
    for(const side of [-1,1]) distantHomes.part('block',0x5a6878,x,roofY+.23,z+side*.89,w+.38,.13,1.88,side*.29)
    for(const [offset,belowRoof] of [[-.23,.78],[.21,.78],[.30,2.15],[-.05,2.15]]){
      distantWindows.part('block',0xbfa994,x+w*offset,roofY-belowRoof,z+1.62,.60,.48,.035)
    }
  }
  const rooftopBackdrop = new Group()
  group.add(rooftopBackdrop)
  rooftopBackdrop.add(distantHomes.finish('rain-softened-rooftops',0,false,1.30),distantWindows.finish('distant-home-windows',0x5c4532,false,1.20))
  const foliage=randomSource(618)
  for(const [x,y,z,height,spread] of [[.55,.57,-3.65,3.94,1.04],[5.39,3.54,-13.37,4.85,.94],[1.97,3.56,-13.56,3.86,.76],
    [upperTreeRoot.x,upperTreeRoot.y,upperTreeRoot.z,2.80,.68],
    [hollowTreeRoot.x,hollowTreeRoot.y,hollowTreeRoot.z,2.48,1.12]]){
    const root=new Vector3(x,y,z)
    const fork=new Vector3(x-.08,y+height*.54,z+.04)
    const scale=Math.min(1,height/2.8)
    town.twig(0x52483c,root,fork,.18*scale)
    for(let limb=0;limb<7;limb++){
      const angle=limb*2.4+foliage()*.24
      const reach=spread*(1-limb/8)
      const tip=new Vector3(fork.x+Math.cos(angle)*reach,y+height*(.70+limb*.048),z+Math.sin(angle)*reach)
      town.twig(0x554a40,fork,tip,.075*scale)
      for(let tuft=0;tuft<5;tuft++){
        const a=tuft*2.4+angle
        p('stone',[0x41594e,0x526956,0x627560][tuft%3],
          tip.x+Math.cos(a)*spread*.36,tip.y+foliage()*.34*scale,tip.z+Math.sin(a)*spread*.36,
          spread*(.83+foliage()*.31),(.56+foliage()*.29)*scale,spread*.96,0,a)
      }
    }
  }

  const bridgeDistrict = new Group(), cityDistrict = new Group()
  group.add(bridgeDistrict, cityDistrict)
  const banks = workshop(), cityBlocks = workshop(), cityLights = workshop(0)
  p = banks.part
  // The canal continues past the tree. A single clear arch spans its distant reach.
  const arch = new Shape()
  arch.moveTo(-6,-1.4); arch.lineTo(-4.8,-1.4)
  arch.quadraticCurveTo(-3.9,1.05,0,1.12); arch.quadraticCurveTo(3.9,1.05,4.8,-1.4)
  arch.lineTo(6,-1.4); arch.lineTo(6,.81); arch.quadraticCurveTo(0,2.35,-6,.81);arch.closePath()
  const bridge=new Mesh(new ExtrudeGeometry(arch,{depth:1.3,bevelEnabled:false,curveSegments:24}),paint(0x61687a))
  const crossing=new Group(), rails=workshop(), bridgeLights=workshop(0)
  crossing.add(bridge)
  crossing.scale.setScalar(.74);crossing.position.set(26.4,-.1,-15.9);bridgeDistrict.add(crossing)
  for(let i=0;i<=30;i++) {
    const x=-6+i*.4, y=1.58-.77*(x/6)**2
    for(const z of [0,1.3]) {
      rails.part('block',0x706a67,x,y+.51,z,.42,.075,.09,0,0,-x*.043)
      if(i%2===0) rails.part('pole',0x5b5450,x,y+.25,z,.073,.5,.073)
    }
    if(i%5===0) bridgeLights.part('round',0xffc280,x,y+.58,1.3,.09,.13,.09)
  }

  crossing.add(rails.finish('bridge-parapet'),bridgeLights.finish('bridge-lights',0xffb96f))
  for(const side of [-1,1]) {
    p('stone',0x435854,26.4+side*5.52,-.90,-15.5,4.6,2.4,3.2)
  }

  // The rock embankment runs beneath the houses and bends back to the far crossing.
  for(let i=0;i<47;i++){
    const x=-12+i*.78, z=-4.7-Math.max(0,x-3.95)*.65
    p('block',stones[i%4],x,-.77,z-1.6,.80,2.7,3.2)
    if(x>21.7 || (x>-5.5 && x<-2.4)) continue
    const taper=Math.min(1,(22-x)/1.8)
    p('stone',0x526650,x,.52,z-.28,1.26,.64*taper,.81)
    if(i%3===0 && x<20.4) p('stone',0x536c57,x,.97,z-.54,1.36,.96,1.22)
  }
  // Start flush with the left springing, then curve upstream along the occupied bank.
  let edgeX=26.4-6*.74,edgeZ=-15.9+.65*.74
  for(let i=0;i<16;i++){
    const angle=.82*Math.min(1,Math.max(0,(i-2)/7)),run=.49
    const dx=-Math.cos(angle),dz=-Math.sin(angle),x=edgeX+dx*run/2,z=edgeZ+dz*run/2
    const width=1.03+.23*Math.min(i/5,1), top=.50+.009*i
    p('block',stones[i%4],x,(top-1.35)/2,z,run+.06,top+1.35,width,0,-angle)
    p('block',0x85877c,x,top+.025,z,run+.055,.05,width+.03,0,-angle)
    edgeX+=dx*run;edgeZ+=dz*run
  }

  bridgeDistrict.add(banks.finish('bridge-banks'))
  p = cityBlocks.part
  glow = cityLights.part
  // A level city block meets the canal. Roof heights come from the buildings themselves.
  const streetY=-.26
  p('block',0x535f69,34,streetY-.6,-36,115,1.2,34)

  // The riverside neighbourhood has a low frontage; the larger offices sit several streets inland.
  const cityNoise=randomSource(3108)
  const glass=[0x52677a,0x596e79,0x485d71,0x637484]
  const offices=workshop(.35), officeWindows=workshop(0), mast=workshop(0)
  function storeys(x:number,y:number,z:number,w:number,d:number,h:number,office:boolean,yaw=0){
    function facade(parts:typeof town.part):typeof town.part {
      if(!yaw) return parts
      const c=Math.cos(yaw), s=Math.sin(yaw)
      return (shape,color,px,py,pz,w,h,d)=>parts(shape,color,
        x+(px-x)*c+(pz-z)*s,py,z-(px-x)*s+(pz-z)*c,w,h,d,0,yaw)
    }
    const p=facade(office?offices.part:cityBlocks.part), glow=facade(office?officeWindows.part:cityLights.part)
    const tint=glass[Math.floor(cityNoise()*glass.length)]
    p('block',tint,x,y+h/2,z,w,h,d)
    const floors=Math.max(2,Math.round(h/(office?.68:.78)))
    for(let i=0;i<floors;i++){
      const wy=y+(i+.52)*h/floors
      for(const side of [false,true]){
        const span=side?d:w, bays=Math.max(3,Math.round(span/.48))
        const strip=office && cityNoise()<.22, first=Math.floor(cityNoise()*bays)
        const length=strip?bays:1+Math.floor(cityNoise()*3)
        const light=office?(strip?0xaebbc3:0xb4b6ad):(cityNoise()<.68?0xdfb68f:0xc6bda5)
        const wx=side?x-w/2:x,wz=side?z:z+d/2
        p('block',0x394e61,wx,wy,wz,side?.045:w*.94,.31,side?d*.94:.045)
        if(cityNoise()<(office?.20:.30)) continue
        for(let j=0;j<bays;j++){
          if(!strip && (j-first+bays)%bays>=length) continue
          const u=((j+.5)/bays-.5)*span*.94
          glow('block',light,wx+(side?-.033:u),wy,wz+(side?u:.033),
            side?.02:span*.75/bays,.235,side?span*.75/bays:.02)
        }
      }
    }
    p('block',0x697b83,x,y+h-.045,z,w+.075,.09,d+.075)
  }
  function apartment(x:number,z:number,w:number,d:number,h:number){
    const base=streetY
    storeys(x,base,z,w,d,h,false)
    p('block',0x60717c,x+w*.17,base+h+.20,z,w*.39,.40,d*.55)
  }
  // The first two clusters continue behind the blossom; gaps separate them from the high-rise district.
  for(const [x,z,w,d,h] of [
    [10,-25,2.5,2.1,2.8],[13.8,-25.6,3.1,2.5,3.8],[17.8,-24.8,2.6,2.1,2.9],
    [17,-31,2.4,2.7,5.1],[21.3,-32,2.8,2.2,4.0],[24.5,-30.8,2,2.1,5.8],
    [22.4,-21.3,3.6,2.2,2.3],[27,-22.3,2.5,2.3,2.8],
    [30,-29.8,2.7,2.8,5.6],[34,-31,2.3,2.6,4.3],[39.5,-31.2,2.6,2.5,6.2],
    [41,-22.4,3.2,2.6,3.0],[45.1,-21.1,2.5,2.3,3.1],
    [49.2,-26.5,2.7,2.9,4.8],[53.8,-26,3.0,2.3,3.0],[59,-24,3.1,2.4,4.6],
    [63,-19,2.6,2.2,3.1],[68,-20.5,4.2,2.5,5.0],[72.8,-24,3.3,3.1,4.1],
  ]) apartment(x,z,w,d,h)

  // A railed landing leads to the first house; the quay follows the
  // projecting corners of the houses, with only a narrow stone lip visible.
  const quayTop=-.26, landingX=30.83, landingZ=-15.42
  const landingRun=6.5, landingAngle=-.28
  const dx=Math.cos(landingAngle), dz=Math.sin(landingAngle)
  for(let i=0;i<16;i++){
    const run=landingRun/16, along=(i+.5)*run
    const x=landingX+dx*along,z=landingZ+dz*along
    const y=.52-i/15*(.52-quayTop)
    p('block',0x5b6974,x,(y-1.35)/2,z,run+.02,y+1.35,1.35,0,-landingAngle)
    const rx=x-dz*.58,rz=z+dx*.58
    p('block',0x727c80,rx,y+.52,rz,run+.025,.055,.06,0,-landingAngle,-.12)
    if(i%2===0) p('pole',0x54616b,rx,y+.27,rz,.06,.54,.06)
    if(i%4===2){
      p('pole',0x52606a,rx,y+.60,rz,.075,1.2,.075)
      glow('pot',0xc3b49d,rx,y+1.27,rz,.19,.23,.19)
    }
  }

  function waterfrontHouse(x:number,z:number,base:number,angle:number,width:number,height:number,depth:number){
    storeys(x,base,z,width,depth,height,false,-angle)
    p('block',0x748289,x,base+height+.06,z,width+.12,.13,depth+.18,0,-angle)

  }

  // The former bridgehead house occupies the terrace just left of the broadcast mast.
  const houseX=33.9,houseZ=-21.65
  waterfrontHouse(houseX,houseZ,streetY,-.18,4.15,5.25,2.65)
  let lotX=landingX+dx*landingRun
  for(const [width,height,depth,front] of [
    [4.3,3.9,3.0,-16.6],[4.1,4.5,3.4,-15.25],
    [3.6,3.8,3.0,-13.95],[4.6,4.6,3.4,-12.85],[4.0,3.7,3.1,-11.7],
  ]){
    const x=lotX+width/2,z=front-depth/2
    const rear=-20.2
    p('block',0x566472,x,quayTop-.55,(front+.20+rear)/2,width+.01,1.1,front+.20-rear)
    waterfrontHouse(x,z,quayTop,0,width-.14,height,depth)
    lotX+=width
  }

  // A short return from the first waterfront lot brings the low street into the bay.
  const returnAngle=1.98
  const alongX=Math.cos(returnAngle), alongZ=Math.sin(returnAngle)
  let distance=0
  for(const [width,height,depth,topFloor] of [
    [3.4,2.4,2.4,0],[3.5,1.82,2.5,0],[2.8,2.35,2.3,.78],
    [3.4,1.68,2.35,0],[3.0,2.28,2.15,0],[3.2,1.60,2.3,0],
  ]){
    const run=width+.32, mid=distance+run/2
    const x=32.3+alongX*mid, z=-14.8+alongZ*mid
    p('block',0x586671,x,quayTop-.56,z,run,1.12,3.25,0,-returnAngle)
    waterfrontHouse(x,z,quayTop,returnAngle,width,height,depth)
    if(topFloor){
      storeys(x+.25*alongZ,quayTop+height+.12,z-.25*alongX,
        width*.78,depth*.68,topFloor,false,-returnAngle)
    }
    distance+=run
  }

  // Separate peaks: a terraced office, a chamfered glass crown, and a narrow riverside high-rise.
  function steppedOffice(x:number,z:number,w:number,d:number,height:number){
    const base=streetY
    storeys(x,base,z,w,d,height*.58,true)
    storeys(x+.21,base+height*.58,z-.15,w*.76,d*.75,height*.28,true)
    storeys(x+.37,base+height*.86,z-.22,w*.50,d*.54,height*.14,true)
  }
  steppedOffice(32,-24.1,3.5,2.9,7.1)
  steppedOffice(39,-36,3.8,3.35,11.2)
  steppedOffice(68,-27,3.0,2.85,9.2)
  const gx=56,gz=-25.2,gw=2.7,gd=2.45,gy=streetY+2.0
  storeys(gx,streetY,gz,gw+.3,gd+.3,gy-streetY,true)
  storeys(gx,gy,gz,gw,gd,8.0,true)
  const crownProfile=new Shape()
  crownProfile.moveTo(-gw/2,0);crownProfile.lineTo(gw/2,0)
  crownProfile.lineTo(gw/2,2.32);crownProfile.lineTo(-gw/2,.46);crownProfile.closePath()
  const crown=new Mesh(new ExtrudeGeometry(crownProfile,{depth:gd,bevelEnabled:false}),paint(0x596e82))
  crown.position.set(gx,gy+8,gz-gd/2);cityDistrict.add(crown)
  cityBlocks.twig(0x94a5ae,new Vector3(gx-gw/2,gy+8.46,gz+gd/2),new Vector3(gx+gw/2,gy+10.32,gz+gd/2),.09)
  // Receding secondary roofs bind the clusters without filling the mast's sightline.
  for(const [x,z,w,h] of [[24,-39,2.2,5.1],[30,-41,2.5,6.2],[34,-39,2.2,5.2],
    [45.5,-41,2.6,7.0],[50,-40,2.2,5.9],[55,-42,2.7,6.4],[68,-41,2.5,6],[74,-33,2.8,6.8]]){
    storeys(x,streetY,z,w,2.7,h+2.5,true)
  }
  // Tapering broadcast mast, with crossed steel braces and a glazed observation deck.
  const tx=58.5,tz=-39.2,base=streetY+3.8
  storeys(tx,streetY,tz,4.4,4.2,base-streetY,true)
  const towerY=(height:number)=>base+height*.83
  const levels=[[0,1.76],[3.4,1.07],[6.4,.62],[8.6,.40],[10.8,.18]]
  for(let i=1;i<levels.length;i++){
    const [lo,foot]=levels[i-1],[hi,top]=levels[i]
    for(const sx of [-1,1]) for(const sz of [-1,1]){
      const lower=new Vector3(tx+sx*foot,towerY(lo),tz+sz*foot)
      const upper=new Vector3(tx+sx*top,towerY(hi),tz+sz*top)
      mast.twig(0xcf9e89,lower,upper,.20)
      mast.twig(0xb1a0a0,lower,new Vector3(tx-sx*top,upper.y,upper.z),.115)
      mast.twig(0xb1a0a0,lower,new Vector3(upper.x,upper.y,tz-sz*top),.115)
      if(sz===1) mast.twig(0xc8a59b,upper,new Vector3(upper.x,upper.y,tz-top),.12)
      if(sx===1) mast.twig(0xc8a59b,upper,new Vector3(tx-top,upper.y,upper.z),.12)
    }
  }
  const towerLights=workshop(0)
  mast.part('pot',0x646b78,tx,towerY(8.42),tz,2.78,.62,2.78)
  for(const dy of [8.48,8.76]) towerLights.part('pole',0xffcf97,tx,towerY(dy),tz,2.82,.105,2.82)
  p('pole',0x8e8585,tx,towerY(11.75),tz,.18,2.03,.18)
  for(const dy of [9.7,10.5,11.4]) towerLights.part('pole',0xf9ba97,tx,towerY(dy),tz,.31,.16,.31)
  const illuminated=towerLights.finish('tower-observation-lights')
  // Haze mutes the steelwork, while the distant lamps remain legible at a few pixels wide.
  illuminated.traverse(object=>{
    if(object instanceof Mesh) object.material=new MeshBasicMaterial({fog:false,color:0xc4ac9b})
  })
  cityDistrict.add(illuminated)
  cityDistrict.add(cityBlocks.finish('river-city'), cityLights.finish('river-city-windows',0xac7147), offices.finish('office-facades',0,false,.80),
    officeWindows.finish('office-floor-lights',0x675e50,false,.82),
    mast.finish('broadcast-tower-frame',0x292328,false,.66))
  const beacon=lampHalo(0xff5347,1.0)
  beacon.position.set(tx,towerY(13.04),tz)
  const core=new Mesh(new SphereGeometry(.105,10,6),new MeshBasicMaterial({color:0xff6958,fog:false}))
  core.position.copy(beacon.position);cityDistrict.add(beacon,core)
  const ridge = farBankRidge(), sky = eveningSky()
  group.add(town.finish('hillside-lane-and-river-town'),lamps.finish('valley-windows',0xac7147),ridge,sky)
  return {group, setMiniature(active:boolean) {
    sky.visible = !active
    rooftopBackdrop.visible = !active
    upperVillage.position.set(active ? .7 : 0, 0, active ? 3.8 : 0)
    bridgeDistrict.scale.setScalar(active ? .53 : 1)
    bridgeDistrict.position.set(0, active ? -.29 : 0, active ? -1.8 : 0)
    cityDistrict.scale.setScalar(active ? .22 : 1)
    cityDistrict.position.set(active ? 9.55 : 0, active ? -.48 : 0, active ? -6.58 : 0)
    ridge.material.color.setHex(active ? 0x989e9a : 0xffffff)
    ridge.scale.set(active ? .19 : 1, active ? .48 : 1, active ? .16 : 1)
    ridge.position.set(active ? 2 : 0, active ? -.70 : 0, active ? -17 : 0)
    ridge.rotation.y = active ? Math.PI : 0
  }, update(time:number){
    const pulse=.28+.72*Math.pow(.5+.5*Math.cos(time*2.2),4)
    beacon.material.uniforms.diameter.value=.65+pulse*.97
    core.material.color.setRGB(.33+.67*pulse,.08+.17*pulse,.07+.11*pulse)
  }}
}
