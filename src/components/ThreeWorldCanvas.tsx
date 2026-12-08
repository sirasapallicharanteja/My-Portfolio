import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createCircuitBumpTexture,
  createContactShadowTexture,
  createCyberGridTexture,
} from '../three/proceduralTextures';
import {
  buildAstrolabeCore,
  buildGroundedMonolith,
  type DisposableResource,
} from '../three/worldModels';
import { buildOrbitingUniverse, type OrbitCardItem } from '../three/orbitWorld';

interface ThreeWorldCanvasProps {
  activeSlide: number;
  exploreMode: boolean;
  autoOrbit: boolean;
  showWireframe: boolean;
  resetViewSignal: number;
  onSelectOrbitItem?: (item: OrbitCardItem) => void;
  onReady?: () => void;
  onVrSupportChange?: (supported: boolean, enterVr: (() => void) | null) => void;
}

const SLIDE_CAMERA_TARGETS: ReadonlyArray<{
  camX: number;
  camY: number;
  camZ: number;
  heroX: number;
  heroY: number;
}> = [
  { camX: 0, camY: 0.2, camZ: 10.2, heroX: 3.3, heroY: 0.2 },
  { camX: -1.1, camY: 0.5, camZ: 8.8, heroX: 3.8, heroY: -0.2 },
  { camX: 1.3, camY: -0.2, camZ: 7.8, heroX: -3.6, heroY: 0.3 },
  { camX: -0.6, camY: 0.7, camZ: 7.2, heroX: 3.5, heroY: -0.4 },
  { camX: 0.9, camY: -0.3, camZ: 8.4, heroX: -3.2, heroY: 0.2 },
  { camX: 0, camY: 0.4, camZ: 9.4, heroX: 0, heroY: 1.4 },
];

// Pre-allocated scratch math helpers (zero per-frame GC allocations)
const _targetCamPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();
const _orbitPos = new THREE.Vector3();
const _euler = new THREE.Euler();
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();

export default function ThreeWorldCanvas({
  activeSlide,
  exploreMode,
  autoOrbit,
  showWireframe,
  resetViewSignal,
  onSelectOrbitItem,
  onReady,
  onVrSupportChange,
}: ThreeWorldCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const activeSlideRef = useRef(activeSlide);
  const exploreModeRef = useRef(exploreMode);
  const autoOrbitRef = useRef(autoOrbit);
  const showWireframeRef = useRef(showWireframe);
  const onSelectOrbitRef = useRef(onSelectOrbitItem);
  const onReadyRef = useRef(onReady);
  const onVrRef = useRef(onVrSupportChange);
  const resetActionRef = useRef<(() => void) | null>(null);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  useEffect(() => {
    activeSlideRef.current = activeSlide;
  }, [activeSlide]);

  useEffect(() => {
    exploreModeRef.current = exploreMode;
  }, [exploreMode]);

  useEffect(() => {
    autoOrbitRef.current = autoOrbit;
  }, [autoOrbit]);

  useEffect(() => {
    showWireframeRef.current = showWireframe;
  }, [showWireframe]);

  useEffect(() => {
    onSelectOrbitRef.current = onSelectOrbitItem;
  }, [onSelectOrbitItem]);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    onVrRef.current = onVrSupportChange;
  }, [onVrSupportChange]);

  useEffect(() => {
    if (resetViewSignal > 0) {
      resetActionRef.current?.();
    }
  }, [resetViewSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isLowPowerDevice =
      (typeof navigator !== 'undefined' &&
        navigator.hardwareConcurrency &&
        navigator.hardwareConcurrency <= 4) ||
      window.innerWidth < 768;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl && !isLowPowerDevice,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      onReadyRef.current?.();
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x05050a);
    scene.fog = new THREE.FogExp2(0x05050a, 0.025);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      58,
      window.innerWidth / window.innerHeight,
      0.1,
      140
    );
    camera.position.set(0, 0.2, 10.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.055;
    controls.minDistance = 4.5;
    controls.maxDistance = 28;
    controls.maxPolarAngle = Math.PI * 0.485;
    controls.target.set(0, 0.3, 0);
    controls.enabled = exploreModeRef.current;

    // 3-Point Warm/Cool Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x88ccff, 0x160b2e, 0.78);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 1.35);
    keyLight.position.set(7, 11, 8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 36;
    const d = 14;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimCyan = new THREE.PointLight(0x00f0ff, 14, 28, 2);
    rimCyan.position.set(-6, 3.5, 5);
    scene.add(rimCyan);

    const rimMagenta = new THREE.PointLight(0xff2e93, 12, 28, 2);
    rimMagenta.position.set(6, -2.5, 4);
    scene.add(rimMagenta);

    const disposables: DisposableResource[] = [envTarget];
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const bumpTex = createCircuitBumpTexture(maxAnisotropy);
    const gridTex = createCyberGridTexture(maxAnisotropy);
    const shadowTex = createContactShadowTexture();
    disposables.push(bumpTex, gridTex, shadowTex);

    // Grounded Virtual Horizon Floor Plane (y = -3.8)
    const groundY = -3.8;
    const groundGeo = new THREE.CircleGeometry(64, 64);
    const groundMat = new THREE.MeshStandardMaterial({
      map: gridTex,
      roughness: 0.72,
      metalness: 0.25,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const groundMesh = new THREE.Mesh(groundGeo, groundMat);
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = groundY;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);
    disposables.push(groundGeo, groundMat);

    // Soft radial contact shadow beneath the central Astrolabe Core
    const heroShadowGeo = new THREE.PlaneGeometry(6.8, 6.8);
    const heroShadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const heroShadow = new THREE.Mesh(heroShadowGeo, heroShadowMat);
    heroShadow.rotation.x = -Math.PI / 2;
    heroShadow.position.set(3.3, groundY + 0.02, 0);
    scene.add(heroShadow);
    disposables.push(heroShadowGeo, heroShadowMat);

    // Composite 9-Part Astrolabe Core
    const astrolabe = buildAstrolabeCore(bumpTex, disposables);
    astrolabe.group.position.set(3.3, 0.2, 0);
    scene.add(astrolabe.group);

    // Explore 3D Orbiting Universe ("CHARAN TEJA" center + Projects, Works, Tools)
    const orbitUniverse = buildOrbitingUniverse(maxAnisotropy, disposables);
    scene.add(orbitUniverse.root);

    // 6 Grounded Composite Monolith Pylons around the outer perimeter
    const monolithSpecs = [
      { x: -11.5, z: -9.5, h: 3.4, color: 0x00f0ff },
      { x: 11.8, z: -10.2, h: 4.1, color: 0x8a2be2 },
      { x: -13.4, z: 3.4, h: 2.8, color: 0xff2e93 },
      { x: 13.0, z: 4.6, h: 3.1, color: 0x00f0ff },
      { x: -4.2, z: -14.5, h: 4.6, color: 0xff2e93 },
      { x: 5.2, z: -15.0, h: 3.8, color: 0x8a2be2 },
    ];
    monolithSpecs.forEach((spec) => {
      const m = buildGroundedMonolith(spec.color, spec.h, bumpTex, shadowTex, disposables);
      m.position.set(spec.x, groundY, spec.z);
      m.lookAt(0, groundY, 0);
      scene.add(m);
    });

    // InstancedMesh of 42 floating perimeter crystalline shards
    const shardCount = 42;
    const shardGeo = new THREE.OctahedronGeometry(0.18, 0);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.85,
      emissive: 0x160b2e,
      emissiveIntensity: 0.4,
    });
    const shardInstanced = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
    const dummy = new THREE.Object3D();
    const shardPalette = [
      new THREE.Color(0x00f0ff),
      new THREE.Color(0x8a2be2),
      new THREE.Color(0xff2e93),
    ];
    for (let i = 0; i < shardCount; i++) {
      const angle = (i / shardCount) * Math.PI * 2;
      const radius = 12.5 + (i % 5) * 3.0;
      dummy.position.set(
        Math.cos(angle) * radius,
        groundY + 1.4 + ((i * 1.7) % 7.0),
        Math.sin(angle) * radius - 2
      );
      dummy.rotation.set(i * 0.4, i * 0.7, 0);
      const scaleVar = 0.85 + (i % 3) * 0.15;
      dummy.scale.set(scaleVar, scaleVar * 1.7, scaleVar);
      dummy.updateMatrix();
      shardInstanced.setMatrixAt(i, dummy.matrix);
      shardInstanced.setColorAt(i, shardPalette[i % shardPalette.length]);
    }
    shardInstanced.instanceMatrix.needsUpdate = true;
    if (shardInstanced.instanceColor) shardInstanced.instanceColor.needsUpdate = true;
    shardInstanced.computeBoundingSphere();
    scene.add(shardInstanced);
    disposables.push(shardGeo, shardMat);

    // Particle Starfield (Adaptive count)
    const particleCount = isLowPowerDevice ? 600 : 1800;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const c1 = new THREE.Color(0x00f0ff);
    const c2 = new THREE.Color(0x8a2be2);
    const c3 = new THREE.Color(0xff2e93);

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 58;
      positions[i * 3 + 1] = Math.random() * 30 - 3.2;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 60 - 8;
      const pick = i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3;
      colors[i * 3] = pick.r;
      colors[i * 3 + 1] = pick.g;
      colors[i * 3 + 2] = pick.b;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.095,
      vertexColors: true,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);
    disposables.push(pGeo, pMat);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let exploreCamPresetActive = false;
    resetActionRef.current = () => {
      exploreCamPresetActive = true;
      controls.target.set(0, 0.7, 0);
      camera.position.set(0, 7.6, 19.2);
      controls.update();
    };

    controls.addEventListener('start', () => {
      exploreCamPresetActive = false;
    });

    // Raycasting on Explore 3D orbiting planets & labels
    let pointerDownPos = { x: 0, y: 0 };
    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!exploreModeRef.current || !onSelectOrbitRef.current) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;

      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(orbitUniverse.hitMeshes, false);
      if (hits.length > 0) {
        const item = hits[0].object.userData.orbitItem as OrbitCardItem | undefined;
        if (item) {
          onSelectOrbitRef.current(item);
        }
      }
    };

    let lastHoverCheck = 0;
    let hoveredNode: THREE.Object3D | null = null;
    const onCanvasHover = (e: PointerEvent) => {
      if (!exploreModeRef.current) return;
      const now = performance.now();
      if (now - lastHoverCheck < 45) return;
      lastHoverCheck = now;

      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(orbitUniverse.hitMeshes, false);

      const nextHover =
        hits.length > 0 && hits[0].object.parent
          ? hits[0].object.parent.parent === orbitUniverse.root
            ? hits[0].object.parent
            : hits[0].object.parent.parent
          : null;

      if (nextHover !== hoveredNode) {
        if (hoveredNode) {
          hoveredNode.scale.divideScalar(1.15);
        }
        hoveredNode = nextHover;
        if (hoveredNode) {
          hoveredNode.scale.multiplyScalar(1.15);
          renderer.domElement.style.cursor = 'pointer';
        } else {
          renderer.domElement.style.cursor = 'grab';
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onCanvasHover);

    // Optional WebXR Check
    if (typeof navigator !== 'undefined' && navigator.xr && onVrRef.current) {
      navigator.xr
        .isSessionSupported('immersive-vr')
        .then((supported) => {
          if (supported) {
            onVrRef.current?.(true, () => {
              renderer.xr.enabled = true;
            });
          }
        })
        .catch(() => {});
    }

    let mouseX = 0;
    let mouseY = 0;
    const onMouseMove = (e: MouseEvent) => {
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    let contextLost = false;
    const onContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const onContextRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let orbitElapsed = 0;
    let wasExploring = exploreModeRef.current;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const dampAlpha = 1 - Math.exp(-3.4 * dt);

      const isExploring = exploreModeRef.current;
      if (isExploring && !wasExploring) {
        exploreCamPresetActive = true;
        controls.target.set(0, 0.7, 0);
      }
      wasExploring = isExploring;

      controls.enabled = isExploring;
      controls.autoRotate =
        isExploring && autoOrbitRef.current && !prefersReducedMotion && !isSoftwareGl;
      controls.autoRotateSpeed = 0.55;

      astrolabe.wireframeMaterials.forEach((mat) => {
        mat.visible = showWireframeRef.current;
      });
      astrolabe.outerLattice.visible = showWireframeRef.current;
      astrolabe.group.visible = !isExploring;
      heroShadow.visible = !isExploring;
      orbitUniverse.root.visible = isExploring;

      if (!prefersReducedMotion && autoOrbitRef.current) {
        orbitElapsed += dt;
        astrolabe.outerLattice.rotation.y += dt * 0.22;
        astrolabe.outerLattice.rotation.x += dt * 0.1;
        astrolabe.innerCore.rotation.y -= dt * 0.45;
        astrolabe.conduitGroup.rotation.y += dt * 0.35;
        astrolabe.ringPrimary.rotation.z += dt * 0.32;
        astrolabe.ringSecondary.rotation.z -= dt * 0.24;
        astrolabe.ringEquatorial.rotation.x += dt * 0.28;
        astrolabe.satellites.rotation.z += dt * 0.32;
        shardInstanced.rotation.y += dt * 0.05;
        particles.rotation.y += dt * 0.032;

        orbitUniverse.sunCore.rotation.y += dt * 0.28;
        orbitUniverse.sunCorona.scale.setScalar(1 + Math.sin(orbitElapsed * 2.2) * 0.04);
      }

      if (isExploring) {
        // Billboard CHARAN TEJA solar nameplate toward camera
        orbitUniverse.centerpiece.lookAt(camera.position);

        // Orbit all Project, Work, and Tool planets around the CHARAN TEJA Sun
        for (let i = 0; i < orbitUniverse.nodes.length; i++) {
          const n = orbitUniverse.nodes[i];
          const angle = n.baseAngle + orbitElapsed * n.speed;
          _orbitPos.set(Math.cos(angle) * n.radius, 0.2, Math.sin(angle) * n.radius);
          _euler.set(n.tiltX, 0, n.tiltZ);
          _orbitPos.applyEuler(_euler);
          n.mesh.position.copy(_orbitPos);

          if (!prefersReducedMotion && autoOrbitRef.current) {
            n.planetMesh.rotation.y += dt * n.spinSpeed;
            if (n.moonPivot) {
              n.moonPivot.rotation.y += dt * 1.4;
            }
          }
          n.labelGroup.lookAt(camera.position);
        }

        if (exploreCamPresetActive) {
          _targetCamPos.set(0, 7.6, 19.2);
          camera.position.lerp(_targetCamPos, dampAlpha);
          if (camera.position.distanceTo(_targetCamPos) < 0.1) {
            exploreCamPresetActive = false;
          }
        }
        controls.update();
      } else {
        const slideTarget =
          SLIDE_CAMERA_TARGETS[activeSlideRef.current] ?? SLIDE_CAMERA_TARGETS[0];
        const targetHeroX = slideTarget.heroX + mouseX * 0.5;
        const targetHeroY = slideTarget.heroY - mouseY * 0.4;

        astrolabe.group.position.x = THREE.MathUtils.lerp(
          astrolabe.group.position.x,
          targetHeroX,
          dampAlpha
        );
        astrolabe.group.position.y = THREE.MathUtils.lerp(
          astrolabe.group.position.y,
          targetHeroY,
          dampAlpha
        );
        heroShadow.position.x = astrolabe.group.position.x;

        _targetCamPos.set(
          slideTarget.camX + mouseX * 0.22,
          slideTarget.camY - mouseY * 0.16,
          slideTarget.camZ
        );
        camera.position.lerp(_targetCamPos, dampAlpha);
        _targetLook.set(0, -0.35, 0);
        camera.lookAt(_targetLook);
      }

      if (!contextLost) {
        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();
    onReadyRef.current?.();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onCanvasHover);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglUnavailable) {
    return (
      <div
        className="fixed inset-0 z-0 pointer-events-none bg-[radial-gradient(circle_at_72%_45%,rgba(0,240,255,0.16),rgba(138,43,226,0.12)_32%,rgba(5,5,10,1)_72%)]"
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      ref={mountRef}
      className={`fixed inset-0 z-0 ${
        exploreMode ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none'
      }`}
      aria-hidden={!exploreMode}
    />
  );
}
