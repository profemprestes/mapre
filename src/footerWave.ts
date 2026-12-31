import * as THREE from 'three';

function isDarkTheme(): boolean {
  const meta = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
  if (meta?.content === 'dark') return true;
  if (meta?.content === 'light') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function initFooterWave(container: HTMLElement): () => void {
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
  const height = container.clientHeight || 520;
  renderer.setSize(width, height);
  renderer.domElement.className = 'webgl-canvas';
  renderer.domElement.setAttribute('aria-hidden', 'true');
  container.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, width / Math.max(height, 1), 0.1, 100);
  camera.position.set(0, 7, 18);
  camera.lookAt(0, 0, 0);

  const cols = isMobile ? 28 : 48;
  const rows = isMobile ? 16 : 26;
  const waveGeo = new THREE.PlaneGeometry(42, 24, cols, rows);
  waveGeo.rotateX(-Math.PI / 2.2);

  const basePos = Float32Array.from(waveGeo.attributes.position.array as Float32Array);

  const waveMat = new THREE.MeshBasicMaterial({
    wireframe: true,
    transparent: true,
    opacity: 0.25,
  });
  const waveMesh = new THREE.Mesh(waveGeo, waveMat);
  waveMesh.position.set(0, -2.5, -2);
  scene.add(waveMesh);

  // Subtle floating accent particles
  const particleCount = isMobile ? 35 : 70;
  const pPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3 + 0] = (Math.random() - 0.5) * 34;
    pPos[i * 3 + 1] = Math.random() * 8 - 2;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 16;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xff4136,
    size: 0.26,
    transparent: true,
    opacity: 0.7,
  });
  const particles = new THREE.Points(pGeo, pMat);
  scene.add(particles);

  const applyThemeColors = () => {
    const dark = isDarkTheme();
    scene.background = new THREE.Color(dark ? '#0b111a' : '#f1f5f9');
    waveMat.color.set(dark ? '#add8e6' : '#1e3957');
    waveMat.opacity = dark ? 0.24 : 0.14;
  };
  applyThemeColors();

  const metaEl = document.querySelector('meta[name="color-scheme"]');
  const metaObserver = new MutationObserver(applyThemeColors);
  if (metaEl) {
    metaObserver.observe(metaEl, { attributes: true, attributeFilter: ['content'] });
  }
  const sysQuery = window.matchMedia('(prefers-color-scheme: dark)');
  sysQuery.addEventListener('change', applyThemeColors);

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
    const h = container.clientHeight || 520;
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  let rafId = 0;
  const animate = (now: number) => {
    rafId = requestAnimationFrame(animate);
    if (!isVisible || document.hidden) return;

    if (!prefersReducedMotion) {
      const t = now * 0.0012;
      const posAttr = waveGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = basePos[i * 3 + 0];
        const bz = basePos[i * 3 + 2];
        const dy = Math.sin(bx * 0.28 + t) * 0.9 + Math.cos(bz * 0.35 + t * 0.8) * 0.6;
        posAttr.setY(i, basePos[i * 3 + 1] + dy);
      }
      posAttr.needsUpdate = true;
      particles.rotation.y = t * 0.04;
    }

    renderer.render(scene, camera);
  };

  rafId = requestAnimationFrame(animate);

  return () => {
    cancelAnimationFrame(rafId);
    visObserver.disconnect();
    metaObserver.disconnect();
    sysQuery.removeEventListener('change', applyThemeColors);
    window.removeEventListener('resize', onResize);
    waveGeo.dispose();
    waveMat.dispose();
    pGeo.dispose();
    pMat.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
