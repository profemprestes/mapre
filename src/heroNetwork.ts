import * as THREE from 'three';

function isDarkTheme(): boolean {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta?.content === 'dark') return true;
  if (meta?.content === 'light') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function initHeroNetwork(container: HTMLElement): () => void {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.innerWidth < 768;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    container.classList.add('webgl-fallback');
    return () => {};
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const width = container.clientWidth || window.innerWidth;
  const height = container.clientHeight || window.innerHeight;
  renderer.setSize(width, height);
  renderer.domElement.className = 'webgl-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, width / Math.max(height, 1), 0.1, 120);
  camera.position.set(0, 0, 26);

  // 3D Data & Network Topology (nodes + dynamic connections + accent red hubs)
  const nodeCount = isMobile ? 48 : 88;
  const spreadX = isMobile ? 22 : 38;
  const spreadY = isMobile ? 16 : 22;
  const spreadZ = 16;
  const maxDist = isMobile ? 6.8 : 7.5;

  const positions = new Float32Array(nodeCount * 3);
  const velocities: { x: number; y: number; z: number }[] = [];

  for (let i = 0; i < nodeCount; i++) {
    positions[i * 3 + 0] = (Math.random() - 0.5) * spreadX;
    positions[i * 3 + 1] = (Math.random() - 0.5) * spreadY;
    positions[i * 3 + 2] = (Math.random() - 0.5) * spreadZ;
    velocities.push({
      x: (Math.random() - 0.5) * 0.65,
      y: (Math.random() - 0.5) * 0.55,
      z: (Math.random() - 0.5) * 0.35,
    });
  }

  const nodeGeo = new THREE.BufferGeometry();
  nodeGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const nodeMat = new THREE.PointsMaterial({
    size: isMobile ? 0.32 : 0.28,
    transparent: true,
    opacity: 0.85,
  });
  const nodes = new THREE.Points(nodeGeo, nodeMat);
  scene.add(nodes);

  // Accent hub nodes (Mapre Red #ff4136)
  const hubCount = isMobile ? 8 : 14;
  const hubPositions = new Float32Array(hubCount * 3);
  for (let i = 0; i < hubCount; i++) {
    hubPositions[i * 3 + 0] = positions[i * 3 + 0];
    hubPositions[i * 3 + 1] = positions[i * 3 + 1];
    hubPositions[i * 3 + 2] = positions[i * 3 + 2];
  }
  const hubGeo = new THREE.BufferGeometry();
  hubGeo.setAttribute('position', new THREE.BufferAttribute(hubPositions, 3));
  const hubMat = new THREE.PointsMaterial({
    color: 0xff4136,
    size: isMobile ? 0.48 : 0.42,
    transparent: true,
    opacity: 0.95,
  });
  const hubs = new THREE.Points(hubGeo, hubMat);
  scene.add(hubs);

  // Dynamic connection lines
  const maxLines = nodeCount * 10;
  const linePositions = new Float32Array(maxLines * 6);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(linePositions, 3));
  lineGeo.setDrawRange(0, 0);
  const lineMat = new THREE.LineBasicMaterial({
    transparent: true,
    opacity: 0.28,
  });
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  scene.add(lines);

  const applyThemeColors = () => {
    const dark = isDarkTheme();
    scene.background = new THREE.Color(dark ? '#0b111a' : '#f9f9f9');
    nodeMat.color.set(dark ? '#add8e6' : '#1e3957');
    lineMat.color.set(dark ? '#add8e6' : '#1e3957');
    lineMat.opacity = dark ? 0.26 : 0.18;
  };
  applyThemeColors();

  const metaEl = document.querySelector('meta[name="color-scheme"]');
  const metaObserver = new MutationObserver(applyThemeColors);
  if (metaEl) {
    metaObserver.observe(metaEl, { attributes: true, attributeFilter: ['content'] });
  }
  const sysQuery = window.matchMedia('(prefers-color-scheme: dark)');
  sysQuery.addEventListener('change', applyThemeColors);

  let pointerX = 0;
  let pointerY = 0;
  const onPointerMove = (e: PointerEvent) => {
    pointerX = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
    pointerY = (e.clientY / Math.max(window.innerHeight, 1)) * 2 - 1;
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  let isVisible = true;
  const visObserver = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.02 }
  );
  visObserver.observe(container);

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  const updateConnections = () => {
    let lineIdx = 0;
    const maxDistSq = maxDist * maxDist;
    for (let i = 0; i < nodeCount && lineIdx < maxLines; i++) {
      const ix = positions[i * 3 + 0];
      const iy = positions[i * 3 + 1];
      const iz = positions[i * 3 + 2];
      for (let j = i + 1; j < nodeCount && lineIdx < maxLines; j++) {
        const dx = ix - positions[j * 3 + 0];
        const dy = iy - positions[j * 3 + 1];
        const dz = iz - positions[j * 3 + 2];
        if (dx * dx + dy * dy + dz * dz < maxDistSq) {
          linePositions[lineIdx * 6 + 0] = ix;
          linePositions[lineIdx * 6 + 1] = iy;
          linePositions[lineIdx * 6 + 2] = iz;
          linePositions[lineIdx * 6 + 3] = positions[j * 3 + 0];
          linePositions[lineIdx * 6 + 4] = positions[j * 3 + 1];
          linePositions[lineIdx * 6 + 5] = positions[j * 3 + 2];
          lineIdx++;
        }
      }
    }
    lineGeo.setDrawRange(0, lineIdx * 2);
    lineGeo.attributes.position.needsUpdate = true;
  };
  updateConnections();

  let rafId = 0;
  let lastTime = performance.now();

  const animate = (now: number) => {
    rafId = requestAnimationFrame(animate);
    if (!isVisible || document.hidden) return;

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    if (!prefersReducedMotion) {
      for (let i = 0; i < nodeCount; i++) {
        const v = velocities[i];
        positions[i * 3 + 0] += v.x * dt;
        positions[i * 3 + 1] += v.y * dt;
        positions[i * 3 + 2] += v.z * dt;

        if (Math.abs(positions[i * 3 + 0]) > spreadX * 0.5) v.x *= -1;
        if (Math.abs(positions[i * 3 + 1]) > spreadY * 0.5) v.y *= -1;
        if (Math.abs(positions[i * 3 + 2]) > spreadZ * 0.5) v.z *= -1;
      }
      nodeGeo.attributes.position.needsUpdate = true;

      for (let i = 0; i < hubCount; i++) {
        hubPositions[i * 3 + 0] = positions[i * 3 + 0];
        hubPositions[i * 3 + 1] = positions[i * 3 + 1];
        hubPositions[i * 3 + 2] = positions[i * 3 + 2];
      }
      hubGeo.attributes.position.needsUpdate = true;

      updateConnections();

      camera.position.x += (pointerX * 2.2 - camera.position.x) * 0.04;
      camera.position.y += (-pointerY * 1.4 - camera.position.y) * 0.04;
      camera.lookAt(0, 0, 0);
    }

    renderer.render(scene, camera);
  };

  rafId = requestAnimationFrame(animate);

  return () => {
    cancelAnimationFrame(rafId);
    visObserver.disconnect();
    metaObserver.disconnect();
    sysQuery.removeEventListener('change', applyThemeColors);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('resize', onResize);
    nodeGeo.dispose();
    nodeMat.dispose();
    hubGeo.dispose();
    hubMat.dispose();
    lineGeo.dispose();
    lineMat.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
