import * as THREE from 'three';

export interface SunHandle {
  group: THREE.Group;
  uniforms: {
    uTime: { value: number };
    uTopColor: { value: THREE.Color };
    uBottomColor: { value: THREE.Color };
  };
  update: (elapsed: number, reducedMotion: boolean) => void;
  dispose: () => void;
}

const SUN_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SUN_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uTopColor;
  uniform vec3 uBottomColor;
  varying vec2 vUv;

  void main() {
    vec2 centered = vUv - vec2(0.5);
    float dist = length(centered) * 2.0;
    if (dist > 1.0) discard;

    float band = step(0.0, sin(vUv.y * 40.0 - uTime * 2.0) + (vUv.y - 0.1) * 4.0);
    if (band < 0.5) discard;

    float edge = 1.0 - smoothstep(0.95, 1.0, dist);
    vec3 col = mix(uBottomColor, uTopColor, vUv.y);
    gl_FragColor = vec4(col, edge);
  }
`;

export function createSun(): SunHandle {
  const group = new THREE.Group();
  group.position.set(0, 7.5, -108);

  const geometry = new THREE.PlaneGeometry(26, 26);
  const uniforms = {
    uTime: { value: 0 },
    uTopColor: { value: new THREE.Color('#add8e6') },
    uBottomColor: { value: new THREE.Color('#ff4136') },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader: SUN_VERT,
    fragmentShader: SUN_FRAG,
    uniforms,
    transparent: true,
    depthWrite: false,
  });

  const disc = new THREE.Mesh(geometry, material);
  group.add(disc);

  // Two counter-rotating 3D orbital rings echoing the circular MAPRE isotipo
  const outerRingGeo = new THREE.TorusGeometry(15.6, 0.24, 12, 72);
  const outerRingMat = new THREE.MeshBasicMaterial({
    color: 0xadd8e6,
    transparent: true,
    opacity: 0.6,
  });
  const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
  group.add(outerRing);

  const innerRingGeo = new THREE.TorusGeometry(14.2, 0.18, 12, 64, Math.PI * 1.45);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0xff4136,
    transparent: true,
    opacity: 0.8,
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  group.add(innerRing);

  const update = (elapsed: number, reducedMotion: boolean) => {
    if (!reducedMotion) {
      outerRing.rotation.z = elapsed * 0.18;
      outerRing.rotation.y = Math.sin(elapsed * 0.25) * 0.18;
      innerRing.rotation.z = -elapsed * 0.28;
      innerRing.rotation.x = Math.cos(elapsed * 0.2) * 0.14;
    }
  };

  return {
    group,
    uniforms,
    update,
    dispose: () => {
      geometry.dispose();
      material.dispose();
      outerRingGeo.dispose();
      outerRingMat.dispose();
      innerRingGeo.dispose();
      innerRingMat.dispose();
    },
  };
}
