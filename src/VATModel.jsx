/* eslint-disable react/no-unknown-property */
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame, useLoader } from '@react-three/fiber'
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader'

const VATShaderMaterial = {
  uniforms: {
    positionMap: { value: null },
    normalMap: { value: null },
    time: { value: 0 },
    totalFrames: { value: 0 },
    fps: { value: 30 },
    bMin: { value: new THREE.Vector3() },
    bMax: { value: new THREE.Vector3() },
    useRemap: { value: 0 } // 0 = false, 1 = true
  },
  vertexShader: `
    uniform sampler2D positionMap;
    uniform sampler2D normalMap;
    uniform float time;
    uniform float totalFrames;
    uniform float fps;
    uniform vec3 bMin;
    uniform vec3 bMax;
    uniform float useRemap;

    varying vec2 vUv;
    varying vec3 vNormal;

    void main() {
      vUv = uv;
      
      float frame = mod(time * fps, totalFrames);
      float currentFrame = floor(frame);
      float nextFrame = mod(currentFrame + 1.0, totalFrames);
      float interpolation = fract(frame);

      vec2 uvFrame = vec2(uv.x, (currentFrame + 0.5) / totalFrames);
      vec2 uvNext = vec2(uv.x, (nextFrame + 0.5) / totalFrames);

      vec3 pos = texture2D(positionMap, uvFrame).xyz;
      vec3 posNext = texture2D(positionMap, uvNext).xyz;
      
      // Remap if needed (Linear interpolation between min and max)
      if (useRemap > 0.5) {
        pos = mix(bMin, bMax, pos);
        posNext = mix(bMin, bMax, posNext);
      }

      vec3 finalPos = mix(pos, posNext, interpolation);
      
      // Normal handling
      vec3 norm = texture2D(normalMap, uvFrame).xyz;
      vec3 normNext = texture2D(normalMap, uvNext).xyz;
      vec3 finalNorm = mix(norm, normNext, interpolation);
      // If normal map is 0..1, might need remapping to -1..1 usually, 
      // but OpenVAT EXR mostly likely stores raw values or 0..1 depending on setup.
      // Standard normal map is 0..1, so * 2.0 - 1.0. 
      // Let's assume standard behavior if it looks wrong we fix it.
      // However EXR usually stores signed floats directly?
      // For safety, let's try raw first.

      vNormal = normalize(normalMatrix * finalNorm); 

      vec4 modelViewPosition = modelViewMatrix * vec4(finalPos, 1.0);
      gl_Position = projectionMatrix * modelViewPosition;
    }
  `,
  fragmentShader: `
    varying vec2 vUv;
    varying vec3 vNormal;

    void main() {
        // Simple directional light simulation
        vec3 lightParams = vec3(1.0, 1.0, 1.0);
        vec3 lightDir = normalize(lightParams);
        float diff = max(dot(vNormal, lightDir), 0.0);
        vec3 col = vec3(1.0, 0.5, 0.2); // OrangeMesh
        gl_FragColor = vec4(col * (diff * 0.8 + 0.2), 1.0);
    }
  `
}

export function VATModel({ geometry, positionMapUrl, normalMapUrl, totalFrames = 60, fps = 30, remapMin, remapMax, ...props }) {
  const posMap = useLoader(EXRLoader, positionMapUrl)
  const normMap = useLoader(EXRLoader, normalMapUrl)

  const materialRef = useRef()

  useFrame((state, delta) => {
    if (materialRef.current) {
      materialRef.current.uniforms.time.value += delta
    }
  })

  // Set texture filtering to Nearest to avoid blending between frames incorrectly before interpolation
  // Although for VERTEX animation, we often want linear filtering between X (vertices), 
  // but NOT between Y (frames) if we handle interpolation manually?
  // Actually, for Y (frames), we definitly don't want hardware bilinear filtering across rows
  // if we are picking specific rows.
  // But typically VAT textures use NearestFilter or we sample carefully.
  useMemo(() => {
    posMap.minFilter = THREE.NearestFilter
    posMap.magFilter = THREE.NearestFilter
    normMap.minFilter = THREE.NearestFilter
    normMap.magFilter = THREE.NearestFilter
  }, [posMap, normMap])

  const shaderMaterial = useMemo(() => {
    const mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.clone(VATShaderMaterial.uniforms),
      vertexShader: VATShaderMaterial.vertexShader,
      fragmentShader: VATShaderMaterial.fragmentShader,
    })
    mat.uniforms.positionMap.value = posMap
    mat.uniforms.normalMap.value = normMap
    mat.uniforms.totalFrames.value = totalFrames
    mat.uniforms.fps.value = fps

    if (remapMin && remapMax) {
      mat.uniforms.bMin.value.set(...remapMin)
      mat.uniforms.bMax.value.set(...remapMax)
      mat.uniforms.useRemap.value = 1
    }

    return mat
  }, [posMap, normMap, totalFrames, fps, remapMin, remapMax])

  if (!geometry) return null

  return (
    <mesh geometry={geometry} {...props}>
      <primitive object={shaderMaterial} ref={materialRef} attach="material" />
    </mesh>
  )
}
