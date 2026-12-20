import * as THREE from 'three';
import { createSoftGlowTexture } from './proceduralTextures';
import type { DisposableResource } from './worldModels';

export interface ShootingStarItem {
  line: THREE.Line;
  positions: Float32Array;
  origin: THREE.Vector3;
  velocity: THREE.Vector3;
  age: number;
  lifetime: number;
  delay: number;
  length: number;
  material: THREE.LineBasicMaterial;
}

export interface BackgroundAtmosphereRig {
  group: THREE.Group;
  skyMaterial: THREE.ShaderMaterial;
  starMaterial: THREE.ShaderMaterial;
  dustMaterial: THREE.ShaderMaterial;
  stars: THREE.Points;
  dust: THREE.Points;
  horizonRings: THREE.Mesh[];
  waveMaterial: THREE.ShaderMaterial;
  auroraArcs: THREE.Group;
  horizonGlow: THREE.Mesh;
  shootingStars: ShootingStarItem[];
  update: (
    elapsed: number,
    dt: number,
    mouseX: number,
    mouseY: number,
    slideIndex: number,
    exploreMode: boolean,
    animateMotion: boolean
  ) => void;
}

// Per-slide subtle cosmic palette accents (primary aurora, secondary aurora)
const SLIDE_PALETTES: ReadonlyArray<{ a: THREE.Color; b: THREE.Color }> = [
  { a: new THREE.Color(0x00f0ff), b: new THREE.Color(0xff2e93) }, // Portfolio: cyan + magenta
  { a: new THREE.Color(0x38bdf8), b: new THREE.Color(0x8a2be2) }, // Skills: sky + violet
  { a: new THREE.Color(0x00f5d4), b: new THREE.Color(0x6366f1) }, // Projects: aqua + indigo
  { a: new THREE.Color(0x22d3ee), b: new THREE.Color(0xf472b6) }, // Endorsements: cyan + rose
  { a: new THREE.Color(0x818cf8), b: new THREE.Color(0xc084fc) }, // Contact: indigo + purple
  { a: new THREE.Color(0x00f0ff), b: new THREE.Color(0xa855f7) }, // Resume: cyan + orchid
];

const _colorLerpA = new THREE.Color(0x00f0ff);
const _colorLerpB = new THREE.Color(0xff2e93);
const _tempVec = new THREE.Vector3();

// Deterministic pseudo-random helper so star layouts are consistent across renders
function seededRandom(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function buildBackgroundAtmosphere(
  groundY: number,
  isLowPowerDevice: boolean,
  disposables: DisposableResource[]
): BackgroundAtmosphereRig {
  const group = new THREE.Group();

  // 1. Custom GLSL Deep-Space Nebula & Aurora Sky Dome
  const skyGeo = new THREE.SphereGeometry(95, 36, 24);
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(0x00f0ff) },
      uColorB: { value: new THREE.Color(0xff2e93) },
      uColorDeep: { value: new THREE.Color(0x050611) },
      uColorMid: { value: new THREE.Color(0x160c32) },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uExplore: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uColorDeep;
      uniform vec3 uColorMid;
      uniform vec2 uMouse;
      uniform float uExplore;

      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = rot * p * 2.02;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float elev = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        float horizonBand = exp(-pow(abs(d.y + 0.06) * 4.2, 2.0));

        // Base cosmic vertical gradient
        vec3 col = mix(uColorDeep, uColorMid, smoothstep(0.15, 0.62, 1.0 - abs(d.y)));

        // Spherical UV coordinates for seamless nebula clouds
        float angle = atan(d.x, d.z) + uMouse.x * 0.14;
        vec2 p = vec2(angle * 1.45, d.y * 2.6 + uMouse.y * 0.1);
        float t = uTime * 0.055;

        // Domain-warped nebula filaments
        float n1 = fbm(p + vec2(t, -t * 0.4));
        float n2 = fbm(p * 1.35 + vec2(n1 * 1.6 - t * 0.5, n1 * 0.8 + t * 0.35));
        float nebula = smoothstep(0.32, 0.88, n2);

        // Flowing aurora ribbon across the upper back horizon
        float backMask = smoothstep(-0.2, 0.95, -d.z + uExplore * 1.2);
        float auroraWave = sin(angle * 2.6 + t * 3.8 + n1 * 3.2) * 0.13;
        float auroraDist = abs(d.y - (0.16 + auroraWave));
        float aurora = exp(-auroraDist * 7.8) * (0.45 + 0.55 * n1) * (0.45 + 0.55 * backMask);

        // Second thinner high-altitude ribbon
        float auroraWave2 = cos(angle * 1.9 - t * 2.9 + n2 * 2.4) * 0.16;
        float auroraDist2 = abs(d.y - (0.34 + auroraWave2));
        float aurora2 = exp(-auroraDist2 * 10.5) * n2 * 0.55;

        // Deep glowing galactic band sweeping diagonally
        float galaxyPlane = exp(-pow((d.y * 0.8 + d.x * 0.38 - 0.08) * 3.8, 2.0));
        float galaxyCloud = galaxyPlane * smoothstep(0.28, 0.92, fbm(p * 2.2 - vec2(t * 0.3, 0.0)));

        // Subtle color mixing across nebula and aurora ribbons
        vec3 nebColor = mix(uColorMid, uColorA, smoothstep(0.3, 0.85, n1));
        nebColor = mix(nebColor, uColorB, smoothstep(0.45, 0.95, n2) * 0.7);

        col += nebColor * nebula * (0.28 + 0.22 * horizonBand);
        col += mix(uColorA, vec3(0.4, 0.96, 1.0), 0.35) * aurora * 0.38;
        col += mix(uColorB, vec3(0.65, 0.32, 1.0), 0.45) * aurora2 * 0.34;
        col += mix(uColorB, uColorA, 0.55) * galaxyCloud * 0.24;

        // Soft glowing horizon mist blending into ground fog
        col += mix(vec3(0.28, 0.1, 0.48), uColorA * 0.55, 0.5 + 0.5 * sin(angle)) * horizonBand * 0.28;

        // Gentle upper sky darkening so foreground typography stays razor-legible
        float topVignette = smoothstep(0.95, 0.2, d.y);
        col *= mix(0.62, 1.0, topVignette);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMaterial);
  skyDome.renderOrder = -10;
  group.add(skyDome);
  disposables.push(skyGeo, skyMaterial);

  // 2. Soft Luminous Horizon Backdrop Glow behind the central stage
  const glowTex = createSoftGlowTexture('rgba(0, 240, 255, 0.38)', 'rgba(138, 43, 226, 0.18)');
  const horizonGlowGeo = new THREE.PlaneGeometry(58, 28);
  const horizonGlowMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const horizonGlow = new THREE.Mesh(horizonGlowGeo, horizonGlowMat);
  horizonGlow.position.set(0, 3.8, -28);
  group.add(horizonGlow);
  disposables.push(glowTex, horizonGlowGeo, horizonGlowMat);

  // 3. Multi-layered Circular Glowing Twinkling Starfield (Custom ShaderMaterial)
  const starCount = isLowPowerDevice ? 850 : 2400;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const starSizes = new Float32Array(starCount);
  const starPhases = new Float32Array(starCount);

  const starPalette = [
    new THREE.Color(0xe0f7ff), // crisp icy white-cyan
    new THREE.Color(0x00f0ff), // neon cyan
    new THREE.Color(0xc4b5fd), // soft lavender
    new THREE.Color(0xff99cc), // soft rose-magenta
    new THREE.Color(0xfef08a), // warm starlight gold
    new THREE.Color(0xffffff), // pure starlight
  ];

  for (let i = 0; i < starCount; i++) {
    const r = 24 + seededRandom(i * 3 + 1) * 56;
    const theta = seededRandom(i * 3 + 2) * Math.PI * 2;
    const phi = Math.acos(2 * seededRandom(i * 3 + 3) - 1);

    // Keep most stars above or near the horizon for richer sky density
    const yRaw = Math.cos(phi) * r;
    starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    starPositions[i * 3 + 1] = yRaw < -4 ? -yRaw * 0.65 - 2 : yRaw;
    starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;

    const tint = starPalette[i % starPalette.length];
    const bright = 0.72 + seededRandom(i * 5 + 7) * 0.35;
    starColors[i * 3] = tint.r * bright;
    starColors[i * 3 + 1] = tint.g * bright;
    starColors[i * 3 + 2] = tint.b * bright;

    // Mix of delicate pinpoint stars and occasional brighter hero stars
    const isHeroStar = seededRandom(i * 7 + 13) > 0.94;
    starSizes[i] = isHeroStar
      ? 2.8 + seededRandom(i * 11) * 2.2
      : 0.75 + seededRandom(i * 13) * 1.45;
    starPhases[i] = seededRandom(i * 17) * Math.PI * 2;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhases, 1));

  const starMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vTwinkle;
      uniform float uTime;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vTwinkle = 0.58 + 0.42 * sin(uTime * (1.2 + mod(aPhase, 1.8)) + aPhase * 6.2831);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (190.0 / max(10.0, -mvPosition.z));
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec2 uv = gl_PointCoord - 0.5;
        float dist = length(uv);
        if (dist > 0.5) discard;

        // Sharp radiant core + soft airy halo
        float core = exp(-dist * dist * 42.0);
        float halo = exp(-dist * 7.2) * 0.55;
        float alpha = (core + halo) * vTwinkle;

        // Subtle cross-flare on bright stars
        float flare = max(0.0, 1.0 - abs(uv.x) * 14.0) * max(0.0, 1.0 - abs(uv.y) * 3.8)
                    + max(0.0, 1.0 - abs(uv.y) * 14.0) * max(0.0, 1.0 - abs(uv.x) * 3.8);
        alpha += flare * 0.14 * vTwinkle;

        gl_FragColor = vec4(vColor * (1.0 + core * 0.6), clamp(alpha, 0.0, 1.0));
      }
    `,
  });

  const stars = new THREE.Points(starGeo, starMaterial);
  group.add(stars);
  disposables.push(starGeo, starMaterial);

  // 4. Drifting Foreground / Midground Luminous Bokeh Dust Motes
  const dustCount = isLowPowerDevice ? 110 : 280;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustColors = new Float32Array(dustCount * 3);
  const dustPhases = new Float32Array(dustCount);

  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (seededRandom(i * 19 + 5) - 0.5) * 42;
    dustPositions[i * 3 + 1] = groundY + 0.6 + seededRandom(i * 23 + 9) * 16;
    dustPositions[i * 3 + 2] = (seededRandom(i * 29 + 3) - 0.5) * 38 - 4;
    const c = i % 3 === 0 ? SLIDE_PALETTES[0].a : i % 3 === 1 ? SLIDE_PALETTES[0].b : new THREE.Color(0x9b5de5);
    dustColors[i * 3] = c.r;
    dustColors[i * 3 + 1] = c.g;
    dustColors[i * 3 + 2] = c.b;
    dustPhases[i] = seededRandom(i * 31) * Math.PI * 2;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeo.setAttribute('color', new THREE.BufferAttribute(dustColors, 3));
  dustGeo.setAttribute('aPhase', new THREE.BufferAttribute(dustPhases, 1));

  const dustMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexColors: true,
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: `
      attribute float aPhase;
      varying vec3 vColor;
      varying float vAlpha;
      uniform float uTime;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vec3 p = position;
        p.y += sin(uTime * 0.45 + aPhase) * 0.55;
        p.x += cos(uTime * 0.3 + aPhase * 1.3) * 0.42;
        vAlpha = 0.22 + 0.22 * sin(uTime * 0.9 + aPhase * 2.0);
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = (22.0 + 18.0 * fract(aPhase)) * uPixelRatio / max(6.0, -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        float soft = pow(1.0 - d * 2.0, 2.2);
        gl_FragColor = vec4(vColor, soft * vAlpha);
      }
    `,
  });

  const dust = new THREE.Points(dustGeo, dustMaterial);
  group.add(dust);
  disposables.push(dustGeo, dustMaterial);

  // 5. Luminous Concentric Floor Horizon Energy Rings + Expanding Pulse Wave Shader
  const waveGeo = new THREE.PlaneGeometry(78, 78);
  const waveMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new THREE.Color(0x00f0ff) },
      uColorB: { value: new THREE.Color(0x8a2be2) },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uColorA;
      uniform vec3 uColorB;

      void main() {
        vec2 centered = (vUv - 0.5) * 2.0;
        float r = length(centered);
        if (r > 1.0) discard;

        // Subtle repeating expanding sonar/energy ripples
        float wave1 = sin((r * 16.0) - uTime * 1.65);
        float pulse = smoothstep(0.92, 1.0, wave1);

        // Crisp concentric orbital floor rings
        float ring1 = smoothstep(0.008, 0.0, abs(r - 0.24));
        float ring2 = smoothstep(0.007, 0.0, abs(r - 0.44));
        float ring3 = smoothstep(0.006, 0.0, abs(r - 0.68));
        float ring4 = smoothstep(0.005, 0.0, abs(r - 0.88));
        float rings = (ring1 + ring2 * 0.85 + ring3 * 0.65 + ring4 * 0.45);

        // Subtle polar radial spokes
        float angle = atan(centered.y, centered.x);
        float spokes = smoothstep(0.992, 1.0, cos(angle * 12.0)) * smoothstep(0.18, 0.25, r) * (1.0 - smoothstep(0.82, 0.96, r));

        float fade = (1.0 - smoothstep(0.65, 1.0, r)) * smoothstep(0.04, 0.14, r);
        vec3 col = mix(uColorA, uColorB, r);
        float intensity = (pulse * 0.22 + rings * 0.42 + spokes * 0.16) * fade;

        gl_FragColor = vec4(col, intensity);
      }
    `,
  });
  const wavePlane = new THREE.Mesh(waveGeo, waveMaterial);
  wavePlane.rotation.x = -Math.PI / 2;
  wavePlane.position.y = groundY + 0.015;
  group.add(wavePlane);
  disposables.push(waveGeo, waveMaterial);

  const horizonRings: THREE.Mesh[] = [];
  const ringConfigs = [
    { r: 16.5, tube: 0.035, color: 0x00f0ff, opacity: 0.28, y: groundY + 0.06 },
    { r: 23.0, tube: 0.028, color: 0x8a2be2, opacity: 0.24, y: groundY + 0.06 },
    { r: 30.5, tube: 0.045, color: 0xff2e93, opacity: 0.18, y: groundY + 0.08 },
  ];
  ringConfigs.forEach((cfg) => {
    const rGeo = new THREE.TorusGeometry(cfg.r, cfg.tube, 8, 128);
    const rMat = new THREE.MeshBasicMaterial({
      color: cfg.color,
      transparent: true,
      opacity: cfg.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(rGeo, rMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = cfg.y;
    group.add(ring);
    horizonRings.push(ring);
    disposables.push(rGeo, rMat);
  });

  // 6. Sweeping Distant Celestial Aurora Arcs framing the horizon
  const auroraArcs = new THREE.Group();
  const arcConfigs = [
    { r: 26, tube: 0.08, color: 0x00f0ff, opacity: 0.16, rotX: 0.32, rotY: 0.25, rotZ: 0.18, y: 1.5, z: -12 },
    { r: 32, tube: 0.06, color: 0xff2e93, opacity: 0.14, rotX: -0.22, rotY: -0.35, rotZ: -0.14, y: 2.8, z: -15 },
    { r: 38, tube: 0.05, color: 0x8a2be2, opacity: 0.18, rotX: 0.45, rotY: 0.1, rotZ: 0.3, y: 0.8, z: -18 },
  ];
  arcConfigs.forEach((arc) => {
    const aGeo = new THREE.TorusGeometry(arc.r, arc.tube, 10, 120, Math.PI * 1.15);
    const aMat = new THREE.MeshBasicMaterial({
      color: arc.color,
      transparent: true,
      opacity: arc.opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(aGeo, aMat);
    mesh.rotation.set(arc.rotX, arc.rotY, arc.rotZ);
    mesh.position.set(0, arc.y, arc.z);
    auroraArcs.add(mesh);
    disposables.push(aGeo, aMat);
  });
  group.add(auroraArcs);

  // 7. Subtle Occasional Shooting Stars gliding across the upper sky
  const shootingStars: ShootingStarItem[] = [];
  const shootingCount = 3;
  const resetShootingStar = (s: ShootingStarItem, initial: boolean) => {
    const startX = (Math.random() - 0.5) * 44;
    const startY = 12 + Math.random() * 14;
    const startZ = -26 - Math.random() * 20;
    s.origin.set(startX, startY, startZ);
    const dirX = Math.random() > 0.5 ? 1 : -1;
    s.velocity.set(dirX * (14 + Math.random() * 8), -(5 + Math.random() * 4), 2.5);
    s.age = 0;
    s.lifetime = 1.1 + Math.random() * 0.7;
    s.delay = initial ? 1.5 + Math.random() * 4.5 : 3.5 + Math.random() * 6.5;
    s.length = 4.2 + Math.random() * 3.0;
    s.material.opacity = 0;
  };

  for (let i = 0; i < shootingCount; i++) {
    const positions = new Float32Array(6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: i === 0 ? 0xe0f7ff : i === 1 ? 0x00f0ff : 0xff99cc,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    group.add(line);
    disposables.push(geo, mat);

    const item: ShootingStarItem = {
      line,
      positions,
      origin: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      age: 0,
      lifetime: 1.4,
      delay: 2 + i * 2.8,
      length: 5.5,
      material: mat,
    };
    resetShootingStar(item, true);
    shootingStars.push(item);
  }

  const update = (
    elapsed: number,
    dt: number,
    mouseX: number,
    mouseY: number,
    slideIndex: number,
    exploreMode: boolean,
    animateMotion: boolean
  ) => {
    const targetPalette = SLIDE_PALETTES[slideIndex] ?? SLIDE_PALETTES[0];
    const colorAlpha = 1 - Math.exp(-2.2 * dt);

    _colorLerpA.lerp(targetPalette.a, colorAlpha);
    _colorLerpB.lerp(targetPalette.b, colorAlpha);

    skyMaterial.uniforms.uColorA.value.copy(_colorLerpA);
    skyMaterial.uniforms.uColorB.value.copy(_colorLerpB);
    skyMaterial.uniforms.uMouse.value.x = THREE.MathUtils.lerp(
      skyMaterial.uniforms.uMouse.value.x,
      mouseX,
      colorAlpha
    );
    skyMaterial.uniforms.uMouse.value.y = THREE.MathUtils.lerp(
      skyMaterial.uniforms.uMouse.value.y,
      mouseY,
      colorAlpha
    );
    skyMaterial.uniforms.uExplore.value = THREE.MathUtils.lerp(
      skyMaterial.uniforms.uExplore.value,
      exploreMode ? 1.0 : 0.0,
      colorAlpha
    );

    waveMaterial.uniforms.uColorA.value.copy(_colorLerpA);
    waveMaterial.uniforms.uColorB.value.copy(_colorLerpB);

    if (animateMotion) {
      skyMaterial.uniforms.uTime.value = elapsed;
      starMaterial.uniforms.uTime.value = elapsed;
      dustMaterial.uniforms.uTime.value = elapsed;
      waveMaterial.uniforms.uTime.value = elapsed;

      stars.rotation.y = elapsed * 0.014;
      dust.rotation.y = -elapsed * 0.02;
      auroraArcs.rotation.y = Math.sin(elapsed * 0.14) * 0.12;
      auroraArcs.rotation.z = Math.cos(elapsed * 0.11) * 0.05;

      // Subtle breathing scale on the horizon rings
      horizonRings.forEach((ring, idx) => {
        const s = 1 + Math.sin(elapsed * 0.8 + idx * 1.4) * 0.015;
        ring.scale.set(s, s, 1);
      });

      // Subtle horizon glow tracking
      horizonGlow.position.x = mouseX * -2.2;
      horizonGlow.scale.setScalar(1 + Math.sin(elapsed * 0.7) * 0.04);

      // Update shooting stars with zero allocations
      for (let i = 0; i < shootingStars.length; i++) {
        const s = shootingStars[i];
        if (s.delay > 0) {
          s.delay -= dt;
          s.material.opacity = 0;
          continue;
        }
        s.age += dt;
        const t = s.age / s.lifetime;
        if (t >= 1) {
          resetShootingStar(s, false);
          continue;
        }
        // Head position
        const hx = s.origin.x + s.velocity.x * s.age;
        const hy = s.origin.y + s.velocity.y * s.age;
        const hz = s.origin.z + s.velocity.z * s.age;

        _tempVec.copy(s.velocity).normalize().multiplyScalar(s.length);
        const pos = s.positions;
        pos[0] = hx;
        pos[1] = hy;
        pos[2] = hz;
        pos[3] = hx - _tempVec.x;
        pos[4] = hy - _tempVec.y;
        pos[5] = hz - _tempVec.z;
        s.line.geometry.attributes.position.needsUpdate = true;

        // Smooth fade-in then fade-out envelope
        s.material.opacity = Math.sin(t * Math.PI) * 0.88;
      }
    }
  };

  return {
    group,
    skyMaterial,
    starMaterial,
    dustMaterial,
    stars,
    dust,
    horizonRings,
    waveMaterial,
    auroraArcs,
    horizonGlow,
    shootingStars,
    update,
  };
}
