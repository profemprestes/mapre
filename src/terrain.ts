import * as THREE from 'three';

export interface TerrainHandle {
  mesh: THREE.Mesh;
  stars: THREE.Points;
  uniforms: {
    uTime: { value: number };
    uFogNear: { value: number };
    uFogFar: { value: number };
    uColorNear: { value: THREE.Color };
    uColorFar: { value: THREE.Color };
    uBgColor: { value: THREE.Color };
  };
  dispose: () => void;
}

const TERRAIN_VERT = /* glsl */ `
  attribute vec3 aBarycentric;
  uniform float uTime;
  varying vec3 vBarycentric;
  varying float vDepth;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  float fbm(vec2 p) {
    float value = 0.0;
    float amp = 0.5;
    for (int i = 0; i < 4; i++) {
      value += amp * noise(p);
      p *= 2.02;
      amp *= 0.5;
    }
    return value;
  }

  void main() {
    vBarycentric = aBarycentric;
    vec3 pos = position;
    float valley = smoothstep(6.0, 18.0, abs(pos.x));
    float h = fbm(vec2(pos.x * 0.08, pos.z * 0.08 - uTime * 0.6)) * valley * 7.0;
    pos.y += h;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vDepth = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const TERRAIN_FRAG = /* glsl */ `
  uniform float uFogNear;
  uniform float uFogFar;
  uniform vec3 uColorNear;
  uniform vec3 uColorFar;
  uniform vec3 uBgColor;

  varying vec3 vBarycentric;
  varying float vDepth;

  void main() {
    vec3 b = vBarycentric;
    float e = min(min(b.x, b.y), b.z);
    float line = 1.0 - smoothstep(0.0, fwidth(e) * 1.2, e);

    float depthFactor = clamp((vDepth - 18.0) / 85.0, 0.0, 1.0);
    vec3 wireColor = mix(uColorNear, uColorFar, depthFactor);
    vec3 col = mix(uBgColor, wireColor, line);

    float fogFactor = smoothstep(uFogNear, uFogFar, vDepth);
    col = mix(col, uBgColor, fogFactor);

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createTerrain(isMobile: boolean): TerrainHandle {
  const segments = isMobile ? 100 : 200;
  const indexed = new THREE.PlaneGeometry(80, 160, segments, segments);
  indexed.rotateX(-Math.PI / 2);

  const geometry = indexed.toNonIndexed();
  indexed.dispose();

  const count = geometry.attributes.position.count;
  const barycentric = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 3) {
    barycentric[i * 3 + 0] = 1;
    barycentric[i * 3 + 1] = 0;
    barycentric[i * 3 + 2] = 0;

    barycentric[(i + 1) * 3 + 0] = 0;
    barycentric[(i + 1) * 3 + 1] = 1;
    barycentric[(i + 1) * 3 + 2] = 0;

    barycentric[(i + 2) * 3 + 0] = 0;
    barycentric[(i + 2) * 3 + 1] = 0;
    barycentric[(i + 2) * 3 + 2] = 1;
  }
  geometry.setAttribute('aBarycentric', new THREE.BufferAttribute(barycentric, 3));

  const uniforms = {
    uTime: { value: 0 },
    uFogNear: { value: 40.0 },
    uFogFar: { value: 120.0 },
    // MAPRE colors: crimson red (#ff4136) near -> sky blue (#add8e6) far over deep navy (#0b111a)
    uColorNear: { value: new THREE.Color('#ff4136') },
    uColorFar: { value: new THREE.Color('#add8e6') },
    uBgColor: { value: new THREE.Color('#0b111a') },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader: TERRAIN_VERT,
    fragmentShader: TERRAIN_FRAG,
    uniforms,
    extensions: {
      derivatives: true,
    } as unknown as undefined,
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(0, -2.5, -55);

  // Starfield of 1,200 points above the horizon
  const starCount = 1200;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    starPositions[i * 3 + 0] = (Math.random() - 0.5) * 200;
    starPositions[i * 3 + 1] = Math.random() * 48 + 3;
    starPositions[i * 3 + 2] = -60 - Math.random() * 70;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xadd8e6,
    size: 0.35,
    transparent: true,
    opacity: 0.75,
  });
  const stars = new THREE.Points(starGeo, starMat);

  return {
    mesh,
    stars,
    uniforms,
    dispose: () => {
      geometry.dispose();
      material.dispose();
      starGeo.dispose();
      starMat.dispose();
    },
  };
}
