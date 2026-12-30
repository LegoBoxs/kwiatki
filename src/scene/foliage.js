import * as THREE from "three";
import { mulberry32, randRange } from "./utils.js";

const Y_AXIS = new THREE.Vector3(0, 1, 0);

function createLeafGeometry() {
  const vSeg = 18;
  const uSeg = 8;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let j = 0; j <= vSeg; j++) {
    const v = j / vSeg;
    const shape = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(v, 0.78))), 0.86);
    for (let i = 0; i <= uSeg; i++) {
      const u = (i / uSeg) * 2 - 1;
      const x = u * 0.27 * shape;
      const y = v;
      // Skórka liścia: zgięcie wzdłuż nerwu i łuk na długości.
      const z = 0.2 * (u * u) * shape - 0.11 * Math.sin(Math.PI * v) - 0.15 * v * v;
      positions.push(x, y, z);
      uvs.push(u * 0.5 + 0.5, v);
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
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * Liście wokół bukietu – jeden InstancedMesh (GPU Instancing).
 */
function createLeaves(material) {
  const rand = mulberry32(4410);
  const specs = [];

  const addLeaf = (pos, dir, len, roll, tint) => {
    specs.push({ pos, dir: dir.clone().normalize(), len, roll, tint });
  };

  // 1. Liście tylne – tworzą ciemną, bogatą aureolę wokół róż.
  for (let i = 0; i < 17; i++) {
    const a = (i / 17) * Math.PI * 2 + randRange(rand, -0.18, 0.18);
    const startR = randRange(rand, 0.28, 0.5);
    const y = randRange(rand, 0.92, 1.62);
    const dir = new THREE.Vector3(Math.cos(a) * 0.9, randRange(rand, 0.12, 0.62), -0.34 + Math.sin(a) * 0.15);
    const pos = new THREE.Vector3(Math.cos(a) * startR, y, -0.5 + Math.sin(a) * 0.22);
    addLeaf(pos, dir, randRange(rand, 0.74, 1.06), randRange(rand, -1.3, 1.3), rand());
  }

  // 2. Górna i środkowa wachlarzowa warstwa – boki bukietu.
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + randRange(rand, -0.14, 0.14);
    const zone = i % 3;
    const y = zone === 0 ? randRange(rand, 0.52, 0.96) : zone === 1 ? randRange(rand, 0.2, 0.52) : randRange(rand, -0.2, 0.18);
    const startR = zone === 2 ? randRange(rand, 0.26, 0.42) : randRange(rand, 0.34, 0.56);
    const pos = new THREE.Vector3(Math.cos(a) * startR, y, Math.sin(a) * startR * 0.55 + 0.04);
    const dir = new THREE.Vector3(Math.cos(a) * 1.0, randRange(rand, -0.55, 0.18), Math.sin(a) * 0.55 + randRange(rand, -0.02, 0.32));
    addLeaf(pos, dir, randRange(rand, 0.68, 0.98), randRange(rand, -1.5, 1.5), rand());
  }

  // 3. Kołnierz przy wstążce – liście opadające w dół.
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + randRange(rand, -0.2, 0.2);
    const y = randRange(rand, -0.52, -0.14);
    const startR = randRange(rand, 0.16, 0.3);
    const pos = new THREE.Vector3(Math.cos(a) * startR, y, 0.14 + Math.sin(a) * 0.16);
    const dir = new THREE.Vector3(Math.cos(a) * 0.92, randRange(rand, -0.98, -0.42), Math.sin(a) * 0.4 + randRange(rand, 0.08, 0.4));
    addLeaf(pos, dir, randRange(rand, 0.58, 0.86), randRange(rand, -1.6, 1.6), rand());
  }

  // 3b. Liście wypełniające tył bukietu – po obróceniu o 180° tył jest pełny.
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + randRange(rand, -0.2, 0.2);
    const y = randRange(rand, 0.0, 1.42);
    const startR = randRange(rand, 0.3, 0.54);
    const pos = new THREE.Vector3(Math.cos(a) * startR, y, -0.34 + Math.sin(a) * startR * 0.4);
    const dir = new THREE.Vector3(Math.cos(a) * 0.9, randRange(rand, -0.35, 0.58), -0.62 + Math.sin(a) * 0.35);
    addLeaf(pos, dir, randRange(rand, 0.66, 0.96), randRange(rand, -1.4, 1.4), rand());
  }

  // 4. Kilka liści przed bukietem, dla głębi.
  for (let i = 0; i < 8; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const pos = new THREE.Vector3(side * randRange(rand, 0.4, 0.82), randRange(rand, -0.12, 0.22), randRange(rand, 0.4, 0.62));
    const dir = new THREE.Vector3(side * randRange(rand, 0.7, 1.0), randRange(rand, -0.6, -0.1), randRange(rand, 0.25, 0.5));
    addLeaf(pos, dir, randRange(rand, 0.46, 0.66), randRange(rand, -0.9, 0.9), rand());
  }

  const geometry = createLeafGeometry();
  const mesh = new THREE.InstancedMesh(geometry, material, specs.length);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = "foliage-leaves";

  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const rollQuat = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const color = new THREE.Color();

  specs.forEach((leaf, i) => {
    quat.setFromUnitVectors(Y_AXIS, leaf.dir);
    rollQuat.setFromAxisAngle(Y_AXIS, leaf.roll);
    quat.multiply(rollQuat);
    scale.set(leaf.len * randRange(rand, 0.86, 1.02), leaf.len, leaf.len);
    matrix.compose(leaf.pos, quat, scale);
    mesh.setMatrixAt(i, matrix);

    // Barwa instancji: chłodna zieleń, miejscami śliwkowo-różowy rumieniec.
    const roseTint = leaf.tint > 0.8;
    const b = randRange(rand, 0.88, 1.16);
    if (roseTint) color.setRGB(1.3 * b, 0.82 * b, 1.0 * b);
    else color.setRGB(0.78 * b, 1.26 * b, 0.98 * b);
    mesh.setColorAt(i, color);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

/**
 * Gałązki z drobnymi, świetlistymi pączkami (baby's breath) wokół róż.
 */
function createSprigs(stemMaterial) {
  const rand = mulberry32(6072);
  const group = new THREE.Group();
  group.name = "sprigs";

  const sprigCount = 20;
  const buds = [];
  const colors = [];
  const budColors = ["#ffd6e4", "#ff8fb8", "#fff0f5", "#ff6fa4", "#ffbfd5"].map((c) => new THREE.Color(c));
  const tmp = new THREE.Vector3();

  for (let s = 0; s < sprigCount; s++) {
    const angle = (s / sprigCount) * Math.PI * 2 + randRange(rand, -0.28, 0.28);
    const startY = randRange(rand, 0.12, 1.18);
    const endY = startY + randRange(rand, 0.18, 0.72);
    const startR = randRange(rand, 0.18, 0.38);
    const endR = randRange(rand, 1.3, 1.82);
    const zBias = randRange(rand, -0.5, -0.04);
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);

    const p0 = new THREE.Vector3(ca * startR, startY, sa * startR * 0.65 + zBias * 0.4);
    const p1 = new THREE.Vector3(ca * (startR + (endR - startR) * 0.52) + randRange(rand, -0.08, 0.08), (startY + endY) * 0.5 + randRange(rand, -0.02, 0.12), sa * (startR + (endR - startR) * 0.52) * 0.65 + zBias * 0.6);
    const p2 = new THREE.Vector3(ca * endR, endY, sa * endR * 0.62 + zBias);
    const curve = new THREE.CatmullRomCurve3([p0, p1, p2], false, "centripetal");

    const tubeGeo = new THREE.TubeGeometry(curve, 16, 0.0085, 5, false);
    const tube = new THREE.Mesh(tubeGeo, stemMaterial);
    tube.castShadow = false;
    group.add(tube);

    const budCount = 12 + Math.floor(rand() * 5);
    for (let b = 0; b < budCount; b++) {
      const t = 0.46 + Math.pow(rand(), 0.7) * 0.58;
      curve.getPoint(Math.min(1, t), tmp);
      tmp.x += randRange(rand, -0.11, 0.11);
      tmp.y += randRange(rand, -0.1, 0.11);
      tmp.z += randRange(rand, -0.08, 0.12);

      buds.push({ pos: tmp.clone(), size: rand() < 0.18 ? randRange(rand, 0.04, 0.058) : randRange(rand, 0.022, 0.038) });
      const c = budColors[Math.floor(rand() * budColors.length)].clone();
      c.multiplyScalar(randRange(rand, 0.88, 1.22));
      colors.push(c);
    }
  }

  const budGeo = new THREE.IcosahedronGeometry(1, 1);
  const budMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const instanced = new THREE.InstancedMesh(budGeo, budMat, buds.length);
  instanced.name = "sprig-buds";
  const matrix = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const euler = new THREE.Euler();
  const scale = new THREE.Vector3();

  buds.forEach((bud, i) => {
    euler.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
    quat.setFromEuler(euler);
    scale.setScalar(bud.size);
    matrix.compose(bud.pos, quat, scale);
    instanced.setMatrixAt(i, matrix);
    instanced.setColorAt(i, colors[i]);
  });
  instanced.instanceMatrix.needsUpdate = true;
  if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
  instanced.computeBoundingSphere();
  group.add(instanced);

  return group;
}

/**
 * Łodygi róż zbiegające się pod kokardą.
 */
function createStems(flowers, material) {
  const group = new THREE.Group();
  group.name = "stems";
  const collarY = -1.14;

  flowers.forEach((flower, index) => {
    const pos = flower.position;
    const start = new THREE.Vector3(pos.x * 0.94, pos.y - 0.2 * flower.scale, pos.z * 0.55 - 0.2);
    const end = new THREE.Vector3(pos.x * 0.085 + 0.015, collarY - 0.03, 0.1 + pos.z * 0.07);
    const mid1 = new THREE.Vector3(pos.x * 0.66 + (index % 2 ? 0.03 : -0.03), start.y - 0.34, pos.z * 0.36 - 0.03);
    const mid2 = new THREE.Vector3(pos.x * 0.32, collarY + 0.4, 0.13);
    const curve = new THREE.CatmullRomCurve3([start, mid1, mid2, end], false, "centripetal");
    const radius = 0.028 + 0.008 * flower.scale;
    const geometry = new THREE.TubeGeometry(curve, 30, radius, 7, false);
    const stem = new THREE.Mesh(geometry, material);
    stem.castShadow = true;
    stem.receiveShadow = true;
    group.add(stem);
  });

  return group;
}

export function createFoliage({ leafMaterial, stemMaterial, flowers }) {
  const group = new THREE.Group();
  group.name = "foliage";
  const leaves = createLeaves(leafMaterial);
  const sprigs = createSprigs(stemMaterial);
  const stems = createStems(flowers, stemMaterial);
  group.add(stems, leaves, sprigs);
  return { group, leaves, sprigs, stems };
}
