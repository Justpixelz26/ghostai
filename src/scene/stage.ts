import * as THREE from "three";
import { CHAPTERS, PER_CHAPTER } from "./chapters";

/** One cloth, seven hidden shapes. The motion is simulated offline (tools/cloth.c) and replayed here. */
const N = 128;
const FRAMES = 73;

async function unpack(url: string, frames: number) {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`Could not load ${url}`);
  const head = new Uint8Array(await res.arrayBuffer());
  // Some hosts already unzip on the way; only unzip when the gzip marker is still there.
  const buf =
    head[0] === 0x1f && head[1] === 0x8b
      ? new Uint8Array(await new Response(new Blob([head]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())
      : head;
  const count = frames * 3 * N * N;
  const pos = new Float32Array(frames * N * N * 3);
  const ao = new Float32Array(frames * N * N);
  const a = new Int32Array(N * N);
  for (let f = 0; f < frames; f++) {
    for (let c = 0; c < 3; c++) {
      const base = (f * 3 + c) * N * N;
      for (let j = 0; j < N; j++) {
        let d = 0;
        let x = 0;
        for (let i = 0; i < N; i++) {
          const k = j * N + i;
          const z = buf[base + k] | (buf[count + base + k] << 8);
          const r = (z >>> 1) ^ -(z & 1);
          const e = r + (j ? a[k - N] : 0);
          a[k] = e;
          d = i === 0 ? e : i === 1 ? e : d + e;
          x = i === 0 ? e : x + d;
          pos[(f * N * N + k) * 3 + c] = ((x * 8) / 32767) * 2.6 + (c === 1 ? 1.3 : 0);
        }
      }
    }
    const base = count * 2 + f * N * N;
    for (let j = 0; j < N; j++) {
      let s = 0;
      for (let i = 0; i < N; i++) {
        s = (s + buf[base + j * N + i]) & 255;
        ao[f * N * N + j * N + i] = (s * 4) / 255;
      }
    }
  }
  return { pos, ao };
}

const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * t * (t * (6 * t - 15) + 10);
};

type Shot = { pos: [number, number, number]; look: [number, number, number]; fov: number; side: number; key: number; back: number; shift: number };
/** side: -1 puts the object right of centre so the words sit on the left, 1 the reverse. */
export const SHOTS: Shot[] = [
  { pos: [1.5, 1.35, 5.1], look: [0, 0.86, 0], fov: 28, side: -1, key: 3.6, back: 1, shift: 0.155 },
  { pos: [-3.9, 2.3, 4.6], look: [0.05, 0.42, 0.25], fov: 28, side: 1, key: 4, back: 1.24, shift: 0.215 },
  { pos: [1.7, 1.75, 5.7], look: [0, 0.62, 0], fov: 28, side: -1, key: 3.8, back: 1.02, shift: 0.17 },
  { pos: [-3.2, 2.5, 4.7], look: [0, 0.48, 0], fov: 28, side: 1, key: 3.8, back: 1.14, shift: 0.205 },
  { pos: [2.2, 1.9, 5.5], look: [-0.05, 0.6, 0], fov: 28, side: -1, key: 3.6, back: 1.18, shift: 0.2 },
  { pos: [-4.0, 2.2, 4.4], look: [0, 0.45, 0], fov: 28, side: 1, key: 3.4, back: 1.24, shift: 0.22 },
  { pos: [0.6, 1.7, 6.0], look: [0, 0.35, 0], fov: 28, side: 0, key: 2.6, back: 1.05, shift: 0 },
];

const lightSide = (s: Shot) => (s.side > 0 ? 1.25 : -1.25);

export type Stage = ReturnType<typeof createStage>;

export function createStage(canvas: HTMLCanvasElement, opts: { pixelRatio?: number; base?: string } = {}) {
  const base = opts.base ?? "/cloth";
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(opts.pixelRatio ?? Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const BG = new THREE.Color("#1b1d20");
  const scene = new THREE.Scene();
  scene.background = BG;
  const fog = new THREE.Fog(BG, 6.2, 13);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 40);

  // A small studio of soft boxes, used only for reflected light.
  const studio = new THREE.Scene();
  const panel = (w: number, h: number, x: number, y: number, z: number, k: number, tint = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0.5, 0);
    studio.add(m);
  };
  studio.background = new THREE.Color(0x14161a);
  panel(5, 5, -6, 5, 2, 5);
  panel(2, 7, 6, 3, -5, 4.2, 0xdfe9f2);
  panel(8, 2, 0, 8, 0, 1.1);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(studio, 0.05).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.42;

  const key = new THREE.DirectionalLight(0xfffaf2, 2.75);
  key.position.set(-3.4, 4.6, 2.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -2.4, right: 2.4, top: 2.8, bottom: -2.2, near: 1, far: 11 });
  key.shadow.bias = -0.0012;
  key.shadow.normalBias = -0.02; // the cloth's winding makes three.js push the other way
  key.shadow.radius = 5;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xcfe0ee, 1.7);
  rim.position.set(3.6, 2.6, -3.6);
  scene.add(rim);

  scene.add(new THREE.HemisphereLight(0xdde6ee, 0x3a3f45, 0.32));

  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 64), new THREE.MeshStandardMaterial({ color: 0x26292d, roughness: 0.92, metalness: 0 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const makeTex = () => {
    const t = new THREE.DataArrayTexture(new Uint16Array(N * N * 4 * FRAMES), N, N, FRAMES);
    t.format = THREE.RGBAFormat;
    t.type = THREE.HalfFloatType;
    t.minFilter = t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    return t;
  };
  const posTex = makeTex();
  const nrmTex = makeTex();
  const half = THREE.DataUtils.toHalfFloat;

  const write = (from: number, d: { pos: Float32Array; ao: Float32Array }) => {
    const n = d.ao.length / (N * N);
    const P = posTex.image.data as Uint16Array;
    const M = nrmTex.image.data as Uint16Array;
    for (let f = 0; f < n; f++) {
      const o = f * N * N;
      const q = (from + f) * N * N;
      for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
          const k = o + j * N + i;
          const l = i ? k - 1 : k, r = i < N - 1 ? k + 1 : k, u = j ? k - N : k, w = j < N - 1 ? k + N : k;
          const p = d.pos;
          const ax = p[r * 3] - p[l * 3], ay = p[r * 3 + 1] - p[l * 3 + 1], az = p[r * 3 + 2] - p[l * 3 + 2];
          const bx = p[w * 3] - p[u * 3], by = p[w * 3 + 1] - p[u * 3 + 1], bz = p[w * 3 + 2] - p[u * 3 + 2];
          let nx = bz * ay - by * az, ny = bx * az - bz * ax, nz = by * ax - bx * ay;
          const s = 1 / (Math.hypot(nx, ny, nz) || 1);
          nx *= s; ny *= s; nz *= s;
          const t = (q + j * N + i) * 4;
          P[t] = half(p[k * 3]); P[t + 1] = half(p[k * 3 + 1]); P[t + 2] = half(p[k * 3 + 2]); P[t + 3] = half(1);
          M[t] = half(nx); M[t + 1] = half(ny); M[t + 2] = half(nz); M[t + 3] = half(d.ao[k]);
        }
    }
    posTex.needsUpdate = nrmTex.needsUpdate = true;
  };

  const uniforms = {
    uPos: { value: posTex }, uNrm: { value: nrmTex }, uA: { value: 0 }, uB: { value: 0 }, uMix: { value: 0 },
    uTime: { value: 0 }, uHit: { value: new THREE.Vector4(0, -9, 0, 0) },
  };
  const head = /* glsl */ `
    precision highp sampler2DArray;
    uniform sampler2DArray uPos; uniform sampler2DArray uNrm; uniform float uA,uB,uMix,uTime; uniform vec4 uHit;
    vec4 spline(sampler2DArray t, vec2 uv, float layer){
      vec2 s=vec2(${N}.0); vec2 c=uv*s-0.5; vec2 f=fract(c); c-=f;
      vec2 f2=f*f,f3=f2*f; vec2 w0=(1.-f)*(1.-f)*(1.-f)/6., w1=(4.-6.*f2+3.*f3)/6., w3=f3/6., w2=1.-w0-w1-w3;
      vec2 g0=w0+w1,g1=w2+w3; vec2 h0=(c+w1/g0-0.5)/s, h1=(c+w3/g1+1.5)/s;
      return (texture(t,vec3(h0.x,h0.y,layer))*g0.x+texture(t,vec3(h1.x,h0.y,layer))*g1.x)*g0.y
            +(texture(t,vec3(h0.x,h1.y,layer))*g0.x+texture(t,vec3(h1.x,h1.y,layer))*g1.x)*g1.y; }
    vec4 ghNrm(vec2 u){ return mix(spline(uNrm,u,uA),spline(uNrm,u,uB),uMix); }
    vec3 ghPos(vec2 u, vec3 n){
      vec3 p=mix(spline(uPos,u,uA).xyz,spline(uPos,u,uB).xyz,uMix);
      float lift=smoothstep(.03,.5,p.y);
      p+=n*lift*.0045*(sin(p.x*5.+uTime*.9)+sin(p.y*7.-uTime*.7+p.z*4.));
      float d=distance(p,uHit.xyz); p-=n*uHit.w*exp(-d*d*26.)*lift;
      return p; }`;

  // Mesh is denser than the simulation so the spline can round the folds.
  const seg = 224;
  const geo = new THREE.PlaneGeometry(1, 1, seg, seg);
  const inset = 0.5 / N;
  const uvA = geo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uvA.count; i++) uvA.setXY(i, inset + uvA.getX(i) * (1 - 2 * inset), inset + uvA.getY(i) * (1 - 2 * inset));

  const patch = (s: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }, lit: boolean) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${head}\nvarying vec2 vCloth;`)
      .replace("#include <begin_vertex>", `vec3 gN=normalize(ghNrm(uv).xyz+1e-5); vec3 transformed=ghPos(uv,gN); vCloth=uv;`);
    if (!lit) return;
    s.vertexShader = s.vertexShader.replace("#include <beginnormal_vertex>", `vec3 objectNormal=normalize(ghNrm(uv).xyz+1e-5);`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${head}
        varying vec2 vCloth; float gAO;
        float gh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
        float gn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(gh(i),gh(i+vec2(1,0)),f.x),mix(gh(i+vec2(0,1)),gh(i+vec2(1,1)),f.x),f.y); }`)
      .replace("#include <normal_fragment_begin>", `
        float faceDirection=gl_FrontFacing?1.:-1.;
        vec4 gS=ghNrm(vCloth); gAO=gl_FrontFacing?gS.w:gS.w*.45;
        vec3 gW=normalize(gS.xyz);
        // fine creases and thread, faded out with distance so they never shimmer
        vec2 cu=vCloth*vec2(620.,620.); float fw=length(fwidth(cu)); float th=1.-smoothstep(.35,1.1,fw);
        vec2 thread=vec2(sin(cu.x*6.2832),sin(cu.y*6.2832))*.10*th;
        vec2 e=vec2(.0022,0.); vec2 cr=vCloth*vec2(26.,19.);
        float c0=gn(cr)+.5*gn(cr*2.3); vec2 crease=vec2(gn(cr+e.xy*26.)+.5*gn((cr+e.xy*26.)*2.3)-c0,gn(cr+e.yx*19.)+.5*gn((cr+e.yx*19.)*2.3)-c0)*.55;
        vec3 gT=normalize(cross(gW,vec3(.31,.2,.93))), gB=cross(gW,gT);
        gW=normalize(gW+gT*(thread.x+crease.x)+gB*(thread.y+crease.y));
        vec3 normal=normalize((viewMatrix*vec4(gW,0.)).xyz)*faceDirection; vec3 nonPerturbedNormal=normal;`)
      .replace("#include <aomap_fragment>", `
        float occ=mix(1.,gAO,.8); reflectedLight.indirectDiffuse*=occ; reflectedLight.indirectSpecular*=occ*occ;
        reflectedLight.directDiffuse*=mix(.7,1.,smoothstep(.1,.7,gAO));
        #ifdef USE_SHEEN
        sheenSpecularIndirect*=occ;
        #endif`);
  };
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xcfccc5, roughness: 0.74, sheen: 0.55, sheenRoughness: 0.42, sheenColor: new THREE.Color(0xdfe5ea), fog: false, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => patch(s, true);
  const depth = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
  depth.onBeforeCompile = (s) => patch(s, false);
  const cloth = new THREE.Mesh(geo, mat);
  cloth.customDepthMaterial = depth;
  cloth.castShadow = cloth.receiveShadow = true;
  cloth.frustumCulled = false;
  cloth.visible = false;
  scene.add(cloth);

  const hitBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 0.75, 4, 12), new THREE.MeshBasicMaterial());
  hitBody.position.y = 0.8;
  hitBody.updateMatrixWorld();
  const ray = new THREE.Raycaster();

  let restReady = false;
  let progress = 0;
  let yaw = 0, yawTo = 0, press = 0, pressTo = 0;
  let w = 1, hgt = 1;
  const look = new THREE.Vector3(), eye = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();

  const layout = () => {
    const p = Math.min(CHAPTERS - 1, Math.max(0, progress));
    const i = Math.min(CHAPTERS - 2, Math.floor(p));
    const t = smooth((p - i - 0.12) / 0.76);
    const A = SHOTS[i], B = SHOTS[i + 1];
    look.set(...A.look).lerp(b.set(...B.look), t);
    // travel on an arc around the object, not through it
    a.set(...A.pos); b.set(...B.pos);
    const ra = Math.hypot(a.x, a.z), rb = Math.hypot(b.x, b.z);
    const aa = Math.atan2(a.x, a.z), ab = Math.atan2(b.x, b.z);
    const ang = aa + (ab - aa) * t + yaw;
    const r = ra + (rb - ra) * t + Math.sin(Math.PI * t) * 0.55;
    const aspect = w / hgt;
    const tall = aspect < 0.85;
    const far = tall ? 1.36 + 0.4 * Math.min(1, p) : aspect < 1.3 ? 1.25 : 1;
    eye.set(Math.sin(ang) * r, a.y + (b.y - a.y) * t + Math.sin(Math.PI * t) * 0.25, Math.cos(ang) * r).sub(look).multiplyScalar(tall ? far : far * (A.back + (B.back - A.back) * t)).add(look);
    camera.position.copy(eye);
    const away = eye.distanceTo(look);
    fog.near = away + 1; fog.far = away + 8;
    camera.fov = A.fov + (B.fov - A.fov) * t;
    camera.aspect = aspect;
    camera.lookAt(look);
    const side = A.side * A.shift + (B.side * B.shift - A.side * A.shift) * t;
    // shift the picture instead of the camera so perspective stays true
    if (tall) camera.setViewOffset(w, hgt, 0, hgt * (0.205 - 0.02 * Math.min(1, p)), w, hgt);
    else camera.setViewOffset(w, hgt, side * w, 0, w, hgt);
    camera.updateProjectionMatrix();
    // The key light stays to the side of the camera so folds always read.
    const la = aa + yaw * 0.4 + (ab - aa) * t + lightSide(A) + (lightSide(B) - lightSide(A)) * t;
    const kh = A.key + (B.key - A.key) * t;
    key.position.set(Math.sin(la) * 4.2, kh, Math.cos(la) * 4.2);
    rim.position.set(-Math.sin(la) * 3.8, 2.4, -Math.cos(la) * 3.8);
    const f = restReady ? (i + smoothFrame((p - i - 0.12) / 0.76)) * PER_CHAPTER : 0;
    const f0 = Math.min(FRAMES - 1, Math.floor(f));
    uniforms.uA.value = f0;
    uniforms.uB.value = Math.min(FRAMES - 1, f0 + 1);
    uniforms.uMix.value = f - f0;
  };
  const smoothFrame = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) * 0.5 + t * 0.5; };

  return {
    renderer, scene, camera, uniforms,
    async loadFirst() { write(0, await unpack(`${base}/first.bin`, 1)); cloth.visible = true; },
    async loadRest() { write(1, await unpack(`${base}/rest.bin`, FRAMES - 1)); restReady = true; },
    get ready() { return restReady; },
    setSize(W: number, H: number) { w = W; hgt = H; renderer.setSize(W, H, false); },
    setProgress(p: number) { progress = p; },
    turn(dx: number) { yawTo = Math.max(-1.1, Math.min(1.1, yawTo + dx)); },
    release() { yawTo = 0; pressTo = 0; },
    point(nx: number, ny: number) {
      ray.setFromCamera(new THREE.Vector2(nx, ny), camera);
      const hit = ray.intersectObject(hitBody)[0];
      if (hit) { uniforms.uHit.value.x = hit.point.x; uniforms.uHit.value.y = hit.point.y; uniforms.uHit.value.z = hit.point.z; pressTo = 0.075; } else pressTo = 0;
    },
    render(time: number, dt = 1 / 60) {
      const k = 1 - Math.exp(-dt * 6);
      yaw += (yawTo - yaw) * k;
      press += (pressTo - press) * k;
      uniforms.uHit.value.w = press;
      uniforms.uTime.value = time;
      layout();
      renderer.render(scene, camera);
    },
    dispose() { renderer.dispose(); posTex.dispose(); nrmTex.dispose(); geo.dispose(); mat.dispose(); env.dispose(); pmrem.dispose(); },
  };
}
