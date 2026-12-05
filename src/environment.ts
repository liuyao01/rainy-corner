import {
  CatmullRomCurve3, CylinderGeometry, Mesh, MeshBasicMaterial, TorusGeometry, TubeGeometry, DoubleSide, BufferGeometry, Float32BufferAttribute, Group, LineSegments,
  PlaneGeometry, ShaderMaterial, Vector3,
} from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { randomSource } from './art.ts'
import { platform, roofCover, waterLevel } from './layout.ts'
export function buildWeather() {
  const group = new Group()
  const clock = { value: 0 }
  const rainStrength = { value: 1 }
  const water = new Reflector(new PlaneGeometry(150, 150), {
    textureWidth: 1024, textureHeight: 768, clipBias: 0.002, multisample: 0,
    shader: {
      name: 'Canal surface', uniforms: {
        color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
        uTime: clock, level: { value: waterLevel }, spout: {value:[2.38,platform.front+.47]}
      },
      vertexShader: `uniform mat4 textureMatrix;varying vec4 reflected;varying vec2 p;
        void main(){reflected=textureMatrix*vec4(position,1.);vec4 w=modelMatrix*vec4(position,1.);
          p=w.xz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: `uniform sampler2D tDiffuse;uniform float uTime;uniform float level;uniform vec2 spout;
        varying vec4 reflected;varying vec2 p;
        void main(){
        vec2 uv=reflected.xy/reflected.w;
        float reach=length(cameraPosition.xz-p);
        float quiet=1.-smoothstep(6.,30.,reach);
        vec2 bend=(.00022+.00135*quiet)*vec2(sin(4.*p.y+.8*uTime+sin(1.6*p.x)),cos(3.*p.x+1.1*uTime));
        vec3 image=texture2D(tDiffuse,clamp(uv+bend,.001,.999)).rgb;
        float grazing=1.-abs(normalize(cameraPosition-vec3(p.x,level,p.y)).y);
        float dist=distance(p,spout);
        float ring=pow(max(0.,cos(dist*78.-uTime*8.5)),14.)*(1.-smoothstep(.05,.55,dist));
        float glitter=sin(p.y*71.+sin(p.x*9.)+uTime)*sin(p.x*34.+p.y*7.);
        vec3 color=mix(vec3(.024,.095,.112),image,.25+(.29+.28*quiet)*grazing)+vec3(.30,.53,.51)*ring;
        color+=vec3(.012,.022,.020)*smoothstep(.92,.995,glitter)*quiet;
        float shelf=1.-smoothstep(1.,6.5,length(vec2(max(abs(p.x)-5.,0.),max(p.y-1.7,0.))));
        float lace=sin(p.x*10.+sin(p.y*7.+uTime*.34))+sin(p.y*9.-sin(p.x*6.-uTime*.29));
        color+=vec3(.05,.14,.10)*shelf*(1.-smoothstep(.03,.16,abs(lace)))*.42;
        gl_FragColor=vec4(color,mix(.92,.28+.52*pow(grazing,2.),shelf));
        #include <colorspace_fragment>
      }`,
    }
  })
  const surface = water.material as ShaderMaterial
  surface.uniforms.uTime = clock
  surface.transparent = true
  surface.depthWrite = false
  water.renderOrder = 1
  water.name = 'canal-water'
  water.rotation.x = -Math.PI / 2
  water.position.y = waterLevel
  group.add(water)
  const mouth = new Vector3(2.38,-.21,platform.front+.25)
  const pipe = new Mesh(new CylinderGeometry(.096,.10,.29,18,1,true),
    new MeshBasicMaterial({color:0x4d5154,side:DoubleSide}))
  pipe.rotation.x=Math.PI/2; pipe.position.copy(mouth);pipe.position.z-=.14
  const lip=new Mesh(new TorusGeometry(.098,.012,6,24),new MeshBasicMaterial({color:0x89949c}))
  lip.position.copy(mouth)
  const opening=new Mesh(new CylinderGeometry(.086,.086,.008,20),new MeshBasicMaterial({color:0x253031}))
  opening.rotation.x=Math.PI/2;opening.position.copy(mouth);opening.position.z-=.016
  group.add(opening)
  const hitZ=mouth.z+.22
  const curve=new CatmullRomCurve3([mouth.clone().add(new Vector3(0,-.052,-.025)),
    mouth.clone().add(new Vector3(0,-.073,.095)),new Vector3(mouth.x,-.39,hitZ-.045),
    new Vector3(mouth.x,waterLevel,hitZ)])
  const stream=new Mesh(new TubeGeometry(curve,18,.029,8,false),new ShaderMaterial({
    uniforms:{uTime:clock},transparent:true,depthWrite:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uTime;varying vec2 vUv;void main(){float glint=.5+.5*cos(vUv.y*31.4+sin(vUv.x*19.-uTime*9.));
      gl_FragColor=vec4(mix(vec3(.30,.56,.60),vec3(.86,.94,.89),glint),.46+.30*glint);}`,
  }))
  stream.renderOrder=2
  group.add(pipe,lip,stream)
  const random = randomSource(62), verts: number[] = [], ends: number[] = []
  const impactVertices: number[] = [], impactCenters: number[] = [], impactTimes: number[] = []
  for (let i = 0; i < 2100; i++) {
    const x = random() * 23 - 11.5, z = random() * 20 - 8, y = random() * 9
    verts.push(x, y, z, x, y, z)
    ends.push(0, 0.075 + 0.14 * random())
    // Use the same trajectory and fall period as the streak that hits this spot.
    const hitX = x + waterLevel * 0.056
    if (i % 4 === 0 && (z > platform.front + 0.20 || (hitX > 5.8 && hitX < 11.8 && z > -3))) {
      const hitTime = (y - 1.4 - waterLevel) / 4.8
      for (let j = 0; j < 24; j++) {
        for (const index of [j, j + 1]) {
          const angle = index * Math.PI * 2 / 24
          impactVertices.push(Math.cos(angle), 0, Math.sin(angle))
          impactCenters.push(hitX, waterLevel + 0.004, z)
          impactTimes.push(hitTime)
        }
      }
    }
  }
  const lines = new BufferGeometry()
  lines.setAttribute('position', new Float32BufferAttribute(verts, 3))
  lines.setAttribute('tip', new Float32BufferAttribute(ends, 1))
  const rain = new LineSegments(lines, new ShaderMaterial({
    uniforms: {
      strength: rainStrength, uTime: clock, level: { value: waterLevel }, roof: { value: [roofCover.left, roofCover.right, roofCover.back, roofCover.front] },
      bank: { value: [platform.left, platform.right, platform.back, platform.front] }
    },
    transparent: true, depthWrite: false,
    vertexShader: `attribute float tip;uniform float uTime;varying vec3 p;
      void main(){float y=mod(position.y-uTime*4.8,9.)-1.4+tip;
      p=vec3(position.x+y*.056,y,position.z);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float strength;uniform float level;uniform vec4 roof,bank;varying vec3 p;
      bool inside(vec4 r){return p.x>r.x && p.x<r.y && p.z>r.z && p.z<r.w;}
      void main(){if((inside(roof)&&p.y<3.33)||(inside(bank)&&p.y<0.)||p.y<level)discard;
      gl_FragColor=vec4(.59,.70,.72,.24*strength);}`,
  }))
  rain.renderOrder = 2
  rain.frustumCulled = false
  group.add(rain)
  const impacts = new BufferGeometry()
  impacts.setAttribute('position', new Float32BufferAttribute(impactVertices, 3))
  impacts.setAttribute('center', new Float32BufferAttribute(impactCenters, 3))
  impacts.setAttribute('hitTime', new Float32BufferAttribute(impactTimes, 1))
  const waterDrops = new LineSegments(impacts, new ShaderMaterial({
    uniforms: { uTime: clock, strength: rainStrength }, transparent: true, depthWrite: false,
    vertexShader: `uniform float strength; attribute vec3 center; attribute float hitTime;
      uniform float uTime; varying float fade;
      void main(){
        float age=mod(uTime-hitTime,9./4.8);
        float t=clamp(age/.48,0.,1.);
        fade=(1.-t)*smoothstep(0.,.08,t)*strength;
        gl_Position=projectionMatrix*viewMatrix*vec4(center+position*(.018+.14*t),1.);
      }`,
    fragmentShader: 'varying float fade;void main(){gl_FragColor=vec4(.76,.85,.85,fade*.60);}',
  }))
  waterDrops.renderOrder = 2
  waterDrops.frustumCulled = false
  group.add(waterDrops)
  // Broken arcs on wet paving, pooled and animated independently of the canal shader.
  const arcs: number[] = [], ages: number[] = [], centers: number[] = []
  for (let i = 0; i < 32; i++) {
    const x = platform.left + random() * (platform.right - platform.left)
    const z = 0.61 + random() * (platform.front - 0.64)
    const phase = random()
    for (let k = 0; k < 18; k++) for (const step of [k, k + 1]) {
      const a = (step / 18 * 5.2 + phase * 9)
      arcs.push(Math.cos(a), 0, Math.sin(a)); centers.push(x, 0.013, z); ages.push(phase)
    }
  }
  const rings = new BufferGeometry()
  rings.setAttribute('position', new Float32BufferAttribute(arcs, 3))
  rings.setAttribute('center', new Float32BufferAttribute(centers, 3))
  rings.setAttribute('phase', new Float32BufferAttribute(ages, 1))
  const drops = new LineSegments(rings, new ShaderMaterial({
    uniforms: { uTime: clock }, transparent: true, depthWrite: false,
    vertexShader: `attribute vec3 center;attribute float phase;uniform float uTime;varying float fade;
      void main(){float t=fract(uTime*.75+phase);fade=sin(t*3.14159)*(1.-t);
      gl_Position=projectionMatrix*viewMatrix*vec4(center+position*t*.16,1.);}`,
    fragmentShader: `varying float fade;void main(){gl_FragColor=vec4(.82,.82,.68,fade*.65);}`,
  }))
  drops.frustumCulled = false
  group.add(drops)
  // Mirrored falling streaks travel upwards. Reflect only the surrounding scenery.
  const renderReflection = water.onBeforeRender.bind(water)
  water.onBeforeRender = (...args) => {
    rain.visible = drops.visible = waterDrops.visible = false
    try {
      renderReflection(...args)
    } finally {
      rain.visible = drops.visible = waterDrops.visible = true
    }
  }
  return { group, water, setMiniature(active:boolean) { rainStrength.value = active ? .10 : 1 }, update(dt: number) { clock.value += dt } }
}
