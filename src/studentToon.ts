import { counterLightPosition } from './layout.ts'
import { DataTexture, LinearFilter, MeshToonMaterial, NearestFilter, RedFormat, ShaderChunk, type MeshToonMaterialParameters } from 'three'

const tones = new DataTexture(new Uint8Array([75, 199, 231]), 3, 1, RedFormat)
tones.minFilter = tones.magFilter = NearestFilter
tones.unpackAlignment = 1
tones.needsUpdate = true

// Retain the three broad skin tones, with a penumbra across each boundary.
export const skinTones = new DataTexture(new Uint8Array([
  85,85,85,92,109,136,161,181,195,199,201,207,218,226,231,231,
]), 16, 1, RedFormat)
skinTones.minFilter = skinTones.magFilter = LinearFilter
skinTones.unpackAlignment = 1
skinTones.needsUpdate = true



export function studentToon(parameters: MeshToonMaterialParameters) {
  const material = new MeshToonMaterial({ gradientMap: tones, ...parameters })
  material.onBeforeCompile = shader => {
    if (parameters.gradientMap === skinTones) {
      // Side locks cast narrow bands across the cheeks at the scene shadow resolution.
      // Fade only the directional shadow there, keeping the fringe and neck shaded.
      const varying = 'varying float vSkinShadow;\n'
      shader.vertexShader = varying + shader.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        float cheek = smoothstep(0.049, 0.084, abs(position.x))
          * smoothstep(-0.117, -0.084, position.y)
          * (1.0 - smoothstep(-0.009, 0.028, position.y));
        vSkinShadow = 1.0 - 0.96 * cheek;
      `)
      shader.fragmentShader = varying + shader.fragmentShader.replace(
        '#include <lights_fragment_begin>',
        ShaderChunk.lights_fragment_begin.replace('directionalLightShadow.shadowIntensity',
          'directionalLightShadow.shadowIntensity * vSkinShadow'))
    }
    shader.uniforms.counterLightPosition = { value: counterLightPosition }
    shader.fragmentShader = 'uniform vec3 counterLightPosition;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `vec3 toWindow = (viewMatrix * vec4(counterLightPosition, 1.0)).xyz + vViewPosition;
       float edge = 1.0 - abs(dot(normalize(vViewPosition), normal));
       float facingWindow = smoothstep(-0.08, 0.48, dot(normal, normalize(toWindow)));
       float reach = 1.0 - smoothstep(1.5, 4.0, length(toWindow));
       outgoingLight += vec3(0.36, 0.14, 0.032) * smoothstep(0.48, 0.94, edge) * facingWindow * reach;
       #include <opaque_fragment>`)
  }
  return material
}
