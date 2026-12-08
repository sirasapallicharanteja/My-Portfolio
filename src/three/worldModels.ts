import * as THREE from 'three';

export interface DisposableResource {
  dispose: () => void;
}

export interface AstrolabeRig {
  group: THREE.Group;
  outerLattice: THREE.Mesh;
  innerCore: THREE.Mesh;
  ringPrimary: THREE.Mesh;
  ringSecondary: THREE.Mesh;
  ringEquatorial: THREE.Mesh;
  conduitGroup: THREE.Group;
  satellites: THREE.InstancedMesh;
  wireframeMaterials: THREE.MeshBasicMaterial[];
}

export function buildAstrolabeCore(
  bumpTexture: THREE.Texture,
  disposables: DisposableResource[]
): AstrolabeRig {
  const group = new THREE.Group();
  const wireframeMaterials: THREE.MeshBasicMaterial[] = [];

  // 1. Primary Silhouette: Sculpted LatheGeometry spindle core (brushed titanium)
  const spindlePoints = [
    new THREE.Vector2(0.0, -1.55),
    new THREE.Vector2(0.28, -1.35),
    new THREE.Vector2(0.18, -0.95),
    new THREE.Vector2(0.55, -0.45),
    new THREE.Vector2(0.68, 0.0),
    new THREE.Vector2(0.55, 0.45),
    new THREE.Vector2(0.18, 0.95),
    new THREE.Vector2(0.28, 1.35),
    new THREE.Vector2(0.0, 1.55),
  ];
  const spindleGeo = new THREE.LatheGeometry(spindlePoints, 32);
  spindleGeo.computeVertexNormals();
  const spindleMat = new THREE.MeshStandardMaterial({
    color: 0x1e2538,
    metalness: 0.92,
    roughness: 0.24,
    bumpMap: bumpTexture,
    bumpScale: 0.03,
  });
  const spindleMesh = new THREE.Mesh(spindleGeo, spindleMat);
  spindleMesh.castShadow = true;
  spindleMesh.receiveShadow = true;
  group.add(spindleMesh);
  disposables.push(spindleGeo, spindleMat);

  // 2. Outer geodesic wireframe lattice
  const latticeGeo = new THREE.IcosahedronGeometry(2.15, 1);
  const latticeMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    wireframe: true,
    transparent: true,
    opacity: 0.42,
  });
  const outerLattice = new THREE.Mesh(latticeGeo, latticeMat);
  group.add(outerLattice);
  wireframeMaterials.push(latticeMat);
  disposables.push(latticeGeo, latticeMat);

  // 3. Secondary inner crystalline core (Physical clearcoat + iridescence)
  const coreGeo = new THREE.OctahedronGeometry(1.02, 0);
  const coreMat = new THREE.MeshPhysicalMaterial({
    color: 0x1b0f36,
    emissive: 0x8a2be2,
    emissiveIntensity: 0.55,
    metalness: 0.78,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.1,
    iridescence: 0.85,
  });
  const innerCore = new THREE.Mesh(coreGeo, coreMat);
  innerCore.castShadow = true;
  group.add(innerCore);
  disposables.push(coreGeo, coreMat);

  // 4. Four beveled ExtrudeGeometry stabilizer fins
  const finShape = new THREE.Shape();
  finShape.moveTo(0, -0.35);
  finShape.lineTo(0.65, -0.14);
  finShape.lineTo(0.82, 0.0);
  finShape.lineTo(0.65, 0.14);
  finShape.lineTo(0, 0.35);
  finShape.closePath();

  const finGeo = new THREE.ExtrudeGeometry(finShape, {
    steps: 1,
    depth: 0.07,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  finGeo.center();
  const finMat = new THREE.MeshStandardMaterial({
    color: 0x101422,
    metalness: 0.45,
    roughness: 0.62,
    bumpMap: bumpTexture,
    bumpScale: 0.02,
  });
  disposables.push(finGeo, finMat);

  for (let i = 0; i < 4; i++) {
    const fin = new THREE.Mesh(finGeo, finMat);
    const angle = (i / 4) * Math.PI * 2;
    fin.position.set(Math.cos(angle) * 1.15, 0, Math.sin(angle) * 1.15);
    fin.rotation.y = -angle;
    fin.castShadow = true;
    group.add(fin);
  }

  // 5. Three TubeGeometry helical energy conduits
  const conduitGroup = new THREE.Group();
  const conduitMat = new THREE.MeshStandardMaterial({
    color: 0x00f0ff,
    emissive: 0x00c8ff,
    emissiveIntensity: 0.85,
    metalness: 0.65,
    roughness: 0.2,
  });
  disposables.push(conduitMat);

  for (let c = 0; c < 3; c++) {
    const pts: THREE.Vector3[] = [];
    const phase = (c / 3) * Math.PI * 2;
    for (let s = 0; s <= 24; s++) {
      const t = s / 24;
      const a = phase + t * Math.PI * 1.5;
      const r = 1.48 + Math.sin(t * Math.PI) * 0.25;
      pts.push(new THREE.Vector3(Math.cos(a) * r, (t - 0.5) * 2.2, Math.sin(a) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tubeGeo = new THREE.TubeGeometry(curve, 36, 0.022, 8, false);
    const tubeMesh = new THREE.Mesh(tubeGeo, conduitMat);
    conduitGroup.add(tubeMesh);
    disposables.push(tubeGeo);
  }
  group.add(conduitGroup);

  // 6. Primary brushed metallic violet orbital ring
  const ring1Geo = new THREE.TorusGeometry(3.15, 0.036, 14, 96);
  const ring1Mat = new THREE.MeshStandardMaterial({
    color: 0x8a2be2,
    emissive: 0x4c1d95,
    emissiveIntensity: 0.45,
    metalness: 0.92,
    roughness: 0.18,
  });
  const ringPrimary = new THREE.Mesh(ring1Geo, ring1Mat);
  ringPrimary.rotation.x = Math.PI / 3;
  ringPrimary.castShadow = true;
  group.add(ringPrimary);
  disposables.push(ring1Geo, ring1Mat);

  // 7. Secondary cyan gimbal ring
  const ring2Geo = new THREE.TorusGeometry(3.62, 0.02, 10, 96);
  const ring2Mat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
  });
  const ringSecondary = new THREE.Mesh(ring2Geo, ring2Mat);
  ringSecondary.rotation.x = -Math.PI / 4;
  ringSecondary.rotation.y = Math.PI / 5;
  group.add(ringSecondary);
  wireframeMaterials.push(ring2Mat);
  disposables.push(ring2Geo, ring2Mat);

  // 8. Equatorial magenta precision ring
  const ring3Geo = new THREE.TorusGeometry(2.58, 0.018, 10, 80);
  const ring3Mat = new THREE.MeshBasicMaterial({
    color: 0xff2e93,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
  });
  const ringEquatorial = new THREE.Mesh(ring3Geo, ring3Mat);
  ringEquatorial.rotation.y = Math.PI / 2.4;
  group.add(ringEquatorial);
  wireframeMaterials.push(ring3Mat);
  disposables.push(ring3Geo, ring3Mat);

  // 9. InstancedMesh orbital micro-satellites (24 nodes with color & scale variance)
  const satCount = 24;
  const satGeo = new THREE.OctahedronGeometry(0.068, 0);
  const satMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x00f0ff,
    emissiveIntensity: 0.65,
    metalness: 0.75,
    roughness: 0.22,
  });
  const satellites = new THREE.InstancedMesh(satGeo, satMat, satCount);
  const dummy = new THREE.Object3D();
  const palette = [
    new THREE.Color(0x00f0ff),
    new THREE.Color(0x8a2be2),
    new THREE.Color(0xff2e93),
  ];

  for (let i = 0; i < satCount; i++) {
    const a = (i / satCount) * Math.PI * 2;
    const rad = i % 2 === 0 ? 3.15 : 3.62;
    dummy.position.set(
      Math.cos(a) * rad,
      Math.sin(a) * rad * Math.cos(Math.PI / 3),
      Math.sin(a) * rad * Math.sin(Math.PI / 3)
    );
    const s = 0.85 + (i % 4) * 0.1;
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    satellites.setMatrixAt(i, dummy.matrix);
    satellites.setColorAt(i, palette[i % palette.length]);
  }
  satellites.instanceMatrix.needsUpdate = true;
  if (satellites.instanceColor) satellites.instanceColor.needsUpdate = true;
  satellites.computeBoundingSphere();
  group.add(satellites);
  disposables.push(satGeo, satMat);

  return {
    group,
    outerLattice,
    innerCore,
    ringPrimary,
    ringSecondary,
    ringEquatorial,
    conduitGroup,
    satellites,
    wireframeMaterials,
  };
}

export function buildGroundedMonolith(
  accentHex: number,
  height: number,
  bumpTexture: THREE.Texture,
  shadowTexture: THREE.Texture,
  disposables: DisposableResource[]
): THREE.Group {
  // Bottom-center pivot at y = 0 so it sits flush on groundHeight
  const monolith = new THREE.Group();

  // Contact shadow grounding plane
  const shadowGeo = new THREE.PlaneGeometry(2.8, 2.8);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.02;
  monolith.add(shadowPlane);
  disposables.push(shadowGeo, shadowMat);

  // 1. Beveled octagonal base plinth
  const baseShape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 0.72;
    const y = Math.sin(a) * 0.72;
    if (i === 0) baseShape.moveTo(x, y);
    else baseShape.lineTo(x, y);
  }
  baseShape.closePath();

  const plinthGeo = new THREE.ExtrudeGeometry(baseShape, {
    steps: 1,
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  plinthGeo.rotateX(-Math.PI / 2);
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x0f1222,
    metalness: 0.3,
    roughness: 0.8,
  });
  const plinth = new THREE.Mesh(plinthGeo, plinthMat);
  plinth.position.y = 0.06;
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  monolith.add(plinth);
  disposables.push(plinthGeo, plinthMat);

  // 2. Brushed metallic collar
  const collarGeo = new THREE.CylinderGeometry(0.46, 0.54, 0.24, 6);
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x222a40,
    metalness: 0.9,
    roughness: 0.22,
    bumpMap: bumpTexture,
    bumpScale: 0.02,
  });
  const collar = new THREE.Mesh(collarGeo, collarMat);
  collar.position.y = 0.36;
  collar.castShadow = true;
  monolith.add(collar);
  disposables.push(collarGeo, collarMat);

  // 3. Tapered carbon obelisk shaft
  const shaftGeo = new THREE.CylinderGeometry(0.24, 0.42, height, 6);
  const shaftMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d19,
    metalness: 0.22,
    roughness: 0.78,
    bumpMap: bumpTexture,
    bumpScale: 0.025,
  });
  const shaft = new THREE.Mesh(shaftGeo, shaftMat);
  shaft.position.y = 0.48 + height / 2;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  monolith.add(shaft);
  disposables.push(shaftGeo, shaftMat);

  // 4. Emissive vertical energy strip
  const stripGeo = new THREE.BoxGeometry(0.06, height * 0.74, 0.06);
  const stripMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 1.2,
    metalness: 0.4,
    roughness: 0.2,
  });
  const strip = new THREE.Mesh(stripGeo, stripMat);
  strip.position.set(0, 0.48 + height / 2, 0.33);
  monolith.add(strip);
  disposables.push(stripGeo, stripMat);

  // 5. Crown spire tip
  const crownGeo = new THREE.ConeGeometry(0.24, 0.48, 6);
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0x26314c,
    metalness: 0.95,
    roughness: 0.16,
  });
  const crown = new THREE.Mesh(crownGeo, crownMat);
  crown.position.y = 0.48 + height + 0.24;
  crown.castShadow = true;
  monolith.add(crown);
  disposables.push(crownGeo, crownMat);

  return monolith;
}
