import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

export interface PostHandle {
  composer: EffectComposer;
  crtPass: ShaderPass;
  bloomPass: UnrealBloomPass;
  resize: (width: number, height: number, isMobile: boolean) => void;
  dispose: () => void;
}

const CRT_SHADER = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uDistortion: { value: 0.035 },
    uBrightness: { value: 1.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uDistortion;
    uniform float uBrightness;
    varying vec2 vUv;

    vec2 barrel(vec2 uv, float k) {
      vec2 c = uv - 0.5;
      float r2 = dot(c, c);
      return c * (1.0 + k * r2) + 0.5;
    }

    void main() {
      vec2 uv = uDistortion > 0.0 ? barrel(vUv, uDistortion) : vUv;
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
        gl_FragColor = vec4(0.043, 0.067, 0.102, 1.0);
        return;
      }

      float px = 1.0 / max(uResolution.x, 1.0);
      float r = texture2D(tDiffuse, uv + vec2(px, 0.0)).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - vec2(px, 0.0)).b;
      vec3 col = vec3(r, g, b);

      float scan = mod(gl_FragCoord.y, 3.0) < 1.0 ? 0.88 : 1.0;
      col *= scan * uBrightness;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export function createPostPipeline(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  isMobile: boolean
): PostHandle {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomRes = isMobile
    ? new THREE.Vector2(Math.max(1, width * 0.5), Math.max(1, height * 0.5))
    : new THREE.Vector2(width, height);

  const bloomPass = new UnrealBloomPass(
    bloomRes,
    isMobile ? 0.7 : 0.95,
    0.55,
    0.15
  );
  composer.addPass(bloomPass);

  const crtPass = new ShaderPass(CRT_SHADER);
  crtPass.uniforms.uResolution.value.set(width, height);
  crtPass.uniforms.uDistortion.value = isMobile ? 0.0 : 0.035;
  composer.addPass(crtPass);

  return {
    composer,
    crtPass,
    bloomPass,
    resize: (w: number, h: number, mobile: boolean) => {
      composer.setSize(w, h);
      bloomPass.strength = mobile ? 0.7 : 0.95;
      crtPass.uniforms.uResolution.value.set(w, h);
      crtPass.uniforms.uDistortion.value = mobile ? 0.0 : 0.035;
    },
    dispose: () => {
      composer.dispose();
    },
  };
}
