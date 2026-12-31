import * as THREE from 'three';
import { createTerrain } from './terrain.ts';
import { createSun } from './sun.ts';
import { createPostPipeline } from './post.ts';

export function initTerrainScene(container: HTMLElement, tiltDown = false): () => void {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isMobile = window.innerWidth < 768;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: !isMobile, powerPreference: 'high-performance' });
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
  scene.background = new THREE.Color('#0b111a');

  const camera = new THREE.PerspectiveCamera(60, width / Math.max(height, 1), 0.1, 200);
  camera.position.set(0, 2.2, 8);
  if (tiltDown) {
    camera.rotation.x = THREE.MathUtils.degToRad(-20);
    camera.position.y = 5.5;
  }

  const terrain = createTerrain(isMobile);
  scene.add(terrain.mesh);
  scene.add(terrain.stars);
  scene.add(terrain.dataNodes);

  const sun = createSun();
  scene.add(sun.group);

  const post = createPostPipeline(renderer, scene, camera, width, height, isMobile);

  let isVisible = true;
  let isTabHidden = document.hidden;
  let rafId = 0;

  let targetSpeed = 1.0;
  let currentSpeed = 1.0;
  let lastScrollY = window.scrollY;
  let pointerX = 0;
  let currentSteer = 0;
  let elapsedTerrain = 0;
  let elapsedSun = 0;
  let lastTime = performance.now();
  let nextFlickerTime = 0;

  const onScroll = () => {
    const dy = Math.abs(window.scrollY - lastScrollY);
    lastScrollY = window.scrollY;
    const boost = Math.min(dy * 0.04, 1.5);
    targetSpeed = 1.0 + boost;
  };

  const onPointerMove = (e: PointerEvent) => {
    pointerX = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
  };

  const onVisibilityChange = () => {
    isTabHidden = document.hidden;
    if (!isTabHidden && isVisible) {
      lastTime = performance.now();
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries[0]?.isIntersecting ?? true;
      if (isVisible && !isTabHidden) {
        lastTime = performance.now();
      }
    },
    { threshold: 0.02 }
  );
  observer.observe(container);

  const onResize = () => {
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const mobile = window.innerWidth < 768;
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
    post.resize(w, h, mobile);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVisibilityChange);

  const animate = (now: number) => {
    rafId = requestAnimationFrame(animate);
    if (!isVisible || isTabHidden) return;

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    elapsedSun += dt * 0.15;
    sun.uniforms.uTime.value = elapsedSun;
    sun.update(now * 0.001, prefersReducedMotion);

    if (!prefersReducedMotion) {
      currentSpeed += (targetSpeed - currentSpeed) * 0.05;
      targetSpeed += (1.0 - targetSpeed) * 0.04;
      elapsedTerrain += dt * currentSpeed;
      terrain.uniforms.uTime.value = elapsedTerrain;
      terrain.updateNodes(elapsedTerrain);

      const sway = Math.sin((now / 1000) * ((Math.PI * 2) / 7)) * 1.5;
      currentSteer += (pointerX * 2.0 - currentSteer) * 0.06;
      camera.position.x = sway + currentSteer;
      camera.rotation.z = THREE.MathUtils.degToRad(Math.sin((now / 1000) * ((Math.PI * 2) / 7)) * 3.0);

      if (now > nextFlickerTime) {
        post.crtPass.uniforms.uBrightness.value = 0.985 + Math.random() * 0.03;
        nextFlickerTime = now + 80 + Math.random() * 120;
      }
    }

    post.composer.render();
  };

  rafId = requestAnimationFrame(animate);

  return () => {
    cancelAnimationFrame(rafId);
    observer.disconnect();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    terrain.dispose();
    sun.dispose();
    post.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
