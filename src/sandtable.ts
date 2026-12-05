import {
  BufferGeometry, Float32BufferAttribute, CircleGeometry, Color, CylinderGeometry, Fog, Group, LatheGeometry, Material,
  MathUtils, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera, Plane,
  PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { randomSource, workshop } from './art.ts'
import { waterLevel } from './layout.ts'

const cx = 4, cz = -9, radius = 20
const center = new Vector3(cx, 1.15, cz)

// The hillside and its exposed edge are a single solid relief around the original house footings.
function hillsideRelief() {
  const points: number[] = [], colors: number[] = [], indices: number[] = []
  const moss = new Color(0x66755d), slate = new Color(0x505951), soil = new Color(0x685848)
  const pigment = new Color()
  const sides = 128, rings = 44
  function elevation(x: number,z: number) {
    const undulation = .45*Math.sin(x*.7+z*.29)+.30*Math.sin(z*.87-x*.35)
    const west = 1 - MathUtils.smoothstep(x, 3, 10)
    const bank = MathUtils.smoothstep(-z + undulation, 4.8, 10)
    const slope = MathUtils.smoothstep(-z, 5, 19)
    const eastBank = MathUtils.smoothstep(x,7,15) * MathUtils.smoothstep(-z + undulation,9.5,12.8)
    const ground = -1.73 + west*bank*(2.65 + 2.10*slope + undulation) + eastBank*1.46
    return {ground, undulation}
  }
  for (let ring = 0; ring <= rings + 1; ring++) for (let j = 0; j < sides; j++) {
    const angle = j * 2 * Math.PI / sides
    const r = Math.min(1,ring / rings) * (radius-.035)
    const x = cx + r * Math.sin(angle), z = cz + r * Math.cos(angle)
    const {ground, undulation} = elevation(x,z)
    const edge = ring === rings+1
    points.push(x, edge ? -1.91 : ground, z)
    pigment.copy(slate).lerp(moss, MathUtils.clamp(.61 + undulation*.42,0,1))
    if (edge) pigment.copy(soil)
    colors.push(pigment.r,pigment.g,pigment.b)
    if (ring > 0) {
      const a = (ring-1)*sides+j, b = (ring-1)*sides+(j+1)%sides
      indices.push(a,a+sides,b, b,a+sides,b+sides)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(points,3))
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const mesh = new Mesh(geometry,new MeshStandardMaterial({vertexColors:true,roughness:1}))
  mesh.receiveShadow = true
  const hill = new Group(), grove = workshop(), random = randomSource(1480)
  hill.add(mesh)
  for (const [x,z,spread] of [[-10,-11,2.1],[-10,-17,1.8],[3,-20,1.5],[7,-23,1.4]]) {
    for (let i=0;i<9;i++) {
      const a = random()*2*Math.PI, d = Math.sqrt(random())*spread
      const px = x+d*Math.cos(a), pz = z+d*Math.sin(a)
      if (Math.hypot(px-cx,pz-cz)>radius-1) continue
      const {ground} = elevation(px,pz)
      const size = .35+random()*.47
      grove.part('stone', i%3 ? 0x52665c : 0x687960,px,ground+size*.27,pz,size*1.4,size,size*1.2,0,a)
    }
  }
  hill.add(grove.finish('hillside-shrubs'))
  return hill
}

function displayStand() {
  const stand = new Group()
  stand.position.set(cx, 0, cz)
  const profile = [
    [0, -3.35], [19.83, -3.35], [20.17, -3.18], [20.39, -2.95],
    [20.39, -2.23], [20.30, -2.12], [20.30, -2], [20.20, -1.90], [0, -1.90],
  ]
  const walnut = new MeshStandardMaterial({color: 0x72503f, roughness: .62})
  walnut.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 woodPoint;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n woodPoint=position;')
    shader.fragmentShader = 'varying vec3 woodPoint;\n' + shader.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\n diffuseColor.rgb *= .94 + .06*sin(48.*woodPoint.y+1.3*sin(.6*woodPoint.x)+sin(.8*woodPoint.z));')
  }
  const body = new Mesh(new LatheGeometry(profile.map(([r,y]) => new Vector2(r,y)), 128), walnut)
  stand.add(body)
  function band(r: number, y: number, height: number, color: number, metalness: number) {
    const band = new Mesh(new CylinderGeometry(r,r,height,128), new MeshStandardMaterial({color, metalness, roughness:.45}))
    band.position.y = y
    stand.add(band)
  }
  band(20.405, -2.37, .055, 0xc5a574, .48)
  band(20.33, -2.06, .045, 0xab8255, .42)
  // The dark reservoir wall meets the water surface at its lip.
  const reservoir = new Mesh(new CylinderGeometry(radius,radius,waterLevel + 1.91,128,1,true),
    new MeshStandardMaterial({color:0x405b60, roughness:.66}))
  reservoir.position.y = (waterLevel - 1.91) / 2
  stand.add(reservoir)
  const floor = new Mesh(new PlaneGeometry(600,600), new ShaderMaterial({
    vertexShader: 'varying vec2 floorXY; void main(){floorXY=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 floorXY; void main(){
      float d=length(floorXY); float light=exp(-d*d/7200.);
      float contact=exp(-max(d-19.,0.)*.47);
      vec3 color=mix(vec3(.047,.062,.074),vec3(.16,.19,.20),light)*(1.-.48*contact);
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`,
  }))
  floor.rotation.x = -Math.PI/2
  floor.position.y = -3.36
  stand.add(floor)
  return stand
}

export function createSandtable(scene: Scene, renderer: WebGLRenderer, water: Mesh, scenery: Object3D[]) {
  const stand = displayStand()
  stand.visible = false
  scene.add(stand)
  const terrain = hillsideRelief()
  terrain.visible = false
  scene.add(terrain)
  const camera = new PerspectiveCamera(36,1,.08,420)
  const controls = new OrbitControls(camera,renderer.domElement)
  controls.enabled = false
  controls.enablePan = false
  controls.enableDamping = true
  controls.dampingFactor = .12
  controls.minPolarAngle = .19
  controls.maxPolarAngle = Math.PI * .458
  controls.minDistance = 12
  controls.rotateSpeed = .65
  controls.zoomSpeed = .88
  const waterPlane = water.geometry
  const waterDisc = new CircleGeometry(radius,128).translate(cx,-cz,0)
  const originalFog = scene.fog, originalBackground = scene.background
  const clip: Plane[] = [new Plane(new Vector3(0,1,0),1.89)]
  for (let i=0;i<32;i++) {
    const angle = (i+.5)*Math.PI/16
    const normal = new Vector3(-Math.cos(angle),0,-Math.sin(angle))
    clip.push(new Plane(normal,radius*Math.cos(Math.PI/32) - normal.x*cx - normal.z*cz))
  }
  const materials = new Map<Material, Plane[] | null>()
  for (const root of scenery) root.traverse(object => {
    if (object instanceof Mesh) for (const m of Array.isArray(object.material) ? object.material : [object.material])
      materials.set(m, m.clippingPlanes)
  })
  const destination = new Vector3(), destinationRotation = camera.quaternion.clone()
  const startPosition = new Vector3(), startRotation = camera.quaternion.clone()
  let elapsed = 0, duration = 0, startFov = 36
  const tabletopFog = new Fog(0x879aab, 85, 200)
  function fitDistance() {
    const halfAngle = Math.atan(Math.tan(Math.PI / 10)*Math.min(1,camera.aspect))
    return 21.1/Math.sin(halfAngle)
  }
  return {
    camera,
    enter(from: PerspectiveCamera) {
      camera.aspect = from.aspect
      controls.reset()
      controls.enabled = false
      controls.target.copy(center)
      const distance = fitDistance()
      controls.maxDistance = distance * 1.65
      camera.position.copy(center).addScaledVector(new Vector3(-.48,.68,1).normalize(),distance)
      camera.lookAt(center)
      controls.update()
      destination.copy(camera.position)
      destinationRotation.copy(camera.quaternion)
      startPosition.copy(from.position)
      startRotation.copy(from.quaternion)
      startFov = from.fov
      elapsed = 0
      duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1.05
      scene.fog = tabletopFog
      scene.background = new Color(0x566670)
      water.geometry = waterDisc
      renderer.localClippingEnabled = true
      for (const m of materials.keys()) m.clippingPlanes = clip
      terrain.visible = true
      stand.visible = true
    },
    leave() {
      controls.enabled = false
      scene.background = originalBackground
      scene.fog = originalFog
      water.geometry = waterPlane
      for (const [m,planes] of materials) m.clippingPlanes = planes
      renderer.localClippingEnabled = false
      terrain.visible = false
      stand.visible = false
    },
    update(dt: number, aspect: number) {
      camera.aspect = aspect
      camera.far = Math.max(420, fitDistance()*2.2)
      elapsed += dt
      if (!controls.enabled) {
        const t = duration ? MathUtils.smoothstep(elapsed / duration,0,1) : 1
        camera.position.lerpVectors(startPosition,destination,t)
        camera.quaternion.slerpQuaternions(startRotation,destinationRotation,t)
        camera.fov = MathUtils.lerp(startFov,36,t)
        if (t === 1) controls.enabled = true
      }
      camera.updateProjectionMatrix()
      if (controls.enabled) controls.update()
    },
  }
}
