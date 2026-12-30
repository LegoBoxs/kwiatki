import * as THREE from "three";

/**
 * Image Based Lighting: proceduralne studio różu i bzu.
 * Nie potrzebujemy zewnętrznego pliku HDR – generujemy mapę środowiska
 * z kilku świecących paneli i przetwarzamy ją przez PMREM.
 */
export function createEnvironment(renderer) {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color("#050104");

  const panels = [
    { pos: [4.5, 4.2, 5.6], size: [5.4, 4.2], color: [3.6, 0.8, 1.55], rot: -0.5 },
    { pos: [-5.2, 1.8, 3.4], size: [3.4, 5.2], color: [0.55, 0.36, 1.35], rot: 0.6 },
    { pos: [0.4, 7.2, 1.2], size: [5.0, 2.2], color: [1.7, 1.5, 1.6], rot: 0.0 },
    { pos: [0.0, 1.4, -6.2], size: [8.5, 5.5], color: [1.85, 0.22, 0.66], rot: 0.0 },
    { pos: [-1.8, -4.8, 0.5], size: [12, 12], color: [0.24, 0.022, 0.07], rot: 0.0 },
    { pos: [5.4, -0.4, -1.2], size: [2.6, 5.0], color: [1.4, 0.24, 0.56], rot: 0.0 },
  ];

  const geos = [];
  const mats = [];

  panels.forEach((panel) => {
    const geo = new THREE.PlaneGeometry(panel.size[0], panel.size[1]);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color().setRGB(panel.color[0], panel.color[1], panel.color[2]),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(panel.pos[0], panel.pos[1], panel.pos[2]);
    mesh.rotation.z = panel.rot;
    mesh.lookAt(0, 0.4, 0);
    envScene.add(mesh);
    geos.push(geo);
    mats.push(mat);
  });

  // Dwa miękkie sferyczne światła wypełniające.
  const sphereGeo = new THREE.SphereGeometry(1, 16, 12);
  const sphereA = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(3.2, 0.65, 1.25) }));
  sphereA.position.set(3.2, 2.5, 4.8);
  sphereA.scale.setScalar(0.9);
  envScene.add(sphereA);
  const sphereB = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(0.9, 0.55, 1.35) }));
  sphereB.position.set(-3.8, 3.2, 2.6);
  sphereB.scale.setScalar(0.7);
  envScene.add(sphereB);
  geos.push(sphereGeo);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileCubemapShader();
  const renderTarget = pmrem.fromScene(envScene, 0.035, 0.1, 40);
  pmrem.dispose();

  envScene.traverse((obj) => {
    if (obj.isMesh) {
      obj.geometry?.dispose();
      obj.material?.dispose();
    }
  });

  return renderTarget.texture;
}

/**
 * Oświetlenie sceny: ciepły klucz z miękkim cieniem, różowe kontry
 * i chłodne, dyskretne wypełnienie.
 */
export function createLights(scene, { shadows = true, shadowSize = 1536 } = {}) {
  const lights = {};

  const hemi = new THREE.HemisphereLight(0xffd6e4, 0x19030a, 0.26);
  scene.add(hemi);
  lights.hemi = hemi;

  const key = new THREE.SpotLight(0xffe2ea, 155, 28, 0.52, 0.88, 1.65);
  key.position.set(3.6, 5.8, 6.8);
  key.target.position.set(0.0, 0.55, 0.1);
  key.castShadow = shadows;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  key.shadow.camera.near = 2.5;
  key.shadow.camera.far = 22;
  key.shadow.focus = 1;
  key.shadow.bias = -0.00035;
  key.shadow.normalBias = 0.022;
  key.shadow.radius = 4;
  scene.add(key);
  scene.add(key.target);
  lights.key = key;

  const rimLeft = new THREE.PointLight(0xff2f7c, 24, 12, 1.9);
  rimLeft.position.set(-3.8, 2.4, -1.2);
  scene.add(rimLeft);
  lights.rimLeft = rimLeft;

  const rimRight = new THREE.PointLight(0xff4a84, 18, 11, 1.9);
  rimRight.position.set(3.9, 1.4, -0.8);
  scene.add(rimRight);
  lights.rimRight = rimRight;

  const fillFront = new THREE.PointLight(0xff7da6, 4.5, 8, 2.0);
  fillFront.position.set(0.0, -1.4, 3.1);
  scene.add(fillFront);
  lights.fillFront = fillFront;

  const topBack = new THREE.DirectionalLight(0xffa1c4, 0.8);
  topBack.position.set(0.5, 5.5, -5.0);
  scene.add(topBack);
  lights.topBack = topBack;

  const coolRim = new THREE.DirectionalLight(0xb9a1ff, 0.38);
  coolRim.position.set(-5.0, 2.5, -1.5);
  scene.add(coolRim);
  lights.coolRim = coolRim;

  // Miękkie światło na liście i wstążkę od dołu, żeby nie ginęły w cieniu.
  const foliageFill = new THREE.PointLight(0xffb3c9, 6.2, 8, 2.0);
  foliageFill.position.set(-1.3, -0.45, 2.6);
  scene.add(foliageFill);
  lights.foliageFill = foliageFill;

  return lights;
}
