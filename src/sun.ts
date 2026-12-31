import * as THREE from 'three';

export interface SunHandle {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uTopColor: { value: THREE.Color };
    uBottomColor: { value: THREE.Color };
  };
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
  const geometry = new THREE.PlaneGeometry(28, 28);
  const uniforms = {
    uTime: { value: 0 },
    // MAPRE horizon disc: sky blue (#add8e6) top -> energetic red (#ff4136) bottom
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

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, 7.5, -108);

  return {
    mesh,
    uniforms,
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
