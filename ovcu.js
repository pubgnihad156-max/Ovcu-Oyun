import * as THREE from 'three';

document.body.innerHTML = '';
let meta = document.querySelector('meta[name=viewport]');
if (!meta) { meta = document.createElement('meta'); meta.name = 'viewport'; document.head.appendChild(meta); }
meta.content = 'width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no';

const css = document.createElement('style');
css.textContent = `
html,body{margin:0;padding:0;overflow:hidden;background:#000;touch-action:none;user-select:none;-webkit-user-select:none;font-family:sans-serif}
canvas{display:block}
.btn{position:fixed;border-radius:50%;border:2px solid #fff6;color:#fff;font-weight:bold;display:flex;align-items:center;justify-content:center;touch-action:none;z-index:5}
#hud{position:fixed;top:8px;left:12px;color:#fff;font-weight:bold;font-size:15px;line-height:1.35;text-shadow:0 1px 4px #000;z-index:5;white-space:pre}
#msg{position:fixed;top:20%;width:100%;text-align:center;color:#ffe27a;font-size:21px;font-weight:bold;text-shadow:0 2px 4px #000;pointer-events:none;z-index:6}
#cross{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);color:#fff;font-size:28px;pointer-events:none;z-index:4}
#scope{position:fixed;inset:0;display:none;pointer-events:none;z-index:3;background:radial-gradient(circle at center,transparent 0 44vmin,#000 45vmin)}
#scope:before,#scope:after{content:'';position:absolute;background:#000}
#scope:before{left:0;right:0;top:50%;height:1px}
#scope:after{top:0;bottom:0;left:50%;width:1px}
#hurt{position:fixed;inset:0;pointer-events:none;z-index:4;box-shadow:inset 0 0 90px 30px #c00;opacity:0}
.screen{position:fixed;inset:0;z-index:10;background:#0b160ceb;color:#fff;overflow:auto;touch-action:pan-y;text-align:center;padding:12px;box-sizing:border-box}
.screen h1{margin:4px 0;color:#ffe27a;font-size:24px}
.screen button{display:block;width:min(420px,92%);margin:7px auto;padding:10px;font-size:16px;font-weight:bold;color:#fff;background:#3f6b2c;border:2px solid #fff4;border-radius:12px}
.screen button:disabled{background:#444;color:#aaa}
.screen label{display:block;margin:10px auto;width:min(420px,92%)}
.screen input{width:100%;touch-action:none}
.lobby{display:flex;justify-content:space-between;gap:12px;background:linear-gradient(90deg,#0d1a0ef2 0 40%,#0d1a0e33)}
.lobby .side{width:46%;max-width:300px}.lobby h1{font-size:34px;letter-spacing:4px;margin:0}
.screen.lobby .side button{width:100%;margin:5px 0;padding:8px;text-align:left}.screen.lobby .side button:first-of-type{background:#c4641f;font-size:19px}
.card{align-self:flex-end;background:#000a;border:1px solid #ffe27a88;border-radius:14px;padding:10px 18px;text-align:left;white-space:pre-line;line-height:1.5}.card h2,.card p{margin:2px 0}
.screen input[type=range]{width:100%}.screen input{user-select:text;-webkit-user-select:text;font-size:16px}
.grid{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.screen .grid button{width:190px;margin:0;font-size:13px}
.grid img{display:block;width:100%;height:76px;object-fit:contain;background:#c9d6c4;border-radius:8px;margin-bottom:5px}
`;
document.head.appendChild(css);

function el(id, cls, text, style) {
  const e = document.createElement('div');
  if (id) e.id = id;
  if (cls) e.className = cls;
  e.textContent = text || '';
  if (style) e.style.cssText = style;
  document.body.appendChild(e);
  return e;
}
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = THREE.MathUtils.clamp;

// ---------- Yaddaş ----------
const save = { money: 0, total: 30, owned: {}, sound: true, weapon: 'old', sens: 1, scopeSens: 1 };
try { Object.assign(save, JSON.parse(localStorage.getItem('ovcu')) || {}); } catch (e) {}
const owned = save.owned;

// ---------- Renderer və işıq ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.15));
renderer.setSize(innerWidth, innerHeight);
renderer.autoClear = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc4d6dc, 30, 170);
const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 600);
camera.rotation.order = 'YXZ';
const hemi = new THREE.HemisphereLight(0xdff0ff, 0x3b4a2a, 1.5);
const sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(768, 768);
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 140 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.04;
scene.add(hemi, sun, sun.target);

const matCache = {};
function mat(c, rough = 0.9, metal = 0, map = null) {
  const k = [c, rough, metal, map ? map.uuid : ''].join();
  return matCache[k] || (matCache[k] = new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, map }));
}
function mesh(geo, material, x, y, z, parent) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
const box = (w, h, d, m, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
const cyl = (r1, r2, h, m, x, y, z, p, seg = 12) => mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m, x, y, z, p);
const ball = (r, m, x, y, z, p, sx = 1, sy = 1, sz = 1) => {
  const b = mesh(new THREE.SphereGeometry(r, 12, 10), m, x, y, z, p);
  b.scale.set(sx, sy, sz);
  return b;
};
// iki nöqtə arasında konusvari hissə
function limb(a, b, r1, r2, m, parent) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const o = cyl(r2, r1, d.length(), m, 0, 0, 0, parent, 9);
  o.position.copy(A).addScaledVector(d, 0.5);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return o;
}
function texture(base, colors, count, w, h, repeat) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < count; i++) {
    g.fillStyle = colors[i % colors.length];
    g.fillRect(Math.random() * 256, Math.random() * 256, w, rand(1, h));
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const fur = texture('#d8d8d8', ['#b5b5b5', '#f4f4f4', '#999999'], 3500, 1, 9, [2, 2]);
const barkTex = texture('#6a4a32', ['#3a2618', '#8a6444', '#4a3222'], 2500, 4, 30, [2, 3]);
const grain = texture('#c8c8c8', ['#aaaaaa', '#e8e8e8', '#8f8f8f'], 9000, 2, 6, [110, 110]);
const walnut = texture('#7a4a24', ['#4e2c12', '#96622f', '#5f3718'], 700, 60, 3, [1, 3]);

// ---------- Biomlar ----------
const HALF = 150;
const wrap = v => ((v + HALF) % (2 * HALF) + 2 * HALF) % (2 * HALF) - HALF;
const BIOMES = {
  forest: { name: 'Meşə', color: 0x56762f },
  snow: { name: 'Qarlı dağ', color: 0xe4ebf0 },
  desert: { name: 'Səhra', color: 0xc9a864 },
  swamp: { name: 'Bataqlıq', color: 0x4c5536 }
};
const biome = (x, z) => (x = wrap(x), z = wrap(z)) < -60 ? 'snow' : z > 60 ? 'desert' : x < -60 ? 'swamp' : 'forest';
const smooth = THREE.MathUtils.smoothstep;
const K = Math.PI * 2 / 300;
const H = (x, z) => {
  x = wrap(x); z = wrap(z);
  return smooth(Math.hypot(x - 26, z - 18), 18, 32) * smooth(Math.hypot(x, z), 12, 40) * smooth(x, -62, -35) * smooth(150 - Math.abs(x), 0, 25) * smooth(150 - Math.abs(z), 0, 25) *
    Math.max(-1, Math.sin(x * K * 2) * Math.sin(z * K * 2) * 4.5 + Math.sin(x * K + 1.7) * Math.cos(z * K * 2) * 3.5 + 1.5);
};
const realRandom = Math.random;
let seed = 7;
Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const groundGeo = new THREE.PlaneGeometry(700, 700, 140, 140);
groundGeo.rotateX(-Math.PI / 2);
{
  const p = groundGeo.attributes.position, cols = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    c.set(BIOMES[biome(p.getX(i) + rand(-5, 5), p.getZ(i) + rand(-5, 5))].color).multiplyScalar(rand(0.9, 1.12));
    cols.push(c.r, c.g, c.b);
    p.setY(i, H(p.getX(i), p.getZ(i)));
  }
  groundGeo.computeVertexNormals();
  groundGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
}
const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, roughness: 1 }));
ground.receiveShadow = true;
scene.add(ground);

// ---------- Göy, dağlar ----------
const skyU = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, glow: { value: 1 }, cloud: { value: .2 }, time: { value: 0 }, night: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: skyU,
  vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform vec3 top; uniform vec3 low; uniform vec3 sunDir; uniform float glow; uniform float cloud; uniform float time; uniform float night; varying vec3 p;
  float h(vec2 v){ return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5453); }
  float n(vec2 v){ vec2 i=floor(v), f=fract(v); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.0),f.x),f.y); }
  float fbm(vec2 v){ float a=0.5, r=0.0; for(int k=0;k<5;k++){ r+=a*n(v); v*=2.1; a*=0.5; } return r; }
  void main(){ vec3 d = normalize(p);
    vec3 c = mix(low, top, pow(max(d.y,0.0),0.6));
    float s = max(dot(d, sunDir),0.0);
    c += (vec3(1.0,0.95,0.75) * smoothstep(0.9990,0.9994,s)*4.0 + vec3(1.0,0.8,0.5)*(pow(s,200.0)*0.7 + pow(s,12.0)*0.25)) * glow;
    vec3 m = normalize(vec3(-sunDir.x, max(-sunDir.y,0.35), sunDir.z));
    float md = dot(d,m);
    c = mix(c, vec3(0.9,0.92,0.95)*(0.7+0.4*fbm(d.xy*90.0)), smoothstep(0.9993,0.9995,md)*night);
    c += vec3(0.4,0.5,0.7)*pow(max(md,0.0),300.0)*0.4*night;
    c += step(0.997, h(floor(d.xz/(d.y+0.4)*220.0)))*night*step(0.05,d.y);
    float q = fbm(d.xz/(max(d.y,0.0)+0.25)*2.2 + time*0.015);
    float k = smoothstep(0.75-cloud*0.55, 0.95-cloud*0.45, q) * smoothstep(0.0,0.12,d.y);
    c = mix(c, mix(low*1.15+0.08*(1.0-night), vec3(0.45,0.48,0.52)*(1.0-night*0.85), cloud*0.6), k*0.95);
    gl_FragColor = vec4(c,1.0);
    #include <colorspace_fragment>
  }`
}));
sky.renderOrder = -1;
scene.add(sky);
for (let i = 0; i < 30; i++) {
  const a = i / 30 * Math.PI * 2, h = rand(45, 100);
  mesh(new THREE.ConeGeometry(rand(55, 90), h, 9, 1, true), mat(i % 2 ? 0x56687a : 0x667889), Math.cos(a) * 340, h / 2 - 4, Math.sin(a) * 340, scene);
}

const range = new THREE.Group();
range.add(...scene.children.filter(o => o.isMesh && o.geometry.type === 'ConeGeometry'));
scene.add(range);
const firstStatic = scene.children.length;
// ---------- Bitkilər ----------
const solids = [ground];
const trunks = [];
const dummy = new THREE.Object3D();
function instances(geo, material, list, place, solid = true) {
  const m = new THREE.InstancedMesh(geo, material, list.length);
  list.forEach((t, i) => {
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    place(dummy, t, i);
    dummy.position.y += H(t.x, t.z);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  });
  m.receiveShadow = true;
  m.castShadow = solid;
  scene.add(m);
  if (solid) solids.push(m);
  return m;
}
function spots(kind, n, rMul) {
  const out = [];
  while (out.length < n) {
    const x = rand(-HALF, HALF), z = rand(-HALF, HALF);
    if (biome(x, z) !== kind || Math.hypot(x, z) < 10 || Math.hypot(x - 26, z - 18) < 19) continue;
    const t = { x, z, s: rand(0.7, 1.5) };
    out.push(t);
    if (rMul) trunks.push({ x, z, r: rMul * t.s });
  }
  return out;
}
const bark = mat(0xffffff, 1, 0, barkTex);
const leafTex = texture('#cfcfcf', ['#6f6f6f', '#ffffff', '#9a9a9a', '#4f4f4f'], 2600, 3, 7, [4, 3]);
const wind = { value: 0 };
const at = y => (d, t) => { d.position.set(t.x, y * t.s, t.z); d.scale.setScalar(t.s); };
function leafy(r) {
  const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), j = 1 + Math.sin(x * 11) * Math.sin(y * 13) * Math.sin(z * 12) * .35;
    p.setXYZ(i, x * j, y * j, z * j);
  }
  g.computeVertexNormals();
  return g;
}
function pines(list, colors) {
  instances(new THREE.CylinderGeometry(0.12, 0.38, 6, 9), bark, list, at(3));
  colors.forEach((c, k) => {
    const geo = new THREE.ConeGeometry(2.3 - k * 0.38, 2.1, 14, 3, true), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), jag = 1 + Math.sin(Math.atan2(z, x) * 7 + y * 5) * 0.18;
      p.setXYZ(i, x * jag, y + (jag - 1) * 0.8, z * jag);
    }
    geo.computeVertexNormals();
    instances(geo, new THREE.MeshStandardMaterial({ color: c, map: leafTex, bumpMap: leafTex, bumpScale: 6, roughness: 1, side: THREE.DoubleSide }), list, (d, t, i) => {
      at(2.9 + k * 0.95)(d, t);
      d.rotation.y = i + k;
    });
  });
}
pines(spots('forest', 150, 0.4), [0x21401f, 0x284a24, 0x2f5529, 0x37602d, 0x406b32]);
pines(spots('snow', 80, 0.4), [0x2b4a3c, 0x4a6a5c, 0x7d978d, 0xb9ccc8, 0xf2f7fa]);
const oaks = spots('forest', 60, 0.45);
instances(new THREE.CylinderGeometry(0.25, 0.42, 3.4, 9), bark, oaks, at(1.7));
[[0, 4.4, 0, 1.8], [1.1, 3.8, 0.4, 1.2], [-1, 4, -0.5, 1.3], [0.2, 5.5, 0.2, 1.2]].forEach(([x, y, z, r], k) =>
  instances(leafy(r), mat(k % 2 ? 0x5f9033 : 0x4c7c2b, 1, 0, leafTex), oaks, (d, t) => {
    d.position.set(t.x + x * t.s, y * t.s, t.z + z * t.s);
    d.scale.setScalar(t.s);
  }));
const cacti = spots('desert', 70, 0.35);
const green = mat(0x4f7a3a);
instances(new THREE.CapsuleGeometry(0.3, 2.6, 4, 10), green, cacti, at(1.6));
for (const s of [-1, 1]) {
  instances(new THREE.CapsuleGeometry(0.16, 0.6, 4, 8), green, cacti, (d, t) => { d.position.set(t.x + s * 0.45 * t.s, (1.6 + s * 0.2) * t.s, t.z); d.rotation.z = Math.PI / 2; d.scale.setScalar(t.s); });
  instances(new THREE.CapsuleGeometry(0.16, 0.8, 4, 8), green, cacti, (d, t) => { d.position.set(t.x + s * 0.85 * t.s, (2.1 + s * 0.2) * t.s, t.z); d.scale.setScalar(t.s); });
}
const dead = spots('swamp', 70, 0.3);
instances(new THREE.CylinderGeometry(0.08, 0.3, 4.5, 7), bark, dead, at(2.2));
for (const s of [-1, 1]) instances(new THREE.CylinderGeometry(0.03, 0.1, 1.8, 5), bark, dead, (d, t, i) => {
  d.position.set(t.x + s * 0.5 * t.s, (3 + s * 0.6) * t.s, t.z);
  d.rotation.z = -s * 0.9;
  d.scale.setScalar(t.s);
});
for (let i = 0; i < 25; i++) {
  const w = mesh(new THREE.CircleGeometry(rand(3, 8), 20), mat(0x27463f, 0.08, 0.4), rand(-145, -65), 0.02 + i * 0.001, rand(-55, 55), scene);
  w.rotation.x = -Math.PI / 2;
}
const grassU = { wind, center: { value: new THREE.Vector2() } };
{
  const pts = [], N = 2600;
  for (let i = 0; i < 9; i++) {
    const a = rand(0, 6.28), r = rand(0, .3), x = Math.cos(a) * r, z = Math.sin(a) * r, h = rand(.3, .7), w = .035;
    pts.push(x - w, 0, z, x + w, 0, z, x + rand(-.15, .15), h, z + rand(-.15, .15));
  }
  const geo = new THREE.BufferGeometry();
  for (let i = 0, n = pts.length; i < n; i += 9) pts.push(...pts.slice(i + 3, i + 6), ...pts.slice(i, i + 3), ...pts.slice(i + 6, i + 9));
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pts.map((v, i) => i % 3 === 1 ? 1 : 0), 3));
  const m = new THREE.MeshStandardMaterial({ color: 0x86ad42, roughness: 1 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, grassU);
    sh.vertexShader = `uniform float wind; uniform vec2 center;
    float H(float x, float z){ float K = 6.2831853 / 300.0;
      return smoothstep(18.0, 32.0, distance(vec2(x,z), vec2(26.0,18.0))) * smoothstep(12.0, 40.0, length(vec2(x,z))) * smoothstep(-62.0, -35.0, x) * smoothstep(0.0, 25.0, 150.0 - abs(x)) * smoothstep(0.0, 25.0, 150.0 - abs(z)) * max(-1.0, sin(x*K*2.0)*sin(z*K*2.0)*4.5 + sin(x*K+1.7)*cos(z*K*2.0)*3.5 + 1.5); }
    ` + sh.vertexShader.replace('#include <project_vertex>', `
    vec2 q = mod(instanceMatrix[3].xz - center + 22.0, 44.0) - 22.0 + center;
    vec2 w = mod(q + 150.0, 300.0) - 150.0;
    float k = (1.0 - smoothstep(16.0, 22.0, length(q - center))) * step(-60.0, w.y) * step(w.y, 60.0) * step(8.5, distance(w, vec2(34.0,18.0))) * max(step(3.0, abs(w.x - 19.0)), step(4.0, abs(w.y - 18.0)));
    vec3 v = transformed * k;
    float gust = sin(wind * 2.2 + q.x * .25 + q.y * .18) + .4 * sin(wind * 5.0 + q.x);
    v.x += gust * v.y * v.y * .55; v.z += gust * v.y * v.y * .25;
    v += vec3(q.x, H(w.x, w.y), q.y);
    vec4 mvPosition = viewMatrix * vec4(v, 1.0);
    gl_Position = projectionMatrix * mvPosition;`).replace('#include <worldpos_vertex>', 'vec4 worldPosition = vec4(v, 1.0);');
  };
  const field = new THREE.InstancedMesh(geo, m, N);
  for (let i = 0; i < N; i++) { dummy.position.set(rand(0, 44), 0, rand(0, 44)); dummy.rotation.set(0, rand(0, 6), 0); dummy.scale.setScalar(1); dummy.updateMatrix(); field.setMatrixAt(i, dummy.matrix); }
  field.frustumCulled = false;
  field.name = 'grass';
  scene.add(field);
}
const rocks = [];
for (let i = 0; i < 110; i++) { rocks.push({ x: rand(-HALF, HALF), z: rand(-HALF, HALF) }); const t = rocks[rocks.length - 1]; if (Math.hypot(t.x - 26, t.z - 18) < 19) t.z -= 50; }
instances(new THREE.DodecahedronGeometry(1, 1), mat(0x7d7a72), rocks, (d, t) => {
  d.position.set(t.x, 0.1, t.z);
  d.rotation.set(rand(0, 3), rand(0, 3), 0);
  d.scale.set(rand(0.4, 1.5), rand(0.25, 0.9), rand(0.4, 1.3));
});
Math.random = realRandom;
const world = new THREE.Group();
{
  const parts = [ground, ...scene.children.slice(firstStatic).filter(o => o.isMesh && o.frustumCulled)];
  world.add(...parts);
  for (const x of [-300, 0, 300]) for (const z of [-300, 0, 300]) if (x || z) for (const o of parts) {
    const c = o.clone(); c.position.x += x; c.position.z += z; c.userData = { ...c.userData, tile: [x, z] }; world.add(c);
    if (solids.includes(o)) solids.push(c);
  }
  scene.add(world);
}
const blocked = (x, z, extra = 0.35) => trunks.some(t => Math.abs(wrap(x - t.x)) < 4 && Math.abs(wrap(z - t.z)) < 4 && Math.hypot(wrap(x - t.x), wrap(z - t.z)) < t.r + extra);

// ---------- Heyvanlar ----------
// len: bədən, r: qalınlıq, leg: ayaq, neck: boyun, head: baş
const TYPES = {
  maral:  { name: 'Maral', color: 0x8c5a2b, belly: 0xc9a77a, size: 1, len: 1.0, r: .36, leg: 1.0, neck: .75, head: .2, ear: .2, antler: 1, hp: 100, price: 150, walk: 1.5, run: 9, biome: 'forest', n: 4 },
  sigin:  { name: 'Sığın', color: 0x4a3322, belly: 0x6a5038, size: 1.35, len: 1.1, r: .45, leg: 1.1, neck: .55, head: .26, ear: .2, antler: 2, hp: 220, price: 350, walk: 1.2, run: 8, biome: 'snow', n: 2 },
  dovsan: { name: 'Dovşan', color: 0xbfae95, belly: 0xf0e8da, size: .4, len: .6, r: .34, leg: .45, neck: .2, head: .24, ear: .7, hp: 20, price: 80, walk: 1.4, run: 11, biome: 'forest', n: 4 },
  tulku:  { name: 'Tülkü', color: 0xc8641e, belly: 0xf2e4d0, size: .6, len: .9, r: .25, leg: .55, neck: .3, head: .2, ear: .26, tail: .9, hp: 50, price: 180, walk: 2, run: 10, biome: 'snow', n: 2 },
  canavar:{ name: 'Canavar', color: 0x7d8084, belly: 0xc8c8c4, size: .85, len: 1.0, r: .3, leg: .75, neck: .4, head: .23, ear: .22, tail: .7, hp: 90, price: 250, walk: 2, run: 8, biome: 'forest', n: 3, dmg: 12, aggro: 22 },
  donuz:  { name: 'Çöl donuzu', color: 0x3d3128, belly: 0x55443a, size: .8, len: .9, r: .43, leg: .55, neck: .2, head: .29, ear: .18, tusk: 1, hp: 130, price: 220, walk: 1.4, run: 7.5, biome: 'swamp', n: 3, dmg: 15, aggro: 12 },
  ayi:    { name: 'Ayı', color: 0x4b2e1a, belly: 0x5e3d25, size: 1.25, len: .95, r: .58, leg: .75, neck: .3, head: .34, ear: .14, hp: 300, price: 600, walk: 1.2, run: 7, biome: 'snow', n: 2, dmg: 28, aggro: 18 },
  ceyran: { name: 'Ceyran', color: 0xc99555, belly: 0xf3e6cc, size: .75, len: .85, r: .27, leg: 1.0, neck: .7, head: .18, ear: .22, horn: 1, hp: 60, price: 200, walk: 1.8, run: 12, biome: 'desert', n: 4 },
  deve:   { name: 'Dəvə', color: 0xb08a58, belly: 0xc4a372, size: 1.4, len: 1.0, r: .42, leg: 1.3, neck: .95, head: .22, ear: .14, hump: 1, hp: 250, price: 300, walk: 1.1, run: 7, biome: 'desert', n: 2 },
  bebir:  { name: 'Bəbir', color: 0xc9953f, belly: 0xf0dfb8, size: .9, len: 1.2, r: .27, leg: .65, neck: .25, head: .22, ear: .12, tail: 1.3, hp: 160, price: 1500, walk: 1.6, run: 11, biome: 'forest', n: 1, dmg: 22, aggro: 12, rare: 1 },
  agmaral:{ name: 'Ağ maral', color: 0xf1ede4, belly: 0xffffff, size: 1.1, len: 1.0, r: .36, leg: 1.05, neck: .75, head: .2, ear: .2, antler: 1, hp: 130, price: 1200, walk: 1.5, run: 12, biome: 'snow', n: 1, rare: 1 }
};
const animals = [];
function makeAnimal(type) {
  const t = TYPES[type], g = new THREE.Group(), body = new THREE.Group();
  g.add(body);
  const skin = mat(t.color, 1, 0, fur), under = mat(t.belly, 1, 0, fur), black = mat(0x0c0a09, 0.3), bone = mat(0xe4d5b0, 0.6);
  const y = t.leg + t.r * 0.55, front = t.len / 2;
  const headPos = [0, y + t.neck * 0.75 + t.r * 0.2, front + t.neck * 0.55 + 0.15];
  const headParts = [], bear = t.name === 'Ayı', snout = bear ? 1.45 : 2;
  skin.bumpMap = under.bumpMap = fur; skin.bumpScale = under.bumpScale = 4;
  for (const s of [-1, 1]) {
    ball(t.r * .55, skin, s * t.r * .48, y - t.r * .1, front * .8, body, .75, 1.35, 1);
    ball(t.r * .62, skin, s * t.r * .45, y - t.r * .08, -front * .8, body, .75, 1.3, 1.05);
  }
  if (bear) ball(t.r * .7, skin, 0, y + t.r * .55, front * .5, body);
  ball(t.r, skin, 0, y + 0.03, front * 0.75, body, 0.95, 1.12, 1.1);
  ball(t.r, skin, 0, y + 0.02, -front * 0.75, body, 0.95, 1.05, 1.1);
  limb([0, y, -front * 0.75], [0, y, front * 0.75], t.r * 0.93, t.r * 0.97, skin, body);
  ball(t.r * 0.85, under, 0, y - t.r * 0.28, 0, body, 0.9, 0.85, t.len / t.r * 0.6);
  headParts.push(limb([0, y + t.r * 0.25, front], headPos, t.r * 0.62, t.head * 0.75, skin, body));
  const [hx, hy, hz] = headPos, h = t.head;
  headParts.push(ball(h, skin, hx, hy, hz, body, 0.95, 0.95, 1.1));
  headParts.push(limb([0, hy - h * 0.15, hz + h * 0.5], [0, hy - h * 0.45, hz + h * snout], h * 0.65, h * (bear ? .45 : .33), skin, body));
  headParts.push(ball(h * 0.28, black, 0, hy - h * 0.35, hz + h * (snout + .15), body, 1.2, .85, .9));
  for (const s of [-1, 1]) {
    ball(h * 0.14, black, s * h * 0.74, hy + h * 0.2, hz + h * 0.6, body);
    ball(h * .04, mat(0xffffff, .1), s * h * .84, hy + h * .25, hz + h * .68, body);
    limb([0, hy - h * .72, hz + h * .6], [s * h * .1, hy - h * .65, hz + h * (snout - .1)], h * .18, h * .1, under, body);
    if (bear) ball(h * .3, skin, s * h * .65, hy + h * .85, hz - h * .2, body, 1, 1, .5);
    else limb([s * h * 0.55, hy + h * 0.65, hz - h * 0.2], [s * (h * 0.7 + t.ear * 0.2), hy + h * 0.65 + t.ear, hz - h * 0.35], t.ear * 0.22, 0.01, skin, body);
    if (t.antler === 1) {
      limb([s * .08, hy + h, hz], [s * .35, hy + .55, hz - .2], .035, .025, bone, body);
      limb([s * .35, hy + .55, hz - .2], [s * .55, hy + .9, hz], .025, .008, bone, body);
      limb([s * .22, hy + .38, hz - .1], [s * .2, hy + .65, hz + .15], .022, .006, bone, body);
      limb([s * .35, hy + .55, hz - .2], [s * .32, hy + .9, hz - .3], .022, .006, bone, body);
    }
    if (t.antler === 2) {
      limb([s * .1, hy + h * .7, hz], [s * .45, hy + .35, hz - .1], .05, .04, bone, body);
      ball(.3, bone, s * .65, hy + .48, hz - .1, body, 1.2, 0.18, 0.75).rotation.z = s * 0.4;
      for (let k = -1; k < 2; k++) limb([s * .75, hy + .52, hz - .1 + k * .14], [s * .95, hy + .8, hz - .1 + k * .2], .025, .006, bone, body);
    }
    if (t.horn) limb([s * .07, hy + h * .8, hz], [s * .14, hy + .55, hz - .22], .03, .006, mat(0x2b2018), body);
    if (t.tusk) limb([s * h * .4, hy - h * .5, hz + h * 1.6], [s * h * .75, hy - h * .05, hz + h * 1.85], .035, .006, bone, body);
  }
  if (t.hump) ball(t.r * 0.8, skin, 0, y + t.r * 0.95, -0.05, body, 0.85, 1.1, 1.1);
  if (t.tail) {
    limb([0, y + .1, -front - t.r * .6], [0, y - .15, -front - t.r - t.tail * .7], t.r * .3, t.r * .38, skin, body);
    ball(t.r * .36, under, 0, y - .17, -front - t.r - t.tail * .72, body, 1, 1, 1.6);
  } else ball(t.r * 0.35, under, 0, y + t.r * 0.25, -front - t.r * 0.95, body);
  const legs = [], thick = t.r * 0.33;
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const hip = new THREE.Group();
    hip.position.set(sx * t.r * 0.6, t.leg, sz * front * 0.8);
    const L = t.leg;
    const knee = new THREE.Group(), kz = sz < 0 ? -0.1 : 0.02;
    knee.position.set(0, -L * 0.45, kz);
    limb([0, 0.12, 0], [0, -L * 0.45, kz], thick * 1.5, thick * 0.85, skin, hip);
    limb([0, 0, 0], [0, -L * 0.55 + 0.06, -kz], thick * 0.85, thick * 0.6, skin, knee);
    ball(thick * 0.85, black, 0, -L * 0.55 + 0.05, 0.03 - kz, knee, 1, 0.65, 1.3);
    hip.add(knee);
    hip.userData = { knee, front: sz > 0 };
    body.add(hip);
    legs.push(hip);
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.g = g; o.userData.head = headParts.includes(o); } });
  g.scale.setScalar(t.size);
  scene.add(g);
  const a = { g, body, legs, t, dir: rand(0, 6.28), flee: 0, rage: 0, dead: 0, step: 0, idle: 0, bite: 0, growl: 0 };
  respawn(a);
  animals.push(a);
}
function respawn(a) {
  let x, z, n = 0;
  do { x = rand(-140, 140); z = rand(-140, 140); }
  while ((biome(x, z) !== a.t.biome || Math.hypot(wrap(x - camera.position.x), wrap(z - camera.position.z)) < 40 || blocked(x, z, 1)) && ++n < 300);
  a.g.position.set(x, 0, z);
  a.body.rotation.z = 0;
  a.body.position.y = 0;
  a.hp = a.t.hp;
  a.dead = a.flee = a.rage = a.trapped = 0;
  a.counted = false;
  if (a.skinned) a.g.traverse(o => { if (o.isMesh && o.userData.old) o.material = o.userData.old; });
  a.skinned = false;
  a.away = a.t.rare ? rand(90, 240) : 0;
  a.g.visible = !a.away;
}

// ---------- Silahlar ----------
const WEAPONS = {
  old:    { name: 'Köhnə tüfəng', price: 0, mag: 5, dmg: 100, rate: 1.1, reload: 2.2, fov: 24, wood: true, len: .8, scope: 1 },
  double: { name: 'Qoşalülə', price: 900, mag: 2, dmg: 34, rate: .45, reload: 1.8, fov: 50, wood: true, len: .72, pellets: 8, spread: .035, twin: 1 },
  semi:   { name: 'Yarımavtomat karabin', price: 1800, mag: 10, dmg: 70, rate: .28, reload: 2.4, fov: 30, len: .65, scope: 1, clip: 1 },
  auto:   { name: 'AK-47', price: 3500, mag: 30, dmg: 48, rate: .11, reload: 2.6, fov: 45, wood: true, len: .55, clip: 2, auto: true },
  sniper: { name: 'Ağır snayper .338', price: 5000, mag: 5, dmg: 320, rate: 1.4, reload: 3, fov: 9, len: 1.05, scope: 2, clip: 1, brake: 1 }
};
if (!WEAPONS[save.weapon]) save.weapon = 'old';
function makeAK() {
  const g = new THREE.Group(), steel = mat(0x24262a, 0.35, 0.8), dark = mat(0x121315, 0.5, 0.6), wood = mat(0xd98a55, 0.35, 0, walnut);
  const tube = (r, len, m, y, z) => { cyl(r, r, len, m, 0, y, z, g).rotation.x = Math.PI / 2; };
  box(.056, .065, .34, steel, 0, .025, 0, g);
  tube(.028, .3, dark, .055, .01);
  limb([0, .02, .17], [0, -.035, .5], .028, .045, wood, g);
  box(.05, .13, .025, dark, 0, -.04, .51, g);
  limb([0, -.01, .15], [0, -.14, .21], .024, .022, wood, g);
  let y = -.02, z = -.065;
  for (let i = 0; i < 6; i++) { box(.036, .045, .07, dark, 0, y - .02, z, g).rotation.x = i * .13; y -= .034; z -= .004 + i * .006; }
  box(.062, .05, .2, wood, 0, .02, -.27, g);
  tube(.024, .17, wood, .075, -.26);
  tube(.012, .12, steel, .08, -.4);
  tube(.014, .36, steel, .042, -.52);
  box(.03, .045, .035, steel, 0, .06, -.45, g);
  box(.008, .075, .012, dark, 0, .09, -.64, g);
  box(.028, .02, .05, dark, 0, .095, -.14, g);
  tube(.019, .05, dark, .042, -.71);
  limb([.028, .04, .06], [.055, .045, .08], .007, .007, steel, g);
  g.userData.muzzle = -.75;
  return g;
}
function makeGun(w) {
  if (w.auto) return makeAK();
  const g = new THREE.Group();
  const steel = mat(0x2a2d31, 0.3, 0.75), black = mat(0x141517, 0.55, 0.3);
  const stock = w.wood ? mat(0xffffff, 0.45, 0, walnut) : mat(0x3b4230, 0.7);
  const profile = (pts, width, m) => {
    const s = new THREE.Shape();
    pts.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y));
    const geo = new THREE.ExtrudeGeometry(s, { depth: width, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 });
    geo.translate(0, 0, -width / 2);
    const o = mesh(geo, m, 0, 0, 0, g);
    o.rotation.y = -Math.PI / 2;
    return o;
  };
  // qundaq və ön ağaclıq
  profile([[.12, .035], [.3, .02], [.66, .0], [.66, -.17], [.58, -.18], [.32, -.085], [.22, -.09], [.19, -.14], [.13, -.13], [.14, -.04]], .05, stock);
  profile([[-.42, .02], [-.1, .025], [.14, .035], [.14, -.04], [-.08, -.05], [-.4, -.035]], .055, stock);
  box(.052, .175, .02, black, 0, -.082, .668, g);
  // qəbuledici, lülə
  box(.055, .055, .3, steel, 0, .05, .02, g);
  const tube = (r, len, m, x, y, z) => { const o = cyl(r, r, len, m, x, y, z, g); o.rotation.x = Math.PI / 2; return o; };
  const end = -.13 - w.len;
  for (const x of w.twin ? [-.019, .019] : [0]) tube(.017, w.len, steel, x, .055, -.13 - w.len / 2);
  if (w.brake) { box(.06, .045, .11, black, 0, .055, end, g); tube(.012, .3, black, .03, -.02, -.55); tube(.012, .3, black, -.03, -.02, -.55); }
  else box(.008, .025, .012, black, 0, .082, end + .02, g);
  const guard = mesh(new THREE.TorusGeometry(.038, .006, 6, 16, Math.PI), steel, 0, -.052, .08, g);
  guard.rotation.set(Math.PI, Math.PI / 2, 0);
  box(.01, .045, .012, black, 0, -.06, .075, g);
  limb([.025, .055, .08], [.085, .02, .1], .008, .008, steel, g);
  ball(.016, black, .09, .017, .1, g);
  if (w.clip === 1) box(.04, .1, .07, black, 0, -.085, -.03, g);
  if (w.clip === 2) for (let i = 0; i < 4; i++) box(.038, .055, .065, black, 0, -.07 - i * .043, -.04 - i * i * .007, g).rotation.x = i * .12;
  if (w.auto) { tube(.012, .34, steel, 0, .09, -.28); box(.012, .07, .02, black, 0, .1, -.5, g); }
  if (w.scope) {
    const k = w.scope === 2 ? 1.3 : 1;
    tube(.022 * k, .26, black, 0, .135, .0);
    tube(.038 * k, .09, black, 0, .135, -.16);
    tube(.03 * k, .07, black, 0, .135, .15);
    const lens = mesh(new THREE.CircleGeometry(.027 * k, 20), mat(0x3a7fb0, 0.05, 0.9), 0, .135, .1855, g);
    lens.renderOrder = 1;
    cyl(.012, .012, .03, black, 0, .17, 0, g);
    for (const z of [-.07, .07]) box(.02, .045, .025, steel, 0, .095, z, g);
  }
  g.userData.muzzle = end - .06;
  return g;
}
function makeHands(g) {
  const sleeve = mat(0x46512f, 1, 0, fur), skin = mat(0xc98d68, 0.75), cloth = mat(0x2e2b22);
  const hand = (from, to, dir) => {
    limb(from, to, .085, .042, sleeve, g);
    limb(to, [to[0], to[1] + .015, to[2] - .035], .042, .036, cloth, g);
    ball(.042, skin, to[0], to[1] + .012, to[2] - .045, g, 1.05, .85, 1.2);
    for (let i = 0; i < 4; i++) {
      const z = to[2] - .085 + i * .027;
      limb([to[0], to[1] - .025, z], [to[0] + dir * .048, to[1] + .005, z], .013, .012, skin, g);
      limb([to[0] + dir * .048, to[1] + .005, z], [to[0] + dir * .036, to[1] + .05, z], .012, .009, skin, g);
    }
    limb([to[0] - dir * .03, to[1], to[2] - .02], [to[0] - dir * .042, to[1] + .06, to[2] - .09], .016, .011, skin, g);
  };
  hand([.3, -.45, .72], [.012, -.085, .19], -1);
  hand([-.42, -.42, .2], [-.012, -.075, -.24], 1);
}

const gunScene = new THREE.Scene();
const gunCam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.01, 10);
const gunHemi = new THREE.HemisphereLight(0xffffff, 0x443322, 2);
const gunLight = new THREE.DirectionalLight(0xffffff, 1.8);
gunLight.position.set(-1, 2, 1);
gunScene.add(gunHemi, gunLight);
let gun = null;
const flash = new THREE.Mesh(new THREE.IcosahedronGeometry(.055, 0), new THREE.MeshBasicMaterial({ color: 0xffd04a }));
function equip(id) {
  if (gun) gunScene.remove(gun);
  save.weapon = id;
  gun = makeGun(WEAPONS[id]);
  makeHands(gun);
  flash.position.set(0, .055, gun.userData.muzzle);
  flash.visible = false;
  gun.add(flash);
  gunScene.add(gun);
}

// ---------- Ov avtomobili ----------
const cabRear = new THREE.Group(), variants = [0, 1, 2, 3].map(() => new THREE.Group()), arms = [], legs = new THREE.Group(), doors = [], pedals = [], lamps = [], car = new THREE.Group(), wheels = [], steer = new THREE.Group(), hands = new THREE.Group();
{
  const paint = mat(0x56603a, 0.6, 0.25), black = mat(0x151515, 0.8), glass = mat(0x88b4c8, 0.05, 0.6), chrome = mat(0xaab0b4, 0.25, 0.9);
  const body = new THREE.Shape();
  body.moveTo(-2.1, .6); body.lineTo(-1.93, .55);
  for (const z of [-1.35, 1.35]) body.absarc(z, .48, .585, Math.PI - .12, .12, true);
  for (const [z, y] of [[2.1, .6], [2.1, 1.35], [.8, 1.35], [.75, 1.15], [-.65, 1.18], [-.75, 1.42], [-2, 1.27]]) body.lineTo(z, y);
  const shell = mesh(new THREE.ExtrudeGeometry(body, { depth: 1.8, bevelSize: .05, bevelThickness: .05, bevelSegments: 3 }), paint, .9, 0, 0, car);
  shell.rotation.y = -Math.PI / 2;
  for (const x of [-.9, .9]) {
    for (const z of [-.7, .5, 1.75]) box(.08, .85, .08, black, x, 1.7, z, car);
    for (const z of [-1.35, 1.35]) mesh(new THREE.TorusGeometry(.6, .07, 6, 16, Math.PI), black, x * 1.1, .48, z, car).rotation.y = Math.PI / 2;
    box(.25, .07, 1.5, black, x * 1.1, .55, 0, car);
    box(.2, .14, .08, black, x * 1.2, 1.5, -.72, car);
    box(.25, .14, .05, mat(0xc0221a, 0.3), x * .75, 1.05, 2.15, car);
    box(.5, .5, .15, black, x * .45, 1.3, .55, car);
  }
  const pane = new THREE.MeshStandardMaterial({ color: 0x9fd0e8, transparent: true, opacity: .15, roughness: .05 });
  box(1.72, .65, .02, pane, 0, 1.72, -.72, car);
  box(1.95, .1, 2.55, paint, 0, 2.15, .52, cabRear);
  box(1.8, .4, .14, black, 0, 1.3, -.68, car);
  for (let i = -3; i <= 3; i++) box(.08, .3, .05, chrome, i * .14, 1, -2.14, car);
  for (const y of [.7]) for (const z of [-2.17, 2.17]) box(2.05, .2, .2, chrome, 0, y, z, car);
  for (const x of [-.7, .7]) ball(.14, mat(0xfff2b0, 0.2, 0.5), x, 1.05, -2.12, car, 1, 1, .5);
  mesh(new THREE.TorusGeometry(.3, .14, 10, 18), black, 0, 1.15, 2.28, car);
  for (const x of [-1.02, 1.02]) for (const z of [-1.35, 1.35]) {
    const hub = new THREE.Group(), spin = new THREE.Group();
    hub.position.set(x, .48, z); hub.add(spin); car.add(hub);
    cyl(.48, .48, .36, black, 0, 0, 0, spin, 20).rotation.z = Math.PI / 2;
    cyl(.25, .25, .38, chrome, 0, 0, 0, spin, 12).rotation.z = Math.PI / 2;
    for (const r of [0, Math.PI / 2]) box(.4, .07, .4, black, 0, 0, 0, spin).rotation.x = r;
    wheels.push({ hub, spin, front: z < 0 });
  }
  const column = new THREE.Group();
  column.position.set(-.45, 1.45, -.45); column.rotation.x = -.4; car.add(column);
  column.add(steer);
  const leather = mat(0x241a14, 0.6), skin = mat(0xc98d68, 0.7), sleeve = mat(0x46512f, 1, 0, fur);
  mesh(new THREE.TorusGeometry(.22, .028, 12, 40), leather, 0, 0, 0, steer);
  for (const [x, y] of [[-.21, 0], [.21, 0], [0, -.21]]) limb([0, 0, 0], [x, y, 0], .022, .014, black, steer);
  cyl(.055, .055, .04, black, 0, 0, .01, steer).rotation.x = Math.PI / 2;
  for (const d of [-1, 1]) {
    const arm = new THREE.Group();
    hands.add(arm); arms.push(arm);
    const x = d * .2, y = .09;
    ball(.038, skin, x, y, .025, arm, .95, 1.2, .75);
    for (let i = 0; i < 4; i++) {
      const fy = y + .035 - i * .022;
      limb([x, fy, .045], [x + d * .033, fy, .01], .011, .01, skin, arm);
      limb([x + d * .033, fy, .01], [x + d * .008, fy, -.033], .01, .008, skin, arm);
    }
    limb([x - d * .02, y - .02, .04], [x - d * .065, y + .025, .02], .014, .01, skin, arm);
    limb([x, y - .035, .03], [x + d * .04, y - .11, .11], .027, .034, skin, arm);
    limb([x + d * .04, y - .11, .11], [d * .34, -.22, .4], .042, .062, sleeve, arm);
  }
  hands.visible = false;
  steer.add(hands);
  for (const x of [-.93, .93]) {
    box(.03, .55, 1.15, pane, x, 1.8, 1.12, cabRear);
    const door = new THREE.Group();
    door.position.set(x * 1.06, 0, -.68); car.add(door); doors.push(door);
    box(.07, .75, 1.14, paint, 0, .98, .59, door);
    box(.03, .6, 1.02, pane, 0, 1.68, .59, door);
    for (const z of [.05, 1.13]) box(.07, .66, .07, black, 0, 1.7, z, door);
    box(.07, .07, 1.14, black, 0, 2.03, .59, door);
    box(.05, .05, .18, chrome, Math.sign(x) * .05, 1.18, .95, door);
  }
  box(1.8, .65, .03, pane, 0, 1.72, 1.82, cabRear);
  car.add(cabRear);
  buildVariants(paint, black, chrome, pane);
  box(1.95, .5, .08, paint, 0, 1.35, 2.1, car);
  for (const x of [-.68, -.52, -.3]) {
    const p = box(.09, .03, .15, chrome, x, 1.27, -.43, car);
    p.rotation.x = .6; pedals.push(p);
  }
  for (const x of [-.7, .7]) {
    const l = new THREE.SpotLight(0xfff1c4, 0, 55, .45, .5, 1);
    l.position.set(x, 1.05, -2.2); l.target.position.set(x, .3, -12);
    car.add(l, l.target); lamps.push(l);
  }
  const seatM = mat(0x3b2a1c, .8), pants = mat(0x2f3326, 1, 0, fur), boot = mat(0x17110d, .6);
  for (const x of [-.45, .45]) {
    box(.55, .14, .55, seatM, x, 1.27, .42, car);
    box(.55, .7, .14, seatM, x, 1.62, .74, car).rotation.x = .12;
    box(.3, .2, .12, seatM, x, 2.04, .8, car);
  }
  for (const x of [-.6, -.3]) {
    limb([x, 1.38, .35], [x, 1.47, -.08], .1, .08, pants, legs);
    limb([x, 1.47, -.08], [x, 1.32, -.36], .078, .055, pants, legs);
    ball(.07, boot, x, 1.31, -.41, legs, 1, .8, 1.5);
  }
  legs.visible = false;
  car.add(legs);
  car.traverse(o => { if (o.isMesh) o.castShadow = true; });
}
car.position.set(5, 0, -5);
car.visible = !!owned.car;
scene.add(car);

const HEROES = [['Ovçu Elvin', 0x46512f, 0xe8741c, 0xc98d68, 0x2b1d12], ['Meşəbəyi Rauf', 0x5a4327, 0x3f5a2a, 0xb97a55, 0x111111], ['Ovçu Aysel', 0x6b3f2a, 0xd9452b, 0xe0ab88, 0x5a2a12], ['Dağçı Tural', 0x2f4358, 0xd9c23a, 0xc08a66, 0x6a6a6a], ['Kamuflyajlı', 0, 0, 0xc98d68, 0x222222]];
function human(i = 0) {
  const [, c1, c2, sk, hr] = HEROES[i] || HEROES[0];
  const cam = () => new THREE.MeshStandardMaterial({ map: camoTex(), roughness: 1 });
  const man = new THREE.Group(), coat = c1 ? mat(c1, 1, 0, fur) : cam(), vest = c2 ? mat(c2, .85) : cam(), skin = mat(sk, .7), hair = mat(hr, 1), dark = mat(0x23251c, .9);
  const trouser = c1 ? dark : coat, legs = [];
  for (const x of [-.11, .11]) {
    const hip = new THREE.Group(), knee = new THREE.Group();
    hip.position.set(x, .93, 0); knee.position.y = -.44;
    limb([0, 0, 0], [0, -.44, 0], .105, .072, trouser, hip);
    ball(.072, trouser, 0, 0, 0, knee);
    limb([0, 0, 0], [0, -.4, 0], .072, .055, trouser, knee);
    cyl(.068, .072, .18, mat(0x2a1a0e, .7), 0, -.38, 0, knee);
    ball(.075, mat(0x2a1a0e, .7), 0, -.46, -.05, knee, .95, .7, 1.9);
    hip.add(knee); man.add(hip); legs.push(hip);
  }
  const lathe = (pts, m, sz) => { const o = mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 14), m, 0, 0, 0, man); o.scale.z = sz; return o; };
  lathe([[0, .86], [.17, .9], [.155, 1.05], [.21, 1.3], [.23, 1.4], [.14, 1.49], [.06, 1.52]], coat, .66);
  lathe([[.178, 1.04], [.222, 1.28], [.238, 1.39], [.17, 1.46]], vest, .72);
  lathe([[.18, .93], [.173, .99]], dark, .72);
  for (const x of [-1, 1]) {
    ball(.092, coat, x * .235, 1.39, 0, man);
    ball(.028, skin, x * .128, 1.69, 0, man, .5, 1.3, 1);
    limb([x * .025, 1.73, -.133], [x * .075, 1.735, -.122], .008, .008, hair, man);
    ball(.022, mat(0xf4f0e8, .4), x * .048, 1.705, -.122, man, 1, .7, .6);
  }
  limb([-.033, 1.618, -.127], [.033, 1.618, -.127], .009, .009, mat(0x8a4a42, .8), man);
  box(.34, .42, .18, mat(0x3a2f1e, 1), 0, 1.25, .25, man);
  limb([0, 1.45, 0], [0, 1.58, 0], .06, .06, skin, man);
  ball(.14, skin, 0, 1.68, 0, man, .9, 1.1, 1);
  ball(.15, hair, 0, 1.72, .03, man, .95, .9, 1);
  for (const x of [-.05, .05]) ball(.017, mat(0x111111, .3), x, 1.7, -.135, man);
  ball(.025, skin, 0, 1.66, -.145, man);
  cyl(.19, .19, .025, coat, 0, 1.79, 0, man);
  cyl(.11, .14, .11, coat, 0, 1.85, 0, man);
  for (const x of [-1, 1]) {
    limb([x * .26, 1.4, 0], [x * .3, 1.12, -.06], .085, .065, coat, man);
    limb([x * .3, 1.12, -.06], [x * .09, 1.12, -.34], .065, .045, coat, man);
    ball(.05, skin, x * .08, 1.12, -.36, man);
  }
  box(.06, .09, .55, dark, .05, 1.16, -.35, man);
  cyl(.018, .018, .5, dark, .05, 1.18, -.85, man).rotation.x = Math.PI / 2;
  box(.05, .13, .26, mat(0x6a4020, .6), .05, 1.12, .02, man);
  man.userData.legs = legs;
  return man;
}
function movePeer(p, dt) {
  const d = p.data, pos = p.root.position;
  if (Math.hypot(d.x - pos.x, d.z - pos.z) > 20) pos.set(d.x, d.y, d.z);
  const step = Math.hypot(d.x - pos.x, d.z - pos.z), k = Math.min(1, dt * 9);
  pos.x += (d.x - pos.x) * k; pos.y += (d.y - pos.y) * k; pos.z += (d.z - pos.z) * k;
  p.root.rotation.y += Math.atan2(Math.sin(d.yaw - p.root.rotation.y), Math.cos(d.yaw - p.root.rotation.y)) * k;
  p.phase = (p.phase || 0) + dt * 9;
  p.amp = (p.amp || 0) + ((step > .08 ? .55 : 0) - (p.amp || 0)) * Math.min(1, dt * 6);
  p.man.userData.legs.forEach((l, i) => {
    const q = p.phase + i * Math.PI;
    l.rotation.x = Math.sin(q) * p.amp;
    l.children.at(-1).rotation.x = -Math.max(0, Math.cos(q)) * p.amp * 1.4;
  });
}
let camoT;
function camoTex() {
  if (camoT) return camoT;
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#6b7040'; g.fillRect(0, 0, 256, 256);
  for (const col of ['#47532c', '#8c7c4e', '#4a3520', '#1e2414']) for (let i = 0; i < 28; i++) {
    let x = rand(0, 256), y = rand(0, 256);
    g.fillStyle = col; g.beginPath();
    for (let k = 0; k < 7; k++) { g.ellipse(x, y, rand(5, 16), rand(4, 9), rand(0, 3), 0, 7); x += rand(-12, 12); y += rand(-7, 7); }
    g.fill();
  }
  camoT = new THREE.CanvasTexture(c);
  camoT.wrapS = camoT.wrapT = THREE.RepeatWrapping;
  camoT.colorSpace = THREE.SRGBColorSpace;
  return camoT;
}
// ---------- Mağaza şəkilləri ----------
const pics = {};
{
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(360, 150);
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(30, 2.4, .05, 50);
  s.add(new THREE.HemisphereLight(0xffffff, 0x555544, 2.5));
  const l = new THREE.DirectionalLight(0xffffff, 2);
  l.position.set(3, 4, 2);
  s.add(l);
  for (const id in WEAPONS) {
    const g = makeGun(WEAPONS[id]);
    s.add(g);
    const mid = (.67 + g.userData.muzzle) / 2, size = .67 - g.userData.muzzle;
    c.position.set(size * .8, .02, mid);
    c.lookAt(0, -.02, mid);
    r.render(s, c);
    pics[id] = r.domElement.toDataURL();
    s.remove(g);
  }
  const copy = car.clone();
  copy.position.set(0, 0, 0);
  copy.visible = true;
  s.add(copy);
  c.position.set(7, 3.5, -7);
  c.lookAt(0, 1, 0);
  r.render(s, c);
  pics.car = r.domElement.toDataURL();
  r.dispose();
}

// ---------- Səs ----------
let ac, noiseBuf, rainGain, engine, engineGain;
function initAudio() {
  if (!save.sound) return;
  if (ac) { ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)();
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (freq, vol) => {
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noiseBuf; s.loop = true; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f).connect(g).connect(ac.destination);
    s.start();
    return g;
  };
  const air = loop(350, 0.05);
  setInterval(() => air.gain.setTargetAtTime(rand(.02, .11), ac.currentTime, .8), 1800);
  rainGain = loop(3500, 0);
  engine = ac.createOscillator();
  engineGain = ac.createGain();
  engine.type = 'sawtooth';
  engine.frequency.value = 40;
  engineGain.gain.value = 0;
  const f = ac.createBiquadFilter();
  f.frequency.value = 300;
  engine.connect(f).connect(engineGain).connect(ac.destination);
  engine.start();
  const low = ac.createOscillator(), chug = ac.createOscillator(), depth = ac.createGain();
  low.type = 'square'; chug.frequency.value = 18; depth.gain.value = 14;
  chug.connect(depth).connect(engine.frequency);
  low.frequency.value = 32; low.connect(f);
  low.start(); chug.start();
  setInterval(() => { if (ac.state === 'running' && night < 0.3 && Math.random() < 0.5) { tone(rand(2200, 3200), 0.08, 0.04); tone(rand(2600, 3800), 0.1, 0.04, 0.12); } }, 2500);
}
function noise(freq, vol, dur, delay = 0) {
  if (!ac || !save.sound) return;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + delay;
  s.buffer = noiseBuf;
  f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(ac.destination);
  s.start(t);
  s.stop(t + dur);
}
function tone(freq, dur, vol, delay = 0, type = 'sine') {
  if (!ac || !save.sound) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(freq * 0.6, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + dur);
}

// ---------- Hava və gün dövrü ----------
const DAY = 300; // bir sutka 5 dəqiqə
let dayTime = DAY * 0.3, weather = 'clear', weatherT = 50, night = 0, wet = 0, haze = 0;
let overcast = .2;
const WNAMES = { cloudy: 'Buludlu', clear: 'Açıq hava', rain: 'Yağış', fog: 'Duman' };
const DROPS = 900;
const dropPos = new Float32Array(DROPS * 6);
const drops = [];
for (let i = 0; i < DROPS; i++) drops.push({ x: rand(-22, 22), y: rand(0, 18), z: rand(-22, 22) });
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xbfd4e8, transparent: true, opacity: 0.6 }));
rain.frustumCulled = false;
scene.add(rain);
const C = h => new THREE.Color(h);
const dayTop = C(0x2a5fb0), nightTop = C(0x03060f), dayLow = C(0xb4c9d2), nightLow = C(0x0d1626), duskLow = C(0xe8915a), grey = C(0x7f8890);
const sunDir = new THREE.Vector3();
let snowK = 0, sandK = 0, bogK = 0;
const snowTint = new THREE.Color(0xdfe8f2), sandTint = new THREE.Color(0xdcc08a), bogTint = new THREE.Color(0x6d7a62);
function updateSky(dt) {
  const here = biome(camera.position.x, camera.position.z), ease = (v, on) => v + clamp(on - v, -dt / 10, dt / 10);
  snowK = ease(snowK, here === 'snow' ? 1 : 0); sandK = ease(sandK, here === 'desert' ? 1 : 0); bogK = ease(bogK, here === 'swamp' ? 1 : 0);
  dayTime = (dayTime + dt) % DAY;
  if ((weatherT -= dt) <= 0) {
    const r = Math.random();
    weather = weather !== 'clear' ? 'clear' : r < 0.5 ? 'cloudy' : r < 0.8 ? 'rain' : 'fog';
    weatherT = weather === 'clear' ? rand(60, 100) : rand(35, 60);
  }
  wet += clamp((weather === 'rain' ? 1 : 0) - wet, -dt * 0.25, dt * 0.25);
  haze += clamp((weather === 'fog' ? 1 : 0) - haze, -dt * 0.15, dt * 0.15);
  const a = (dayTime / DAY - 0.25) * Math.PI * 2, h = Math.sin(a);
  night = clamp(0.5 - h * 2.5, 0, 1);
  sunDir.set(Math.cos(a) * 0.8, Math.max(h, -0.2), 0.4).normalize();
  const dusk = clamp(1 - Math.abs(h) * 3, 0, 1);
  overcast += clamp((weather === 'rain' ? 1 : weather === 'cloudy' ? .8 : .2) - overcast, -dt * .1, dt * .1);
  skyU.cloud.value = overcast; skyU.night.value = night * (1 - haze); skyU.time.value += dt;
  skyU.sunDir.value.copy(sunDir);
  skyU.glow.value = (1 - night) * (1 - wet) * (1 - haze);
  skyU.top.value.copy(dayTop).lerp(nightTop, night).lerp(grey, Math.max(wet, haze) * (1 - night) * 0.8);
  skyU.low.value.copy(dayLow).lerp(nightLow, night).lerp(duskLow, dusk * 0.7).lerp(grey, Math.max(wet, haze) * (1 - night) * 0.8);
  const day = 1 - night * .8;
  skyU.low.value.lerp(snowTint, snowK * .6 * day).lerp(sandTint, sandK * .6 * day).lerp(bogTint, bogK * .6 * day);
  scene.fog.color.copy(skyU.low.value);
  scene.fog.near = 35 - haze * 30;
  scene.fog.far = 190 - haze * 135 - wet * 60;
  sun.intensity = 2.6 * (1 - night) * (1 - wet * 0.7) * (1 - haze * 0.6) * (1 - Math.max(0, overcast - .2) * .5) + night * 0.35;
  sun.color.set(night > 0.5 ? 0x8fa8ff : 0xfff0d0).lerp(duskLow, dusk * 0.6);
  hemi.intensity = 1.6 - night * 1.15;
  gunHemi.intensity = 2 - night * 1.4;
  gunLight.intensity = 1.8 - night * 1.3;
  const p = camera.position;
  sky.position.copy(p);
  sun.target.position.set(p.x, 0, p.z);
  sun.position.set(p.x + sunDir.x * 60, Math.abs(sunDir.y) * 60 + 8, p.z + sunDir.z * 60);
  rain.visible = wet > 0.05;
  if (rain.visible) {
    const snowing = biome(p.x, p.z) === 'snow';
    const len = 0.6 - 0.54 * snowK, v = 22 - 19.5 * snowK;
    drops.forEach((d, i) => {
      d.y -= v * dt;
      if (d.y < 0) d.y += 18;
      dropPos.set([p.x + d.x, d.y, p.z + d.z, p.x + d.x + (snowing ? 0.04 : 0), d.y + len, p.z + d.z], i * 6);
    });
    rainGeo.attributes.position.needsUpdate = true;
  }
  if (rainGain) rainGain.gain.value = wet * 0.22 * (1 - snowK);
}
const clockText = () => { const m = Math.floor(dayTime / DAY * 1440); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

// ---------- Vəziyyət və HUD ----------
let score = 0, hp = 100, ammo = 0, reserve = save.total, yaw = 0, pitch = 0, scoped = false, cooldown = 0, reloading = 0, recoil = 0, bob = 0, stepT = 0, msgT = 0, hurtT = 0;
let paused = true, started = false, running = false, firing = false, driving = false, speed = 0, stamina = 100, carYaw = 0;
const mags = {};
const weapon = () => WEAPONS[save.weapon];
const magSize = () => weapon().mag + (owned.mag && save.weapon !== 'double' ? 3 : 0);
function loadWeapon(id) {
  if (gun) { mags[save.weapon] = ammo; reserve += ammo; }
  equip(id);
  ammo = Math.min(mags[id] ?? magSize(), reserve);
  reserve -= ammo;
  reloading = 0;
}
const move = { f: 0, b: 0, l: 0, r: 0 };
const hud = el('hud'), msg = el('msg'), cross = el('cross', '', '+'), scope = el('scope'), hurt = el('hurt');
const say = (s, time = 2) => { msg.textContent = s; msgT = time; };
function persist() {
  save.total = ammo + reserve;
  try { localStorage.setItem('ovcu', JSON.stringify(save)); } catch (e) {}
}
let lastHud = '';
const QUESTS = [['Maral', 2, 400], ['Dovşan', 3, 350], ['Canavar', 2, 600], ['Çöl donuzu', 2, 600], ['Ceyran', 3, 800], ['Ayı', 1, 900], ['Bəbir', 1, 2000], ['Ağ maral', 1, 2000]];
const quest = () => QUESTS[(save.quest || 0) % QUESTS.length];
function countKill(name) {
  const [target, n, reward] = quest();
  if (name !== target) return;
  save.done = (save.done || 0) + 1;
  if (save.done >= n) { save.money += reward; save.done = 0; save.quest = (save.quest || 0) + 1; say(`Tapşırıq tamamlandı! +${reward} ₼`, 4); }
  persist();
}
let jumpV = 0, jumpY = 0, camoOn = false;
function applyCamo() {
  camoOn = true;
  const tex = camoTex();
  for (const c of [0x46512f, 0x2f3326]) { const m = mat(c, 1, 0, fur); m.map = tex; m.color.set(0xffffff); m.needsUpdate = true; }
}
const map = document.createElement('canvas');
map.width = map.height = 180;
map.style.cssText = 'position:fixed;right:100px;top:8px;width:90px;height:90px;border:2px solid #fff8;border-radius:50%;z-index:5;pointer-events:none';
document.body.appendChild(map);
function drawMap() {
  const c = map.getContext('2d'), P = v => (wrap(v) + HALF) / (2 * HALF) * 180;
  const area = (color, x, z, w, h) => { c.fillStyle = color; c.fillRect((x + HALF) * .6, (z + HALF) * .6, w * .6, h * .6); };
  area('#3f5f28', -150, -150, 300, 300); area('#4c5536', -150, -60, 90, 120); area('#dfe8ee', -150, -150, 300, 90); area('#c9a864', -150, 60, 300, 90);
  const dot = (p, color, r) => { c.fillStyle = color; c.beginPath(); c.arc(P(p.x), P(p.z), r, 0, 7); c.fill(); };
  if (owned.car) dot(car.position, '#3bd', 6);
  dot({ x: 19, z: 18 }, '#fff', 7); dot({ x: 19, z: 18 }, '#a5522a', 4);
  for (const a of animals) if (a.t.rare && !a.dead && !(a.away > 0)) dot(a.g.position, '#fd0', 5);
  for (const p of peers.values()) dot(p.root.position, '#f70', 6);
  c.save(); c.translate(P(camera.position.x), P(camera.position.z)); c.rotate(-(driving ? carYaw : yaw));
  c.fillStyle = '#f33'; c.beginPath(); c.moveTo(0, -11); c.lineTo(7, 8); c.lineTo(-7, 8); c.fill(); c.restore();
}
function drawHud() {
  const text = `❤ ${Math.ceil(hp)}   ${save.money} ₼   Xal: ${score}\n${weapon().name}: ${ammo}/${reserve}\n${BIOMES[biome(camera.position.x, camera.position.z)].name} • ${clockText()} • ${WNAMES[weather]}\nTapşırıq: ${quest()[0]} ${save.done || 0}/${quest()[1]} (+${quest()[2]} ₼)`;
  if (text !== lastHud) hud.textContent = lastHud = text;
}
loadWeapon(save.weapon);

// ---------- Düymələr ----------
function button(text, style, down, up) {
  const b = el('', 'btn', text, style);
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); initAudio(); down(); });
  if (up) for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, up);
  return b;
}
const pad = (t, key, x, y) => button(t, `left:${x}px;bottom:${y}px;width:58px;height:58px;background:#0006;font-size:22px`, () => move[key] = 1, () => move[key] = 0);
pad('▲', 'f', 72, 130); pad('▼', 'b', 72, 10); pad('◀', 'l', 12, 70); pad('▶', 'r', 132, 70);
const fireBtn = button('ATƏŞ', 'right:16px;bottom:22px;width:92px;height:92px;background:#b0432ccc;font-size:19px', () => { firing = true; shoot(); }, () => firing = false);
const aimBtn = button('NİŞAN', 'right:28px;bottom:126px;width:70px;height:70px;background:#1f3c66cc;font-size:14px', () => { if (reloading <= 0) setScope(!scoped); });
const loadBtn = button('DOLDUR', 'right:122px;bottom:18px;width:60px;height:60px;background:#555c;font-size:11px', reload);
const runBtn = button('QAÇ', 'right:122px;bottom:88px;width:60px;height:60px;background:#2f6b2fcc;font-size:14px', () => { running = !running; if (running) setScope(false); });
const swapBtn = button('SİLAH', 'right:122px;bottom:158px;width:60px;height:60px;background:#6a4a1ccc;font-size:12px', () => {
  const list = Object.keys(WEAPONS).filter(id => id === 'old' || owned[id]);
  if (list.length < 2) return say('Yeni silahı mağazadan al');
  setScope(false);
  loadWeapon(list[(list.indexOf(save.weapon) + 1) % list.length]);
  say(weapon().name);
  persist();
});
const jumpBtn = button('TULLAN', 'right:254px;bottom:18px;width:60px;height:60px;background:#444c;font-size:11px', () => { if (!paused && !jumpY) { jumpV = 5; noise(400, .2, .15); } });
const farBtn = button('FAR', 'right:200px;top:8px;width:44px;height:44px;background:#665c1fcc;font-size:11px', () => { if (!paused) { lightsOn = !lightsOn; noise(2500, .2, .05); } });
const carBtn = button('🚙', 'right:30px;bottom:208px;width:60px;height:60px;background:#444c;font-size:26px', toggleCar);
carBtn.style.display = owned.car ? 'flex' : 'none';
const bar = el('', '', '', 'position:fixed;top:92px;left:12px;height:7px;background:#ffe27a;border-radius:4px;z-index:5');

const dash = document.createElement('canvas');
dash.width = 300; dash.height = 190;
dash.style.cssText = 'position:fixed;left:50%;bottom:4px;width:150px;transform:translateX(-50%);z-index:5;display:none;pointer-events:none';
document.body.appendChild(dash);
function drawDash() {
  const c = dash.getContext('2d'), kmh = Math.abs(speed) * 3.6, ang = v => Math.PI * (0.8 + 1.4 * v / 120);
  c.clearRect(0, 0, 300, 190);
  c.fillStyle = '#000b'; c.beginPath(); c.arc(150, 120, 115, 0, 7); c.fill();
  c.fillStyle = c.strokeStyle = '#fff'; c.textAlign = 'center'; c.font = 'bold 18px sans-serif';
  for (let v = 0; v <= 120; v += 20) c.fillText(v, 150 + Math.cos(ang(v)) * 88, 126 + Math.sin(ang(v)) * 88);
  c.strokeStyle = '#ff4030'; c.lineWidth = 6; c.beginPath(); c.moveTo(150, 120);
  c.lineTo(150 + Math.cos(ang(kmh)) * 70, 120 + Math.sin(ang(kmh)) * 70); c.stroke();
  c.font = 'bold 34px sans-serif'; c.fillText(Math.round(kmh), 150, 160);
  c.font = '16px sans-serif'; c.fillText('km/saat  ' + (gear < 0 ? 'R' : gear || 'N'), 150, 182);
}
const traps = [];
const trapBtn = button('TƏLƏ', 'right:192px;bottom:18px;width:60px;height:60px;background:#555c;font-size:12px', () => {
  if (paused || driving) return;
  if (!save.traps) return say('Tələni mağazadan al');
  save.traps--; persist();
  const g = new THREE.Group(), iron = mat(0x6b6f73, 0.4, 0.8);
  mesh(new THREE.TorusGeometry(.5, .05, 6, 20), iron, 0, .06, 0, g).rotation.x = Math.PI / 2;
  for (let i = 0; i < 12; i++) cyl(0, .05, .22, iron, Math.cos(i * .524) * .5, .17, Math.sin(i * .524) * .5, g, 5);
  g.position.set(camera.position.x - Math.sin(yaw) * 2, 0, camera.position.z - Math.cos(yaw) * 2);
  g.position.y = H(g.position.x, g.position.z);
  scene.add(g); traps.push(g);
  say(`Tələ quruldu (qaldı: ${save.traps})`);
});
function checkTraps(a) {
  const i = traps.findIndex(t => t.position.distanceTo(a.g.position) < .5 + a.t.size * .6);
  if (i < 0) return;
  scene.remove(traps[i]); traps.splice(i, 1);
  noise(2500, 0.6, 0.2);
  a.hp -= 100;
  if (a.hp <= 0) { a.dead = 0.001; score += a.t.price; say(`Tələ: ${a.t.name} • dərisini soy`); persist(); }
  else { a.trapped = 10; say(`${a.t.name} tələyə düşdü!`); }
}

function setScope(on) {
  scoped = on && !driving;
  camera.fov = scoped ? weapon().fov * (owned.scope ? 0.65 : 1) : 70;
  camera.updateProjectionMatrix();
  const glass = scoped && weapon().fov < 40;
  scope.style.display = glass ? 'block' : 'none';
  cross.style.display = glass || driving ? 'none' : 'block';
}
function buildVariants(paint, black, chrome, pane) {
  const [, niva, jeep, raid] = variants;
  car.add(...variants);
  box(1.9, .1, .75, paint, 0, 1.8, 2.02, niva).rotation.x = 1.05;
  for (const x of [-.75, .75]) box(.07, .07, 2.2, black, x, 2.28, .5, niva);
  for (const z of [-.4, .5, 1.4]) box(1.55, .05, .07, black, 0, 2.3, z, niva);
  for (const x of [-.94, .94]) box(.09, .9, .9, paint, x, 1.7, 1.68, jeep);
  box(1.95, .5, .1, paint, 0, 1.45, 2.13, jeep);
  for (const x of [-.6, 0, .6]) box(.09, .7, .09, chrome, x, .95, -2.36, jeep);
  for (const y of [.75, 1.25]) box(1.9, .09, .09, chrome, 0, y, -2.36, jeep);
  box(1.95, .1, 1.35, paint, 0, 2.15, -.08, raid);
  box(1.8, .65, .03, pane, 0, 1.72, .6, raid);
  for (const x of [-.92, .92]) { box(.1, .42, 1.45, paint, x, 1.5, 1.38, raid); box(.11, 1, .11, black, x, 1.75, .75, raid); }
  box(1.9, .42, .1, paint, 0, 1.5, 2.1, raid);
  box(1.95, .11, .11, black, 0, 2.27, .75, raid);
  for (const x of [-.65, -.22, .22, .65]) ball(.11, mat(0xfff2b0, .2, .5), x, 2.33, -.7, raid, 1, 1, .6);
}
let lightsOn = false, anim = null;
const carPoint = (x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(car.quaternion).add(car.position);
function toggleCar() {
  if (!owned.car || anim || paused) return;
  setScope(false);
  running = firing = false;
  speed = 0;
  const seat = carPoint(-.45, 1.85, .1);
  let side = carPoint(-2, 1.7, 0);
  if (driving && blocked(side.x, side.z)) side = carPoint(2, 1.7, 0);
  anim = { t: 0, enter: !driving, path: driving ? [seat, side, side] : [camera.position.clone(), side, seat] };
  if (driving) setDriving(false);
  noise(500, .5, .25);
}
function setDriving(on) {
  driving = hands.visible = legs.visible = on;
  dash.style.display = on ? 'block' : 'none';
  for (const b of [fireBtn, aimBtn, loadBtn, swapBtn, trapBtn, runBtn, jumpBtn]) b.style.display = on ? 'none' : 'flex';
  cross.style.display = on ? 'none' : 'block';
  for (const b of gearBtns) b.style.display = on ? 'flex' : 'none';
}
const reach = new THREE.Group();
{
  const skin = mat(0xc98d68, .7), sleeve = mat(0x46512f, 1, 0, fur);
  limb([-.1, -.35, .35], [0, -.03, .06], .085, .042, sleeve, reach);
  limb([0, -.03, .06], [0, 0, 0], .042, .035, skin, reach);
  ball(.042, skin, 0, .005, -.025, reach, 1.1, .7, 1.2);
  for (let i = 0; i < 4; i++) limb([-.033 + i * .022, .01, -.05], [-.033 + i * .022, -.025, -.11], .011, .008, skin, reach);
  limb([.035, 0, -.01], [.075, -.01, -.06], .014, .01, skin, reach);
  reach.visible = false;
  gunScene.add(reach);
}
function animateCar(dt) {
  if (anim.scene) return;
  const t = anim.t += dt / 1.8, [a, b, c] = anim.path;
  const k = x => THREE.MathUtils.smoothstep(t, x, x + .3);
  camera.position.copy(a).lerp(b, k(.05)).lerp(c, k(.45));
  if (anim.enter) yaw += Math.atan2(Math.sin(carYaw - yaw), Math.cos(carYaw - yaw)) * Math.min(1, dt * 5);
  pitch += (-.1 - pitch) * Math.min(1, dt * 5);
  doors[0].rotation.y = -1.15 * (THREE.MathUtils.smoothstep(t, 0, .25) - THREE.MathUtils.smoothstep(t, .75, 1));
  const r = Math.max(Math.sin(Math.PI * clamp(t / .35, 0, 1)), Math.sin(Math.PI * clamp((t - .7) / .3, 0, 1)));
  reach.visible = t < 1;
  reach.position.set(-.28 + r * .08, -.42 + r * .28, -.35 - r * .3);
  if (t > .25 && !anim.shut) { anim.shut = 1; noise(900, .3, .15); }
  if (t < 1) return;
  if (anim.enter) { setDriving(true); yaw = carYaw; for (let i = 0; i < 6; i++) tone(70 + i * 6, .12, .25, .3 + i * .11, 'sawtooth'); }
  anim = null;
  noise(150, 1, .25); tone(70, .2, .6, 0, 'triangle');
}

let look = null;
const canvas = renderer.domElement;
canvas.addEventListener('pointerdown', e => { initAudio(); look = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointermove', e => {
  if (!look || e.pointerId !== look.id) return;
  const s = scoped ? 0.0018 * save.scopeSens * camera.fov / 24 : 0.005 * save.sens;
  yaw -= (e.clientX - look.x) * s;
  pitch = clamp(pitch - (e.clientY - look.y) * s, -1.2, 1.2);
  look.x = e.clientX;
  look.y = e.clientY;
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { if (look && e.pointerId === look.id) look = null; });

// ---------- Atəş ----------
const ray = new THREE.Raycaster();
const aim = new THREE.Vector2();
function shoot() {
  if (paused || driving || cooldown > 0 || reloading > 0) return;
  const w = weapon();
  if (ammo <= 0) { tone(900, 0.05, 0.2, 0, 'square'); say(reserve ? 'DOLDUR!' : 'Güllə bitdi, mağazadan al'); firing = false; return; }
  ammo--;
  cooldown = w.rate;
  recoil = w.auto ? 0.55 : 1;
  noise(1800, 0.9, 0.4); noise(350, 0.6, 1.2, 0.05); tone(w.pellets ? 80 : 130, 0.22, 0.6, 0, 'triangle');
  if (!w.auto) { noise(700, 0.25, 0.9, 0.45); tone(600, 0.05, 0.12, 0.6, 'square'); }
  camera.updateMatrixWorld();
  scene.updateMatrixWorld();
  const targets = [...solids];
  for (const a of animals) if (!a.dead && a.g.visible) a.g.traverse(o => { if (o.isMesh) targets.push(o); });
  const hits = new Map(), foes = new Map();
  if (save.pvp !== false) for (const [id, p] of peers) if (!p.data.drive) p.man.traverse(o => { if (o.isMesh) { o.userData.peer = id; targets.push(o); } });
  const spread = (w.spread || 0) + (scoped ? 0 : 0.008);
  setTimeout(() => foes.forEach((dmg, hit) => hot?.send('ovcu', { id: myId, name: save.name, hit, dmg })), 0);
  for (let i = 0; i < (w.pellets || 1); i++) {
    aim.set(rand(-spread, spread), rand(-spread, spread));
    ray.setFromCamera(aim, camera);
    const hit = ray.intersectObjects(targets, false)[0];
    const foe = hit?.object.userData.peer;
    if (foe) foes.set(foe, (foes.get(foe) || 0) + Math.min(60, w.dmg * .4));
    const a = hit && animals.find(n => n.g === hit.object.userData.g);
    if (!a) continue;
    const r = hits.get(a) || { dmg: 0, head: false, dist: hit.distance };
    const range = w.pellets ? 15 : w.fov < 15 ? 100 : w.auto ? 35 : 50;
    r.dmg += w.dmg * clamp(1 - (hit.distance - range) / (range * 2), 0.3, 1) * (hit.object.userData.head ? 2.5 : 1);
    r.head = r.head || hit.object.userData.head;
    hits.set(a, r);
  }
  hits.forEach((r, a) => {
    a.hp -= r.dmg;
    tone(1300, 0.1, 0.2, 0.1);
    if (a.hp <= 0) {
      const pts = Math.round(a.t.price * (r.head ? 1.5 : 1));
      score += pts;
      a.dead = 0.001;
      say(`${r.head ? 'BAŞDAN! ' : ''}${a.t.name} +${pts} xal (${Math.round(r.dist)} m) • dərisini soy`);
    } else {
      say(`${a.t.name} yaralandı (${Math.ceil(a.hp / a.t.hp * 100)}%)`);
      if (a.t.dmg) a.rage = 15;
      else flee(a);
    }
  });
  for (const n of animals) if (!n.dead && !n.rage && n.g.position.distanceTo(camera.position) < 70) {
    if (!n.t.dmg) flee(n);
  }
  persist();
}
function flee(a) {
  a.flee = rand(4, 7);
  a.dir = Math.atan2(a.g.position.x - camera.position.x, a.g.position.z - camera.position.z) + rand(-0.5, 0.5);
}
function reload() {
  if (driving || reloading > 0 || ammo >= magSize() || reserve === 0) return;
  setScope(false);
  firing = false;
  reloading = weapon().reload;
  say('Doldurulur...', reloading);
  tone(400, 0.08, 0.3, 0.2, 'square'); tone(600, 0.08, 0.3, reloading * 0.5, 'square'); tone(900, 0.06, 0.3, reloading * 0.85, 'square');
}
function damage(n, a) {
  if (driving || anim) return;
  hp -= n;
  hurtT = 0.7;
  tone(90, 0.3, 0.7, 0, 'sawtooth');
  navigator.vibrate?.(120);
  if (hp <= 0) {
    const lost = Math.floor(save.money * 0.2);
    save.money -= lost;
    hp = 100;
    camera.position.set(0, 1.7, 0);
    animals.forEach(respawn);
    persist();
    say(`${a.t.name} səni yıxdı! ${lost} ₼ itirdin, düşərgəyə qayıtdın`, 4);
  }
}

// ---------- Oyun dövrü ----------
camera.position.set(0, 1.7, 0);
for (const id in TYPES) for (let i = 0; i < TYPES[id].n; i++) makeAnimal(id);
const clock = new THREE.Clock();
let elapsed = 0;

const GEARS = [[5, 9], [0, 0], [7, 14], [13, 11], [20, 9], [28, 7]];
let gear = 1;
const lever = new THREE.Group();
lever.position.set(-.13, 1.22, -.3);
const gearArm = new THREE.Group();
{
  const skin = mat(0xc98d68, .7), sleeve = mat(0x46512f, 1, 0, fur);
  ball(.05, skin, 0, .02, 0, gearArm, 1.1, .8, 1.2);
  for (let i = 0; i < 4; i++) limb([-.035 + i * .023, .04, -.02], [-.035 + i * .023, -.01, -.065], .012, .009, skin, gearArm);
  limb([0, .01, .03], [-.08, .06, .22], .03, .042, skin, gearArm);
  limb([-.08, .06, .22], [-.25, .08, .6], .048, .075, sleeve, gearArm);
  gearArm.visible = false;
  car.add(gearArm);
}
let shiftT = 0;
limb([0, 0, 0], [0, .3, 0], .018, .015, mat(0x777c80, .3, .8), lever);
ball(.05, mat(0x151515, .5), 0, .32, 0, lever);
car.add(lever);
function shift(d) {
  const g = clamp(gear + d, -1, 4);
  if (g === gear || (g < 0 && speed > 1)) return;
  gear = g;
  lever.rotation.set(g < 0 ? .35 : g ? (g % 2 ? -.3 : .3) : 0, 0, g > 2 ? -.25 : g > 0 ? .1 : g < 0 ? -.3 : 0);
  shiftT = .8;
  noise(2200, .25, .07); noise(500, .3, .1, .08);
}
const gearBtns = [['S+', 90, 1], ['S−', 18, -1]].map(([t, y, d]) => {
  const b = button(t, `right:122px;bottom:${y}px;width:62px;height:62px;background:#1f3c66cc;font-size:20px`, () => shift(d));
  b.style.display = 'none';
  return b;
});
function drive(dt) {
  const turn = move.l - move.r, [base, acc] = GEARS[gear + 1], top = base * CARS[save.car || 0][2], dir = gear < 0 ? -1 : 1;
  if (move.f && gear && (Math.abs(speed) < top || speed * dir < 0)) speed += dir * acc * dt;
  if (move.b) speed -= Math.sign(speed) * Math.min(Math.abs(speed), 22 * dt);
  speed *= 1 - (Math.abs(speed) > top ? 1.5 : move.f ? .1 : .6) * dt;
  const dy = turn * dt * 1.6 * clamp(speed / 6, -1, 1);
  carYaw += dy;
  steer.rotation.z += (turn * .7 - steer.rotation.z) * Math.min(1, dt * 7);
  yaw += dy;
  const nx = car.position.x - Math.sin(carYaw) * speed * dt, nz = car.position.z - Math.cos(carYaw) * speed * dt;
  if (blocked(nx, nz, 1.3)) speed = -speed * 0.3;
  else car.position.set(nx, H(nx, nz), nz);
  camera.position.copy(carPoint(-.45, 1.85 + Math.sin(elapsed * 22) * Math.abs(speed) * .0015, .1));
}
function walk(dt) {
  const f = move.f - move.b, s = move.r - move.l, walking = f || s;
  const sprint = running && walking && !scoped && stamina > 0;
  const max = owned.stamina ? 200 : 100;
  stamina = clamp(stamina + (sprint ? -25 : 15) * dt, 0, max);
  if (running && stamina <= 0) { running = false; say('Yoruldun!', 1.5); }
  bar.style.width = stamina * 1.1 + 'px';
  const p = camera.position;
  if (walking) {
    const v = (scoped ? 2 : sprint ? 9.5 : 4.8) * dt / Math.hypot(f, s);
    const nx = p.x + (-Math.sin(yaw) * f + Math.cos(yaw) * s) * v;
    const nz = p.z + (-Math.cos(yaw) * f - Math.sin(yaw) * s) * v;
    if (!blocked(nx, p.z)) p.x = nx;
    if (!blocked(p.x, nz)) p.z = nz;
    bob += dt * (sprint ? 15 : 10);
    if ((stepT -= dt) <= 0) { noise(biome(p.x, p.z) === 'snow' ? 1500 : 600, sprint ? .4 : .2, .12); tone(65, .09, sprint ? .35 : .15);
      if (sprint) noise(1100, .12, .22, .12); stepT = sprint ? 0.27 : 0.42; }
  }
  p.y = H(p.x, p.z) + 1.7 + jumpY + (walking ? Math.abs(Math.sin(bob * 0.5)) * (sprint ? .2 : .08) : 0);
  return { walking, sprint };
}
function updateAnimals(dt, sprint, walking) {
  const me = camera.position;
  for (const a of animals) {
    const p = a.g.position, dist = Math.hypot(p.x - me.x, p.z - me.z);
    a.g.visible = dist < 110;
    if (a.dead) {
      if (!a.counted) { a.counted = true; countKill(a.t.name); }
      a.dead += dt;
      a.body.rotation.z = Math.min(a.dead * 3, Math.PI / 2);
      a.body.position.y = Math.min(a.dead * 1.5, a.t.r);
      if (a.dead > (a.skinned ? 6 : 90) && a !== skinning?.a) respawn(a);
      continue;
    }
    if (a.away > 0) {
      a.g.visible = false;
      if ((a.away -= dt) <= 0) say(`Nadir heyvan göründü: ${a.t.name} (${BIOMES[a.t.biome].name})`, 4);
      continue;
    }
    checkTraps(a);
    if (a.dead) continue;
    let v = a.t.walk;
    const quiet = (owned.boots ? 0.6 : 1) * (owned.camo ? 0.65 : 1);
    if (a.t.dmg) {
      if (!driving && dist < a.t.aggro * (sprint ? 1.4 : walking ? 1 : 0.6) * quiet) a.rage = 8;
      a.rage = Math.max(0, a.rage - dt);
      if (a.rage && !driving) {
        a.dir = Math.atan2(me.x - p.x, me.z - p.z);
        const reach = 1.4 + a.t.size;
        v = dist > reach * 0.8 ? a.t.run : 0;
        if ((a.growl -= dt) <= 0) { noise(220, 0.5, 0.7); tone(a.t.name === 'Ayı' ? 90 : 160, 0.6, 0.25, 0, 'sawtooth'); a.growl = 3; say(`Diqqət: ${a.t.name} hücum edir!`, 1.2); }
        a.bite -= dt;
        if (dist < reach && a.bite <= 0) { a.bite = 1.3; damage(a.t.dmg, a); if (!a.rage) continue; }
      }
    }
    if (!a.rage) {
      const scare = driving ? 22 : (sprint ? 28 : walking ? 16 : 7) * quiet;
      if (!a.flee && !a.t.dmg && dist < scare) flee(a);
      if (a.flee > 0) { a.flee = Math.max(0, a.flee - dt); v = a.t.run; }
      else {
        a.idle -= dt;
        if (a.idle < -rand(3, 8)) { a.idle = rand(1, 4); a.dir += rand(-1.5, 1.5); }
        if (a.idle > 0) v = 0;
      }
    }
    if (a.trapped > 0) { a.trapped -= dt; v = 0; }
    if (v) {
      const x = p.x + Math.sin(a.dir) * v * dt, z = p.z + Math.cos(a.dir) * v * dt;
      if (blocked(x, z) || (!a.rage && biome(x, z) !== a.t.biome && biome(p.x, p.z) === a.t.biome)) a.dir += a.rage ? 0.6 : 2;
      else { p.x = x; p.z = z; }
    }
    p.y = H(p.x, p.z);
    {
    }
    let turn = a.dir - a.g.rotation.y;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    a.g.rotation.y += turn * Math.min(1, dt * 8);
    const run = v > a.t.walk * 1.5;
    a.step += dt * Math.min(v * 3.8 / (a.t.leg * a.t.size), run ? 17 : 11);
    a.amp = (a.amp || 0) + ((v ? (run ? 0.75 : 0.38) : 0) - (a.amp || 0)) * Math.min(1, dt * 6);
    const phase = run ? [.5, .6, 0, .1] : [.25, .75, 0, .5];
    a.legs.forEach((l, i) => {
      const q = a.step + phase[i] * Math.PI * 2;
      l.rotation.x = Math.sin(q) * a.amp;
      l.userData.knee.rotation.x = Math.max(0, -Math.cos(q)) * a.amp * (l.userData.front ? 2 : -1.3);
    });
    a.body.position.y = Math.abs(Math.sin(a.step)) * a.amp * (run ? 0.16 : 0.05);
    a.body.rotation.x = run ? Math.sin(a.step) * 0.07 : 0;
  }
}

let lastFrame = 0;
renderer.setAnimationLoop(now => {
  if (save.fps && now - lastFrame < 1000 / save.fps - 2) return;
  lastFrame = now;
  const dt = Math.min(clock.getDelta(), 0.05);
  if (paused) {
    updateSky(0);
    if (menu.classList.contains('lobby')) camera.rotation.y += .0007;
    renderer.clear();
    renderer.render(scene, camera);
    return;
  }
  elapsed += dt;
  wind.value = elapsed;
  extras(dt);
  rack();
  {
    const p = camera.position, far = (v, c) => Math.max(0, Math.abs(v - c) - 150);
    for (const o of world.children) {
      const t = o.userData.tile;
      if (t) o.visible = Math.hypot(far(p.x, world.position.x + t[0]), far(p.z, world.position.z + t[1])) < scene.fog.far - 40;
    }
    home.visible = Math.hypot(world.position.x + 19 - p.x, world.position.z + 18 - p.z) < 110;
    for (const peer of peers.values()) movePeer(peer, dt);
  }
  {
    const p = camera.position, near = o => { o.position.x = p.x + wrap(o.position.x - p.x); o.position.z = p.z + wrap(o.position.z - p.z); };
    world.position.set(Math.round(p.x / 300) * 300, 0, Math.round(p.z / 300) * 300);
    range.position.set(p.x, 0, p.z);
    if (!driving && !anim) near(car);
    traps.forEach(near);
    for (const a of animals) near(a.g);
  }
  shiftT = Math.max(0, shiftT - dt);
  gearArm.visible = driving && shiftT > 0;
  if (arms[1]) arms[1].visible = !gearArm.visible;
  gearArm.position.set(0, .32, 0).applyEuler(lever.rotation).add(lever.position);
  jumpV -= 14 * dt; jumpY = Math.max(0, jumpY + jumpV * dt); if (!jumpY) jumpV = 0;
  if (owned.camo && !camoOn) applyCamo();
  drawMap();
  grassU.center.value.set(camera.position.x, camera.position.z);
  cooldown -= dt;
  if (reloading > 0) {
    reloading -= dt;
    if (reloading <= 0) { const n = Math.min(magSize() - ammo, reserve); ammo += n; reserve -= n; persist(); }
  }
  if (firing && weapon().auto) shoot();
  if (msgT > 0 && (msgT -= dt) <= 0) msg.textContent = '';
  hurtT = Math.max(0, hurtT - dt);
  hurt.style.opacity = Math.max(hurtT, hp < 35 ? 0.4 : 0);
  if (hp < 100) hp = Math.min(100, hp + dt * 1.2);

  let walking = 0, sprint = false;
  if (anim) animateCar(dt);
  else if (driving) drive(dt);
  else ({ walking, sprint } = walk(dt));
  const cx = car.position.x, cz = car.position.z, fx = -Math.sin(carYaw) * 1.5, fz = -Math.cos(carYaw) * 1.5;
  car.position.y = H(cx, cz);
  car.rotation.order = 'YXZ';
  car.rotation.set(Math.atan((H(cx + fx, cz + fz) - H(cx - fx, cz - fz)) / 3), carYaw, Math.atan((H(cx - fz, cz + fx) - H(cx + fz, cz - fx)) / 3));
  carBtn.style.display = owned.car && !anim && (driving || car.position.distanceTo(camera.position) < 4.5) ? 'flex' : 'none';
  pedals.forEach((p, i) => p.rotation.x = .6 + (driving && (i === 2 ? move.f : i === 1 ? move.b : 0) ? .4 : 0));
  for (const l of lamps) l.intensity = owned.car && lightsOn ? 45 : 0;
  farBtn.style.display = carBtn.style.display;
  for (const w of windows) w.emissiveIntensity = .15 + night * 1.5;
  smoke.forEach((m, i) => { const t = (elapsed * .25 + i / 6) % 1; m.position.set(t * 1.5, 4.6 + t * 3, -2); m.scale.setScalar(.5 + t * 1.5); });
  if (engine) {
    engine.frequency.value = 40 + (driving && gear ? Math.abs(speed) / GEARS[gear + 1][0] * 130 : 0);
    engineGain.gain.value = driving ? 0.12 : 0;
  }
  updateAnimals(dt, sprint, walking);
  updateSky(dt);

  recoil = Math.max(0, recoil - dt * 3);
  const sway = scoped ? 0.0018 : 0;
  camera.rotation.set(pitch + recoil * recoil * 0.05 + Math.sin(elapsed * 1.6) * sway + (driving ? car.rotation.x : 0), yaw + Math.cos(elapsed * 1.1) * sway,
    driving ? car.rotation.z : sprint ? Math.sin(bob * .5) * .025 : 0);
  if (!scoped) {
    const fov = sprint ? 80 : 70;
    if (Math.abs(camera.fov - fov) > .1) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix(); }
  }
  const dip = reloading > 0 ? Math.sin(clamp(1 - reloading / weapon().reload, 0, 1) * Math.PI) : 0;
  gun.position.set(0.17 + (walking ? Math.sin(bob * 0.5) * 0.012 : 0),
    -0.2 - dip * 0.18 + Math.sin(elapsed * 1.6) * 0.003 - (sprint ? 0.06 : 0),
    -0.55 + recoil * 0.12);
  gun.rotation.set(recoil * 0.15 - dip * 0.3, 0.08 + (sprint ? 0.5 : 0), dip * 0.6);
  flash.visible = recoil > (weapon().auto ? 0.35 : 0.82);
  flash.rotation.z += 2;
  drawHud();
  if (driving) drawDash();

  renderer.clear();
  renderer.render(scene, camera);
  gun.visible = !anim;
  if (!driving && !(scoped && weapon().fov < 40)) { renderer.clearDepth(); renderer.render(gunScene, gunCam); }
});

function resize() {
  camera.aspect = gunCam.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  gunCam.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);

// ---------- Menyu, mağaza, ayarlar ----------
const menu = el('', 'screen');
const ITEMS = [
  { id: 'ammo', name: '20 güllə', price: 150, repeat: true },
  { id: 'trap', name: 'Heyvan tələsi', price: 250, repeat: true },
  { id: 'camo', name: '🌿 Kamuflyaj forma (heyvanlar gec görür)', price: 1500 },
  { id: 'med', name: 'Tibb çantası (tam can)', price: 200, repeat: true },
  { id: 'mag', name: 'Böyük maqazin (+3)', price: 600 },
  { id: 'scope', name: 'Güclü optika', price: 800 },
  { id: 'stamina', name: 'Dayanıqlıq x2', price: 500 },
  { id: 'boots', name: 'Səssiz çəkmə', price: 1000 }
];
function node(tag, parent, text, cls) {
  const n = document.createElement(tag);
  if (text) n.textContent = text;
  if (cls) n.className = cls;
  parent.appendChild(n);
  return n;
}
function item(text, fn, disabled, parent = menu, pic) {
  const b = node('button', parent);
  if (pic) node('img', b).src = pic;
  node('span', b, text);
  b.disabled = !!disabled;
  b.addEventListener('click', fn);
}
function showMenu() {
  paused = true;
  running = firing = false;
  look = null;
  for (const k in move) move[k] = 0;
  setScope(false);
  ac?.suspend();
  if (save.sound && save.music !== false && !document.hidden) music?.resume(); else music?.suspend();
  menu.style.display = 'block';
  menu.className = 'screen lobby';
  menu.innerHTML = '';
  const side = node('div', menu, '', 'side'), card = node('div', menu, '', 'card');
  node('h1', side, 'OVÇU');
  item(started ? '▶ Davam et' : '▶ Oyuna başla', play, false, side);
  item('👥 Multiplayer', showMulti, false, side);
  item('🛒 Mağaza', showShop, false, side);
  item('🧍 Personaj', showHeroes, false, side);
  item('⚙ Ayarlar', showSettings, false, side);
  item('🏠 Evə qayıt', () => { if (driving) return; camera.position.set(13, 1.7, 18); yaw = -Math.PI / 2; play(); }, false, side);
  if (owned.car && !driving) item('🚙 Maşını çağır', () => { carYaw = yaw; car.position.set(camera.position.x + Math.cos(yaw) * 3, 0, camera.position.z - Math.sin(yaw) * 3); play(); }, false, side);
  node('h2', card, save.name);
  node('p', card, `${save.money} ₼\nXal: ${score}\nTapşırıq: ${quest()[0]} ${save.done || 0}/${quest()[1]}\nOnlayn: ${peers.size + 1} ovçu`);
}
function showHeroes() {
  menu.className = 'screen';
  menu.innerHTML = '';
  node('h1', menu, '🧍 Personaj seç');
  item('◀ Geri', showMenu);
  const grid = node('div', menu, '', 'grid');
  HEROES.forEach(([name], i) => item(`${(save.hero || 0) === i ? '✔ ' : ''}${name}`, () => { save.hero = i; persist(); showHeroes(); }, false, grid, pics['hero' + i]));
}
function showMulti() {
  menu.className = 'screen';
  menu.innerHTML = '';
  node('h1', menu, '👥 Multiplayer');
  const input = node('input', node('label', menu, 'Adın'));
  input.value = save.name;
  input.maxLength = 14;
  input.addEventListener('change', () => { save.name = input.value.trim() || save.name; persist(); });
  node('p', menu, hot ? `Onlayn: ${[save.name, ...[...peers.values()].map(p => p.name)].join(', ')}` : 'Server rejimi tapılmadı');
  node('p', menu, location.hostname === 'localhost' ? 'Dosta Termux-dakı trycloudflare.com və ya Network ünvanını göndər' : `Dosta bu ünvanı göndər: ${location.origin}`);
  const code = node('input', node('label', menu, 'Otaq kodu (boş: ümumi otaq)'));
  code.value = room();
  code.maxLength = 12;
  code.addEventListener('change', () => {
    save.room = code.value.trim().toUpperCase(); persist();
    for (const p of peers.values()) { scene.remove(p.root); if (p.hutG) scene.remove(p.hutG); }
    peers.clear(); calls.forEach(c => c.pc.close()); calls.clear();
    if (mic) sendRtc({ join: 1 });
    showMulti();
  });
  item(`⚔ Oyunçular bir-birini vura bilər: ${save.pvp === false ? 'xeyr' : 'bəli'}`, () => { save.pvp = save.pvp === false; persist(); showMulti(); });
  const server = node('input', node('label', menu, 'Server ünvanı (boş: onlayn server)'));
  server.value = save.server || '';
  server.placeholder = '192.168.1.15:8080';
  item('🔌 Qoşul', () => { save.server = server.value.trim(); persist(); location.reload(); });
  item('↻ Yenilə', showMulti);
  item('◀ Geri', showMenu);
}
const CARS = [['UAZ (yaşıl)', 0x56603a, 1, 0], ['Qırmızı ov maşını', 0x9c2f24, 1.15, 3000], ['Qara cip', 0x17191c, 1.3, 6000], ['Qum rəngli reyd', 0xb99a62, 1.5, 9000]];
const paintCar = () => {
  const i = save.car || 0;
  mat(0x56603a, 0.6, 0.25).color.set(CARS[i][1]);
  cabRear.visible = i !== 3;
  variants.forEach((v, k) => v.visible = k === i);
};
function icon(emoji, car) {
  const c = document.createElement('canvas'); c.width = 160; c.height = 100;
  const g = c.getContext('2d');
  if (car === undefined) { g.font = '70px sans-serif'; g.textAlign = 'center'; g.fillText(emoji, 80, 76); return c.toDataURL(); }
  g.fillStyle = '#' + car.toString(16).padStart(6, '0'); g.strokeStyle = '#ddd'; g.lineWidth = 2;
  g.beginPath(); [[10, 72], [10, 46], [42, 42], [56, 18], [132, 18], [150, 72]].forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#9fd0e8'; g.fillRect(62, 24, 30, 20); g.fillRect(98, 24, 30, 20);
  for (const x of [40, 122]) { g.fillStyle = '#111'; g.beginPath(); g.arc(x, 74, 17, 0, 7); g.fill(); g.fillStyle = '#aaa'; g.beginPath(); g.arc(x, 74, 7, 0, 7); g.fill(); }
  return c.toDataURL();
}
function showShop() {
  menu.className = 'screen';
  menu.innerHTML = '';
  node('h1', menu, `🛒 Mağaza: ${save.money} ₼`);
  item('◀ Geri', showMenu);
  const grid = node('div', menu, '', 'grid');
  for (const id in WEAPONS) {
    const w = WEAPONS[id], have = id === 'old' || owned[id], used = save.weapon === id;
    const info = `${w.name}\nZərbə ${w.dmg}${w.pellets ? ' x' + w.pellets : ''} • Maqazin ${w.mag}\n${used ? '✔ Əlindədir' : have ? 'Götür' : w.price + ' ₼'}`;
    item(info, () => {
      if (!have) { save.money -= w.price; owned[id] = true; }
      loadWeapon(id);
      persist();
      showShop();
    }, used || (!have && save.money < w.price), grid, pics[id]);
  }
  item(owned.car ? '✔ Ov avtomobili' : 'Ov avtomobili: 4000 ₼', () => {
    save.money -= 4000;
    owned.car = true;
    car.visible = true;
    carBtn.style.display = 'flex';
    persist();
    showShop();
  }, owned.car || save.money < 4000, grid, pics.car);
  grid.style.whiteSpace = 'pre-line';
  if (owned.car) CARS.forEach(([name, color, k, price], i) => {
    const have = !i || owned['car' + i], used = (save.car || 0) === i;
    item(`${name}\nSürət ${Math.round(100 * k)} km/s • ${used ? '✔ Seçilib' : have ? 'Götür' : price + ' ₼'}`, () => {
      if (!have) { save.money -= price; owned['car' + i] = true; }
      save.car = i; paintCar(); persist(); showShop();
    }, used || (!have && save.money < price), grid, pics['car' + i]);
  });
  for (const it of ITEMS) {
    const have = !it.repeat && owned[it.id];
    item(have ? `✔ ${it.name}` : `${it.name}: ${it.price} ₼`, () => {
      save.money -= it.price;
      if (it.id === 'ammo') reserve += 20;
      else if (it.id === 'trap') save.traps = (save.traps || 0) + 1;
      else if (it.id === 'med') hp = 100;
      else owned[it.id] = true;
      persist();
      showShop();
    }, have || save.money < it.price, it.id === 'ammo' ? menu : grid, it.id === 'ammo' ? undefined : pics[it.id]);
  }
}
function slider(text, key) {
  const label = node('label', menu);
  const span = node('span', label, `${text}: ${save[key].toFixed(1)}`);
  const input = node('input', label);
  input.type = 'range';
  input.min = 0.3;
  input.max = 3;
  input.step = 0.1;
  input.value = save[key];
  input.addEventListener('input', () => {
    save[key] = Number(input.value);
    span.textContent = `${text}: ${save[key].toFixed(1)}`;
    persist();
  });
}
function showSettings() {
  menu.className = 'screen';
  menu.innerHTML = '';
  node('h1', menu, '⚙ Ayarlar');
  slider('Baxış həssaslığı', 'sens');
  slider('Nişan həssaslığı', 'scopeSens');
  item(save.sound ? '🔊 Səs: açıq' : '🔇 Səs: bağlı', () => { save.sound = !save.sound; persist(); showSettings(); });
  for (const [key, label] of [['grass', '🌿 Ot'], ['map', '🗺 Mini xəritə'], ['shadow', '🌑 Kölgələr'], ['music', '🎵 Menyu musiqisi']])
    item(`${label}: ${save[key] === false ? 'bağlı' : 'açıq'}`, () => { save[key] = save[key] === false; persist(); applyOpts(); showSettings(); });
  item(`⏱ FPS: ${save.fps || 'maksimum'}`, () => { save.fps = { 0: 30, 30: 45, 45: 60, 60: 0 }[save.fps || 0]; persist(); showSettings(); });
  if (save.login !== 'google') item('🔵 Google ilə daxil ol', showLogin);
  item('◀ Geri', showMenu);
}
function applyOpts() {
  scene.getObjectByName('grass').visible = save.grass !== false;
  map.style.display = save.map === false ? 'none' : 'block';
  sun.castShadow = save.shadow !== false;
  if (save.music === false) music?.suspend(); else if (paused) music?.resume();
}
let music;
function horn(f, at, dur, vol) {
  const o = music.createOscillator(), g = music.createGain(), lp = music.createBiquadFilter(), t = music.currentTime + at;
  o.type = 'sawtooth'; o.frequency.value = f; lp.frequency.value = f * 3;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .15); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(lp).connect(g).connect(music.destination);
  o.start(t); o.stop(t + dur);
}
let bar4 = 0;
function tune() {
  if (music.state !== 'running') return;
  const lines = [[392, 392, 523, 659, 587, 523], [440, 523, 587, 523, 440, 392], [523, 659, 784, 659, 587, 523], [440, 392, 330, 392, 440, 392]];
  lines[bar4++ % 4].forEach((f, i) => horn(f, i * .7, i === 5 ? 2 : .8, .09));
  horn(131, 0, 5.4, .06); horn(196, 0, 5.4, .035);
}
function startMusic() {
  if (!save.sound || save.music === false) return;
  if (!music) { music = new AudioContext(); setTimeout(tune, 100); setInterval(tune, 5600); }
  music.resume();
}
addEventListener('pointerdown', () => { if (paused) startMusic(); });
function play() {
  music?.suspend();
  started = true;
  paused = false;
  menu.style.display = 'none';
  if (ammo + reserve === 0) { reserve = 10; say('Pulsuz 10 güllə verildi'); persist(); }
  initAudio();
  const fs = document.documentElement.requestFullscreen;
  if (fs && !document.fullscreenElement)
    fs.call(document.documentElement).then(() => screen.orientation.lock('landscape')).catch(() => {});
}
button('☰', 'right:10px;top:8px;width:42px;height:42px;background:#0007;font-size:20px', showMenu);
document.addEventListener('visibilitychange', () => { if (document.hidden) showMenu(); });
// ---------- Ov evi və göl ----------
const home = new THREE.Group(), windows = [], smoke = [], rackG = new THREE.Group();
let rackKey = '';
function rack() {
  const have = Object.keys(WEAPONS).filter(id => (id === 'old' || owned[id]) && id !== save.weapon);
  if (have.join() === rackKey) return;
  rackKey = have.join();
  rackG.clear();
  have.forEach((id, i) => {
    const g = makeGun(WEAPONS[id]);
    g.position.set(2.24, 2.2 - (i % 3) * .48, i < 3 ? .2 : 2);
    rackG.add(g);
  });
}
{
  const wood = mat(0x8a5a32, .9, 0, walnut), dark = mat(0x4a2f1b, .9, 0, walnut), roof = mat(0x5a2a22, .8), stone = mat(0x77736c, 1);
  const wall = (x1, z1, x2, z2, y0 = .15, n = 10) => {
    for (let i = 0; i < n; i++) limb([x1, y0 + i * .28, z1], [x2, y0 + i * .28, z2], .16, .16, i % 2 ? wood : dark, home);
  };
  wall(-2.5, -3.5, 2.5, -3.5); wall(-2.5, 3.5, 2.5, 3.5); wall(2.5, -3.5, 2.5, 3.5);
  wall(-2.5, -3.5, -2.5, -.8); wall(-2.5, .8, -2.5, 3.5); wall(-2.5, -.8, -2.5, .8, 2.39, 2);
  box(5, .1, 7, dark, 0, .05, 0, home);
  const inside = new THREE.PointLight(0xffd9a0, 6, 8); inside.position.set(-.5, 2.3, 0); home.add(inside);
  home.add(rackG);
  for (const d of [-1, 1]) box(3.4, .14, 8, roof, d * 1.45, 3.65, 0, home).rotation.z = -d * .52;
  const tri = new THREE.Shape(); tri.moveTo(-2.6, 0); tri.lineTo(2.6, 0); tri.lineTo(0, 1.5);
  for (const z of [-3.55, 3.45]) mesh(new THREE.ExtrudeGeometry(tri, { depth: .1, bevelEnabled: false }), wood, 0, 2.85, z, home);
  box(.7, 2.4, .7, stone, 1.3, 3.8, -2, home);
  for (let i = 0; i < 6; i++) smoke.push(ball(.18, new THREE.MeshBasicMaterial({ color: 0xbbbbbb, transparent: true, opacity: .25 }), 0, 0, 0, home));
  for (const [x, z] of [[-2.68, -2.1], [-2.68, 2.1], [0, 3.68], [0, -3.68]]) {
    const side = Math.abs(x) > 2, win = new THREE.Group(), frame = mat(0xd9cbb0, .7);
    const glass = new THREE.MeshStandardMaterial({ color: 0x6f93a8, roughness: .03, metalness: .7, transparent: true, opacity: .55, emissive: 0xffb347 });
    windows.push(glass);
    box(1.1, .9, .03, glass, 0, 0, 0, win);
    for (const y of [-.48, 0, .48]) box(1.22, y ? .1 : .04, .16, frame, 0, y, 0, win);
    for (const u of [-.58, 0, .58]) box(u ? .1 : .04, 1.06, .16, frame, u, 0, 0, win);
    box(1.36, .08, .3, frame, 0, -.56, 0, win);
    for (const u of [-.91, .91]) { box(.5, 1, .06, roof, u, 0, 0, win); for (let k = -3; k <= 3; k++) box(.42, .05, .09, dark, u, k * .13, 0, win); }
    win.position.set(x + (side ? -.06 : 0), 1.6, z + (side ? 0 : Math.sign(z) * .1));
    win.rotation.y = side ? Math.PI / 2 : 0;
    home.add(win);
  }
  box(1.6, .12, 7.4, wood, -3.4, .08, 0, home);
  box(1.9, .1, 7.6, roof, -3.45, 2.75, 0, home).rotation.z = .2;
  for (const z of [-3.6, -1.2, 1.2, 3.6]) cyl(.09, .11, 2.6, dark, -4.1, 1.3, z, home);
  box(.08, 2.2, 1.3, wood, -2.9, 1.2, -1.35, home).rotation.y = .5;
  for (const d of [-1, 1]) { limb([-2.75, 2.6, 0], [-2.85, 2.95, d * .45], .05, .03, mat(0xe8dcc0, .6), home); limb([-2.82, 2.8, d * .24], [-2.85, 3.15, d * .2], .035, .015, mat(0xe8dcc0, .6), home); }
  box(1.2, .1, .8, wood, 1.2, .8, 1.8, home); box(.1, .8, .1, dark, 1.2, .4, 1.8, home);
  box(1.1, .4, 2, mat(0x7a2e2e, 1), 1.6, .3, -.4, home);
  box(.8, 1, 1.2, stone, 1.9, .55, -2.4, home);
  ball(.22, new THREE.MeshBasicMaterial({ color: 0xff7a1a }), 1.45, .4, -2.4, home);
  const fire = new THREE.PointLight(0xff8c3a, 8, 9); fire.position.set(1, 1.2, -2); home.add(fire);
  for (let i = 0; i < 18; i++) cyl(.14, .14, .9, dark, -.8 + (i % 6) * .3, .18 + Math.floor(i / 6) * .26, 4.1, home).rotation.x = Math.PI / 2;
  cyl(.35, .35, .9, wood, -3.4, .6, 3, home);
  home.position.set(19, 0, 18);
  home.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  world.add(home);
  for (let x = -2.5; x <= 2.5; x += .5) trunks.push({ x: 19 + x, z: 14.5, r: .2 }, { x: 19 + x, z: 21.5, r: .2 });
  for (let z = -3.5; z <= 3.5; z += .5) { trunks.push({ x: 21.5, z: 18 + z, r: .2 }); if (Math.abs(z) > .9) trunks.push({ x: 16.5, z: 18 + z, r: .2 }); }
  const waterM = new THREE.MeshStandardMaterial({ color: 0x1f5a66, roughness: .06, metalness: .55, transparent: true, opacity: .86 });
  waterM.onBeforeCompile = sh => {
    sh.uniforms.wind = wind;
    sh.vertexShader = 'varying vec3 wp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n wp = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float wind; varying vec3 wp;\n' + sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float wx = cos(wp.x*2.3 + wind*1.7)*.07 + cos((wp.x+wp.z)*5.1 - wind*2.6)*.05;
      float wz = cos(wp.z*2.9 - wind*1.4)*.07 + cos((wp.x-wp.z)*4.3 + wind*2.1)*.05;
      normal = normalize(normal + (viewMatrix * vec4(wx, 0.0, wz, 0.0)).xyz);`);
  };
  const water = mesh(new THREE.CircleGeometry(8, 48), waterM, 34, .06, 18, world);
  water.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 60; i++) { const a = i / 60 * 6.283, r = 8 + Math.sin(i * 7) * .3; ball(.3 + (i % 3) * .1, stone, 34 + Math.cos(a) * r, .05, 18 + Math.sin(a) * r, world, 1, .6, 1); }
  for (let i = 0; i < 8; i++) box(.5, .08, 1.4, wood, 25.8 + i * .55, .2, 18, world);
  {
    const boat = new THREE.Group(), hull = new THREE.Shape();
    hull.moveTo(-1.5, -.55); hull.lineTo(.6, -.6); hull.quadraticCurveTo(1.5, -.35, 1.8, 0); hull.quadraticCurveTo(1.5, .35, .6, .6); hull.lineTo(-1.5, .55); hull.closePath();
    const inner = new THREE.Path(hull.getPoints().map(p => p.clone().multiplyScalar(.85)));
    const floor = mesh(new THREE.ShapeGeometry(hull), dark, 0, .06, 0, boat); floor.rotation.x = -Math.PI / 2;
    hull.holes.push(inner);
    const side = mesh(new THREE.ExtrudeGeometry(hull, { depth: .42, bevelSize: .04, bevelThickness: .04 }), wood, 0, .05, 0, boat); side.rotation.x = -Math.PI / 2;
    for (const x of [-.8, .4]) box(.28, .06, 1, wood, x, .4, 0, boat);
    for (const d of [-1, 1]) { limb([-.2, .52, d * .2], [.3, .48, d * 1.7], .03, .03, dark, boat); box(.4, .03, .18, wood, .36, .47, d * 1.85, boat).rotation.y = -d * 1.25; }
    boat.position.set(31, 0, 20.5); boat.rotation.y = .4; world.add(boat);
  }
  for (let x = 28; x < 40; x += 1) for (let z = 14; z <= 22; z += 1) if (Math.hypot(x - 34, z - 18) < 7) trunks.push({ x, z, r: .4 });
}

// ---------- Mağaza şəkilləri ----------
{
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setSize(320, 200);
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1.6, .05, 100), sun2 = new THREE.DirectionalLight(0xffffff, 2.5);
  sun2.position.set(-3, 4, 3); sc.add(new THREE.HemisphereLight(0xffffff, 0x556044, 2), sun2);
  const shot = g => {
    sc.add(g);
    const b = new THREE.Box3().setFromObject(g), mid = b.getCenter(new THREE.Vector3()), size = b.getSize(new THREE.Vector3()).length();
    cam.position.set(-1, .6, -.8).normalize().multiplyScalar(size * 1.75).add(mid); cam.lookAt(mid);
    r.render(sc, cam); sc.remove(g);
    return r.domElement.toDataURL();
  };
  const group = build => { const g = new THREE.Group(); build(g); return g; };
  const iron = mat(0x8a8f94, .3, .8), red = mat(0xb3231b, .5), white = mat(0xf2f2f2, .5), leather = mat(0x5a3a1e, .6), green = mat(0x2f3326, 1, 0, fur);
  pics.trap = shot(group(g => { mesh(new THREE.TorusGeometry(.5, .06, 8, 30), iron, 0, 0, 0, g).rotation.x = Math.PI / 2; for (let i = 0; i < 16; i++) cyl(0, .05, .24, iron, Math.cos(i * .393) * .5, .14, Math.sin(i * .393) * .5, g, 6); cyl(.18, .18, .05, leather, 0, 0, 0, g); }));
  pics.med = shot(group(g => { box(.5, .55, 1, red, 0, 0, 0, g); box(.02, .36, .12, white, -.26, 0, 0, g); box(.02, .12, .36, white, -.26, 0, 0, g); mesh(new THREE.TorusGeometry(.18, .04, 8, 20, Math.PI), iron, 0, .28, 0, g).rotation.y = Math.PI / 2; }));
  pics.camo = shot(group(g => { limb([0, 0, 0], [0, .9, 0], .3, .36, green, g); for (const z of [-1, 1]) limb([0, .85, z * .32], [0, .1, z * .65], .15, .1, green, g); ball(.2, green, 0, 1.15, 0, g); }));
  pics.boots = shot(group(g => { for (const z of [-.25, .25]) { cyl(.17, .15, .6, leather, 0, .35, z, g); ball(.18, leather, -.17, .06, z, g, 1.7, .8, 1); box(.65, .07, .34, mat(0x15100c), -.12, -.08, z, g); } }));
  CARS.forEach((c, i) => {
    save.car2 = save.car; save.car = i; paintCar();
    const copy = car.clone(), drop = [];
    copy.position.set(0, 0, 0); copy.rotation.set(0, 0, 0); copy.visible = true;
    copy.traverse(o => { if (o.isSpotLight) drop.push(o); }); drop.forEach(o => o.removeFromParent());
    pics['car' + i] = shot(copy);
    save.car = save.car2; delete save.car2;
  });
  pics.car = pics.car0;
  HEROES.forEach((h, i) => pics['hero' + i] = shot(human(i)));
  r.dispose();
}

// ---------- Multiplayer ----------
if (!save.name) { save.name = 'Ovçu' + Math.floor(rand(10, 99)); persist(); }
// Onlayn server ünvanı hazır olanda bura yazılacaq
const SERVER = 'ovcu-server.onrender.com';
function connect(addr) {
  const local = /^(localhost|\d+\.\d+\.\d+\.\d+)/.test(addr);
  const url = /^wss?:/.test(addr) ? addr : (local ? 'ws://' : 'wss://') + addr;
  let ws, handler;
  const open = () => {
    try { ws = new WebSocket(url); } catch (e) { return say('Server ünvanı səhvdir', 3); }
    ws.onmessage = e => { try { handler?.(JSON.parse(e.data)); } catch (err) {} };
    ws.onclose = () => setTimeout(open, 3000);
  };
  open();
  return { on: (_, fn) => handler = fn, send: (_, data) => ws?.readyState === 1 && ws.send(JSON.stringify(data)) };
}
const addr = save.server || SERVER;
const raw = addr ? connect(addr) : import.meta.hot;
const room = () => save.room || '';
const hot = raw && {
  send: (e, d) => raw.send(e, { ...d, room: room() }),
  on: (e, fn) => raw.on(e, d => { if ((d.room || '') === room()) fn(d); })
};
const myId = Math.random().toString(36).slice(2), peers = new Map();
function makePeer(name, hero) {
  const man = human(hero);
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 36px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffe27a'; g.fillText(name, 128, 44);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) }));
  tag.position.y = 2.6; tag.scale.set(2, .5, 1);
  const jeep = car.clone(), root = new THREE.Group(), extra = [];
  jeep.traverse(o => { if (o.isSpotLight) extra.push(o); });
  extra.forEach(o => o.removeFromParent());
  jeep.position.set(0, 0, 0); jeep.rotation.set(0, 0, 0); jeep.visible = true;
  root.add(man, jeep, tag);
  scene.add(root);
  return { root, man, jeep, name };
}
hot?.on('ovcu', d => {
  if (d.id === myId) return;
  if (d.rtc) { if (d.to === undefined || d.to === myId) onRtc(d); return; }
  if (d.hit) {
    if (d.hit === myId && !paused && save.pvp !== false && hp > 0) {
      const dies = hp <= d.dmg;
      say(dies ? `${d.name} səni vurdu!` : `${d.name} sənə atəş açdı`, 3);
      damage(d.dmg);
      if (dies) hot.send('ovcu', { id: myId, name: save.name, kill: d.id });
    }
    return;
  }
  if (d.kill) { if (d.kill === myId) { score += 500; say(`${d.name} vuruldu! +500 xal`, 3); } return; }
  let p = peers.get(d.id);
  if (p && p.name !== d.name) { scene.remove(p.root); p = null; }
  if (!p) { p = makePeer(String(d.name).slice(0, 14), d.hero); peers.set(d.id, p); say(`${p.name} oyuna qoşuldu`, 3); p.root.position.set(d.x, d.y, d.z); }
  p.data = d; p.seen = Date.now();
  if (d.hut && JSON.stringify(d.hut) !== p.hutKey) { p.hutKey = JSON.stringify(d.hut); if (p.hutG) scene.remove(p.hutG); p.hutG = makeHut(d.hut); scene.add(p.hutG); }
});
setInterval(() => {
  const from = driving ? car.position : camera.position;
  hot?.send('ovcu', { id: myId, name: save.name, hero: save.hero || 0, hut: save.hut, x: from.x, y: H(from.x, from.z), z: from.z, yaw: driving ? carYaw : yaw, drive: driving });
  for (const [id, p] of peers) {
    if (Date.now() - p.seen > 5000) { scene.remove(p.root); peers.delete(id); continue; }
    const d = p.data;
    p.man.visible = !d.drive; p.jeep.visible = d.drive;
  }
}, 100);
showMenu();

paintCar();
applyOpts();
{
  const intro = document.createElement('div');
  intro.style.cssText = 'position:fixed;inset:0;z-index:100;background:#000;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font-family:sans-serif';
  document.body.appendChild(intro);
  const goFull = () => {
    const el = document.documentElement;
    if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().then(() => screen.orientation.lock('landscape')).catch(() => {});
  };
  menu.addEventListener('click', goFull);
  intro.innerHTML = '<h2>▶ Başlamaq üçün toxun</h2>';
  intro.addEventListener('click', () => {
  goFull();
  intro.innerHTML = '<div style="font:900 42px sans-serif;letter-spacing:8px;border-bottom:6px solid #d0121b;padding-bottom:6px">PIXEL GAMES</div>';
  intro.firstChild.animate([{ opacity: 0 }, { opacity: 1, offset: .35 }, { opacity: 1, offset: .75 }, { opacity: 0 }], { duration: 3500, fill: 'forwards' });
  setTimeout(() => {
    intro.innerHTML = `<svg viewBox="0 0 200 150" style="height:58%"><circle cx="100" cy="70" r="65" fill="#c4641f"/><g fill="#111" stroke="#111" stroke-linecap="round">
      <ellipse cx="96" cy="40" rx="24" ry="5"/><path d="M84 40q2-18 24 0z"/><circle cx="96" cy="50" r="11"/><path d="M76 150l4-60q16-40 36 0l6 60z"/>
      <path d="M86 75l26 18 22-14" fill="none" stroke-width="10"/><path d="M76 108L164 46" stroke-width="5"/><path d="M76 108l16-11" stroke-width="11"/></g></svg>
      <h1 style="margin:6px;letter-spacing:6px">OVÇU</h1><div style="width:60%;height:8px;background:#333;border-radius:4px;overflow:hidden"><div style="height:100%;background:#ffe27a"></div></div><small style="margin-top:6px">LOADING...</small>`;
    intro.querySelector('svg').animate([{ clipPath: 'inset(100% 0 0 0)', opacity: .2 }, { clipPath: 'inset(0 0 0 0)', opacity: 1 }], { duration: 3000, fill: 'forwards' });
    intro.querySelector('div div').animate([{ width: '0%' }, { width: '100%' }], { duration: 3000, fill: 'forwards' });
    setTimeout(() => intro.remove(), 3200);
  }, 3500);
  }, { once: true });
}

// Google Cloud-dan aldığın "Web client ID" bura yazılır
const GOOGLE_ID = '';
function showLogin() {
  menu.className = 'screen';
  menu.innerHTML = '';
  node('h1', menu, 'OVÇU');
  const holder = node('div', menu);
  item('Qonaq kimi davam et', () => { save.login = 'guest'; persist(); showMenu(); });
  if (!GOOGLE_ID) { node('p', menu, 'Google girişi hələ qurulmayıb'); return; }
  const native = window.Capacitor?.isNativePlatform?.() && window.Capacitor.Plugins.SocialLogin;
  if (native) {
    item('🔵 Google ilə daxil ol', async () => {
      try {
        await native.initialize({ google: { webClientId: GOOGLE_ID } });
        const { result } = await native.login({ provider: 'google', options: {} });
        save.name = (result.profile.givenName || result.profile.name || save.name).slice(0, 14);
        save.login = 'google'; persist(); showMenu();
      } catch (e) { node('p', menu, 'Giriş alınmadı: ' + (e.message || e)); }
    });
    return;
  }
  const script = document.createElement('script');
  script.src = 'https://accounts.google.com/gsi/client';
  script.onload = () => {
    google.accounts.id.initialize({ client_id: GOOGLE_ID, callback: res => {
      const b = atob(res.credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'));
      const user = JSON.parse(new TextDecoder().decode(Uint8Array.from(b, ch => ch.charCodeAt(0))));
      save.name = (user.given_name || user.name).slice(0, 14); save.login = 'google'; persist(); showMenu();
    } });
    google.accounts.id.renderButton(holder, { theme: 'filled_blue', size: 'large' });
  };
  document.head.appendChild(script);
}
if (!save.login) showLogin();

// ---------- Tacir, dəri, daxma, səs ----------
save.hides ||= {};
save.wood ||= 0;
const trader = human(1);
trader.position.set(13, 0, 25);
trader.rotation.y = .5;
{
  const stall = new THREE.Group(), w = mat(0x8a5a32, .9, 0, walnut);
  box(2.2, .1, .8, w, 0, .9, -.8, stall);
  for (const x of [-1.1, 1.1]) for (const z of [-1.1, .7]) cyl(.06, .06, 2.4, w, x, 1.2, z, stall);
  box(2.6, .08, 2.2, mat(0x8c2f22, .9), 0, 2.45, -.2, stall);
  for (let i = 0; i < 3; i++) box(.5, .04, .6, mat([0x7a5230, 0x55504a, 0xc9953f][i], 1), -.6 + i * .6, .98, -.8, stall);
  for (let i = 0; i < 8; i++) box(1.4, .08, .22, w, 1.9, .06 + i * .09, .1, stall);
  stall.position.copy(trader.position);
  stall.rotation.y = .5;
  scene.add(stall, trader);
  trunks.push({ x: 13, z: 25, r: 1 });
}
const act = (text, css, fn) => { const b = button(text, css, fn); b.style.display = 'none'; return b; };
const top2 = 'left:50%;transform:translateX(-50%);bottom:90px;width:110px;height:44px;border-radius:12px;font-size:14px;';
const skinBtn = act('🔪 DƏRİ SOY', top2 + 'background:#7a2e1ecc', () => { const a = nearBody(); if (a && !paused) skinning = { a, t: 0 }; });
const tradeBtn = act('💰 TACİR', top2 + 'background:#8a6a10cc', () => { if (!paused && !anim) deal = { t: 0 }; });
const buildBtn = act('🔨 DAXMA QUR', 'left:12px;top:120px;width:110px;height:34px;border-radius:10px;background:#5a3a1ecc;font-size:11px', build);
const micBtn = button('🎤', 'right:250px;top:8px;width:42px;height:42px;background:#0008;font-size:18px', toggleMic);
const fpsEl = document.createElement('div');
fpsEl.style.cssText = 'position:fixed;right:300px;top:12px;z-index:5;font:bold 13px monospace;pointer-events:none;text-shadow:0 1px 2px #000';
document.body.appendChild(fpsEl);
const bars = document.createElement('div');
bars.style.cssText = 'position:fixed;inset:0;z-index:4;pointer-events:none;display:none;border-top:44px solid #000;border-bottom:44px solid #000;text-align:center;color:#ffe27a;font:bold 22px sans-serif';
document.body.appendChild(bars);
const knife = new THREE.Group();
box(.03, .012, .22, mat(0xd9dde0, .2, .9), 0, 0, -.2, knife);
box(.045, .045, .13, mat(0x3a2414, .7), 0, 0, -.03, knife);
ball(.05, mat(0xc98d68, .7), 0, -.01, 0, knife);
limb([0, -.02, .03], [.12, -.2, .35], .045, .08, mat(0x46512f, 1, 0, fur), knife);
knife.visible = false;
gunScene.add(knife);
let skinning = null, deal = null, frames = 0, fpsT = performance.now();
const dist = (x, z) => Math.hypot(wrap(camera.position.x - x), wrap(camera.position.z - z));
const nearBody = () => animals.find(a => a.dead && !a.skinned && dist(a.g.position.x, a.g.position.z) < 2.8);
function extras(dt) {
  frames++;
  const now = performance.now();
  if (now - fpsT > 500) {
    const f = Math.round(frames * 1000 / (now - fpsT));
    fpsEl.textContent = f + ' FPS';
    fpsEl.style.color = f >= 45 ? '#7dff7d' : f >= 25 ? '#ffe27a' : '#ff6a5a';
    frames = 0; fpsT = now;
  }
  const free = !driving && !anim && !skinning && !deal;
  skinBtn.style.display = free && nearBody() ? 'flex' : 'none';
  tradeBtn.style.display = free && dist(13, 25) < 4 && !nearBody() ? 'flex' : 'none';
  buildBtn.style.display = free && (save.hut?.stage || 0) < 3 && save.wood >= COST[save.hut?.stage || 0] ? 'flex' : 'none';
  if (skinning) {
    const { a } = skinning, t = skinning.t += dt / 4, g = a.g.position;
    anim = { scene: 1 };
    yaw = Math.atan2(camera.position.x - g.x, camera.position.z - g.z);
    pitch = -.75;
    camera.position.y += (H(g.x, g.z) + 1.15 - camera.position.y) * Math.min(1, dt * 4);
    knife.visible = true;
    knife.position.set(Math.sin(t * 25) * .16, -.22 + Math.sin(t * 50) * .02, -.55 - t * .1);
    bars.style.display = 'block';
    bars.textContent = `Dəri soyulur... ${Math.min(100, Math.round(t * 100))}%`;
    if (frames % 12 === 0) noise(1800, .12, .15);
    if (t >= 1) {
      a.skinned = true; a.dead = .5;
      a.g.traverse(o => { if (o.isMesh) { o.userData.old = o.material; o.material = mat(0x9c4a42, .6); } });
      save.hides[a.t.name] = (save.hides[a.t.name] || 0) + 1;
      say(`${a.t.name} dərisi götürüldü (dəyəri ${a.t.price} ₼)`, 3);
      persist();
      skinning = anim = null; pitch = -.1; knife.visible = false; bars.style.display = 'none';
    }
  }
  if (deal) {
    const t = deal.t += dt / 3.5;
    anim = { scene: 1 };
    const tx = camera.position.x + wrap(13 - camera.position.x), tz = camera.position.z + wrap(25 - camera.position.z);
    const k = Math.min(1, dt * 3);
    camera.position.x += (tx + 1.3 - camera.position.x) * k;
    camera.position.z += (tz - 2.6 - camera.position.z) * k;
    yaw = Math.atan2(camera.position.x - tx, camera.position.z - tz);
    pitch = -.1;
    bars.style.display = 'block';
    const sum = Object.entries(save.hides).reduce((n, [name, c]) => n + c * (Object.values(TYPES).find(v => v.name === name)?.price || 0), 0);
    bars.textContent = sum ? `Tacir pulu sayır: ${Math.round(sum * Math.min(1, t))} ₼` : 'Tacir: “Nə lazımdır, ovçu?”';
    if (sum && frames % 9 === 0) tone(900 + Math.random() * 500, .06, .15);
    if (t >= 1) {
      save.money += sum; save.hides = {}; persist();
      deal = anim = null; bars.style.display = 'none';
      showTrade(sum);
    }
  }
}
function showTrade(sum) {
  showMenu();
  menu.className = 'screen';
  menu.innerHTML = '';
  node('h1', menu, '💰 Tacir');
  node('p', menu, `${sum ? `Dərilər üçün +${sum} ₼. ` : ''}Pul: ${save.money} ₼ • Taxta: ${save.wood}`);
  item('🪵 10 taxta: 300 ₼', () => { save.money -= 300; save.wood += 10; persist(); showTrade(0); }, save.money < 300);
  item('▶ Oyuna qayıt', play);
}
const COST = [10, 20, 20];
function makeHut({ x, z, yaw: r, stage }) {
  const g = new THREE.Group(), w = mat(0x9a6a3a, .9, 0, walnut), d = mat(0x55361f, .9, 0, walnut);
  box(4.2, .2, 4.2, d, 0, .05, 0, g);
  if (stage > 1) for (let i = 0; i < 9; i++) {
    const y = .28 + i * .27;
    for (const s of [-2, 2]) box(.22, .25, 4.2, i % 2 ? w : d, s, y, 0, g);
    box(4.2, .25, .22, i % 2 ? w : d, 0, y, -2, g);
    for (const s of [-1.35, 1.35]) box(1.5, .25, .22, i % 2 ? w : d, s, y, 2, g);
  }
  if (stage > 2) for (const s of [-1, 1]) box(2.75, .14, 4.8, mat(0x5a2a22, .8), s * 1.17, 3.15, 0, g).rotation.z = -s * .55;
  g.position.set(x, H(x, z), z);
  g.rotation.y = r;
  return g;
}
let myHut = null;
function placeHut() {
  if (myHut) scene.remove(myHut);
  myHut = makeHut(save.hut);
  scene.add(myHut);
}
function build() {
  if (paused) return;
  const stage = save.hut?.stage || 0;
  save.hut ||= { x: camera.position.x - Math.sin(yaw) * 4.5, z: camera.position.z - Math.cos(yaw) * 4.5, yaw, stage: 0 };
  save.wood -= COST[stage];
  save.hut.stage = stage + 1;
  persist(); placeHut();
  for (let i = 0; i < 4; i++) noise(600, .5, .1, i * .25);
  say(['Təməl quruldu', 'Divarlar hazırdır', 'Daxma tikildi!'][stage], 3);
}
if (save.hut) placeHut();

let mic = null;
const calls = new Map();
const sendRtc = data => hot?.send('ovcu', { id: myId, name: save.name, rtc: 1, ...data });
async function toggleMic() {
  if (mic) {
    mic.getTracks().forEach(t => t.stop()); mic = null;
    calls.forEach(c => c.pc.close()); calls.clear();
    micBtn.style.background = '#0008';
    return say('Mikrofon bağlandı');
  }
  try { mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e) { return say('Mikrofon açılmadı (localhost və ya https lazımdır)', 4); }
  micBtn.style.background = '#1f8a3acc';
  say('Səsli söhbət açıldı');
  sendRtc({ join: 1 });
}
function call(id) {
  calls.get(id)?.pc.close();
  const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }), c = { pc, ice: [], audio: new Audio() };
  calls.set(id, c);
  mic.getTracks().forEach(t => pc.addTrack(t, mic));
  pc.onicecandidate = e => e.candidate && sendRtc({ to: id, ice: e.candidate });
  pc.ontrack = e => { c.audio.srcObject = e.streams[0]; c.audio.play().catch(() => {}); };
  return c;
}
async function onRtc(d) {
  if (!mic) return;
  if (d.join) {
    const { pc } = call(d.id);
    await pc.setLocalDescription(await pc.createOffer());
    sendRtc({ to: d.id, sdp: pc.localDescription });
  } else if (d.sdp) {
    const c = d.sdp.type === 'offer' ? call(d.id) : calls.get(d.id);
    if (!c) return;
    await c.pc.setRemoteDescription(d.sdp);
    c.ice.splice(0).forEach(i => c.pc.addIceCandidate(i));
    if (d.sdp.type === 'offer') {
      await c.pc.setLocalDescription(await c.pc.createAnswer());
      sendRtc({ to: d.id, sdp: c.pc.localDescription });
    }
  } else if (d.ice) {
    let c = calls.get(d.id);
    if (c?.pc.remoteDescription) c.pc.addIceCandidate(d.ice);
    else c?.ice.push(d.ice);
  }
}
// === OYUN İÇİ REKLAM SİSTEMİ ===
(function() {
    // Adsterra-dan kopyaladığın tam https://... linkini dırnaqların içinə yaz:
    const https://full-measure.org/4/6cdebf6f3d7cb584c4964a0f13073799 = "https://full-measure.org/4/6cdebf6f3d7cb584c4964a0f13073799
      ";

    // Düyməni yaradır və ekrana qoyur
    const btn = document.createElement("button");
    btn.innerText = "🎥 Reklama bax (+500 ₼)";
    btn.style.cssText = "position:fixed; top:12px; right:12px; z-index:99999; background:#eab308; color:#000; font-weight:bold; border:2px solid #fff; padding:10px 14px; border-radius:10px; font-size:13px; box-shadow:0 4px 10px rgba(0,0,0,0.6); cursor:pointer;";

    btn.onclick = function() {
        window.open(https://full-measure.org/4/6cdebf6f3d7cb584c4964a0f13073799, "_blank");
        let pul = parseInt(localStorage.getItem("money") || localStorage.getItem("pul") || "0");
        pul += 500;
        localStorage.setItem("money", pul);
        localStorage.setItem("pul", pul);
        alert("Təbriklər! +500 ₼ balansınıza əlavə olundu!");
        location.reload();
    };

    document.body.appendChild(btn);

    // Hər 8 dəqiqədən bir (480,000 millisaniyə) avtomatik reklam
    setInterval(function() {
        window.open(https://full-measure.org/4/6cdebf6f3d7cb584c4964a0f13073799, "_blank");
    }, 480000);
})();
