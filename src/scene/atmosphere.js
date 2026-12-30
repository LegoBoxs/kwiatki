import * as THREE from "three";
import { buildFreePetalGeometry } from "./peony.js";
import { mulberry32, randRange } from "./utils.js";

/**
 * Tło z mgłą różu: Ray Marching + Slope Masking.
 * Płaszczyzna za bukietem renderuje objętościową poświatę, przez którą
 * „przechodzi” promień światła. Gradient gęstości tłumi mgłę pod kątem
 * (slope masking), dzięki czemu światło nie jest płaskim kołem.
 */
export function createRaymarchBackdrop(timeUniform, burstUniform, steps = 20) {
  const geometry = new THREE.PlaneGeometry(48, 27, 1, 1);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uBurst: burstUniform,
      uAspect: { value: 16 / 9 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform float uBurst;
      uniform float uAspect;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float field(vec2 p) {
        vec2 a = p * vec2(0.8, 1.26);
        float f = exp(-dot(a, a) * 3.25);
        vec2 b = (p - vec2(-0.2, 0.08)) * vec2(1.05, 1.9);
        f += 0.24 * exp(-dot(b, b) * 6.6);
        vec2 c = (p - vec2(0.2, -0.1)) * vec2(1.35, 2.15);
        f += 0.14 * exp(-dot(c, c) * 8.4);
        return f;
      }

      void main() {
        vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
        vec2 q = p - vec2(0.0, 0.012);
        vec2 drift = vec2(sin(uTime * 0.11), cos(uTime * 0.09)) * 0.028;

        // Ray Marching przez miękką objętość (liczba kroków zależna od urządzenia).
        vec3 acc = vec3(0.0);
        const int STEPS = ${steps};
        for (int i = 0; i < STEPS; i++) {
          float fi = float(i) / float(STEPS - 1);
          float z = fi * 1.55;
          vec2 sp = q * (1.0 - z * 0.5) + drift * (0.45 + z);
          vec2 n = vec2(
            noise(sp * 2.2 + vec2(uTime * 0.025, 0.0)) - 0.5,
            noise(sp * 2.6 - vec2(0.0, uTime * 0.02)) - 0.5
          );
          vec2 cloud = sp + n * 0.16 * (z + 0.22);
          float d = field(cloud);
          float weight = 1.0 - fi * 0.42;
          acc += vec3(0.56, 0.08, 0.235) * d * weight;
          acc += vec3(0.055, 0.008, 0.028) * d;
        }
        acc /= float(STEPS);
        acc *= 0.085 + uBurst * 0.16;

        // Slope Masking: kierunek gradientu gęstości wyznacza strony
        // oświetlone i zacienione; tłumi światło na „stromych” brzegach.
        float e = 0.035;
        float h0 = field(q);
        float hx = field(q + vec2(e, 0.0));
        float hy = field(q + vec2(0.0, e));
        vec2 grad = vec2(hx - h0, hy - h0) / e;
        vec2 radial = normalize(q + vec2(0.0001));
        float slopeTerm = clamp(1.0 - length(grad) * 0.36 + max(0.0, dot(normalize(grad + vec2(0.0001)), radial)) * 0.22, 0.55, 1.0);
        acc *= mix(0.66, 1.0, slopeTerm);

        // Winieta i bazowy, głęboki wiśniowy kolor.
        float vignette = smoothstep(1.08, 0.16, length(p * vec2(0.92, 1.05)));
        vec3 base = vec3(0.0028, 0.0005, 0.0014);
        vec3 color = base + acc * (0.12 + 0.88 * vignette);
        gl_FragColor = vec4(color, 1.0);
      }
    `,
    depthWrite: true,
    depthTest: true,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, 0.25, -5.2);
  mesh.renderOrder = -20;
  mesh.frustumCulled = false;
  mesh.name = "raymarch-backdrop";
  return { mesh, material };
}

/**
 * Delikatne, ukośne smugi światła (volumetric lighting) za bukietem.
 */
export function createLightShafts(timeUniform) {
  const group = new THREE.Group();
  group.name = "light-shafts";
  const geometry = new THREE.PlaneGeometry(2.4, 8.8, 1, 1);
  const shafts = [
    { x: -1.05, y: 1.5, z: -2.7, rot: -0.3, phase: 0.0, strength: 0.105, width: 2.1 },
    { x: 0.35, y: 1.9, z: -2.9, rot: 0.15, phase: 1.7, strength: 0.085, width: 1.7 },
    { x: 1.25, y: 1.2, z: -2.6, rot: 0.36, phase: 3.1, strength: 0.075, width: 1.9 },
  ];

  shafts.forEach((shaft) => {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: timeUniform,
        uPhase: { value: shaft.phase },
        uStrength: { value: shaft.strength },
        uWidth: { value: shaft.width },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec2 vUv;
        uniform float uTime;
        uniform float uPhase;
        uniform float uStrength;
        uniform float uWidth;
        void main() {
          float across = (vUv.x - 0.5) * 2.0;
          float core = exp(-across * across * uWidth * 3.4);
          float edgeSoft = smoothstep(1.0, 0.45, abs(across));
          float along = smoothstep(0.0, 0.32, vUv.y) * (1.0 - smoothstep(0.42, 1.0, vUv.y));
          float shimmer = 0.78 + 0.22 * sin(uTime * 0.55 + uPhase + vUv.y * 7.0 + across * 2.0);
          float ray = core * edgeSoft * along * shimmer * uStrength;
          vec3 tint = mix(vec3(1.0, 0.24, 0.5), vec3(1.0, 0.62, 0.76), core * 0.55);
          gl_FragColor = vec4(tint * ray, 1.0);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(shaft.x, shaft.y, shaft.z);
    mesh.rotation.z = shaft.rot;
    mesh.scale.x = shaft.width;
    mesh.renderOrder = -5;
    group.add(mesh);
  });

  return group;
}

/**
 * Unoszące się płatki piwonii (GPU Instancing).
 * Większość to małe płatki w tle, kilka jest bliżej kamery – dają głębię.
 */
export function createFloatingPetals(material, count = 28) {
  const rand = mulberry32(8842);
  const geometry = buildFreePetalGeometry(3301);
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.name = "floating-petals";
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;

  const palette = [
    new THREE.Color("#ff5b97").multiplyScalar(1.35),
    new THREE.Color("#e23272").multiplyScalar(1.25),
    new THREE.Color("#ff85b2").multiplyScalar(1.4),
    new THREE.Color("#c21d59").multiplyScalar(1.3),
    new THREE.Color("#ffaccb").multiplyScalar(1.35),
  ];

  const states = [];
  const dummy = new THREE.Object3D();

  const resetPetal = (p, initial = false) => {
    p.front = rand() < 0.24;
    p.x = randRange(rand, -4.7, 4.7);
    p.y = initial ? randRange(rand, -3.1, 3.7) : randRange(rand, -4.1, -3.4);
    p.z = p.front ? randRange(rand, 0.95, 1.85) : randRange(rand, -2.8, -0.65);
    p.scale = p.front ? randRange(rand, 0.62, 1.08) : randRange(rand, 0.42, 0.92);
    p.vx = randRange(rand, -0.035, 0.035);
    p.vy = randRange(rand, 0.04, 0.12) * (p.front ? 1.12 : 1);
    p.swayAmp = randRange(rand, 0.12, 0.4);
    p.swayFreq = randRange(rand, 0.2, 0.55);
    p.phase = rand() * Math.PI * 2;
    p.rot = new THREE.Vector3(rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2);
    p.rotSpeed = new THREE.Vector3(randRange(rand, -0.32, 0.32), randRange(rand, -0.24, 0.24), randRange(rand, -0.36, 0.36));
    p.kickX = randRange(rand, -0.55, 0.55);
    p.kickY = randRange(rand, 0.25, 0.8);
    if (!p.colorSet) {
      mesh.setColorAt(states.indexOf(p), palette[Math.floor(rand() * palette.length)]);
      p.colorSet = true;
    }
  };

  for (let i = 0; i < count; i++) {
    const p = {};
    states.push(p);
    resetPetal(p, true);
  }
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

  const update = (time, dt, burst) => {
    for (let i = 0; i < count; i++) {
      const p = states[i];
      const boost = 1 + burst * 2.6;
      p.y += (p.vy + burst * p.kickY * 0.35) * dt * boost;
      p.x += (p.vx + Math.sin(time * p.swayFreq + p.phase) * p.swayAmp * 0.22 + burst * p.kickX * 0.5) * dt * boost;
      p.rot.x += p.rotSpeed.x * dt * boost;
      p.rot.y += p.rotSpeed.y * dt * boost;
      p.rot.z += p.rotSpeed.z * dt * boost;

      if (p.y > 4.3 || p.x > 5.5 || p.x < -5.5) {
        resetPetal(p, false);
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }

      dummy.position.set(p.x, p.y, p.z + Math.sin(time * 0.22 + p.phase) * 0.12);
      dummy.rotation.set(p.rot.x, p.rot.y, p.rot.z);
      const flutter = 1 + Math.sin(time * 1.2 + p.phase) * 0.06;
      dummy.scale.set(p.scale * flutter, p.scale, p.scale * flutter);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };

  update(0, 0, 0);
  return { mesh, update, states };
}

/**
 * Świetlne drobinki i bokeh w powietrzu.
 */
export function createDust(timeUniform, pixelRatio = 1, count = 300) {
  const rand = mulberry32(5150);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  const sizes = new Float32Array(count);
  const speeds = new Float32Array(count);

  const palette = [
    new THREE.Color("#fff0f5").multiplyScalar(1.35),
    new THREE.Color("#ffb6d0").multiplyScalar(1.35),
    new THREE.Color("#ff78a9").multiplyScalar(1.25),
    new THREE.Color("#ff5c94").multiplyScalar(1.15),
    new THREE.Color("#ffd9c8").multiplyScalar(1.15),
  ];

  for (let i = 0; i < count; i++) {
    positions[i * 3] = randRange(rand, -5.2, 5.2);
    positions[i * 3 + 1] = randRange(rand, -3.6, 3.6);
    positions[i * 3 + 2] = randRange(rand, -2.8, 2.1);

    const c = palette[Math.floor(rand() * palette.length)];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;

    phases[i] = rand() * 6.2831;
    const big = rand() < 0.12;
    sizes[i] = big ? randRange(rand, 0.11, 0.2) : randRange(rand, 0.022, 0.06);
    speeds[i] = randRange(rand, 0.025, 0.085);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aSpeed", new THREE.BufferAttribute(speeds, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uPixelRatio: { value: pixelRatio },
      uBurst: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSize;
      attribute float aSpeed;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uBurst;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        vec3 p = position;
        float range = 7.5;
        p.y = mod(position.y + 3.75 + uTime * aSpeed * (1.0 + uBurst * 2.0), range) - 3.75;
        p.x += sin(uTime * 0.19 + aPhase) * 0.24 + sin(uTime * 0.06 + aPhase * 1.7) * 0.16;
        p.z += cos(uTime * 0.15 + aPhase * 0.7) * 0.14;

        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        float twinkle = 0.5 + 0.5 * sin(uTime * (0.9 + fract(aPhase) * 1.4) + aPhase * 9.0);
        twinkle = 0.35 + 0.65 * twinkle * twinkle;
        vAlpha = twinkle;
        vColor = aColor;

        gl_PointSize = aSize * uPixelRatio * (1.0 + 0.25 * twinkle + uBurst * 0.4) * (300.0 / max(1.5, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uBurst;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.08, d);
        a = pow(a, 2.1);
        gl_FragColor = vec4(vColor * a * (0.45 + 0.55 * vAlpha + uBurst * 0.35), 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const points = new THREE.Points(geometry, material);
  points.name = "ambient-dust";
  points.frustumCulled = false;
  points.renderOrder = 8;
  return { points, material };
}
