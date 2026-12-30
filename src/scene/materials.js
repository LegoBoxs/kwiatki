import * as THREE from "three";
import { mulberry32, randRange } from "./utils.js";

/* ------------------------------------------------------------------
   Materiał iskierek (GPU): addytywne punkty z migotaniem.
   Używany na płatkach róż i wstążce – daje efekt świetlistego pyłku,
   który w nagraniu tworzy cały bukiet.
   ------------------------------------------------------------------ */
export function createSparkleMaterial(timeUniform, burstUniform) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: timeUniform,
      uBurst: burstUniform,
      uPixelRatio: { value: 1 },
      uGain: { value: 1.28 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      attribute float aSize;
      attribute vec3 aColor;
      uniform float uTime;
      uniform float uBurst;
      uniform float uPixelRatio;
      uniform float uGain;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float twinkle = 0.5 + 0.5 * sin(uTime * (1.3 + fract(aPhase) * 1.8) + aPhase * 6.2831);
        twinkle = twinkle * twinkle;
        vTwinkle = twinkle;
        vColor = aColor;

        float baseSize = aSize * (1.0 + 0.34 * twinkle + 0.45 * uBurst);
        gl_PointSize = baseSize * uPixelRatio * (235.0 / max(1.2, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBurst;
      uniform float uGain;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float d = length(uv);
        if (d > 0.5) discard;
        float core = smoothstep(0.5, 0.02, d);
        core *= core;
        float glow = smoothstep(0.5, 0.18, d) * 0.22;
        float energy = (0.32 + 0.68 * vTwinkle) + uBurst * 0.7;
        gl_FragColor = vec4(vColor * (core * energy + glow * energy) * uGain, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

/* ------------------------------------------------------------------
   Płatki: materiał PBR z dysplacją wierzchołków (delikatne falowanie
   powierzchni pod wpływem wiatru) i połyskiem jedwabiu.
   ------------------------------------------------------------------ */
export function createPetalMaterial(timeUniform, windUniform, lowPower = false) {
  // Na telefonie zwykły materiał PBR zamiast kosztownego physical (sheen, clearcoat).
  const material = lowPower
    ? new THREE.MeshStandardMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.52,
        metalness: 0.0,
        envMapIntensity: 0.72,
        emissive: new THREE.Color("#3a0718"),
        emissiveIntensity: 0.35,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        vertexColors: true,
        roughness: 0.5,
        metalness: 0.0,
        sheen: 0.85,
        sheenRoughness: 0.46,
        sheenColor: new THREE.Color("#ff5f9c"),
        clearcoat: 0.1,
        clearcoatRoughness: 0.55,
        envMapIntensity: 0.72,
        side: THREE.DoubleSide,
      });

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeUniform;
    shader.uniforms.uWind = windUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        /* glsl */ `#include <common>
        uniform float uTime;
        uniform float uWind;`
      )
      .replace(
        "#include <begin_vertex>",
        /* glsl */ `#include <begin_vertex>
        // Displacement Mapping: drobne zmarszczki płatka poruszane wiatrem.
        float rippleA = sin(position.x * 8.5 + position.y * 5.0 + uTime * 1.15);
        float rippleB = sin(position.y * 12.0 - uTime * 0.75 + position.x * 3.5);
        float displacement = rippleA * 0.0032 + rippleB * 0.0019;
        transformed += normalize(objectNormal) * displacement * (0.45 + uWind);`
      );
  };
  material.customProgramCacheKey = () => (lowPower ? "rose-petal-displacement-v2-lite" : "rose-petal-displacement-v2");

  return material;
}

export function createFloatingPetalMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    vertexColors: true,
    roughness: 0.58,
    metalness: 0.0,
    sheen: 0.7,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color("#ff7fae"),
    clearcoat: 0.08,
    clearcoatRoughness: 0.58,
    envMapIntensity: 0.45,
    emissive: new THREE.Color("#7d1239"),
    emissiveIntensity: 0.85,
    side: THREE.DoubleSide,
  });
}

export function createStemMaterial() {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color("#2a4035"),
    roughness: 0.72,
    metalness: 0.05,
    envMapIntensity: 0.55,
  });
}

/* ------------------------------------------------------------------
   Tekstura liścia: ciemna zieleń, żyłki i jasne, różowe drobinki –
   odpowiednik „świecącego” listowia z nagrania.
   ------------------------------------------------------------------ */
export function createLeafTexture() {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const rand = mulberry32(7719);

  const base = ctx.createLinearGradient(0, 0, size, 0);
  base.addColorStop(0, "#13261d");
  base.addColorStop(0.22, "#2b503d");
  base.addColorStop(0.5, "#44745b");
  base.addColorStop(0.78, "#2a4d3d");
  base.addColorStop(1, "#12241c");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Delikatne cętki i nierówności tkanek liścia.
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = randRange(rand, 1.2, 6.5);
    ctx.fillStyle = rand() > 0.5 ? `rgba(140, 180, 155, ${randRange(rand, 0.02, 0.07)})` : `rgba(5, 16, 12, ${randRange(rand, 0.04, 0.12)})`;
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.6, r * 1.7, randRange(rand, -0.6, 0.6), 0, Math.PI * 2);
    ctx.fill();
  }

  // Żyłka główna.
  const vein = ctx.createLinearGradient(0, 0, 0, size);
  vein.addColorStop(0, "rgba(214, 198, 185, 0.16)");
  vein.addColorStop(0.5, "rgba(226, 196, 199, 0.45)");
  vein.addColorStop(1, "rgba(255, 196, 214, 0.62)");
  ctx.strokeStyle = vein;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(size * 0.5, 4);
  ctx.lineTo(size * 0.5, size - 4);
  ctx.stroke();

  // Żyłki boczne.
  for (let i = 0; i < 15; i++) {
    const y = 36 + i * 31 + randRange(rand, -4, 4);
    for (const dir of [-1, 1]) {
      ctx.strokeStyle = `rgba(183, 202, 178, ${randRange(rand, 0.1, 0.24)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(size * 0.5, y);
      ctx.quadraticCurveTo(size * (0.5 + dir * 0.17), y - 9, size * (0.5 + dir * 0.42), y - 42 - randRange(rand, 0, 16));
      ctx.stroke();
    }
  }

  // Świetliste drobinki (pixie dust) na liściach.
  for (let i = 0; i < 310; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const fade = Math.pow(1 - Math.abs(x / size - 0.5) * 1.65, 0.65);
    if (rand() > fade + 0.15) continue;
    const r = rand() < 0.14 ? randRange(rand, 1.9, 3.4) : randRange(rand, 0.55, 1.6);
    const pick = rand();
    const color =
      pick < 0.56
        ? `rgba(255, 202, 222, ${randRange(rand, 0.35, 0.9)})`
        : pick < 0.82
          ? `rgba(255, 236, 243, ${randRange(rand, 0.3, 0.82)})`
          : `rgba(255, 112, 163, ${randRange(rand, 0.3, 0.8)})`;
    ctx.save();
    ctx.shadowColor = "rgba(255, 150, 190, 0.85)";
    ctx.shadowBlur = r * 3.2;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = 4;
  return texture;
}

export function createLeafMaterial(texture) {
  return new THREE.MeshStandardMaterial({
    map: texture,
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.05,
    emissive: new THREE.Color("#ffadca"),
    emissiveMap: texture,
    emissiveIntensity: 0.62,
    envMapIntensity: 0.6,
    side: THREE.DoubleSide,
  });
}

/* ------------------------------------------------------------------
   Tekstura wstążki: perłowo-różowy atłas z drobinkami.
   ------------------------------------------------------------------ */
export function createRibbonTexture() {
  const w = 512;
  const h = 128;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  const rand = mulberry32(2284);

  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, "#d9cbce");
  base.addColorStop(0.18, "#f6eef0");
  base.addColorStop(0.46, "#fffbfb");
  base.addColorStop(0.62, "#efe4e6");
  base.addColorStop(0.84, "#d8c9cd");
  base.addColorStop(1, "#f7efF1");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  // Włókna atłasu.
  for (let i = 0; i < 260; i++) {
    const y = rand() * h;
    ctx.strokeStyle = rand() > 0.45 ? `rgba(255,255,255,${randRange(rand, 0.08, 0.36)})` : `rgba(131, 102, 114, ${randRange(rand, 0.04, 0.16)})`;
    ctx.lineWidth = randRange(rand, 0.5, 1.6);
    const x = rand() * w;
    const len = randRange(rand, 40, 230);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + randRange(rand, -2.5, 2.5));
    ctx.stroke();
  }

  // Brokat.
  for (let i = 0; i < 330; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const r = rand() < 0.2 ? randRange(rand, 1.2, 2.2) : randRange(rand, 0.45, 1.1);
    const tone = rand();
    ctx.save();
    ctx.shadowColor = "rgba(255,255,255,0.9)";
    ctx.shadowBlur = r * 3;
    ctx.fillStyle =
      tone < 0.58
        ? `rgba(255,255,255,${randRange(rand, 0.55, 1)})`
        : tone < 0.82
          ? `rgba(255, 187, 211, ${randRange(rand, 0.5, 0.95)})`
          : `rgba(111, 79, 95, ${randRange(rand, 0.25, 0.55)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(2.4, 1);
  texture.anisotropy = 4;
  return texture;
}

export function createRibbonMaterial(texture) {
  return new THREE.MeshPhysicalMaterial({
    map: texture,
    color: 0xffffff,
    roughness: 0.32,
    metalness: 0.08,
    sheen: 1.0,
    sheenRoughness: 0.28,
    sheenColor: new THREE.Color("#fff0f3"),
    clearcoat: 0.34,
    clearcoatRoughness: 0.28,
    envMapIntensity: 1.3,
    emissive: new THREE.Color("#fff2f5"),
    emissiveMap: texture,
    emissiveIntensity: 0.09,
    side: THREE.DoubleSide,
  });
}

/* Miękka plamka świetlna dla cząsteczek kurzu. */
export function createSoftDiscTexture() {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.22, "rgba(255,236,242,0.7)");
  grad.addColorStop(0.55, "rgba(255,180,206,0.2)");
  grad.addColorStop(1, "rgba(255,150,190,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
