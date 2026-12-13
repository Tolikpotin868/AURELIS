import * as THREE from 'three';

/* =========================================================
   AURELIS — 3D hero sculpture
   A displaced sphere with a fresnel rim, wire shell and dust.
   ========================================================= */

const NOISE_GLSL = /* glsl */`
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);

  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);

  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;

  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));

  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);

  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);

  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);

  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;

  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

const vertexShader = /* glsl */`
uniform float uTime;
uniform float uAmp;

varying float vNoise;
varying float vHeight;
varying vec3 vNormalW;
varying vec3 vViewDir;

${NOISE_GLSL}

void main() {
  float n = snoise(position * 1.45 + vec3(0.0, uTime * 0.14, uTime * 0.07));
  float n2 = snoise(position * 3.1 - vec3(uTime * 0.08, 0.0, uTime * 0.05));
  float noise = n * 0.75 + n2 * 0.25;

  vec3 displaced = position + normal * noise * uAmp;

  vec4 mvPosition = modelViewMatrix * vec4(displaced, 1.0);

  vNoise = noise;
  vHeight = position.y;
  vNormalW = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPosition.xyz);

  gl_Position = projectionMatrix * mvPosition;
}
`;

const fragmentShader = /* glsl */`
uniform vec3 uColorA;
uniform vec3 uColorB;

varying float vNoise;
varying float vHeight;
varying vec3 vNormalW;
varying vec3 vViewDir;

void main() {
  vec3 normal = normalize(vNormalW);
  vec3 viewDir = normalize(vViewDir);

  float fresnel = pow(1.0 - clamp(dot(normal, viewDir), 0.0, 1.0), 2.3);
  float bands = smoothstep(-0.65, 0.85, vNoise);
  float depth = smoothstep(-1.1, 1.3, vHeight);

  vec3 color = mix(uColorA, uColorB, bands * 0.38);
  color += uColorB * fresnel * 1.05;
  color *= 0.5 + 0.5 * depth;

  gl_FragColor = vec4(color, 1.0);

  #include <colorspace_fragment>
}
`;

function createDust(radiusMin, radiusMax, count) {
  const positions = new Float32Array(count * 3);

  for (let i = 0; i < count; i += 1) {
    const radius = radiusMin + Math.random() * (radiusMax - radiusMin);
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);

    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.cos(phi);
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

  const material = new THREE.PointsMaterial({
    color: new THREE.Color('#C6A972'),
    size: 0.018,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  return new THREE.Points(geometry, material);
}

export function initScene(canvas) {
  if (!canvas) return;

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
  } catch (error) {
    console.warn('WebGL is not available:', error);
    canvas.style.display = 'none';
    return;
  }

  const isSmall = () => window.innerWidth < 768;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmall() ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setClearAlpha(0);

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(
    38,
    window.innerWidth / window.innerHeight,
    0.1,
    50
  );
  camera.position.set(0, 0, 5.1);

  const group = new THREE.Group();
  scene.add(group);

  /* composition: the sculpture sits to the right on desktop,
     lower and smaller on phones */
  const layout = {
    x: 1.9,
    y: 0.05,
    scale: 0.95
  };

  function applyLayout(width) {
    if (width > 900) {
      layout.x = 2.38;
      layout.y = 0.19;
      layout.scale = 0.72;
    } else if (width > 640) {
      layout.x = 0.53;
      layout.y = -0.08;
      layout.scale = 0.3;
    } else {
      /* on phones the sculpture floats in the open space
         between the headline and the lead paragraph */
      layout.x = 0.22;
      layout.y = 0.12;
      layout.scale = 0.25;
    }

    group.position.set(layout.x, layout.y, 0);
    group.scale.setScalar(layout.scale);
  }

  applyLayout(window.innerWidth);

  const geometry = new THREE.SphereGeometry(1.34, isSmall() ? 96 : 160, isSmall() ? 96 : 160);

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAmp: { value: 0.24 },
      uColorA: { value: new THREE.Color('#0B0D10') },
      uColorB: { value: new THREE.Color('#C6A972') }
    },
    vertexShader,
    fragmentShader
  });

  const sculpture = new THREE.Mesh(geometry, material);
  group.add(sculpture);

  const shell = new THREE.LineSegments(
    new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(2.05, 1)),
    new THREE.LineBasicMaterial({
      color: new THREE.Color('#C6A972'),
      transparent: true,
      opacity: 0.10
    })
  );
  group.add(shell);

  const dust = createDust(2.2, 4.4, isSmall() ? 380 : 720);
  group.add(dust);

  /* pointer parallax */
  let pointerX = 0;
  let pointerY = 0;
  let targetX = 0;
  let targetY = 0;
  let pointerActive = false;

  /* pointer parallax — present in both modes, subtler when motion is reduced */
  window.addEventListener('pointermove', (event) => {
    targetX = event.clientX / window.innerWidth - 0.5;
    targetY = event.clientY / window.innerHeight - 0.5;
    pointerActive = true;
  }, { passive: true });

  /* pause when the hero is out of view */
  const hero = document.querySelector('.hero');
  let heroVisible = true;

  if (hero && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      heroVisible = entry.isIntersecting;
    }, { threshold: 0 });
    observer.observe(hero);
  }

  function resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, width < 768 ? 1.5 : 2));
    renderer.setSize(width, height);

    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    applyLayout(width);
  }

  window.addEventListener('resize', resize, { passive: true });

  const clock = { last: performance.now(), elapsed: 0 };

  /* reduced motion keeps the sculpture alive, just calmer:
     slower morph and rotation, a hint of pointer parallax, no scroll drift */
  const motionScale = reduceMotion ? 0.65 : 1;
  const parallaxScale = reduceMotion ? 0.35 : 1;

  function render() {
    const now = performance.now();
    const delta = Math.min(0.1, (now - clock.last) / 1000);
    clock.last = now;

    if (document.hidden || !heroVisible) return;

    /* elapsed only while visible, so pausing the hero never jumps the pose */
    clock.elapsed += delta;
    const time = clock.elapsed;

    material.uniforms.uTime.value = time * 0.6 * motionScale;
    /* slow breathing keeps the surface alive even when rotation is calm */
    material.uniforms.uAmp.value = 0.24 + Math.sin(time * 0.45) * 0.035;
    group.rotation.y = time * 0.16 * motionScale;
    shell.rotation.y = -time * 0.05 * motionScale;
    shell.rotation.x = time * 0.03 * motionScale;
    dust.rotation.y = time * 0.03 * motionScale;

    if (pointerActive) {
      pointerX += (targetX - pointerX) * 0.045;
      pointerY += (targetY - pointerY) * 0.045;
      camera.position.x = pointerX * 0.55 * parallaxScale;
      camera.position.y = -pointerY * 0.35 * parallaxScale;
      camera.lookAt(0, 0, 0);
    }

    if (reduceMotion) {
      group.position.y = layout.y + Math.sin(time * 0.5) * 0.02;
    } else {
      const scrollProgress = Math.min(1, Math.max(0, window.scrollY / window.innerHeight));
      group.position.y = layout.y - scrollProgress * 1.3 + Math.sin(time * 0.6) * 0.045;
      group.rotation.x = scrollProgress * 0.35;
      sculpture.rotation.z = scrollProgress * 0.2;
    }

    renderer.render(scene, camera);
  }

  renderer.setAnimationLoop(render);
}
