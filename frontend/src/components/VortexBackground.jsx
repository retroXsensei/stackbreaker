import React, { memo, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
  #else
    precision mediump float;
  #endif

  uniform float uTime;
  uniform float uIntensity;
  uniform float uHeat;
  uniform float uBossMode;
  uniform vec2 uResolution;

  varying vec2 vUv;

  void main() {
    vec2 aspect = vec2(uResolution.x / max(uResolution.y, 1.0), 1.0);
    vec2 p = (vUv - 0.5) * 2.0 * aspect;

    // Subtle Balatro-like pixel-quantized warp blended with smooth liquid flow
    float pixelScale = mix(240.0, 160.0, uIntensity);
    vec2 qp = floor(p * pixelScale) / pixelScale;
    vec2 uv = mix(p, qp, 0.22);

    float dist = length(uv);
    float angle = atan(uv.y, uv.x);

    // Polar liquid swirl accelerated by C++ shaderIntensity and heat
    float swirlSpeed = 0.22 + uIntensity * 0.55 + uHeat * 0.35;
    float twist = angle + (2.4 + uIntensity * 1.4) / (dist + 0.45) - uTime * swirlSpeed;
    vec2 swirled = vec2(cos(twist), sin(twist)) * dist;

    // Iterative domain-warped liquid currents
    vec2 w = swirled * (1.85 + uIntensity * 0.45);
    float t = uTime * (0.42 + uIntensity * 0.45);
    for (int i = 0; i < 4; i++) {
      float fi = float(i) + 1.0;
      w += vec2(
        sin(w.y * 1.65 + t * 0.75 + fi * 1.15),
        cos(w.x * 1.55 - t * 0.68 - fi * 0.92)
      ) * (0.48 / fi);
    }

    float ribbonA = 0.5 + 0.5 * sin(w.x * 2.2 - w.y * 1.4 + t * 0.9);
    float ribbonB = 0.5 + 0.5 * cos(w.y * 2.6 + length(w) * 1.8 - t * 0.7);
    float ridge = smoothstep(0.32, 0.88, ribbonA * 0.65 + ribbonB * 0.35);

    // Casino-obsidian / crimson / emerald liquid palette
    vec3 obsidian = vec3(0.026, 0.031, 0.055);
    vec3 deepFelt = vec3(0.035, 0.125, 0.115);
    vec3 emerald = vec3(0.055, 0.48, 0.34);
    vec3 crimson = vec3(0.76, 0.09, 0.27);
    vec3 moltenGold = vec3(0.98, 0.68, 0.22);

    // Boss rooms lean hotter crimson; calm map/shop leans deeper emerald-felt
    vec3 baseA = mix(deepFelt, crimson * 0.48, uBossMode * 0.55 + uHeat * 0.38);
    vec3 accentA = mix(emerald, crimson, smoothstep(0.2, 0.82, ribbonB + uBossMode * 0.25));

    vec3 col = mix(obsidian, baseA, smoothstep(0.08, 0.78, ribbonA));
    col = mix(col, accentA, ridge * (0.38 + uIntensity * 0.34));

    // Luminous veins during Relic multiplier spikes and big combos
    float plasmaLine = smoothstep(0.84, 0.98, abs(sin(w.x * 3.1 + w.y * 2.4)));
    vec3 surgeColor = mix(crimson * 1.25, moltenGold, clamp(uHeat * 0.9, 0.0, 1.0));
    col += surgeColor * plasmaLine * (0.14 + uIntensity * 0.55 + uHeat * 0.35);

    // Subtle radial bloom & casino table vignette
    float centerGlow = exp(-dist * dist * 1.2) * (0.12 + uIntensity * 0.26);
    col += mix(emerald, crimson, 0.5 + uHeat * 0.5) * centerGlow;

    float vignette = smoothstep(1.85, 0.35, dist);
    col *= mix(0.34, 1.05, vignette);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function VortexPlane({ shaderSignalRef, isBoss }) {
  const size = useThree((s) => s.size);
  const meshRef = useRef(null);
  const geometryRef = useRef(null);
  const materialRef = useRef(null);
  const smoothIntensityRef = useRef(0.08);
  const smoothHeatRef = useRef(0.05);
  const smoothBossRef = useRef(0.0);
  const phaseTimeRef = useRef(0);

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uIntensity: { value: 0.08 },
      uHeat: { value: 0.05 },
      uBossMode: { value: 0.0 },
      uResolution: { value: new THREE.Vector2(1920, 1080) },
    }),
    []
  );

  useEffect(() => {
    if (meshRef.current) {
      meshRef.current.matrixAutoUpdate = false;
      meshRef.current.updateMatrix();
    }
    return () => {
      geometryRef.current?.dispose();
      materialRef.current?.dispose();
    };
  }, []);

  useEffect(() => {
    uniforms.uResolution.value.set(size.width, size.height);
  }, [size.width, size.height, uniforms]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const signal = shaderSignalRef.current;

    // Attack quickly when C++ emits a high shaderIntensity, decay smoothly back to baseline
    const target = Math.max(0.08, Math.min(1.0, signal.targetIntensity));
    const rate = target > smoothIntensityRef.current ? 10.0 : 1.75;
    smoothIntensityRef.current += (target - smoothIntensityRef.current) * Math.min(1, dt * rate);

    // Decay the target signal slowly so bursts linger naturally
    signal.targetIntensity = Math.max(0.08, signal.targetIntensity - dt * 0.42);

    const heatTarget = Math.max(0.04, Math.min(1.0, signal.heat));
    const heatRate = heatTarget > smoothHeatRef.current ? 6.5 : 0.9;
    smoothHeatRef.current += (heatTarget - smoothHeatRef.current) * Math.min(1, dt * heatRate);
    signal.heat = Math.max(0.04, signal.heat - dt * 0.22);

    const bossTarget = isBoss ? 1.0 : 0.0;
    smoothBossRef.current += (bossTarget - smoothBossRef.current) * Math.min(1, dt * 2.5);

    phaseTimeRef.current += dt * (1.0 + smoothIntensityRef.current * 2.1 + smoothHeatRef.current * 1.1);

    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = phaseTimeRef.current;
      materialRef.current.uniforms.uIntensity.value = smoothIntensityRef.current;
      materialRef.current.uniforms.uHeat.value = smoothHeatRef.current;
      materialRef.current.uniforms.uBossMode.value = smoothBossRef.current;
    }
  });

  return (
    <mesh ref={meshRef} frustumCulled={false}>
      <planeGeometry ref={geometryRef} args={[2, 2]} />
      <shaderMaterial
        ref={materialRef}
        vertexShader={VERTEX_SHADER}
        fragmentShader={FRAGMENT_SHADER}
        uniforms={uniforms}
        depthWrite={false}
        depthTest={false}
      />
    </mesh>
  );
}

export const VortexBackground = memo(function VortexBackground({
  shaderSignalRef,
  crtEnabled,
  isBoss,
}) {
  return (
    <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden">
      <Canvas
        orthographic
        dpr={[1, 1.5]}
        gl={{
          antialias: false,
          alpha: false,
          depth: false,
          stencil: false,
          powerPreference: 'high-performance',
        }}
        camera={{ position: [0, 0, 1], zoom: 1 }}
        onCreated={({ gl }) => {
          gl.domElement.addEventListener(
            'webglcontextlost',
            (e) => e.preventDefault(),
            false
          );
        }}
      >
        <VortexPlane shaderSignalRef={shaderSignalRef} isBoss={isBoss} />
      </Canvas>

      {/* Subtle vignette always active for readability */}
      <div className="absolute inset-0 crt-vignette" />

      {/* Toggleable CRT scanline texture */}
      {crtEnabled ? <div className="absolute inset-0 crt-scanlines opacity-75" /> : null}
    </div>
  );
});
