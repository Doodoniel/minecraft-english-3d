import { useMemo } from 'react'
import * as THREE from 'three'

/**
 * Небо одним градиентом вместо атмосферного рассеивания.
 *
 * Профилировка показала, что <Sky> из drei стоил 2.63 мс на кадр (40% кадра!) —
 * шейдер Preetham считает рассеивание для каждого пикселя, хотя небо статично.
 * Здесь — несколько арифметических операций и мягкое солнце.
 */
const vertexShader = /* glsl */ `
  varying vec3 vWorldPos;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`

const fragmentShader = /* glsl */ `
  varying vec3 vWorldPos;
  uniform vec3 uHorizon;
  uniform vec3 uZenith;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;

  void main() {
    vec3 dir = normalize(vWorldPos - cameraPosition);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);

    // мягкий переход горизонт → зенит
    vec3 col = mix(uHorizon, uZenith, smoothstep(0.48, 0.92, h));

    // тёплое сияние вокруг солнца
    float sun = pow(max(dot(dir, uSunDir), 0.0), 24.0);
    float halo = pow(max(dot(dir, uSunDir), 0.0), 3.0) * 0.18;
    col += uSunColor * (sun * 0.55 + halo);

    gl_FragColor = vec4(col, 1.0);
  }
`

export default function GradientSky({
  horizon = '#dff4ff',
  zenith = '#5fb8f5',
  sunColor = '#fff2c4',
  sunPosition = [60, 34, 22],
}) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        uniforms: {
          uHorizon: { value: new THREE.Color(horizon) },
          uZenith: { value: new THREE.Color(zenith) },
          uSunColor: { value: new THREE.Color(sunColor) },
          uSunDir: { value: new THREE.Vector3(...sunPosition).normalize() },
        },
      }),
    [horizon, zenith, sunColor, sunPosition],
  )

  return (
    // renderOrder=1000 — рисуем небо последним, тогда закрытые ландшафтом
    // пиксели отсекаются тестом глубины и шейдер по ним не гоняется
    <mesh material={material} frustumCulled={false} renderOrder={1000}>
      <sphereGeometry args={[320, 24, 16]} />
    </mesh>
  )
}
