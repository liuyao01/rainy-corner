import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Group, Mesh, PointLight, Vector3 } from 'three'
import { lampHalo, paint, randomSource, shapes, workshop } from './art.ts'
import { contains, platform, roofCover, shop, waterLevel } from './layout.ts'

export function canalGarden() {
  const plants = workshop(), random = randomSource(7735), part = plants.part
  const pink = [0xb67498, 0xe4a5c1, 0xf4c3ce, 0xcf89ac, 0xffcfcf]
  const greens = [0x456258, 0x6c8266, 0x849478, 0x48675e]
  const bark = 0x594849
  const tree = new Group(), lantern = workshop()
  const petalSources: Vector3[] = []
  // Continuous tapered limbs with fluted bark and a crooked silhouette.
  function limb(points: number[][], base: number, tip: number) {
    const curve = new CatmullRomCurve3(points.map(([x,y,z])=>new Vector3(x,y,z)))
    const segments=points.length*4, sides=12, frames=curve.computeFrenetFrames(segments,false)
    const xyz:number[]=[], colors:number[]=[], indices:number[]=[]
    const pigment=new Color()
    for(let i=0;i<=segments;i++) {
      const t=i/segments, centre=curve.getPointAt(t), r=tip+(base-tip)*(1-t)**1.25
      for(let j=0;j<sides;j++) {
        const a=j*Math.PI*2/sides, ridge=1+.11*Math.sin(5*a+3*t)
        const v=centre.clone().addScaledVector(frames.normals[i],r*ridge*Math.cos(a))
          .addScaledVector(frames.binormals[i],r*ridge*Math.sin(a))
        xyz.push(v.x,v.y,v.z)
        pigment.setHex([0x604840,0x513d3c,0x73584a,0x473d41,0x705548][j%5])
        colors.push(pigment.r,pigment.g,pigment.b)
        if(i<segments) {
          const n=i*sides+j,m=i*sides+(j+1)%sides
          indices.push(n,m,m+sides,n,m+sides,n+sides)
        }
      }
    }
    const geom=new BufferGeometry()
    geom.setAttribute('position',new Float32BufferAttribute(xyz,3))
    geom.setAttribute('color',new Float32BufferAttribute(colors,3))
    geom.setIndex(indices);geom.computeVertexNormals()
    const mat=paint(0xffffff);mat.vertexColors=true
    mat.onBeforeCompile = shader => {
      shader.vertexShader='varying vec3 barkPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nbarkPoint=position;')
      shader.fragmentShader='varying vec3 barkPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
        #include <color_fragment>
        vec3 p=barkPoint;
        float sweep=sin(3.3*p.y+1.4*p.z)+.45*sin(8.*p.y+p.x);
        float flutes=sin(p.x*48.+p.z*43.+sweep*3.1+p.y*5.);
        float scars=smoothstep(.68,.98,flutes)*smoothstep(-.66,.55,sin(3.*p.y+19.*p.x));
        diffuseColor.rgb*=.93+.13*sin(p.x*19.+p.z*24.+sweep)-scars*.28;
      `)
    }
    const mesh=new Mesh(geom,mat);mesh.castShadow=mesh.receiveShadow=true;tree.add(mesh)
  }
  const bx=3.32,bz=-1.35
  part('stone',0x586655,bx,-.59,bz,3.35,1.9,3.6)
  limb([[bx,-.17,bz],[3.62,.77,-1.63],[3.40,1.66,-1.52],[3.76,2.8,-1.72],[3.55,3.55,-1.85],[4.12,4.42,-2.1]],.50,.17)
  for(let i=0;i<9;i++){
    const a=i*.698
    limb([[3.50,1.02,-1.53],[bx+Math.cos(a)*.38,.29,bz+Math.sin(a)*.4],
      [bx+Math.cos(a)*1.19,-.05,bz+Math.sin(a)*1.11]],.16,.025)
  }
  const arms=[
    [[3.64,2.30,-1.67],[3.22,3.22,-1.56],[2.13,3.67,-1.63],[.82,3.86,-1.83],[-.95,4.09,-2.2]],
    [[3.57,2.95,-1.69],[4.16,3.34,-1.57],[4.98,3.67,-1.18],[5.87,3.92,-.97]],
    [[3.48,2.57,-1.61],[3.45,3.3,-2.0],[2.85,4.0,-2.77],[2.38,4.76,-3.1]],
    [[3.57,3.4,-1.83],[3.08,4.1,-1.24],[2.25,4.45,-.73],[1.6,4.8,-.48]],
    [[3.74,3.1,-1.86],[4.12,3.9,-2.4],[4.91,4.54,-2.72],[5.32,4.96,-3.1]],
  ]
  for(const path of arms){
    limb(path,.25,.05)
    for(let j=2;j<path.length;j++) for(let k=0;k<5;k++){
      const [x,y,z]=path[j],a=k*2.4+j*.75
      const tx=x+Math.cos(a)*(.55+random()*.61), tz=z+Math.sin(a)*(.56+random()*.6),ty=y+.2+random()*.6
      limb([[x,y,z],[(x+tx)/2,y+.15,(z+tz)/2],[tx,ty,tz]],.061,.013)
      for(let cloud=0;cloud<6;cloud++){
        const cx=tx+(random()-.5)*1.18,cy=ty+(random()-.5)*.51,cz=tz+(random()-.5)*1.05
        if (cloud === 0) petalSources.push(new Vector3(cx, cy, cz))
        part('stone',pink[Math.floor(random()*3)],cx,cy,cz,.29,.16,.28,0,a)
        for(let k=0;k<25;k++){
          const angle=k*2.4+random()*.3, h=(k+.5)/25*2-1,rad=Math.sqrt(1-h*h)*(.20+random()*.12)
          const r=.081+random()*.061
          part('flower',pink[k%5],cx+rad*Math.cos(angle),cy+h*.19,cz+rad*Math.sin(angle),r,r,r,-random()*1.6,random()-.5,angle)
        }
      }
    }
  }
  const lx=4.98,lz=-1.17,ly=3.03
  part('pole',bark,lx,3.48,lz,.022,.49,.022)
  lantern.part('block',0xffd98e,lx,ly,lz,.31,.48,.30)
  for(const side of [-1,1]) {
    part('block',0x574236,lx,ly+side*.264,lz,.39,.064,.37)
    for(const dz of [-.157,.157]) part('block',bark,lx+side*.158,ly,lz+dz,.022,.52,.022)
  }
  const branchLight=new PointLight(0xffa055,7,4)
  branchLight.position.set(lx,ly,lz+.23)
  for(let i=0;i<5;i++){
    const a=i*Math.PI*2/5
    part('round',0xa35d45,lx+Math.sin(a)*.05,ly+.035+Math.cos(a)*.05,lz+.153,
      .042,.061,.008,0,0,-a)
    part('round',0xa35d45,lx-.159,ly+.035+Math.cos(a)*.05,lz+Math.sin(a)*.05,
      .008,.060,.040,a,0,0)
  }
  const halo=lampHalo(0xffa051,1.18)
  halo.position.set(lx,ly,lz+.16)
  tree.add(halo)
  tree.add(lantern.finish('paper-lantern',0xffa348),branchLight)
  tree.add(plants.finish('cherry-blossoms'))
  tree.position.set(0.64,0,0.50)
  const planting = workshop()
  function shrub(x: number, y: number, z: number, r: number, flowers: boolean) {
    for (let i = 0; i < 54; i++) {
      const a = random() * Math.PI * 2, d = Math.sqrt(random()) * r
      const lx = x + d * Math.cos(a), lz = z + d * Math.sin(a), ly = y + r * (0.2 + 0.57 * (1 - d / r)) + random() * r * 0.26
      for(let leaf=0;leaf<4;leaf++){
        const direction=a+leaf*1.55
        planting.part('leaf',greens[(i+leaf)%4],lx+Math.sin(direction)*r*.105,ly,lz+Math.cos(direction)*r*.105,
          r*.24,r*.26,r*.44,.62+random()*.33,direction,.16)
      }
      if (flowers && i % 3 === 0) for (let j = 0; j < 15; j++) {
        const t = j * 2.4, rad = Math.sqrt(j / 15) * r * 0.18
        planting.part('flower', j % 3 ? 0xaa9bdd : 0x747ac3, lx + Math.cos(t) * rad, ly + 0.15 * r + 0.07 * (1 - j / 15),
          lz + Math.sin(t) * rad, 0.102, 0.103, 0.095, -0.68, 0, t)
      }
    }
  }
  for (const [x, z, r] of [[-2.5, 0.19, 0.48], [2.34, 0.40, 0.36], [-5.45, -1.22, 0.34], [3.68, -0.45, 0.88], [4, -2.15, 0.69]]) {
    if (r < 0.5) planting.part('pot', 0x9b705a, x, 0.20, z, r * 1.32, 0.40, r * 1.32)
    shrub(x, r < 0.5 ? 0.32 : 0, z, r, true)
  }
  // Plant in pockets along the masonry and behind the walkway; leave the side door clear.
  for (const [x, y, z, radius] of [

    [-2.77, 0.07, -3.78, 0.48], [-2.05, 0.07, -4.18, 0.63],
    [3.32, 0.07, -2.74, 0.72], [2.95, 0.07, -3.52, 0.65],


  ]) {
    shrub(x, y, z, radius, true)
    for (let i = 0; i < 9; i++) {
      const angle = random() * Math.PI * 2
      const length = 0.22 + random() * 0.23
      planting.part('cone', greens[i % greens.length], x + Math.cos(angle) * radius * 0.84,
        y + length * 0.42, z + Math.sin(angle) * radius * 0.78,
        0.047, length, 0.036, 0.38, angle)
    }
  }
  for (const [baseX, baseZ] of [[-2.46, 0.04], [2.35, 0.04]]) {
    let stem = new Vector3(baseX, 0.26, baseZ)
    for (let level = 0; level < 8; level++) {
      const next = new Vector3(baseX + Math.sin(level) * 0.07, 0.5 + level * 0.26, baseZ + 0.065)
      planting.twig(0x58634b, stem, next, 0.02)
      for (let i = 0; i < 6; i++)
        planting.part('stone', greens[i % 4], next.x + (random() - 0.5) * 0.22, next.y + random() * 0.12,
          next.z + random() * 0.075, 0.11, 0.145, 0.056, 0.3, random(), random() - 0.5)
      stem = next
    }
  }
  // Reeds rise from the water behind the western end of the stone quay.
  const marsh=randomSource(480)
  const reedGroups: Group[] = []
  function reedClump(cx:number,cz:number,height:number,spread=.46,stems=22){
    const reeds = workshop()
    for(let i=0;i<stems;i++){
      const a=marsh()*Math.PI*2, radius=spread*Math.sqrt(marsh())
      const root=new Vector3(Math.cos(a)*radius,0,Math.sin(a)*radius*.39)
      const length=height*(.73+.27*marsh()), lean=.09+marsh()*.25
      const tip=root.clone().add(new Vector3(Math.cos(a)*lean,length,Math.sin(a)*lean))
      reeds.twig(0x677651,root,tip,.017)
      for(const side of [-1,1]){
        const blade=length*.45, angle=a+side*1.2
        const tilt=.46
        const dx=Math.sin(tilt)*Math.sin(angle), dz=Math.sin(tilt)*Math.cos(angle)
        reeds.part('leaf',i%3?0x607953:0x829069,root.x+blade*dx/2,
          root.y+length*.63,root.z+blade*dz/2,.073,.09,blade,
          -Math.atan2(Math.cos(tilt),dz),Math.asin(dx),0)
      }
      if(i%3===0){
        const end=tip.clone().add(new Vector3(Math.cos(a)*.09,.25,Math.sin(a)*.09))
        reeds.twig(0x95866c,tip,end,.033)
        for(let j=1;j<=5;j++){
          const tuft=tip.clone().lerp(end,j/6)
          reeds.part('stone',0xa1977d,tuft.x,tuft.y,tuft.z,.065,.13,.058,0,a,Math.sin(j)*.48)
        }
      }
    }
    const clump = reeds.finish('windblown-reeds')
    clump.position.set(cx, waterLevel - .12, cz)
    reedGroups.push(clump)
  }
  reedClump(-11.95,-8.08,2.58)
  reedClump(-10.10,-8.22,2.19)
  // Lotus leaves gather in two pockets along the front edge and the house footing.
  for(const [cx,cz,count] of [[-11.38,-4.12,9],[-8.61,-3.05,6]]){
    for(let i=0;i<count;i++){
      const a=i*2.4+marsh()*.45, r=.89*Math.sqrt(i/count)
      const x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r*.52
      const raised=i===0||i===4, h=raised?.22+.15*marsh():.036
      const width=.29+.22*marsh()
      if(raised) planting.twig(0x61734f,new Vector3(x-.05,waterLevel-.14,z),new Vector3(x,waterLevel+h,z),.016)
      planting.part('round',i%3?0x607b60:0x758861,x,waterLevel+h,z,width,.035,width*.90,raised?.19:.025,a)
    }
  }
  reedClump(-9.34,-8.87,2.04)
  reedClump(-5.62,-2.24,2.02,.61,30)
  const bloom=new Vector3(-11.18,waterLevel+.44,-3.98)
  planting.twig(0x63734e,new Vector3(bloom.x-.07,waterLevel-.14,bloom.z),bloom,.018)
  for(let i=0;i<14;i++){
    const inner=i>=8, a=i*(inner?Math.PI/3:Math.PI/4), r=inner?.047:.080
    planting.part('round',inner?0xd0a5a6:0xc398a0,bloom.x+r*Math.sin(a),bloom.y+(inner?.044:0),
      bloom.z+r*Math.cos(a),.073,inner?.12:.095,.13,-.48,a)
  }
  planting.part('round',0xbcab78,bloom.x,bloom.y+.084,bloom.z,.066,.033,.066)
  // Ivy gathers where the eave meets the down-slope corner.
  for(let stem=0;stem<19;stem++){
    const sx=-2.43+stem*.063, length=.28+random()*.78
    for(let j=0;j<11;j++){
      const t=j/10, y=2.47-length*t
      const x=sx+.047*Math.sin(t*7+stem),z=.106+t*.022
      planting.part('leaf',greens[(j+stem)%4],x+(j%2-.5)*.073,y,z,.091,.13,.14,1.05,j%2?-.62:.62,.18)
    }
  }  // Submerged pebbles and ribbon weeds are actual geometry beneath translucent water.
  planting.part('block', 0x59766d, 0, waterLevel - 1.12, 3, 82, 0.35, 70)
  for (let i = 0; i < 430; i++) {
    const x = random() * 35 - 13, z = 1.9 + random() * 12
    const r = 0.08 + random() * 0.63
    planting.part('stone', greens[i % 4], x, waterLevel - 0.76 + random() * 0.24, z, r * 1.6, r * 0.6, r, 0, random() * 6)
    if (i % 7 === 0) for (let k = 0; k < 6; k++)
      planting.part('cone', 0x557a63, x + random() * 0.19, waterLevel - 0.46, z + random() * 0.21, 0.05, 0.39, 0.045, 0.16, k)
  }
  for(let i=0;i<160;i++){
    const x=-4+random()*12,z=platform.front+random()**1.5*3.7,r=.10+random()*.30
    planting.part('stone',i%3?0x708275:0x829185,x,waterLevel-.41-random()*.24,z,
      r*1.48,r*.69,r,0,random()*6)
  }
  for (let i = 0; i < 170; i++) {
    const x = 1.0 + random() * 3.12, z = -2.8 + random() * 4.59
    if (x < 2.5 && z < 0.53) continue
    planting.part('flower', pink[i % 5], x, 0.009, z, 0.046, 0.055, 0.05, -Math.PI / 2, 0, random() * 6)
  }
  const garden = new Group()
  garden.add(tree, ...reedGroups, planting.finish('hydrangeas-and-blossoms'))

  const drift = randomSource(2911)
  const fallingPetals = Array.from({ length: 4 }, (_, i) => {
    const mesh = new Mesh(shapes.round, paint(pink[i]))
    mesh.visible = false
    garden.add(mesh)
    return { mesh, phase: 0, speed: 0, size: 0, landed: 0 }
  })
  let nextPetal = 1
  return Object.assign(garden, {
    update(time: number, dt: number) {
      const wind = Math.sin(time * .94) + .42 * Math.sin(time * 1.73)
      for (const [i, reeds] of reedGroups.entries()) {
        reeds.rotation.z = -.035 * wind - .018 * Math.sin(time * 1.21 + i)
        reeds.rotation.x = .015 * Math.sin(time * .87 + i)
      }
      if (time >= nextPetal) {
        const petal = fallingPetals.find(p => !p.mesh.visible)
        if (petal) {
          const source = petalSources[Math.floor(drift() * petalSources.length)]
          petal.mesh.position.copy(source).add(tree.position)
          petal.mesh.visible = true
          petal.phase = drift() * Math.PI * 2
          petal.speed = .66 + .22 * drift()
          petal.size = .065 + .028 * drift()
          petal.landed = 0
        }
        nextPetal = time + 2.1 + drift() * 1.8
      }
      for (const petal of fallingPetals) {
        const { mesh, phase } = petal
        if (!mesh.visible) continue
        const p = mesh.position
        if (petal.landed === 0) {
          p.x += dt * (.16 + .16 * wind + .24 * Math.sin(time * 2.3 + phase))
          p.z += dt * (.12 + .22 * Math.cos(time * 1.8 + phase))
          p.y -= dt * petal.speed
          mesh.rotation.set(.6 * Math.sin(time * 3 + phase), time + phase, time * 1.4 + phase)
          let surface = contains(platform, p.x, p.z) ? 0 : waterLevel
          if (contains(roofCover, p.x, p.z)) {
            const half = (roofCover.front - roofCover.back) / 2
            surface = shop.height + 1.07 * (1 - Math.abs(p.z - roofCover.back - half) / half)
          }
          if (p.y <= surface + .015) {
            p.y = surface + .015
            mesh.rotation.set(0, phase, 0)
            petal.landed = 1
          }
        } else {
          petal.landed += dt
          if (petal.landed >= 2) mesh.visible = false
        }
        const size = petal.size * Math.min(1, Math.max(0, 2 - petal.landed))
        mesh.scale.set(size, size * .18, size * .68)
      }
    },
  })
}
