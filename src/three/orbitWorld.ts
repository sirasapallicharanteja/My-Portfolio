import * as THREE from 'three';
import {
  AI_PLATFORMS,
  HIGHLIGHTS,
  PROFILE,
  PROJECTS,
  SKILLS,
} from '../data/portfolioData';
import type { DisposableResource } from './worldModels';

export interface OrbitCardItem {
  id: string;
  kind: 'Project' | 'Work' | 'Tool';
  title: string;
  subtitle: string;
  description: string;
  accentHex: string;
}

export interface OrbitingNode {
  mesh: THREE.Group;
  planetMesh: THREE.Mesh;
  moonPivot?: THREE.Group;
  labelGroup: THREE.Group;
  hitMeshes: THREE.Mesh[];
  radius: number;
  baseAngle: number;
  speed: number;
  tiltX: number;
  tiltZ: number;
  spinSpeed: number;
  item: OrbitCardItem;
}

export interface OrbitWorldRig {
  root: THREE.Group;
  sunCore: THREE.Mesh;
  sunCorona: THREE.Mesh;
  centerpiece: THREE.Group;
  nodes: OrbitingNode[];
  hitMeshes: THREE.Mesh[];
}

function createSolarNameplateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 1408;
  const h = 400;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, w, h);

    // High-contrast dark solar obsidian badge so letters pop unmistakably
    ctx.fillStyle = 'rgba(4, 6, 15, 0.96)';
    ctx.beginPath();
    ctx.roundRect(18, 18, w - 36, h - 36, 36);
    ctx.fill();

    // Solar gold-to-cyan border
    const borderGrad = ctx.createLinearGradient(0, 0, w, 0);
    borderGrad.addColorStop(0, '#00F0FF');
    borderGrad.addColorStop(0.5, '#FACC15');
    borderGrad.addColorStop(1, '#FF2E93');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.roundRect(18, 18, w - 36, h - 36, 36);
    ctx.stroke();

    // Kicker
    ctx.fillStyle = '#FDE047';
    ctx.font = '600 26px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AI & ML DEVELOPER · RESEARCHER · FREELANCER', w / 2, 92, w - 120);

    // Dynamically size full name so all letters (including C and A) have generous margin
    let fontSize = 96;
    const maxTextWidth = w - 160;
    do {
      ctx.font = `800 ${fontSize}px "Syne", sans-serif`;
      if (ctx.measureText(PROFILE.brand).width <= maxTextWidth) break;
      fontSize -= 4;
    } while (fontSize > 48);

    ctx.save();
    ctx.shadowColor = 'rgba(0, 240, 255, 0.65)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(PROFILE.brand, w / 2, 206, maxTextWidth);
    ctx.restore();

    // Bottom hint
    ctx.fillStyle = '#93C5FD';
    ctx.font = '500 23px "JetBrains Mono", monospace';
    ctx.fillText('SOLAR SYSTEM PORTFOLIO · CLICK ANY PLANET TO INSPECT', w / 2, 314, w - 120);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createSunSurfaceTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#F59E0B');
    grad.addColorStop(0.35, '#FDE047');
    grad.addColorStop(0.7, '#FB923C');
    grad.addColorStop(1, '#00F0FF');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Solar granulation cells
    for (let i = 0; i < 180; i++) {
      const x = ((i * 97) % w);
      const y = ((i * 53) % h);
      const r = 8 + (i % 16);
      const cellGrad = ctx.createRadialGradient(x, y, 1, x, y, r);
      cellGrad.addColorStop(0, i % 5 === 0 ? 'rgba(0, 240, 255, 0.5)' : 'rgba(255, 255, 220, 0.65)');
      cellGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = cellGrad;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createPlanetSurfaceTexture(
  seed: number,
  primaryHex: string,
  secondaryHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, primaryHex);
    bg.addColorStop(0.5, secondaryHex);
    bg.addColorStop(1, primaryHex);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Atmospheric latitude bands
    for (let b = 0; b < 9; b++) {
      const y = (b / 9) * h + ((seed * 13 + b * 7) % 14);
      const bh = 8 + ((seed + b) % 16);
      ctx.fillStyle = b % 2 === 0 ? 'rgba(255, 255, 255, 0.16)' : 'rgba(5, 5, 16, 0.28)';
      ctx.fillRect(0, y, w, bh);
    }

    // Subtle planetary storms / craters
    for (let c = 0; c < 18; c++) {
      const cx = ((seed * 47 + c * 73) % w);
      const cy = 24 + ((seed * 31 + c * 41) % (h - 48));
      const cr = 6 + ((seed + c) % 14);
      ctx.fillStyle = c % 2 === 0 ? 'rgba(255, 255, 255, 0.18)' : 'rgba(5, 8, 22, 0.25)';
      ctx.beginPath();
      ctx.ellipse(cx, cy, cr * 1.5, cr * 0.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createPlanetLabelTexture(
  item: OrbitCardItem,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 144;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(5, 7, 18, 0.94)';
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, h - 16, 22);
    ctx.fill();

    ctx.strokeStyle = item.accentHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, h - 16, 22);
    ctx.stroke();

    ctx.fillStyle = item.accentHex;
    ctx.font = '600 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.kind.toUpperCase(), w / 2, 42);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 30px "Syne", sans-serif';
    const maxChars = 22;
    const title =
      item.title.length > maxChars ? item.title.slice(0, maxChars - 1) + '…' : item.title;
    ctx.fillText(title, w / 2, 92, w - 56);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function buildOrbitingUniverse(
  maxAnisotropy: number,
  disposables: DisposableResource[]
): OrbitWorldRig {
  const root = new THREE.Group();
  root.visible = false;

  // 1. CENTRAL SOLAR STAR ("The Sun")
  const sunTex = createSunSurfaceTexture(maxAnisotropy);
  const sunGeo = new THREE.SphereGeometry(1.38, 36, 36);
  const sunMat = new THREE.MeshStandardMaterial({
    map: sunTex,
    emissive: 0xffb020,
    emissiveMap: sunTex,
    emissiveIntensity: 1.35,
    roughness: 0.35,
    metalness: 0.1,
  });
  const sunCore = new THREE.Mesh(sunGeo, sunMat);
  sunCore.position.set(0, 0.2, 0);
  root.add(sunCore);
  disposables.push(sunTex, sunGeo, sunMat);

  // Outer Solar Corona Halo
  const coronaGeo = new THREE.SphereGeometry(1.74, 32, 32);
  const coronaMat = new THREE.MeshBasicMaterial({
    color: 0xfde047,
    transparent: true,
    opacity: 0.2,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sunCorona = new THREE.Mesh(coronaGeo, coronaMat);
  sunCorona.position.copy(sunCore.position);
  root.add(sunCorona);
  disposables.push(coronaGeo, coronaMat);

  // Solar point light illuminating all planets
  const solarLight = new THREE.PointLight(0xffe7a8, 28, 48, 1.3);
  solarLight.position.copy(sunCore.position);
  root.add(solarLight);

  // 2. CRYSTAL-CLEAR ELEVATED NAMEPLATE ABOVE THE SUN ("CHARAN TEJA")
  const centerpiece = new THREE.Group();
  centerpiece.position.set(0, 2.75, 0);

  const nameTex = createSolarNameplateTexture(maxAnisotropy);
  const namePlaneGeo = new THREE.PlaneGeometry(6.2, 1.76);
  const namePlaneMat = new THREE.MeshBasicMaterial({
    map: nameTex,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const namePlane = new THREE.Mesh(namePlaneGeo, namePlaneMat);
  centerpiece.add(namePlane);
  disposables.push(nameTex, namePlaneGeo, namePlaneMat);

  // Subtle vertical light beam tether connecting Sun to Nameplate
  const beamGeo = new THREE.CylinderGeometry(0.03, 0.14, 1.1, 16);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.set(0, 1.48, 0);
  root.add(beam);
  disposables.push(beamGeo, beamMat);

  root.add(centerpiece);

  // 3. DATA ITEMS FOR SOLAR SYSTEM PLANETARY BELTS
  const projectItems: OrbitCardItem[] = PROJECTS.map((p) => ({
    id: `orbit-proj-${p.id}`,
    kind: 'Project',
    title: p.title,
    subtitle: p.status,
    description: p.summary,
    accentHex: '#00F0FF',
  }));

  const workItems: OrbitCardItem[] = [
    ...HIGHLIGHTS.map((h, i) => ({
      id: `orbit-work-${i}`,
      kind: 'Work' as const,
      title: h.title,
      subtitle: 'Core Discipline',
      description: h.text,
      accentHex: '#FF2E93',
    })),
    {
      id: 'orbit-work-web',
      kind: 'Work',
      title: 'Responsive Web Dev',
      subtitle: 'Freelance Delivery',
      description:
        'Modern React, TypeScript, and Tailwind CSS websites tailored for startups and creators.',
      accentHex: '#FF2E93',
    },
    {
      id: 'orbit-work-decks',
      kind: 'Work',
      title: 'Decks & Video Edits',
      subtitle: 'Media Production',
      description:
        'Interactive presentations in Gamma, Canva & Google Slides paired with AI-assisted video editing.',
      accentHex: '#FF2E93',
    },
    {
      id: 'orbit-work-research',
      kind: 'Work',
      title: 'AI & ML Research',
      subtitle: 'Transformers & LLMs',
      description:
        'Deep dives into Neural Networks, Deep Learning, Transformers, and source-grounded synthesis.',
      accentHex: '#FF2E93',
    },
  ];

  const seenTools = new Set<string>();
  const toolItems: OrbitCardItem[] = [];
  SKILLS.forEach((s) => {
    if (!seenTools.has(s.name)) {
      seenTools.add(s.name);
      toolItems.push({
        id: `orbit-tool-${s.name}`,
        kind: 'Tool',
        title: s.name,
        subtitle: s.category,
        description: s.desc,
        accentHex: '#C084FC',
      });
    }
  });
  AI_PLATFORMS.forEach((a) => {
    if (!seenTools.has(a.name) && toolItems.length < 14) {
      seenTools.add(a.name);
      toolItems.push({
        id: `orbit-tool-${a.name}`,
        kind: 'Tool',
        title: a.name,
        subtitle: a.vendor,
        description: a.desc,
        accentHex: '#C084FC',
      });
    }
  });

  // Near-ecliptic Solar System orbital belts
  const belts = [
    {
      items: projectItems,
      radius: 5.0,
      planetSize: 0.48,
      speed: 0.24,
      tiltX: 0.04,
      tiltZ: -0.03,
      ringColor: 0x00f0ff,
      primaryHex: '#0284C7',
      secondaryHex: '#00F0FF',
      hasPlanetaryRings: true,
      hasMoon: false,
      labelScale: 1.0,
    },
    {
      items: workItems,
      radius: 8.2,
      planetSize: 0.56,
      speed: -0.17,
      tiltX: -0.06,
      tiltZ: 0.05,
      ringColor: 0xff2e93,
      primaryHex: '#BE185D',
      secondaryHex: '#F59E0B',
      hasPlanetaryRings: false,
      hasMoon: true,
      labelScale: 0.96,
    },
    {
      items: toolItems,
      radius: 11.6,
      planetSize: 0.36,
      speed: 0.12,
      tiltX: 0.05,
      tiltZ: 0.04,
      ringColor: 0x8a2be2,
      primaryHex: '#6D28D9',
      secondaryHex: '#38BDF8',
      hasPlanetaryRings: false,
      hasMoon: false,
      labelScale: 0.88,
    },
  ];

  const labelGeo = new THREE.PlaneGeometry(2.35, 0.66);
  const satRingGeo = new THREE.RingGeometry(0.68, 0.96, 36);
  const moonGeo = new THREE.SphereGeometry(0.12, 16, 16);
  const moonMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.6,
    metalness: 0.2,
  });
  disposables.push(labelGeo, satRingGeo, moonGeo, moonMat);

  const nodes: OrbitingNode[] = [];
  const hitMeshes: THREE.Mesh[] = [];

  belts.forEach((belt, beltIdx) => {
    // Ecliptic orbital track line
    const trackGeo = new THREE.TorusGeometry(belt.radius, 0.018, 8, 160);
    const trackMat = new THREE.MeshBasicMaterial({
      color: belt.ringColor,
      transparent: true,
      opacity: 0.42,
    });
    const trackMesh = new THREE.Mesh(trackGeo, trackMat);
    trackMesh.position.y = 0.2;
    trackMesh.rotation.x = Math.PI / 2 + belt.tiltX;
    trackMesh.rotation.y = belt.tiltZ;
    root.add(trackMesh);
    disposables.push(trackGeo, trackMat);

    const pGeo = new THREE.SphereGeometry(belt.planetSize, 28, 28);
    disposables.push(pGeo);

    belt.items.forEach((item, idx) => {
      const planetGroup = new THREE.Group();
      const nodeHitMeshes: THREE.Mesh[] = [];

      // Planet surface
      const pTex = createPlanetSurfaceTexture(
        beltIdx * 31 + idx + 1,
        belt.primaryHex,
        belt.secondaryHex,
        maxAnisotropy
      );
      const pMat = new THREE.MeshStandardMaterial({
        map: pTex,
        roughness: 0.42,
        metalness: 0.22,
        emissive: new THREE.Color(item.accentHex),
        emissiveIntensity: 0.14,
      });
      const planetMesh = new THREE.Mesh(pGeo, pMat);
      planetMesh.castShadow = true;
      planetMesh.receiveShadow = true;
      planetMesh.userData.orbitItem = item;
      planetGroup.add(planetMesh);
      nodeHitMeshes.push(planetMesh);
      hitMeshes.push(planetMesh);
      disposables.push(pTex, pMat);

      // Saturn-like planetary ring for Projects belt
      if (belt.hasPlanetaryRings) {
        const ringMat = new THREE.MeshStandardMaterial({
          color: belt.ringColor,
          emissive: belt.ringColor,
          emissiveIntensity: 0.35,
          transparent: true,
          opacity: 0.68,
          side: THREE.DoubleSide,
          roughness: 0.3,
          metalness: 0.7,
        });
        const pRing = new THREE.Mesh(satRingGeo, ringMat);
        pRing.rotation.x = Math.PI / 2.4;
        pRing.rotation.y = (idx % 3) * 0.22;
        planetGroup.add(pRing);
        disposables.push(ringMat);
      }

      // Orbiting moon for Works belt
      let moonPivot: THREE.Group | undefined;
      if (belt.hasMoon) {
        moonPivot = new THREE.Group();
        const moon = new THREE.Mesh(moonGeo, moonMat);
        moon.position.set(belt.planetSize + 0.38, 0.08, 0);
        moonPivot.add(moon);
        planetGroup.add(moonPivot);
      }

      // Floating billboarded label directly above planet
      const labelGroup = new THREE.Group();
      labelGroup.position.set(0, belt.planetSize + 0.56, 0);
      labelGroup.scale.setScalar(belt.labelScale);

      const labelTex = createPlanetLabelTexture(item, maxAnisotropy);
      const labelMat = new THREE.MeshBasicMaterial({
        map: labelTex,
        transparent: true,
      });
      const labelMesh = new THREE.Mesh(labelGeo, labelMat);
      labelMesh.userData.orbitItem = item;
      labelGroup.add(labelMesh);
      nodeHitMeshes.push(labelMesh);
      hitMeshes.push(labelMesh);
      disposables.push(labelTex, labelMat);

      planetGroup.add(labelGroup);
      root.add(planetGroup);

      nodes.push({
        mesh: planetGroup,
        planetMesh,
        moonPivot,
        labelGroup,
        hitMeshes: nodeHitMeshes,
        radius: belt.radius,
        baseAngle: (idx / belt.items.length) * Math.PI * 2,
        speed: belt.speed,
        tiltX: belt.tiltX,
        tiltZ: belt.tiltZ,
        spinSpeed: 0.45 + (idx % 4) * 0.14,
        item,
      });
    });
  });

  return { root, sunCore, sunCorona, centerpiece, nodes, hitMeshes };
}
