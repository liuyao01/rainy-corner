import {
  BufferGeometry, Float32BufferAttribute, CircleGeometry, Color, CylinderGeometry, Fog, Group, LatheGeometry, Material,
  MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, Plane,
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
  // Rounded porcelain shell, mint trim and a blue-green waterline.
  const profile = [
    [0,-3.04], [19.78,-3.04], [20.02,-3.01], [20.24,-2.91],
    [20.39,-2.74], [20.44,-2.56], [20.44,-2.20], [20.40,-2.06],
    [20.30,-1.95], [20.14,-1.90], [0,-1.90],
  ]
  const porcelain = new MeshStandardMaterial({
    color: 0xf5f9ff, roughness: .38, emissive: 0x858ba1,
  })
  stand.add(new Mesh(new LatheGeometry(profile.map(([r,y]) => new Vector2(r,y)), 160), porcelain))
  function rim(r: number, bottom: number, top: number, material: Material) {
    const ring = new Mesh(new CylinderGeometry(r,r,top-bottom,160,1,true),material)
    ring.position.y = (bottom+top)/2
    stand.add(ring)
  }
  rim(20.45,-2.56,-2.44,new MeshBasicMaterial({color:0x83e7de}))
  rim(radius,-1.91,waterLevel,new MeshStandardMaterial({
    color:0x65bfc9, emissive:0x245369, roughness:.34,
  }))

  // Screen-space colours keep the studio backdrop seamless even at low orbit angles.
  const backdrop = new Mesh(new PlaneGeometry(2,2), new ShaderMaterial({
    depthWrite: false,
    vertexShader: `varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: `varying vec2 vUv;
      void main(){
        vec3 sky=mix(vec3(.48,.62,.91),vec3(.89,.82,.98),vUv.x);
        vec3 mist=mix(vec3(.55,.90,.91),vec3(.81,.87,1.),vUv.x);
        vec3 color=mix(mist,sky,smoothstep(.0,1.,vUv.y));
        color+=.12*exp(-5.*dot(vUv-.5,vUv-.5));
        // Keep the reflected sky close to the rainy canal's original blue.
        if(cameraPosition.y<0.) color=mix(vec3(.12,.21,.36),color,.20);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  }))
  backdrop.frustumCulled = false
  backdrop.renderOrder = -100
  stand.add(backdrop)
  const shadow = new Mesh(new PlaneGeometry(66,66), new ShaderMaterial({
    transparent:true, depthWrite:false,
    vertexShader: 'varying vec2 p; void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 p; void main(){
      float d=max(length(p)-19.7,0.);
      float alpha=.23*exp(-d*d*.052)+.24*exp(-d*1.2);
      gl_FragColor=vec4(.052,.085,.21,alpha);
      #include <colorspace_fragment>
    }`,
  }))
  shadow.rotation.x = -Math.PI/2
  shadow.position.y = -3.06
  stand.add(shadow)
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
  let returning = false, orbitRadius = 0, endFov = 36
  let lift = 0, startLift = 0
  const focus = new Vector3(), endFocus = new Vector3()
  function beginMove() {
    controls.enabled = false
    elapsed = 0
    duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1.05
  }
  const tabletopFog = new Fog(0x879aab, 85, 200)
  function fitDistance() {
    const halfAngle = Math.atan(Math.tan(Math.PI / 10)*Math.min(1,camera.aspect))
    return 22.8/Math.sin(halfAngle)
  }
  return {
    camera,
    enter(from: PerspectiveCamera) {
      camera.aspect = from.aspect
      controls.reset()
      returning = false
      lift = 0
      beginMove()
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
      camera.position.copy(startPosition)
      camera.quaternion.copy(startRotation)
      camera.fov = startFov
      endFov = 36
      scene.fog = tabletopFog
      scene.background = new Color(0xdce6ff)
      water.geometry = waterDisc
      renderer.localClippingEnabled = true
      for (const m of materials.keys()) m.clippingPlanes = clip
      terrain.visible = true
      stand.visible = true
    },
    returnTo(sceneCamera: PerspectiveCamera) {
      // Anchor the orbit to the current view, including an interrupted entrance.
      returning = true
      startLift = lift
      beginMove()
      startPosition.copy(camera.position)
      startRotation.copy(camera.quaternion)
      startFov = camera.fov
      orbitRadius = startPosition.distanceTo(center)
      camera.getWorldDirection(focus).multiplyScalar(orbitRadius).add(startPosition)
      sceneCamera.getWorldDirection(endFocus).multiplyScalar(2).add(sceneCamera.position)
      destinationRotation.copy(sceneCamera.quaternion)
      endFov = sceneCamera.fov
    },
    leave() {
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
        // Reserve space below the miniature for the floating toolbar.
        lift = returning ? startLift * (1-t) : .09 * t
        camera.quaternion.slerpQuaternions(startRotation,destinationRotation,t)
        if (returning) {
          // Swing around the model rather than cutting straight through its buildings.
          const remaining = (1-t) ** 1.55
          camera.position.set(0,0,MathUtils.lerp(2,orbitRadius,remaining))
            .applyQuaternion(camera.quaternion).addScaledVector(focus,remaining)
            .addScaledVector(endFocus,1-remaining)
        } else {
          camera.position.lerpVectors(startPosition,destination,t)
          if (t === 1) controls.enabled = true
        }
        camera.fov = MathUtils.lerp(startFov,endFov,t)
      }
      camera.setViewOffset(aspect,1,0,lift,aspect,1)
      if (controls.enabled) controls.update()
      return returning && elapsed >= duration
    },
  }
}
