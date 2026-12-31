import * as THREE from 'three';

function isDarkTheme(): boolean {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta?.content === 'dark') return true;
  if (meta?.content === 'light') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function initShowcase3D(container: HTMLElement): () => void {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return () => {};
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  const width = container.clientWidth || 640;
  const height = container.clientHeight || 260;
  renderer.setSize(width, height);
  renderer.domElement.className = 'showcase-3d-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, width / Math.max(height, 1), 0.1, 100);
  camera.position.set(0, 1.2, 7.5);

  const cluster = new THREE.Group();
  scene.add(cluster);

  const coreGeo = new THREE.IcosahedronGeometry(1.35, 1);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xadd8e6,
    wireframe: true,
    transparent: true,
    opacity: 0.78,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  cluster.add(core);

  const ringGeo = new THREE.TorusGeometry(2.2, 0.05, 12, 64);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff4136 });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = Math.PI / 3;
  cluster.add(ring);

  const satGeo = new THREE.BoxGeometry(0.45, 0.45, 0.45);
  const satPrimaryMat = new THREE.MeshBasicMaterial({ color: 0xadd8e6, wireframe: true });
  const satRedMat = new THREE.MeshBasicMaterial({ color: 0xff4136, wireframe: true });
  const sats: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(satGeo, i % 2 === 0 ? satPrimaryMat : satRedMat);
    cluster.add(m);
    sats.push(m);
  }

  const applyThemeColors = () => {
    const dark = isDarkTheme();
    coreMat.color.set(dark ? '#add8e6' : '#1e3957');
    satPrimaryMat.color.set(dark ? '#add8e6' : '#1e3957');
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
  const onMove = (e: PointerEvent) => {
    const rect = container.getBoundingClientRect();
    pointerX = ((e.clientX - rect.left) / Math.max(rect.width, 1)) * 2 - 1;
    pointerY = ((e.clientY - rect.top) / Math.max(rect.height, 1)) * 2 - 1;
  };
  container.addEventListener('pointermove', onMove, { passive: true });

  const onResize = () => {
    const w = container.clientWidth || 640;
    const h = container.clientHeight || 260;
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  let rafId = 0;
  let isVisible = true;
  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
    },
    { threshold: 0.05 }
  );
  observer.observe(container);

  const renderLoop = (now: number) => {
    rafId = requestAnimationFrame(renderLoop);
    if (!isVisible || document.hidden) return;
    const t = now * 0.001;

    if (!prefersReducedMotion) {
      core.rotation.y = t * 0.35 + pointerX * 0.6;
      core.rotation.x = t * 0.2 - pointerY * 0.4;
      ring.rotation.z = -t * 0.4;

      sats.forEach((s, i) => {
        const angle = t * 0.7 + (i * Math.PI) / 2;
        s.position.set(Math.cos(angle) * 2.2, Math.sin(angle * 1.5) * 0.6, Math.sin(angle) * 2.2);
        s.rotation.y = t + i;
      });
    }

    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(renderLoop);

  return () => {
    cancelAnimationFrame(rafId);
    observer.disconnect();
    metaObserver.disconnect();
    sysQuery.removeEventListener('change', applyThemeColors);
    container.removeEventListener('pointermove', onMove);
    window.removeEventListener('resize', onResize);
    coreGeo.dispose();
    coreMat.dispose();
    ringGeo.dispose();
    ringMat.dispose();
    satGeo.dispose();
    satPrimaryMat.dispose();
    satRedMat.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
