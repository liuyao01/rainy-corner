import {
  AdditiveBlending, PlaneGeometry, ShaderMaterial, Mesh, BufferGeometry, Float32BufferAttribute, BoxGeometry, Color, CylinderGeometry, DataTexture, DodecahedronGeometry, Group,
  InstancedMesh, Matrix4, MeshToonMaterial, NearestFilter, Object3D, RedFormat, SphereGeometry, Vector3,
} from 'three'

const ramp = new DataTexture(new Uint8Array([55, 105, 172, 244]), 4, 1, RedFormat)
ramp.minFilter = ramp.magFilter = NearestFilter
ramp.needsUpdate = true
export function paint(color: number, glow = 0) {
  return new MeshToonMaterial({ color, gradientMap: ramp, emissive: glow })
}
// Five cupped petals share one small mesh across the canopy and flower heads.
function flowerCorolla() {
  const xyz: number[] = []
  for (let i = 0; i < 5; i++) {
    const a = i * Math.PI * 2 / 5
    for (let j = 0; j < 4; j++) {
      const edge = (k: number) => {
        const t = a + (k / 4 - 0.5) * 1.28
        const r = [0.19, 0.45, 0.49, 0.46, 0.19][k]
        return [Math.cos(t) * r, Math.sin(t) * r, 0.10 * r]
      }
      xyz.push(0, 0, 0, ...edge(j), ...edge(j + 1))
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geometry.computeVertexNormals()
  return geometry
}
function veinedLeaf() {
  const positions:number[]=[]
  for(const side of [-1,1]) {
    for(let i=0;i<7;i++) {
      const point=(t:number,edge:boolean)=>{
        const width=Math.sin(Math.PI*t)**.83*(edge ? .5 : 0)
        return [side*width,.16*Math.sin(t*Math.PI)-width*.23,t-.5]
      }
      const a=i/7,b=(i+1)/7
      const vertices=[...point(a,false),...point(b,false),...point(b,true),
        ...point(a,false),...point(b,true),...point(a,true)]
      // Two sides remain visible as the stems bend over the paving.
      positions.push(...vertices,...vertices.slice(6,9),...vertices.slice(3,6),...vertices.slice(0,3),
        ...vertices.slice(15,18),...vertices.slice(12,15),...vertices.slice(9,12))
    }
  }
  const geometry=new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3))
  geometry.computeVertexNormals()
  return geometry
}
export const shapes = {
  leaf: veinedLeaf(),

  flower: flowerCorolla(),
  block: new BoxGeometry(), round: new SphereGeometry(0.5, 16, 12),
  stone: new DodecahedronGeometry(0.5), pole: new CylinderGeometry(0.5, 0.5, 1, 12),
  pot: new CylinderGeometry(0.5, 0.32, 1, 14), cone: new CylinderGeometry(0.04, 0.5, 1, 9),
}
type Shape = keyof typeof shapes
export function randomSource(seed: number) {
  return () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 }
}

// Static details share geometry and draw calls. Each instance retains its own pigment.
export function workshop(grainStrength = 1) {
  const batches = new Map<Shape, { matrices: Matrix4[]; colors: Color[] }>()
  const stamp = new Object3D()
  function part(shape: Shape, color: number, x: number, y: number, z: number,
    width: number, height: number, depth: number, rx = 0, ry = 0, rz = 0) {
    stamp.position.set(x, y, z)
    stamp.rotation.set(rx, ry, rz)
    stamp.scale.set(width, height, depth)
    stamp.updateMatrix()
    let batch = batches.get(shape)
    if (!batch) { batch = { matrices: [], colors: [] }; batches.set(shape, batch) }
    batch.matrices.push(stamp.matrix.clone())
    batch.colors.push(new Color(color))
  }
  function twig(color: number, a: Vector3, b: Vector3, diameter: number) {
    const direction = b.clone().sub(a)
    const mid = a.clone().lerp(b, 0.5)
    stamp.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction.clone().normalize())
    part('pole', color, mid.x, mid.y, mid.z, diameter, direction.length(), diameter,
      stamp.rotation.x, stamp.rotation.y, stamp.rotation.z)
  }
  function finish(name: string, glow = 0, wetPaving = false, fogDistanceScale = 1) {
    const group = new Group()
    group.name = name
    const material = paint(0xffffff, glow)
    // World-space pigment stays continuous across instanced slabs and timbers.
    const sheltered=name==='sheltered-stair-flights'
    material.customProgramCacheKey = () => (wetPaving ? 'wet-stone' : 'pigment') + grainStrength + (name === 'lane-house' ? '-aged' : '') + fogDistanceScale + (sheltered ? '-shade' : '')
    material.onBeforeCompile = shader => {
      if(sheltered){
        shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_end>',
          '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= .06;')
      }
      if (fogDistanceScale !== 1) {
        shader.vertexShader = shader.vertexShader.replace('#include <fog_vertex>',
          `#include <fog_vertex>\n#ifdef USE_FOG\nvFogDepth *= ${fogDistanceScale.toFixed(3)};\n#endif`)
      }
      shader.vertexShader = 'varying vec3 artPosition;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nartPosition=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;')
      shader.fragmentShader = `varying vec3 artPosition;
        float inkHash(vec2 p){return fract(sin(dot(p,vec2(71.37,119.13)))*4371.21);}
        float ink(vec2 p){vec2 id=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(inkHash(id),inkHash(id+vec2(1,0)),f.x),
            mix(inkHash(id+vec2(0,1)),inkHash(id+1.),f.x),f.y);}
        ` + shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec3 p=artPosition;
        vec2 uv=vec2(p.x+p.z*.57,p.y+p.z*.32);
        float grain=ink(uv*3.3)*.62+ink(uv*13.)*.27+ink(uv*44.)*.11;
        diffuseColor.rgb*=mix(1.,.78+.33*grain+.13*smoothstep(.53,.56,grain),${grainStrength.toFixed(3)});
        ` + (name === 'lane-house' ? `
        float wash=ink(vec2((p.x+p.z*.83)*4.1,p.y*.85));
        float damp=smoothstep(.42,.76,wash)*(.48+.52*ink(uv*.82));
        diffuseColor.rgb*=mix(vec3(1.03,1.01,.98),vec3(.66,.69,.64),damp);
        ` : '') + (wetPaving ? `
        if(abs(p.y)<.007){
          float fleck=ink(p.xz*vec2(6.,14.))*.55+ink(p.xz*vec2(23.,70.))*.32+ink(p.xz*152.)*.13;
          float glaze=smoothstep(.41,.67,fleck);
          float windowGlow=exp(-pow(abs((p.x+.03)*.62),2.))*exp(-abs(p.z-.72)*1.06);
          diffuseColor.rgb*=.82+.27*fleck;
          diffuseColor.rgb+=vec3(1.,.47,.135)*glaze*windowGlow*.69;
        }
        ` : ''))
    }
    for (const [shape, batch] of batches) {
      const mesh = new InstancedMesh(shapes[shape], material, batch.colors.length)
      batch.matrices.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, batch.colors[i]) })
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
  return { part, twig, finish }
}
export type Workshop = ReturnType<typeof workshop>

// A soft local halo keeps small lanterns legible in the mist. It still depth-tests against the eaves.
export function lampHalo(color: number, diameter: number) {
  const halo=new Mesh(new PlaneGeometry(1,1),new ShaderMaterial({
    uniforms:{ tint:{value:new Color(color)}, diameter:{value:diameter} },
    transparent:true, depthWrite:false, blending:AdditiveBlending,
    vertexShader:`uniform float diameter; varying vec2 coord;
      void main(){coord=uv-.5;vec4 centre=modelViewMatrix*vec4(0.,0.,0.,1.);
      centre.xy+=position.xy*diameter;gl_Position=projectionMatrix*centre;}`,
    fragmentShader:`uniform vec3 tint;varying vec2 coord;
      void main(){float r=length(coord)*2.;float glow=exp(-r*r*7.)*(1.-smoothstep(.68,1.,r));
      gl_FragColor=vec4(tint,glow*.33);}`,
  }))
  halo.frustumCulled=false
  halo.renderOrder=3
  return halo
}
