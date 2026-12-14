import React, { Component, memo, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

class WebGLErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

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
  const gl = useThree((s) => s.gl);
  const meshRef = useRef(null);
  const materialRef = useRef(null);
  const smoothIntensityRef = useRef(0.08);
  const smoothHeatRef = useRef(0.05);
  const smoothBossRef = useRef(0.0);
  const phaseTimeRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const sizeRef = useRef(size);
  sizeRef.current = size;

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    const onChange = (e) => {
      reducedMotionRef.current = e.matches;
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const canvas = gl?.domElement;
    if (!canvas) return undefined;
    const onContextLost = (e) => {
      e.preventDefault();
    };
    canvas.addEventListener('webglcontextlost', onContextLost, false);
    return () => {
      canvas.removeEventListener('webglcontextlost', onContextLost, false);
    };
  }, [gl]);

  // Create and dispose GPU resources symmetrically inside one effect so
  // React 19 StrictMode mount -> cleanup -> remount never draws with a disposed resource.
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return undefined;

    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: {
        uTime: { value: phaseTimeRef.current },
        uIntensity: { value: smoothIntensityRef.current },
        uHeat: { value: smoothHeatRef.current },
        uBossMode: { value: smoothBossRef.current },
        uResolution: {
          value: new THREE.Vector2(
            Math.max(1, sizeRef.current.width),
            Math.max(1, sizeRef.current.height)
          ),
        },
      },
      depthWrite: false,
      depthTest: false,
    });

    mesh.geometry = geometry;
    mesh.material = material;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    materialRef.current = material;

    return () => {
      materialRef.current = null;
      geometry.dispose();
      material.dispose();
    };
  }, []);

  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.uniforms.uResolution.value.set(
        Math.max(1, size.width),
        Math.max(1, size.height)
      );
    }
  }, [size.width, size.height]);

  useFrame((_, delta) => {
    const mat = materialRef.current;
    if (!mat) return;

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

    const motionScale = reducedMotionRef.current ? 0.12 : 1.0;
    phaseTimeRef.current +=
      dt * motionScale * (1.0 + smoothIntensityRef.current * 2.1 + smoothHeatRef.current * 1.1);

    mat.uniforms.uTime.value = phaseTimeRef.current;
    mat.uniforms.uIntensity.value = smoothIntensityRef.current;
    mat.uniforms.uHeat.value = smoothHeatRef.current;
    mat.uniforms.uBossMode.value = smoothBossRef.current;
  });

  return <mesh ref={meshRef} frustumCulled={false} />;
}

export const VortexBackground = memo(function VortexBackground({
  shaderSignalRef,
  crtEnabled,
  isBoss,
}) {
  return (
    <div
      className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
      style={{
        background: isBoss
          ? 'radial-gradient(circle at 50% 45%, #2b0915 0%, #0d0812 58%, #07080d 100%)'
          : 'radial-gradient(circle at 50% 45%, #0a201f 0%, #090e18 58%, #07080d 100%)',
      }}
    >
      <WebGLErrorBoundary>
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
        >
          <VortexPlane shaderSignalRef={shaderSignalRef} isBoss={isBoss} />
        </Canvas>
      </WebGLErrorBoundary>

      {/* Soft radial stage spotlight so foreground game pieces pop sharply */}
      <div
        className="absolute inset-0"
        style={{
          background: isBoss
            ? 'radial-gradient(ellipse 68% 58% at 50% 42%, rgba(255, 46, 91, 0.14) 0%, rgba(245, 185, 66, 0.04) 38%, transparent 74%)'
            : 'radial-gradient(ellipse 68% 58% at 50% 42%, rgba(34, 211, 238, 0.08) 0%, rgba(16, 229, 138, 0.045) 36%, transparent 74%)',
        }}
      />

      {/* Subtle tactile felt grain texture */}
      <div className="absolute inset-0 table-felt-noise" />

      {/* Subtle vignette always active for readability */}
      <div className="absolute inset-0 crt-vignette" />

      {/* Toggleable CRT scanline texture */}
      {crtEnabled ? <div className="absolute inset-0 crt-scanlines opacity-65" /> : null}
    </div>
  );
});
