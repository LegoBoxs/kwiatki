import * as THREE from "three";
import { mulberry32, randRange } from "./utils.js";

const Z_AXIS = new THREE.Vector3(0, 0, 1);

/**
 * Taśma 3D: przeciąga profil (szerokość + lekkie wygięcie) wzdłuż krzywej.
 * Służy do pętli, ogonów i kokardy.
 */
function createRibbonGeometry(points, options = {}) {
  const {
    closed = false,
    segments = 140,
    crossSegments = 6,
    widthFn = () => 0.1,
    twistFn = () => 0,
    cup = 0.02,
    waveAmp = 0.006,
    waveFreq = 3.2,
    phase = 0,
    uvRepeat = 2.4,
  } = options;

  const curve = new THREE.CatmullRomCurve3(points, closed, "centripetal");
  const cols = crossSegments + 1;
  const positions = [];
  const uvs = [];
  const indices = [];
  const P = new THREE.Vector3();
  const T = new THREE.Vector3();
  const side = new THREE.Vector3();
  const side2 = new THREE.Vector3();
  const normal2 = new THREE.Vector3();
  const out = new THREE.Vector3();

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, P);
    curve.getTangentAt(t, T).normalize();

    side.crossVectors(T, Z_AXIS);
    if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
    side.normalize();

    const twist = twistFn(t);
    const c = Math.cos(twist);
    const s = Math.sin(twist);
    side2.copy(side).multiplyScalar(c).addScaledVector(Z_AXIS, s);
    normal2.copy(Z_AXIS).multiplyScalar(c).addScaledVector(side, -s);

    const halfW = widthFn(t) * 0.5;
    const wave = Math.sin(t * Math.PI * 2 * waveFreq + phase) * waveAmp;

    for (let k = 0; k < cols; k++) {
      const v = (k / crossSegments) * 2 - 1;
      // Lekki łuk w przekroju + falowanie wzdłuż taśmy.
      const cupOffset = cup * (v * v) + wave * (0.35 + 0.65 * Math.abs(v));
      out.copy(P).addScaledVector(side2, v * halfW).addScaledVector(normal2, cupOffset);
      positions.push(out.x, out.y, out.z);
      uvs.push(t * uvRepeat, v * 0.5 + 0.5);
    }
  }

  for (let i = 0; i < segments; i++) {
    for (let k = 0; k < crossSegments; k++) {
      const a = i * cols + k;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return { geometry, curve };
}

function createTagTexture() {
  const w = 768;
  const h = 480;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");

  const rr = (x, y, rw, rh, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + rw, y, x + rw, y + rh, r);
    ctx.arcTo(x + rw, y + rh, x, y + rh, r);
    ctx.arcTo(x, y + rh, x, y, r);
    ctx.arcTo(x, y, x + rw, y, r);
    ctx.closePath();
  };

  // Różana podkładka bileciku – średnia tonacja, żeby nie raziła i nie wpadała w poświatę.
  rr(7, 7, w - 14, h - 14, 44);
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, "rgba(172, 54, 98, 0.97)");
  bg.addColorStop(0.55, "rgba(139, 32, 74, 0.97)");
  bg.addColorStop(1, "rgba(108, 22, 56, 0.97)");
  ctx.fillStyle = bg;
  ctx.fill();

  // Podwójna, jasnoróżowa ramka.
  rr(7, 7, w - 14, h - 14, 44);
  ctx.lineWidth = 7;
  ctx.strokeStyle = "rgba(255, 214, 228, 0.95)";
  ctx.stroke();

  rr(26, 26, w - 52, h - 52, 30);
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = "rgba(255, 214, 228, 0.45)";
  ctx.stroke();

  // Oczko na sznurek.
  ctx.beginPath();
  ctx.arc(113, 112, 19, 0, Math.PI * 2);
  ctx.fillStyle = "#3a0c1e";
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = "rgba(255, 214, 228, 0.95)";
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(113, 112, 27, 0, Math.PI * 2);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(255, 214, 228, 0.35)";
  ctx.stroke();

  // Napis „for you” – jasna kremowa czerwień z ciemnym cieniem dla kontrastu.
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = 'italic 600 142px "Cormorant Garamond", Georgia, serif';
  ctx.shadowColor = "rgba(64, 10, 32, 0.6)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = "#fff1f6";
  ctx.fillText("for you", 446, 250);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Cienka linia i małe serce pod napisem.
  const lineGrad = ctx.createLinearGradient(300, 0, 592, 0);
  lineGrad.addColorStop(0, "rgba(255, 214, 228, 0)");
  lineGrad.addColorStop(0.5, "rgba(255, 214, 228, 0.85)");
  lineGrad.addColorStop(1, "rgba(255, 214, 228, 0)");
  ctx.strokeStyle = lineGrad;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(300, 345);
  ctx.lineTo(592, 345);
  ctx.stroke();

  ctx.fillStyle = "rgba(255, 190, 212, 0.98)";
  ctx.beginPath();
  ctx.moveTo(446, 388);
  ctx.bezierCurveTo(422, 372, 422, 352, 435, 349);
  ctx.bezierCurveTo(442, 347.5, 446, 353, 446, 356);
  ctx.bezierCurveTo(446, 353, 450, 347.5, 457, 349);
  ctx.bezierCurveTo(470, 352, 470, 372, 446, 388);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/**
 * Tworzy całą wstążkę: dwie pętle, kokardę, dwa ogony, sznurek i bilecik.
 * @returns {{group: THREE.Group, tag: THREE.Mesh, tagMaterial: THREE.MeshBasicMaterial, ribbons: string[], sparkles: THREE.Points | null}}
 */
export function createRibbon({ material, sparkleMaterial, tagPosition = new THREE.Vector3(0.64, -1.66, 0.68) }) {
  const group = new THREE.Group();
  group.name = "ribbon";

  const knotPoint = new THREE.Vector3(0.005, -1.12, 0.45);
  const geometries = [];
  const meshes = [];

  const addRibbon = (points, options, name) => {
    const { geometry, curve } = createRibbonGeometry(points, options);
    geometry.name = name;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.renderOrder = 3;
    group.add(mesh);
    geometries.push(geometry);
    meshes.push(mesh);
    return { geometry, curve };
  };

  // Lewa pętla.
  addRibbon(
    [
      new THREE.Vector3(0.0, -1.105, 0.445),
      new THREE.Vector3(-0.11, -1.06, 0.52),
      new THREE.Vector3(-0.3, -0.985, 0.53),
      new THREE.Vector3(-0.5, -1.0, 0.45),
      new THREE.Vector3(-0.6, -1.12, 0.38),
      new THREE.Vector3(-0.52, -1.255, 0.41),
      new THREE.Vector3(-0.33, -1.3, 0.49),
      new THREE.Vector3(-0.13, -1.235, 0.5),
      new THREE.Vector3(-0.035, -1.165, 0.46),
    ],
    {
      closed: true,
      segments: 150,
      crossSegments: 6,
      widthFn: (t) => 0.022 + 0.108 * Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.56),
      twistFn: (t) => 0.18 * Math.sin(t * Math.PI * 2),
      cup: 0.022,
      waveAmp: 0.006,
      waveFreq: 4.0,
      phase: 0.4,
      uvRepeat: 2.2,
    },
    "loop-left"
  );

  // Prawa pętla.
  addRibbon(
    [
      new THREE.Vector3(0.02, -1.105, 0.445),
      new THREE.Vector3(0.13, -1.07, 0.51),
      new THREE.Vector3(0.32, -1.0, 0.51),
      new THREE.Vector3(0.53, -1.015, 0.43),
      new THREE.Vector3(0.63, -1.135, 0.36),
      new THREE.Vector3(0.54, -1.27, 0.4),
      new THREE.Vector3(0.34, -1.31, 0.48),
      new THREE.Vector3(0.14, -1.24, 0.49),
      new THREE.Vector3(0.04, -1.17, 0.46),
    ],
    {
      closed: true,
      segments: 150,
      crossSegments: 6,
      widthFn: (t) => 0.022 + 0.104 * Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.56),
      twistFn: (t) => -0.2 * Math.sin(t * Math.PI * 2),
      cup: 0.022,
      waveAmp: 0.006,
      waveFreq: 4.0,
      phase: 1.8,
      uvRepeat: 2.2,
    },
    "loop-right"
  );

  // Lewy ogon.
  addRibbon(
    [
      new THREE.Vector3(0.015, -1.12, 0.43),
      new THREE.Vector3(-0.035, -1.3, 0.5),
      new THREE.Vector3(-0.14, -1.53, 0.555),
      new THREE.Vector3(-0.255, -1.78, 0.545),
      new THREE.Vector3(-0.305, -1.98, 0.47),
      new THREE.Vector3(-0.3, -2.18, 0.36),
    ],
    {
      segments: 150,
      crossSegments: 6,
      widthFn: (t) => 0.175 + 0.045 * t,
      twistFn: (t) => 0.34 * Math.sin(t * Math.PI * 1.35) - 0.16 * t,
      cup: 0.026,
      waveAmp: 0.009,
      waveFreq: 1.6,
      phase: 0.2,
      uvRepeat: 2.0,
    },
    "tail-left"
  );

  // Prawy ogon.
  addRibbon(
    [
      new THREE.Vector3(0.02, -1.12, 0.43),
      new THREE.Vector3(0.06, -1.3, 0.51),
      new THREE.Vector3(0.115, -1.54, 0.57),
      new THREE.Vector3(0.205, -1.8, 0.545),
      new THREE.Vector3(0.255, -1.98, 0.455),
      new THREE.Vector3(0.235, -2.15, 0.345),
    ],
    {
      segments: 150,
      crossSegments: 6,
      widthFn: (t) => 0.17 + 0.045 * t,
      twistFn: (t) => -0.28 * Math.sin(t * Math.PI * 1.3) + 0.14 * t,
      cup: 0.026,
      waveAmp: 0.009,
      waveFreq: 1.5,
      phase: 1.2,
      uvRepeat: 2.0,
    },
    "tail-right"
  );

  // Kokarda – owinięcie w środku.
  const knotGeo = new THREE.SphereGeometry(1, 28, 18);
  const knot = new THREE.Mesh(knotGeo, material);
  knot.position.copy(knotPoint);
  knot.scale.set(0.112, 0.078, 0.075);
  knot.rotation.z = -0.06;
  knot.castShadow = true;
  knot.receiveShadow = true;
  knot.renderOrder = 4;
  group.add(knot);

  // Druga, mniejsza fałdka kokardy.
  const knotFold = new THREE.Mesh(knotGeo, material);
  knotFold.position.set(-0.01, -1.135, 0.5);
  knotFold.scale.set(0.07, 0.056, 0.05);
  knotFold.rotation.z = 0.22;
  group.add(knotFold);

  // Iskierki wstążki.
  let sparkles = null;
  if (sparkleMaterial) {
    const rand = mulberry32(9913);
    const count = 430;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const sizes = new Float32Array(count);
    const cA = new THREE.Color("#fff4f7").multiplyScalar(1.5);
    const cB = new THREE.Color("#ffd2e2").multiplyScalar(1.3);
    const cC = new THREE.Color("#ff8eb7").multiplyScalar(1.2);
    const tmp = new THREE.Vector3();

    for (let i = 0; i < count; i++) {
      const geo = geometries[Math.floor(rand() * geometries.length)];
      const pos = geo.attributes.position;
      const idx = Math.floor(rand() * pos.count);
      tmp.fromBufferAttribute(pos, idx);
      tmp.x += randRange(rand, -0.018, 0.018);
      tmp.y += randRange(rand, -0.018, 0.018);
      tmp.z += randRange(rand, 0.0, 0.016);
      positions[i * 3] = tmp.x;
      positions[i * 3 + 1] = tmp.y;
      positions[i * 3 + 2] = tmp.z;
      const c = rand() < 0.5 ? cA : rand() < 0.75 ? cB : cC;
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
      phases[i] = rand() * 6.2831;
      sizes[i] = rand() < 0.14 ? randRange(rand, 0.09, 0.14) : randRange(rand, 0.034, 0.075);
    }

    const sparkleGeo = new THREE.BufferGeometry();
    sparkleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    sparkleGeo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    sparkleGeo.setAttribute("aPhase", new THREE.BufferAttribute(phases, 1));
    sparkleGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    sparkles = new THREE.Points(sparkleGeo, sparkleMaterial);
    sparkles.frustumCulled = false;
    sparkles.renderOrder = 7;
    group.add(sparkles);
  }

  // Bilecik „for you”.
  const tagWidth = 0.68;
  const tagHeight = 0.425;
  const tagTexture = createTagTexture();
  const tagMaterial = new THREE.MeshBasicMaterial({
    map: tagTexture,
    transparent: true,
    depthWrite: false,
    toneMapped: true,
  });
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(tagWidth, tagHeight), tagMaterial);
  tag.position.copy(tagPosition);
  tag.rotation.set(-0.08, -0.13, -0.37);
  tag.renderOrder = 12;
  tag.userData.tag = true;
  tag.name = "tag-for-you";
  group.add(tag);

  // Oczko bileciku w układzie wspólnym.
  const holeLocal = new THREE.Vector3(-tagWidth * 0.351, tagHeight * 0.258, 0.004);
  tag.updateMatrixWorld(true);
  const holeWorld = holeLocal.clone().applyMatrix4(tag.matrixWorld);

  // Sznurek od kokardy do bileciku.
  const stringCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0.075, -1.155, 0.49),
    new THREE.Vector3(0.265, -1.3, 0.62),
    holeWorld.clone()
  );
  const stringGeo = new THREE.TubeGeometry(stringCurve, 24, 0.0062, 6, false);
  const stringMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color("#e8c5cf"),
    roughness: 0.5,
    metalness: 0.15,
    emissive: new THREE.Color("#5d2537"),
    emissiveIntensity: 0.3,
  });
  const string = new THREE.Mesh(stringGeo, stringMat);
  group.add(string);

  return { group, tag, tagMaterial, ribbons: meshes, sparkles, knot: knotPoint };
}
