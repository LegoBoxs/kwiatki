import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { BokehPass } from "three/addons/postprocessing/BokehPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { FXAAShader } from "three/addons/shaders/FXAAShader.js";

import { createEnvironment, createLights } from "./environment.js";
import {
  createPetalMaterial,
  createFloatingPetalMaterial,
  createSparkleMaterial,
  createLeafTexture,
  createLeafMaterial,
  createRibbonTexture,
  createRibbonMaterial,
  createStemMaterial,
} from "./materials.js";
import { createPeony, PEONY_PALETTES } from "./peony.js";
import { createRibbon } from "./ribbon.js";
import { createFoliage } from "./foliage.js";
import {
  createRaymarchBackdrop,
  createLightShafts,
  createFloatingPetals,
  createDust,
} from "./atmosphere.js";
import { clamp, lerp, easeInOutCubic } from "./utils.js";

/* Układ bukietu – proporcje i rozmieszczenie piwonii jak w nagraniu.
   Kwiaty "front-*" patrzą w stronę widza, "back-*" wypełniają tył bukietu,
   żeby po obróceniu o 180° z każdej strony było widać pełną kompozycję. */
const FLOWER_DEFS = [
  { name: "hero", pos: [0.0, 0.92, 0.74], scale: 0.92, rot: [1.03, 0.04, -0.03], palette: "magenta", seed: 101, kind: "open", sparkles: 400, lift: 0.12 },
  { name: "front-left", pos: [-0.74, 0.64, 0.46], scale: 0.72, rot: [1.0, -0.24, 0.32], palette: "crimson", seed: 203, kind: "open", sparkles: 310, lift: 0.08 },
  { name: "front-right", pos: [0.76, 0.62, 0.43], scale: 0.74, rot: [1.0, 0.24, -0.31], palette: "magenta", seed: 307, kind: "open", sparkles: 310, lift: 0.07 },
  { name: "top-left", pos: [-0.58, 1.3, 0.02], scale: 0.82, rot: [0.82, -0.14, 0.2], palette: "crimson", seed: 411, kind: "open", sparkles: 330, lift: 0.05 },
  { name: "top-right", pos: [0.6, 1.27, 0.0], scale: 0.82, rot: [0.82, 0.14, -0.2], palette: "magenta", seed: 521, kind: "open", sparkles: 330, lift: 0.07 },
  { name: "far-left", pos: [-1.12, 0.66, -0.08], scale: 0.7, rot: [0.98, -0.4, 0.48], palette: "blush", seed: 613, kind: "open", sparkles: 270, lift: 0.09 },
  { name: "far-right", pos: [1.12, 0.62, -0.09], scale: 0.7, rot: [0.98, 0.4, -0.48], palette: "crimson", seed: 719, kind: "open", sparkles: 270, lift: 0.05 },
  { name: "back-center", pos: [0.02, 1.46, -0.36], scale: 0.84, rot: [0.66, 0, 0.02], palette: "magenta", seed: 823, kind: "open", sparkles: 300, lift: 0.09 },
  { name: "lower-front", pos: [0.2, 0.32, 0.64], scale: 0.54, rot: [1.12, 0.05, -0.1], palette: "blush", seed: 929, kind: "open", sparkles: 230, lift: 0.12 },
  { name: "bud-left", pos: [-1.42, 0.96, -0.02], scale: 0.39, rot: [0.86, -0.4, 0.62], palette: "blush", seed: 1031, kind: "bud", sparkles: 125, lift: 0.16 },
  { name: "bud-right", pos: [1.41, 0.93, -0.02], scale: 0.41, rot: [0.83, 0.4, -0.6], palette: "crimson", seed: 1139, kind: "bud", sparkles: 125, lift: 0.12 },
  /* Tył bukietu – pełne kwiaty skierowane na zewnątrz (ujemny obrót X). */
  { name: "back-center", pos: [0.0, 0.8, -0.84], scale: 0.88, rot: [-0.72, 0.0, 0.03], palette: "magenta", seed: 2011, kind: "open", sparkles: 300, lift: 0.06 },
  { name: "back-low-left", pos: [-0.58, 0.34, -0.66], scale: 0.72, rot: [-0.98, 0.18, 0.26], palette: "crimson", seed: 2111, kind: "open", sparkles: 240, lift: 0.08 },
  { name: "back-low-right", pos: [0.6, 0.32, -0.66], scale: 0.74, rot: [-0.98, -0.18, -0.26], palette: "magenta", seed: 2203, kind: "open", sparkles: 240, lift: 0.07 },
  { name: "back-mid-left", pos: [-1.04, 0.84, -0.44], scale: 0.78, rot: [-0.72, -0.3, 0.34], palette: "blush", seed: 2309, kind: "open", sparkles: 260, lift: 0.08 },
  { name: "back-mid-right", pos: [1.05, 0.82, -0.44], scale: 0.78, rot: [-0.72, 0.3, -0.34], palette: "crimson", seed: 2411, kind: "open", sparkles: 260, lift: 0.06 },
  { name: "back-top-left", pos: [-0.44, 1.32, -0.58], scale: 0.82, rot: [-0.52, 0.16, 0.16], palette: "magenta", seed: 2503, kind: "open", sparkles: 280, lift: 0.08 },
  { name: "back-top-right", pos: [0.46, 1.3, -0.58], scale: 0.82, rot: [-0.52, -0.16, -0.16], palette: "blush", seed: 2609, kind: "open", sparkles: 280, lift: 0.07 },
  { name: "back-bottom", pos: [0.04, 0.18, -0.72], scale: 0.62, rot: [-1.06, 0.04, -0.06], palette: "crimson", seed: 2713, kind: "open", sparkles: 220, lift: 0.09 },
];

const FINAL_GRADE_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1, 1) },
    uFlash: { value: 0 },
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
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uFlash;
    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }

    void main() {
      vec2 uv = vUv;
      vec3 color = texture2D(tDiffuse, uv).rgb;

      // Bardzo delikatne, romantyczne podbicie różu w cieniach i światłach.
      color = max(color, 0.0);
      color.rgb *= vec3(1.025, 0.985, 1.0);
      color += vec3(0.006, 0.001, 0.003) * (1.0 - smoothstep(0.0, 0.4, dot(color, vec3(0.333))));

      // Winieta.
      vec2 centered = (uv - 0.5) * vec2(1.08, 1.0);
      float r = length(centered);
      float vignette = smoothstep(0.86, 0.28, r);
      color *= mix(0.58, 1.0, vignette);

      // Kliknięcie bukietu: krótki, ciepły błysk światła.
      color += vec3(0.3, 0.06, 0.14) * uFlash * (0.35 + 0.65 * smoothstep(0.75, 0.1, r));

      // Subtelne ziarno filmowe.
      float grain = hash(gl_FragCoord.xy + fract(uTime * 7.13) * 211.0) - 0.5;
      color += grain * 0.022 * vec3(1.0, 0.82, 0.9);

      gl_FragColor = vec4(max(color, 0.0), 1.0);
    }
  `,
};

export class BouquetScene {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.isRunning = false;
    this.rafId = 0;
    this.lastFrame = 0;
    this.startClock = 0;
    this.sceneStartTime = performance.now() / 1000;
    this.timeUniform = { value: 0 };
    this.windUniform = { value: 0.55 };
    this.burstUniform = { value: 0 };
    this.burstAt = -100;
    this.mouseTarget = new THREE.Vector2(0, 0);
    this.mouseSmooth = new THREE.Vector2(0, 0);
    this.tagHoverTarget = 0;
    this.tagHover = 0;
    this.pointerDown = null;
    this.clickables = [];
    this.heroFocus = new THREE.Vector3(0.0, 0.94, 1.0);
    this.lookTarget = new THREE.Vector3();
    this.basePosition = new THREE.Vector3(0, 6, 12.5);
    this.baseLook = new THREE.Vector3(0, -0.4, 0.05);
    this.raycaster = new THREE.Raycaster();
    this.pointerNdc = new THREE.Vector2();

    this.initRenderer();
    this.initScene();
    this.initPostprocessing();
    this.resize();
    this.bindEvents();
  }

  initRenderer() {
    // Telefony i słabsze komputery dostają lżejszą wersję sceny:
    // niższą rozdzielczość rysowania, bez głębi ostrości i bez cieni.
    const ua = navigator.userAgent || "";
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    this.isMobile = coarse || /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || Math.min(window.innerWidth, window.innerHeight) < 560;
    const cores = navigator.hardwareConcurrency || 8;
    const memory = navigator.deviceMemory || 8;
    this.lowPower = this.isMobile || cores <= 4 || memory <= 4;
    this.maxPixelRatio = this.isMobile ? 1.0 : this.lowPower ? 1.15 : 1.75;
    // Skala jakości spada automatycznie, gdy klatki są zbyt wolne.
    this.qualityScale = this.isMobile ? 0.85 : 1;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio) * this.qualityScale;
    this.frameTimeAvg = 1 / 60;
    this.frameCount = 0;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      alpha: false,
      stencil: false,
      powerPreference: "high-performance",
    });
    this.renderer.setClearColor(0x050104, 1);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = !this.isMobile;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
  }

  initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#040103");
    this.scene.fog = new THREE.FogExp2(0x080105, 0.018);
    this.camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80);

    // Image Based Lighting.
    this.scene.environment = createEnvironment(this.renderer);
    this.scene.environmentIntensity = 0.6;

    // Oświetlenie i miękki cień.
    this.lights = createLights(this.scene, { shadows: !this.isMobile, shadowSize: this.isMobile ? 512 : 1536 });

    // Wspólne uniformy.
    this.petalMaterial = createPetalMaterial(this.timeUniform, this.windUniform, this.lowPower);
    this.sparkleMaterial = createSparkleMaterial(this.timeUniform, this.burstUniform);
    this.sparkleMaterial.uniforms.uPixelRatio.value = this.pixelRatio;
    this.floatingPetalMaterial = createFloatingPetalMaterial();
    this.stemMaterial = createStemMaterial();
    this.leafTexture = createLeafTexture();
    this.leafMaterial = createLeafMaterial(this.leafTexture);
    this.ribbonTexture = createRibbonTexture();
    this.ribbonMaterial = createRibbonMaterial(this.ribbonTexture);

    // Bukiet.
    this.bouquet = new THREE.Group();
    this.bouquet.name = "bouquet";
    this.scene.add(this.bouquet);

    // Łodygi, liście i gałązki (instancing).
    const foliage = createFoliage({
      leafMaterial: this.leafMaterial,
      stemMaterial: this.stemMaterial,
      flowers: FLOWER_DEFS.map((f) => ({ position: new THREE.Vector3(...f.pos), scale: f.scale })),
    });
    this.foliage = foliage;
    this.bouquet.add(foliage.group);

    // Piwonie.
    const peoniesGroup = new THREE.Group();
    peoniesGroup.name = "peonies";
    this.bouquet.add(peoniesGroup);
    this.flowers = [];
    FLOWER_DEFS.forEach((def, index) => {
      const peony = createPeony({
        seed: def.seed,
        palette: PEONY_PALETTES[def.palette],
        kind: def.kind,
        scale: def.scale,
        sparkleMaterial: this.sparkleMaterial,
        sparkleCount: Math.round(def.sparkles * (this.lowPower ? 0.55 : 1)),
        petalMaterial: this.petalMaterial,
        petalLift: def.lift,
      });
      peony.group.position.set(...def.pos);
      peony.group.rotation.set(...def.rot);
      peoniesGroup.add(peony.group);
      this.flowers.push({
        ...peony,
        def,
        basePos: new THREE.Vector3(...def.pos),
        baseRot: new THREE.Euler(...def.rot),
        baseScale: def.scale,
        phase: index * 1.371 + 0.4,
        index,
      });
      peony.group.traverse((child) => {
        if (child.isMesh) this.clickables.push(child);
      });
    });

    // Wstążka, kokarda i bilecik.
    this.ribbon = createRibbon({
      material: this.ribbonMaterial,
      sparkleMaterial: this.sparkleMaterial,
      tagPosition: new THREE.Vector3(0.66, -1.66, 0.7),
    });
    this.bouquet.add(this.ribbon.group);
    this.ribbon.tagBasePos = this.ribbon.tag.position.clone();
    this.ribbon.tagBaseRotZ = this.ribbon.tag.rotation.z;
    this.ribbon.ribbons.forEach((mesh) => this.clickables.push(mesh));

    // Tło: ray marching + smugi światła. Na telefonie mniej kroków.
    this.backdrop = createRaymarchBackdrop(this.timeUniform, this.burstUniform, this.lowPower ? 7 : 20);
    this.scene.add(this.backdrop.mesh);
    this.shafts = createLightShafts(this.timeUniform);
    this.scene.add(this.shafts);

    // Płatki i pyłki.
    this.floatingPetals = createFloatingPetals(this.floatingPetalMaterial, this.lowPower ? 14 : 28);
    this.scene.add(this.floatingPetals.mesh);
    this.dust = createDust(this.timeUniform, this.pixelRatio, this.lowPower ? 130 : 300);
    this.scene.add(this.dust.points);
  }

  initPostprocessing() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    // Depth of Field – miękkie tło i pierwszy plan.
    this.useDof = !this.lowPower;
    if (this.useDof) {
      this.bokehPass = new BokehPass(this.scene, this.camera, {
        focus: 12.5,
        aperture: 0.0023,
        maxblur: 0.012,
      });
      this.composer.addPass(this.bokehPass);
    }

    // Bloom – różowa poświata kwiatów i wstążki.
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.52, 0.68, 0.7);
    this.composer.addPass(this.bloomPass);

    // Wygładzanie krawędzi (FXAA). Na telefonie zbędne – dodaje tylko koszt.
    if (!this.lowPower) {
      this.fxaaPass = new ShaderPass(FXAAShader);
      this.composer.addPass(this.fxaaPass);
    }

    // Ostateczna korekta barw, winieta, ziarno.
    this.gradePass = new ShaderPass(FINAL_GRADE_SHADER);
    this.composer.addPass(this.gradePass);

    // Tone mapping + przestrzeń kolorów sRGB.
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);
  }

  resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const aspect = width / height;

    const refreshedDpr = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio) * this.qualityScale;
    if (Math.abs(refreshedDpr - this.pixelRatio) > 0.001) {
      this.pixelRatio = refreshedDpr;
      this.renderer.setPixelRatio(this.pixelRatio);
      this.composer.setPixelRatio(this.pixelRatio);
      this.sparkleMaterial.uniforms.uPixelRatio.value = this.pixelRatio;
      this.dust.material.uniforms.uPixelRatio.value = this.pixelRatio;
    }

    this.renderer.setSize(width, height, false);
    this.composer.setSize(width, height);
    this.camera.aspect = aspect;

    // Dobór kadru: bukiet zajmuje ok. 65–72% wysokości i jest nieco nad środkiem,
    // żeby nie nachodził na licznik.
    let visibleHeight;
    if (aspect > 1.25) visibleHeight = height < 820 ? 7.05 : 6.5;
    else visibleHeight = 6.6;
    const minVisibleWidth = aspect < 0.75 ? 3.95 : 4.24;
    let visibleWidth = visibleHeight * aspect;
    if (visibleWidth < minVisibleWidth) {
      visibleHeight = minVisibleWidth / aspect;
      visibleWidth = minVisibleWidth;
    }
    const halfFovTan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
    const baseZ = visibleHeight / 2 / halfFovTan;
    const centerFrac = aspect < 0.75 ? 0.455 : aspect < 1.1 ? 0.458 : 0.475;
    const targetY = -0.1 + (centerFrac - 0.5) * visibleHeight;

    this.basePosition.set(0, targetY + 0.14, baseZ);
    this.baseLook.set(0, targetY, 0.05);
    this.baseVisibleHeight = visibleHeight;

    this.camera.updateProjectionMatrix();

    this.backdrop.material.uniforms.uAspect.value = aspect;
    this.gradePass.uniforms.uResolution.value.set(width * this.pixelRatio, height * this.pixelRatio);
    if (this.fxaaPass) {
      this.fxaaPass.material.uniforms.resolution.value.set(1 / (width * this.pixelRatio), 1 / (height * this.pixelRatio));
    }
  }

  bindEvents() {
    this.onPointerMove = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
      this.mouseTarget.set(clamp(nx, -1, 1), clamp(ny, -1, 1));

      // Szybki test tylko bileciku – zmiana kursora i podświetlenie.
      this.pointerNdc.set(nx, ny);
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);
      const hoveringTag = this.raycaster.intersectObject(this.ribbon.tag, false).length > 0;
      this.tagHoverTarget = hoveringTag ? 1 : 0;
      this.canvas.style.cursor = hoveringTag ? "pointer" : "default";
    };

    this.onPointerLeave = () => {
      this.mouseTarget.set(0, 0);
      this.tagHoverTarget = 0;
      this.canvas.style.cursor = "default";
    };

    this.onPointerDown = (event) => {
      if (event.button > 0) return;
      this.pointerDown = { x: event.clientX, y: event.clientY, time: performance.now() };
    };

    this.onPointerCancel = () => {
      this.pointerDown = null;
    };

    this.onPointerUp = (event) => {
      if (!this.pointerDown) return;
      const dist = Math.hypot(event.clientX - this.pointerDown.x, event.clientY - this.pointerDown.y);
      const elapsed = performance.now() - this.pointerDown.time;
      this.pointerDown = null;
      if (dist > 8 || elapsed > 650) return;

      const rect = this.canvas.getBoundingClientRect();
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
      this.pointerNdc.set(nx, ny);
      this.raycaster.setFromCamera(this.pointerNdc, this.camera);

      if (this.raycaster.intersectObject(this.ribbon.tag, false).length > 0) {
        this.callbacks.onTagClick?.();
        return;
      }

      const hits = this.raycaster.intersectObjects(this.clickables, false);
      if (hits.length > 0) {
        this.triggerBloom();
        this.callbacks.onBloom?.();
      }
    };

    this.onResize = () => this.resize();
    this.onVisibility = () => {
      if (document.hidden) {
        this.lastFrame = 0;
      }
    };

    this.canvas.addEventListener("pointermove", this.onPointerMove, { passive: true });
    this.canvas.addEventListener("pointerleave", this.onPointerLeave, { passive: true });
    this.canvas.addEventListener("pointerdown", this.onPointerDown, { passive: true });
    this.canvas.addEventListener("pointerup", this.onPointerUp, { passive: true });
    this.canvas.addEventListener("pointercancel", this.onPointerCancel, { passive: true });
    window.addEventListener("resize", this.onResize);
    document.addEventListener("visibilitychange", this.onVisibility);
  }

  triggerBloom() {
    this.burstAt = this.timeUniform.value;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.startClock = this.timeUniform.value;
    this.lastFrame = 0;
    this.rafId = requestAnimationFrame((now) => this.tick(now));
  }

  tick(nowMs) {
    if (!this.isRunning) return;
    this.rafId = requestAnimationFrame((now) => this.tick(now));

    const now = nowMs / 1000;
    let dt = this.lastFrame ? now - this.lastFrame : 1 / 60;
    this.lastFrame = now;
    dt = Math.min(dt, 0.05);

    // Adaptacyjna jakość: jeśli średnio trzymamy mniej niż ~36 kl./s,
    // obniżamy rozdzielczość rysowania (maksymalnie do 0,55).
    this.frameTimeAvg += (dt - this.frameTimeAvg) * 0.05;
    this.frameCount++;
    if (this.frameCount > 45) {
      this.frameCount = 0;
      if (this.frameTimeAvg > 1 / 36 && this.qualityScale > 0.56) {
        this.qualityScale = Math.max(0.55, this.qualityScale - 0.15);
        this.resize();
      }
    }

    const t = now - this.sceneStartTime;
    this.timeUniform.value = t;

    // Energia kliknięcia (wygasa w ok. 1,5 s).
    const age = t - this.burstAt;
    const burst = age >= 0 ? Math.exp(-age * 2.15) : 0;
    this.burstUniform.value = burst;
    this.gradePass.uniforms.uFlash.value = burst;
    this.gradePass.uniforms.uTime.value = t;
    this.dust.material.uniforms.uBurst.value = burst;

    this.windUniform.value = 0.42 + Math.sin(t * 0.65) * 0.18 + burst * 0.85;

    // Delikatny ruch bukietu.
    this.bouquet.rotation.y = Math.sin(t * 0.21) * 0.012;
    this.bouquet.rotation.z = Math.sin(t * 0.34) * 0.009 + Math.sin(t * 0.17 + 0.6) * 0.006 + burst * 0.012;
    this.bouquet.rotation.x = Math.sin(t * 0.27) * 0.006;
    this.bouquet.position.y = Math.sin(t * 0.55) * 0.018 + burst * 0.035;

    // Piwonie: oddech, kołysanie i „rozkwitanie” po kliknięciu.
    for (const flower of this.flowers) {
      const p = flower.phase;
      const openFactor = flower.def.kind === "bud" ? 1.25 : 1.0 + (flower.index === 0 ? 0.25 : 0);
      const breathe = Math.sin(t * 0.72 + p) * 0.012;
      const sway = Math.sin(t * 0.51 + p * 1.31) * 0.016;
      flower.group.rotation.x = flower.baseRot.x + breathe - burst * 0.07 * openFactor;
      flower.group.rotation.z = flower.baseRot.z + sway - burst * 0.025 * Math.cos(p) * openFactor;
      flower.group.rotation.y = flower.baseRot.y + Math.sin(t * 0.43 + p * 0.7) * 0.012;
      const scale = flower.baseScale * (1 + Math.sin(t * 0.84 + p * 1.7) * 0.012 + burst * 0.065 * openFactor);
      flower.group.scale.setScalar(scale);
    }

    // Bilecik: delikatne kołysanie i podświetlenie pod kursorem.
    this.tagHover += (this.tagHoverTarget - this.tagHover) * Math.min(1, dt * 9);
    const tag = this.ribbon.tag;
    tag.position.y = this.ribbon.tagBasePos.y + Math.sin(t * 1.05) * 0.012;
    tag.position.x = this.ribbon.tagBasePos.x + Math.sin(t * 0.7 + 0.8) * 0.008;
    tag.rotation.z = this.ribbon.tagBaseRotZ + Math.sin(t * 0.95 + 0.4) * 0.022 + this.tagHover * 0.05;
    tag.rotation.y = -0.13 + this.tagHover * 0.12;
    tag.scale.setScalar(1 + this.tagHover * 0.055);
    const tagGlow = 1 + this.tagHover * 0.28 + burst * 0.08;
    this.ribbon.tagMaterial.color.setRGB(tagGlow, tagGlow, tagGlow);

    // Płatki i pyłki.
    this.floatingPetals.update(t, dt, burst);

    // Światła reagują na kliknięcie.
    this.lights.rimLeft.intensity = 24 + burst * 18;
    this.lights.rimRight.intensity = 18 + burst * 15;
    this.lights.fillFront.intensity = 4.5 + burst * 5;
    this.lights.key.intensity = 155 + burst * 30;

    // Kamera: sekwencja otwarcia (zbliżenie na różę → cały bukiet),
    // potem spokojny oddech i lekka paralaksa za myszą.
    // Sekwencja otwarcia liczy się od pierwszej w pełni narysowanej klatki,
    // więc kompilacja shaderów ani ukrywanie ekranu startowego nie „zjadają” zbliżenia.
    const elapsed = t - this.startClock;
    const introProgress = this.reducedMotion ? 1 : this.firstFrameDone ? clamp((elapsed - 0.45) / 2.0, 0, 1) : 0;
    const ie = easeInOutCubic(introProgress);

    const smooth = 1 - Math.exp(-dt * 3.2);
    this.mouseSmooth.x += (this.mouseTarget.x - this.mouseSmooth.x) * smooth;
    this.mouseSmooth.y += (this.mouseTarget.y - this.mouseSmooth.y) * smooth;

    const parallaxX = this.mouseSmooth.x * 0.22;
    const parallaxY = this.mouseSmooth.y * 0.08;

    const idleX = Math.sin(t * 0.23) * 0.04 * (1 - ie);
    const idleY = Math.sin(t * 0.19 + 1.0) * 0.025 * (1 - ie);
    const breatheZ = Math.sin(t * 0.31) * 0.055;

    const camStartX = 0.03;
    const camStartY = 0.93;
    const camStartZ = 4.75;
    const camEndX = parallaxX;
    const camEndY = this.basePosition.y + parallaxY;
    const camEndZ = this.basePosition.z + breatheZ - burst * 1.05;

    this.camera.position.set(
      lerp(camStartX, camEndX, ie) + idleX,
      lerp(camStartY, camEndY, ie) + idleY,
      lerp(camStartZ, camEndZ, ie)
    );

    this.lookTarget.set(
      lerp(this.heroFocus.x, this.baseLook.x + parallaxX * 0.35, ie),
      lerp(this.heroFocus.y, this.baseLook.y + parallaxY * 0.35, ie) + burst * 0.14 + Math.sin(t * 0.4) * 0.01,
      lerp(this.heroFocus.z, this.baseLook.z, ie)
    );
    this.camera.lookAt(this.lookTarget);

    if (this.useDof && this.bokehPass) {
      const focusPoint = this._focusPoint || (this._focusPoint = new THREE.Vector3());
      focusPoint.set(
        lerp(this.heroFocus.x, 0.0, ie),
        lerp(this.heroFocus.y, 0.35, ie) + burst * 0.12,
        lerp(this.heroFocus.z, 0.48, ie)
      );
      this.bokehPass.uniforms.focus.value = this.camera.position.distanceTo(focusPoint) + 0.12;
    }

    this.composer.render(dt);

    if (!this.firstFrameDone) {
      this.firstFrameDone = true;
      // Start licznika animacji w chwili zakończenia pierwszej klatki.
      this.startClock = performance.now() / 1000 - this.sceneStartTime;
      this.callbacks.onFirstFrame?.();
    }
  }
}
