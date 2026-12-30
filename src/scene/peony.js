import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clamp, lerp, mulberry32, randRange, smoothstep } from "./utils.js";

/* Palety piwonii – magentowe, wiśniowe i pudrowe, jak w nagraniu. */
export const PEONY_PALETTES = {
  magenta: {
    deep: "#1b0209",
    mid: "#6a0b31",
    bright: "#d51f63",
    tip: "#ff6aa5",
    rim: "#ffbfd9",
  },
  crimson: {
    deep: "#180208",
    mid: "#570a25",
    bright: "#b81750",
    tip: "#f24d8d",
    rim: "#ffa9ca",
  },
  blush: {
    deep: "#2a0710",
    mid: "#7b153c",
    bright: "#e33779",
    tip: "#ff86b5",
    rim: "#ffd2e2",
  },
};

/* Warstwy płatków piwonii. Wartości są względne – kwiat ma średnicę ok. 1.9.
   Piwonia ma więcej, szerszych i mocniej marszczonych płatków niż róża;
   środek jest gęsty i kulisty, zewnętrzne płatki szeroko się otwierają. */
const OPEN_LAYERS = [
  { count: 5, tilt: -0.30, bend: 0.60, len: 0.26, width: 0.22, baseR: 0.020, baseY: 0.090, cup: 0.060, ruffle: 0.020, swirl: 0.30, vSeg: 9, uSeg: 13, gain: 0.93 },
  { count: 7, tilt: -0.10, bend: 0.66, len: 0.35, width: 0.27, baseR: 0.035, baseY: 0.080, cup: 0.075, ruffle: 0.026, swirl: 0.22, vSeg: 9, uSeg: 13, gain: 0.96 },
  { count: 8, tilt: 0.08, bend: 0.76, len: 0.45, width: 0.32, baseR: 0.060, baseY: 0.060, cup: 0.084, ruffle: 0.032, swirl: 0.16, vSeg: 10, uSeg: 14, gain: 0.98 },
  { count: 9, tilt: 0.24, bend: 0.86, len: 0.56, width: 0.37, baseR: 0.090, baseY: 0.040, cup: 0.090, ruffle: 0.038, swirl: 0.10, vSeg: 10, uSeg: 14, gain: 1.0 },
  { count: 9, tilt: 0.42, bend: 0.95, len: 0.67, width: 0.41, baseR: 0.125, baseY: 0.018, cup: 0.090, ruffle: 0.044, swirl: 0.06, vSeg: 11, uSeg: 15, gain: 1.0 },
  { count: 10, tilt: 0.62, bend: 1.02, len: 0.77, width: 0.45, baseR: 0.165, baseY: -0.005, cup: 0.086, ruffle: 0.050, swirl: 0.03, vSeg: 11, uSeg: 15, gain: 1.0 },
  { count: 10, tilt: 0.84, bend: 1.08, len: 0.85, width: 0.48, baseR: 0.205, baseY: -0.040, cup: 0.074, ruffle: 0.054, swirl: 0.02, vSeg: 11, uSeg: 15, gain: 0.97 },
  { count: 9, tilt: 1.02, bend: 1.14, len: 0.89, width: 0.49, baseR: 0.245, baseY: -0.080, cup: 0.058, ruffle: 0.056, swirl: 0.01, vSeg: 11, uSeg: 15, gain: 0.95 },
];

/* Pąk piwonii – ciasna, kulista bryła z marszczonych płatków. */
const BUD_LAYERS = [
  { count: 4, tilt: -0.34, bend: 0.60, len: 0.32, width: 0.24, baseR: 0.015, baseY: 0.080, cup: 0.050, ruffle: 0.010, swirl: 0.40, vSeg: 9, uSeg: 12, gain: 0.95 },
  { count: 5, tilt: -0.10, bend: 0.58, len: 0.44, width: 0.30, baseR: 0.030, baseY: 0.065, cup: 0.064, ruffle: 0.014, swirl: 0.28, vSeg: 9, uSeg: 13, gain: 0.98 },
  { count: 6, tilt: 0.04, bend: 0.56, len: 0.56, width: 0.36, baseR: 0.050, baseY: 0.045, cup: 0.076, ruffle: 0.018, swirl: 0.18, vSeg: 10, uSeg: 13, gain: 1.0 },
  { count: 6, tilt: 0.16, bend: 0.54, len: 0.66, width: 0.40, baseR: 0.075, baseY: 0.026, cup: 0.084, ruffle: 0.022, swirl: 0.10, vSeg: 10, uSeg: 14, gain: 1.0 },
];

function hexToColor(hex) {
  return new THREE.Color(hex);
}

/**
 * Buduje pojedynczy płatek: wygięcie, kielich, falowany brzeg i kolor
 * wierzchołkowy z cieniowaniem AO (ciemniejsza nasada, świetlista krawędź).
 */
function buildPetal(spec, phi, palette, rand, deps) {
  const { vSeg, uSeg, len, width, baseR, baseY, tilt, bend, swirl } = spec;
  const phase = rand() * Math.PI * 2;
  const asym = (rand() - 0.5) * 0.14;
  const ruffleJitter = 0.85 + rand() * 0.4;
  const cupJitter = 0.9 + rand() * 0.22;

  const radial = new Array(vSeg + 1);
  const vertical = new Array(vSeg + 1);
  radial[0] = baseR;
  vertical[0] = baseY;
  for (let j = 1; j <= vSeg; j++) {
    const tm = (j - 0.5) / vSeg;
    const angle = tilt + bend * Math.pow(tm, 1.35);
    radial[j] = radial[j - 1] + (Math.sin(angle) * len) / vSeg;
    vertical[j] = vertical[j - 1] + (Math.cos(angle) * len) / vSeg;
  }

  const pointAt = (t, u, target) => {
    const tt = clamp(t, 0, 1);
    const f = tt * vSeg;
    const i0 = Math.min(vSeg - 1, Math.floor(f));
    const fr = f - i0;
    const r0 = lerp(radial[i0], radial[i0 + 1], fr);
    const y0 = lerp(vertical[i0], vertical[i0 + 1], fr);

    // Szeroki, okrągły płatek – pełna górna partia, łagodny czubek.
    const profile = Math.pow(Math.max(0, 1 - Math.pow(tt, 3.0)), 0.36);
    const tangent = u * width * profile;
    const arch = Math.sin(Math.PI * tt);
    const edgeWeight = Math.pow(Math.abs(u), 3.0);
    const cupLift = spec.cup * cupJitter * (u * u) * smoothstep(0, 0.3, tt) * (0.45 + 0.55 * tt);
    const edgeCurl = spec.cup * 0.42 * edgeWeight * tt * tt;
    const ruffle =
      Math.sin(u * 4.6 + phase + tt * 4.4) * 0.62 +
      Math.sin(u * 8.8 - phase * 1.3 + tt * 3.2) * 0.24 +
      Math.sin(u * 14.0 + phase * 0.7 + tt * 5.6) * 0.1 +
      Math.sin(phase * 2.1 + tt * 5.0) * 0.26;
    const wave = spec.ruffle * ruffleJitter * ruffle * Math.pow(Math.abs(u), 1.9) * Math.pow(tt, 1.6);
    const radialWave = spec.ruffle * 0.6 * Math.sin(u * 6.0 + phase * 1.7 + tt * 4.2) * Math.pow(Math.abs(u), 2.1) * Math.pow(tt, 1.35);

    const angle = phi + swirl * tt + asym * tt * tt;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const r = r0 - edgeCurl + radialWave + arch * 0.008;
    const x = r * cosA - tangent * sinA;
    const z = r * sinA + tangent * cosA;
    const y = y0 + cupLift + wave;

    if (target) target.set(x, y, z);
    return { x, y, z, t: tt, u };
  };

  const positions = [];
  const colors = [];
  const uvs = [];
  const indices = [];

  const cDeep = hexToColor(palette.deep);
  const cMid = hexToColor(palette.mid);
  const cBright = hexToColor(palette.bright);
  const cTip = hexToColor(palette.tip);
  const cRim = hexToColor(palette.rim);
  const tmpColor = new THREE.Color();

  for (let j = 0; j <= vSeg; j++) {
    const t = j / vSeg;
    for (let i = 0; i <= uSeg; i++) {
      const u = (i / uSeg) * 2 - 1;
      const p = pointAt(t, u);
      positions.push(p.x, p.y, p.z);
      uvs.push(u * 0.5 + 0.5, t);

      // Gradient: głęboka wiśnia u nasady → gorący róż → jasny, świetlisty brzeg.
      tmpColor.copy(cDeep).lerp(cMid, smoothstep(0.02, 0.42, t));
      tmpColor.lerp(cBright, smoothstep(0.32, 0.82, t));
      tmpColor.lerp(cTip, smoothstep(0.7, 1.0, t) * 0.7 + Math.pow(Math.abs(u), 2.0) * 0.14 * t);
      const rimAmount = Math.pow(Math.abs(u), 4.6) * smoothstep(0.34, 0.94, t) * 0.46 + smoothstep(0.88, 1.0, t) * 0.22;
      tmpColor.lerp(cRim, clamp(rimAmount, 0, 0.64));

      // AO w kolorze wierzchołków: nasada płatka jest zacieniona przez inne płatki.
      const ao = (0.32 + 0.68 * smoothstep(0.0, 0.32, t)) * (0.8 + 0.2 * (1 - Math.abs(u) * 0.45));
      const gain = spec.gain * (0.94 + deps.petalLift);
      tmpColor.multiplyScalar(ao * gain);
      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
  }

  for (let j = 0; j < vSeg; j++) {
    for (let i = 0; i < uSeg; i++) {
      const a = j * (uSeg + 1) + i;
      const b = a + 1;
      const c = a + (uSeg + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();

  return { geometry, pointAt };
}

/* Geometryczna „mapa” dysplacjąca płatek unoszący się w powietrzu. */
function buildFreePetalGeometry(seed) {
  const rand = mulberry32(seed);
  const palette = { deep: "#5d5d5d", mid: "#a4a4a4", bright: "#dedede", tip: "#ffffff", rim: "#ffffff" };
  const spec = {
    len: 0.35,
    width: 0.26,
    baseR: 0.0,
    baseY: -0.08,
    tilt: -0.08,
    bend: 0.62,
    cup: 0.08,
    ruffle: 0.02,
    swirl: 0.0,
    vSeg: 10,
    uSeg: 10,
    gain: 1.0,
  };
  const petal = buildPetal(spec, 0, palette, rand, { petalLift: 0 });
  petal.geometry.center();
  petal.geometry.rotateX(Math.PI * 0.5);
  petal.geometry.computeBoundingSphere();
  return petal.geometry;
}

/**
 * Tworzy piwonię: grupę płatków, punktowe iskierki i opcjonalnie łodygę.
 * @returns {{group: THREE.Group, petals: THREE.Mesh[], sparkles: THREE.Points, radius: number}}
 */
export function createPeony({
  seed = 1,
  palette = PEONY_PALETTES.magenta,
  kind = "open",
  scale = 1,
  sparkleMaterial,
  sparkleCount = 190,
  petalMaterial,
  petalLift = 0.02,
}) {
  const rand = mulberry32(seed);
  const group = new THREE.Group();
  group.name = `peony-${kind}-${seed}`;

  const layers = kind === "bud" ? BUD_LAYERS : OPEN_LAYERS;
  const builtPetals = [];
  const petalGeometries = [];
  const layerOffset = rand() * Math.PI * 2;

  layers.forEach((layer, layerIndex) => {
    // Piwonia układa płatki nieregularnie – przesunięcie każdej warstwy jest łagodne.
    const ringOffset = layerOffset + layerIndex * 0.73;
    for (let i = 0; i < layer.count; i++) {
      const phi = ringOffset + (i / layer.count) * Math.PI * 2 + (rand() - 0.5) * 0.34;
      const spec = {
        ...layer,
        len: layer.len * (0.9 + rand() * 0.2),
        width: layer.width * (0.92 + rand() * 0.16),
        tilt: layer.tilt + (rand() - 0.5) * 0.14,
        bend: layer.bend * (0.92 + rand() * 0.16),
        cup: layer.cup * (0.86 + rand() * 0.3),
        ruffle: layer.ruffle * (0.78 + rand() * 0.44),
        swirl: layer.swirl + (rand() - 0.5) * 0.08,
        baseY: layer.baseY + (rand() - 0.5) * 0.02,
      };
      const petal = buildPetal(spec, phi, palette, rand, { petalLift });
      petalGeometries.push(petal.geometry);
      builtPetals.push(petal);
    }
  });

  // Wszystkie płatki kwiatu łączymy w jeden mesh – zamiast ~65 wywołań rysowania
  // na kwiat mamy jedno (mniej obciążenia CPU i GPU, ta sama jakość).
  const mergedGeometry = mergeGeometries(petalGeometries, false);
  petalGeometries.forEach((geometry) => geometry.dispose());
  const peonyMesh = new THREE.Mesh(mergedGeometry, petalMaterial);
  peonyMesh.name = `peony-petals-${seed}`;
  peonyMesh.castShadow = true;
  peonyMesh.receiveShadow = true;
  group.add(peonyMesh);

  // Iskierki na powierzchni płatków – „świecący pyłek” z nagrania.
  let sparkles = null;
  if (sparkleMaterial && sparkleCount > 0) {
    const positions = new Float32Array(sparkleCount * 3);
    const colorsArr = new Float32Array(sparkleCount * 3);
    const phases = new Float32Array(sparkleCount);
    const sizes = new Float32Array(sparkleCount);
    const tmp = new THREE.Vector3();
    const sparkleColors = [
      new THREE.Color(palette.rim).multiplyScalar(1.35),
      new THREE.Color(palette.tip).multiplyScalar(1.3),
      new THREE.Color("#fff1f6").multiplyScalar(1.5),
      new THREE.Color(palette.bright).multiplyScalar(1.35),
    ];

    for (let i = 0; i < sparkleCount; i++) {
      // Więcej iskierek na zewnętrznych płatkach i przy brzegach.
      const petal = builtPetals[Math.floor(Math.pow(rand(), 0.62) * builtPetals.length)];
      const t = 0.2 + Math.pow(rand(), 0.72) * 0.8;
      const u = (rand() * 2 - 1) * Math.sign(rand() - 0.5 || 1);
      petal.pointAt(t, u, tmp);
      tmp.multiplyScalar(1.006);
      positions[i * 3] = tmp.x;
      positions[i * 3 + 1] = tmp.y;
      positions[i * 3 + 2] = tmp.z;

      const c = sparkleColors[Math.floor(rand() * sparkleColors.length)];
      colorsArr[i * 3] = c.r;
      colorsArr[i * 3 + 1] = c.g;
      colorsArr[i * 3 + 2] = c.b;
      phases[i] = rand() * 6.2831;
      sizes[i] = rand() < 0.14 ? randRange(rand, 0.105, 0.165) : randRange(rand, 0.038, 0.088);
    }

    const sparkleGeo = new THREE.BufferGeometry();
    sparkleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    sparkleGeo.setAttribute("aColor", new THREE.BufferAttribute(colorsArr, 3));
    sparkleGeo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    sparkleGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    sparkles = new THREE.Points(sparkleGeo, sparkleMaterial);
    sparkles.frustumCulled = false;
    sparkles.renderOrder = 6;
    group.add(sparkles);
  }

  group.scale.setScalar(scale);
  return { group, petals: [peonyMesh], sparkles, radius: 1.0 * scale };
}

export { buildFreePetalGeometry };
