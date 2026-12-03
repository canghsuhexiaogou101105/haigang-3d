// 唐山乐亭海港经济开发区 3D 示意沙盘
// 布局为艺术化示意,非精确测绘。坐标系: +X 东, -Z 北, 1 单位 = 100 米。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/* ---------------- 基础 ---------------- */
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87b8dd);
scene.fog = new THREE.FogExp2(0x87b8dd, 0.0);

const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.5, 900);
camera.position.set(-10, 95, 165);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.maxPolarAngle = Math.PI * 0.495;
controls.minDistance = 12;
controls.maxDistance = 320;
controls.target.set(0, 0, 15);
controls.autoRotate = true;
controls.autoRotateSpeed = 0.35;

const OVERVIEW = { pos: new THREE.Vector3(-10, 95, 165), tgt: new THREE.Vector3(0, 0, 15) };

/* ---------------- 灯光 ---------------- */
const sun = new THREE.DirectionalLight(0xfff2dd, 3.0);
sun.position.set(60, 110, -50);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -140; sun.shadow.camera.right = 140;
sun.shadow.camera.top = 140; sun.shadow.camera.bottom = -140;
sun.shadow.camera.far = 400;
sun.shadow.bias = -0.0006;
scene.add(sun);
scene.add(sun.target);

const hemi = new THREE.HemisphereLight(0xcfe5ff, 0x6b7f5a, 0.85);
scene.add(hemi);
const amb = new THREE.AmbientLight(0xffffff, 0.12);
scene.add(amb);

/* ---------------- 地形 ---------------- */
// 海岸线: z 大于 coastZ(x) 为海
function coastZ(x) { return 20 + x * 0.10; }
function noise2(x, z) {
  return Math.sin(x * 0.13 + 1.3) * Math.cos(z * 0.11 - 0.6) * 0.5
       + Math.sin(x * 0.045 - 2.1) * Math.sin(z * 0.06 + 0.8) * 0.5;
}
function heightAt(x, z) {
  const d = coastZ(x) - z; // >0 陆地
  if (d < 0) return Math.max(-3.2, d * 0.28);
  const base = 0.35 + noise2(x, z) * 0.28;
  return base + Math.min(d * 0.06, 1.2) * 0.4;
}

{
  const W = 320, D = 260, SX = 168, SZ = 136;
  const geo = new THREE.PlaneGeometry(W, D, SX, SZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cGrass = new THREE.Color(0x6f9e52), cGrass2 = new THREE.Color(0x87b46a);
  const cSand = new THREE.Color(0xe6d3a3), cSeaFloor = new THREE.Color(0x9db98a);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightAt(x, z);
    pos.setY(i, y);
    const d = coastZ(x) - z;
    if (d < -2) tmp.copy(cSeaFloor).multiplyScalar(0.8);
    else if (d < 3.5) tmp.copy(cSand);
    else {
      const t = THREE.MathUtils.clamp(0.5 + noise2(x * 1.7 + 31, z * 1.3) * 0.5, 0, 1);
      tmp.copy(cGrass).lerp(cGrass2, t);
    }
    colors[i * 3] = tmp.r; colors[i * 3 + 1] = tmp.g; colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const terrain = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  terrain.receiveShadow = true;
  scene.add(terrain);
}

/* ---------------- 海面 ---------------- */
let seaGeo, seaMesh;
{
  seaGeo = new THREE.PlaneGeometry(300, 150, 130, 62);
  seaGeo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshPhongMaterial({
    color: 0x1d6f9f, transparent: true, opacity: 0.93,
    shininess: 36, specular: 0x2e5a72, flatShading: false,
  });
  seaMesh = new THREE.Mesh(seaGeo, mat);
  seaMesh.position.set(0, 0, 55);
  scene.add(seaMesh);
}
const seaBase = seaGeo.attributes.position.array.slice();
function updateSea(t) {
  const p = seaGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = seaBase[i * 3], z = seaBase[i * 3 + 2];
    p.setY(i, Math.sin(x * 0.12 + t * 1.1) * Math.cos(z * 0.15 + t * 0.7) * 0.32
             + Math.sin(x * 0.045 - t * 0.5) * 0.22);
  }
  p.needsUpdate = true;
  seaGeo.computeVertexNormals();
}

/* ---------------- 工具:随机数/贴图/文字 ---------------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(20261203);

function softCircleTexture(inner, outer) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 4, 32, 32, 30);
  grad.addColorStop(0, inner); grad.addColorStop(1, outer);
  g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function makeLabelSprite(text, color) {
  const fs = 34, pad = 18;
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  g.font = 'bold ' + fs + 'px "PingFang SC","Microsoft YaHei",sans-serif';
  const w = Math.ceil(g.measureText(text).width) + pad * 2 + 14;
  c.width = w; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(12,22,32,0.72)';
  ctx.strokeStyle = color; ctx.lineWidth = 4;
  const r = 14;
  ctx.beginPath();
  ctx.moveTo(r, 2); ctx.arcTo(c.width - 2, 2, c.width - 2, c.height - 2, r);
  ctx.arcTo(c.width - 2, c.height - 2, 2, c.height - 2, r);
  ctx.arcTo(2, c.height - 2, 2, 2, r); ctx.arcTo(2, 2, c.width - 2, 2, r);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.font = 'bold ' + fs + 'px "PingFang SC","Microsoft YaHei",sans-serif';
  ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle';
  ctx.fillText(text, pad + 7, c.height / 2 + 2);
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(pad - 2, c.height / 2, 7, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(c.width / 14, c.height / 14, 1);
  sp.renderOrder = 50;
  return sp;
}

/* ---------------- POI 数据 ---------------- */
const CAT = {
  village:   { name: '村庄', color: '#8bc34a' },
  community: { name: '小区', color: '#ffb300' },
  port:      { name: '港口', color: '#29b6f6' },
  industry:  { name: '工业', color: '#a1887f' },
  salt:      { name: '盐田', color: '#ce93d8' },
  island:    { name: '海岛', color: '#26a69a' },
  beach:     { name: '海滨', color: '#ff7043' },
  wetland:   { name: '湿地', color: '#66bb6a' },
  energy:    { name: '能源', color: '#90a4ae' },
  gov:       { name: '行政', color: '#e57373' },
};

const POIS = [
  { id: 'gov', cat: 'gov', name: '海港区管委会', x: 8, z: 4, fly: 30,
    desc: '唐山海港经济开发区管理委员会,开发区行政中枢。开发区成立于1993年,环抱京唐港,是河北省沿海经济带的重要节点。' },
  { id: 'gangxin', cat: 'community', name: '港欣华府', x: -1, z: 0, fly: 24, desc: '海港区大型生活居住区之一,临近港欣街,配套商业与社区服务完善。' },
  { id: 'hongfu', cat: 'community', name: '鸿福北区', x: 13, z: -6, fly: 24, desc: '海港区成熟居住小区,位于港欣街沿线,生活气息浓厚。' },
  { id: 'kangning', cat: 'community', name: '康宁小区', x: -6, z: 9, fly: 24, desc: '海港区早期建成的安居社区,毗邻龙港别墅区。' },
  { id: 'hengtong', cat: 'community', name: '恒通花园', x: 14, z: 9, fly: 24, desc: '海港区商品住宅小区,户型多样,绿化率较高。' },
  { id: 'anping', cat: 'community', name: '安平小区', x: -4, z: -9, fly: 24, desc: '位于港荣街沿线的居住区,临近城区商业带。' },
  { id: 'jinyang', cat: 'community', name: '金洋澜湾', x: 22, z: 2, fly: 24, desc: '海港区新建滨海住宅项目,主打海景宜居概念。' },
  { id: 'lvjing', cat: 'community', name: '绿景河畔', x: 24, z: -13, fly: 24, desc: '文化大街以北的河畔住宅项目,依托水系景观打造。' },
  { id: 'wangtan', cat: 'village', name: '王滩村', x: -25, z: -16, fly: 26, desc: '王滩镇政府驻地,镇中心区。王滩镇下辖57个行政村,是海港开发区唯一的镇,以设施农业、水产养殖和临港产业为主。' },
  { id: 'dongtan', cat: 'village', name: '东滩村', x: -5, z: -32, fly: 22, desc: '王滩镇下辖行政村,滨海特色新农村代表,村容整治与文化广场建设成效显著。' },
  { id: 'anjiahai', cat: 'village', name: '安家海村', x: -46, z: -26, fly: 22, desc: '王滩镇下辖行政村,临近海岸,村民多从事海水养殖与捕捞。' },
  { id: 'nansunzhuang', cat: 'village', name: '南孙庄村', x: -35, z: -46, fly: 22, desc: '王滩镇下辖行政村,位于镇域西南部,以种植与农家乐经营见长。' },
  { id: 'xinkaikou', cat: 'village', name: '新开口村', x: -58, z: -6, fly: 22, desc: '王滩镇下辖行政村,地处河口附近,历史上为渔港集散地。' },
  { id: 'dengtan', cat: 'village', name: '邓滩村', x: 2, z: -46, fly: 22, desc: '王滩镇下辖行政村,滩涂养殖历史悠久。' },
  { id: 'caizhuang', cat: 'village', name: '柴庄村', x: 17, z: -31, fly: 22, desc: '王滩镇下辖行政村,毗邻港区,村民就近参与临港物流产业。' },
  { id: 'zhaotan', cat: 'village', name: '赵滩村', x: -62, z: -32, fly: 22, desc: '王滩镇下辖行政村,传统渔村风貌保存较好。' },
  { id: 'peitan', cat: 'village', name: '裴滩村', x: -72, z: -16, fly: 22, desc: '王滩镇下辖行政村,位于镇域西部沿海。' },
  { id: 'qijiasi', cat: 'village', name: '齐家寺村', x: 12, z: -60, fly: 22, desc: '王滩镇下辖行政村,因古庙得名,农耕文化深厚。' },
  { id: 'changzhuang', cat: 'village', name: '常庄村', x: 33, z: -50, fly: 22, desc: '王滩镇下辖行政村,设施蔬菜种植专业村。' },
  { id: 'leizhuang', cat: 'village', name: '雷庄村', x: -16, z: -56, fly: 22, desc: '王滩镇下辖行政村,平原农业村,近年发展乡村观光。' },
  { id: 'jingtang', cat: 'port', name: '京唐港区', x: 52, z: 32, fly: 60,
    desc: '唐山港两大港区之一,1992年正式通航,以煤炭、矿石、钢材、集装箱运输为主,是京津冀地区重要的综合性大港,货物吞吐量位居全国沿海港口前列。' },
  { id: 'tangang', cat: 'industry', name: '唐钢新区(河钢乐亭)', x: -62, z: 6, fly: 50,
    desc: '河钢集团唐钢公司新区,钢铁产能向沿海转移的标志性工程,位于乐亭沿海临港工业区,代表国内钢铁行业绿色化、智能化的先进水平。' },
  { id: 'salt', cat: 'salt', name: '大清河盐场', x: 92, z: 6, fly: 45,
    desc: '长芦盐区重要盐场之一,海盐晒制历史悠久。因卤水池盐度与藻类差异,盐田呈现五彩斑斓的"大地调色盘"景观。' },
  { id: 'wind', cat: 'energy', name: '沿海风电场', x: 12, z: 46, fly: 45,
    desc: '依托渤海湾风能资源布局的陆上与近海风电集群,是开发区的绿色低碳能源基地。' },
  { id: 'puti', cat: 'island', name: '菩提岛', x: -75, z: 56, fly: 40,
    desc: '唐山湾国际旅游岛核心岛,华北第一大生态岛,岛上菩提树成林,建有潮音寺,是国际观鸟基地、候鸟迁徙的重要驿站。' },
  { id: 'yuedao', cat: 'island', name: '月岛(月坨岛)', x: -55, z: 64, fly: 36,
    desc: '因形似弯月而得名,以荷兰风情水上小屋、海岛温泉和沙浴闻名,是京津冀热门海岛度假地。' },
  { id: 'xiangyun', cat: 'island', name: '祥云岛', x: -34, z: 50, fly: 36,
    desc: '唐山湾国际旅游岛三岛之一,离陆地最近,金色沙滩绵延平缓,经跨海桥与陆地相连,主打海滨休闲度假。' },
  { id: 'qianshui', cat: 'beach', name: '浅水湾浴场', x: -14, z: 28, fly: 28,
    desc: '海港区天然海水浴场,滩平水浅、沙质细腻,夏季接待游客众多。' },
  { id: 'bihai', cat: 'beach', name: '碧海浴场', x: -32, z: 30, fly: 28,
    desc: '乐亭著名海滨浴场,紧邻祥云湾,海水清澈,是亲海玩沙的好去处。' },
  { id: 'wetland', cat: 'wetland', name: '大清河口湿地', x: 104, z: 27, fly: 32,
    desc: '大清河入海口形成的滩涂湿地,芦苇丛生,是鸻鹬类等东亚候鸟迁徙路线上的重要停歇地。' },
];

/* ---------------- 交互基础设施 ---------------- */
const clickable = [];
const animated = [];
const rotors = [];
const ships = [];

function registerPoi(poi, hitRadius) {
  const y = Math.max(heightAt(poi.x, poi.z), 0);
  poi.y = y;
  const hit = new THREE.Mesh(
    new THREE.CylinderGeometry(hitRadius, hitRadius, 40, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.position.set(poi.x, y + 15, poi.z);
  hit.userData.poi = poi;
  scene.add(hit);
  clickable.push(hit);

  const label = makeLabelSprite(poi.name, CAT[poi.cat].color);
  label.position.set(poi.x, y + (poi.cat === 'port' ? 20 : 13), poi.z);
  label.userData.poi = poi;
  scene.add(label);
  clickable.push(label);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(hitRadius * 0.55, hitRadius * 0.7, 40),
    new THREE.MeshBasicMaterial({ color: CAT[poi.cat].color, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(poi.x, y + 0.25, poi.z);
  scene.add(ring);
  poi.ring = ring;
}

/* ---------------- 建筑部件 ---------------- */
const matCache = {};
function std(color, opt = {}) {
  const key = color + JSON.stringify(opt);
  if (!matCache[key]) matCache[key] = new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...opt });
  return matCache[key];
}

const houseBases = [], houseRoofs = [];
function addHouseCluster(cx, cz, count, spread) {
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * spread;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * 0.8;
    const y = heightAt(x, z);
    const w = 2.2 + rng() * 1.4, d = 3 + rng() * 1.6, h = 1.9 + rng() * 0.7;
    const rot = Math.floor(rng() * 4) * Math.PI / 2 + (rng() - 0.5) * 0.2;
    houseBases.push({ x, y: y + h / 2, z, w, h, d, rot, c: [0xf5efe0, 0xefe6d8, 0xe8e2d4, 0xf2e9db][Math.floor(rng() * 4)] });
    houseRoofs.push({ x, y: y + h + 0.75, z, w: w * 0.95, h: 1.5, d: d * 1.05, rot: rot + Math.PI / 4, c: [0xb0402f, 0x9c3d30, 0x4d6b8a, 0x7a5230][Math.floor(rng() * 4)] });
  }
}

const towers = [];
function addCommunity(cx, cz, rows, cols) {
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = cx + (c - (cols - 1) / 2) * 6.5 + (rng() - 0.5);
    const z = cz + (r - (rows - 1) / 2) * 5.5 + (rng() - 0.5);
    const y = heightAt(x, z);
    const floors = 5 + Math.floor(rng() * 5);
    const h = floors * 1.15;
    towers.push({ x, y: y + h / 2, z, w: 2.6, h, d: 4.6, rot: 0, c: [0xe8dcc8, 0xdfe6ea, 0xf0e6d2, 0xe6d7c3, 0xd8e0d5][Math.floor(rng() * 5)] });
  }
}

function buildInstanced(list, geom) {
  if (!list.length) return;
  const m = new THREE.InstancedMesh(geom, new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.03 }), list.length);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), E = new THREE.Euler();
  const C = new THREE.Color();
  list.forEach((b, i) => {
    E.set(0, b.rot || 0, 0); Q.setFromEuler(E);
    P.set(b.x, b.y, b.z); S.set(b.w, b.h, b.d);
    M.compose(P, Q, S);
    m.setMatrixAt(i, M);
    m.setColorAt(i, C.setHex(b.c));
  });
  m.castShadow = true; m.receiveShadow = true;
  scene.add(m);
}

/* ---------------- 各类建造器 ---------------- */
function buildRoad(x1, z1, x2, z2, w = 2.2, color = 0x3d434a) {
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
  const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.18, w), std(color, { roughness: 0.95 }));
  m.position.set((x1 + x2) / 2, 0.62, (z1 + z2) / 2);
  m.rotation.y = -Math.atan2(dz, dx);
  m.receiveShadow = true;
  scene.add(m);
}
function buildRiver(x1, z1, x2, z2, w = 3) {
  const dx = x2 - x1, dz = z2 - z1, len = Math.hypot(dx, dz);
  const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.12, w),
    new THREE.MeshPhongMaterial({ color: 0x2e86b8, shininess: 90, transparent: true, opacity: 0.9 }));
  m.position.set((x1 + x2) / 2, 0.4, (z1 + z2) / 2);
  m.rotation.y = -Math.atan2(dz, dx);
  scene.add(m);
}

function buildPort(cx, cz) {
  const g = new THREE.Group();
  const quay = new THREE.Mesh(new THREE.BoxGeometry(46, 2.2, 16), std(0x9aa0a6, { roughness: 0.9 }));
  quay.position.set(cx, 1, cz); quay.castShadow = quay.receiveShadow = true;
  g.add(quay);
  [[cx - 24, cz + 8, 0.5], [cx + 20, cz + 12, -0.4]].forEach(function (bw2) {
    const bx = bw2[0], bz = bw2[1], rot = bw2[2];
    const bw = new THREE.Mesh(new THREE.BoxGeometry(4, 2.4, 30), std(0x6d6f72));
    bw.position.set(bx, 0.4, bz); bw.rotation.y = rot; bw.castShadow = true;
    g.add(bw);
    for (let i = 0; i < 10; i++) {
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1 + rng()), std(0x7c7f83));
      rock.position.set(bx + (rng() - 0.5) * 5, 0.2, bz - 14 + i * 3 + rng());
      g.add(rock);
    }
  });
  const contGeom = new THREE.BoxGeometry(1, 1, 1);
  const conts = [];
  const contColors = [0xd64541, 0x2e86c1, 0x28b463, 0xf39c12, 0x7d3c98, 0x17a589, 0xca6f1e];
  for (let i = 0; i < 90; i++) {
    const col = Math.floor(rng() * 18), row = Math.floor(rng() * 7);
    const stack = Math.floor(rng() * 3);
    conts.push({
      x: cx - 19 + col * 2.1, y: 2.1 + 0.65 + stack * 1.3, z: cz - 5.5 + row * 1.5,
      w: 1.9, h: 1.25, d: 1.3, rot: 0, c: contColors[Math.floor(rng() * contColors.length)],
    });
  }
  const cm = new THREE.InstancedMesh(contGeom, new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.2 }), conts.length);
  {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), C = new THREE.Color();
    conts.forEach((b, i) => { P.set(b.x, b.y, b.z); S.set(b.w, b.h, b.d); M.compose(P, Q, S); cm.setMatrixAt(i, M); cm.setColorAt(i, C.setHex(b.c)); });
    cm.castShadow = true; g.add(cm);
  }
  for (let i = 0; i < 5; i++) {
    const crane = new THREE.Group();
    const mc = std(i % 2 ? 0xd23c2e : 0x1f6fb2, { roughness: 0.5, metalness: 0.35 });
    const legG = new THREE.BoxGeometry(0.9, 12, 0.9);
    [[-3, -2.5], [3, -2.5], [-3, 2.5], [3, 2.5]].forEach(function (lr) {
      const leg = new THREE.Mesh(legG, mc); leg.position.set(lr[0], 6, lr[1]); leg.castShadow = true; crane.add(leg);
    });
    const beam = new THREE.Mesh(new THREE.BoxGeometry(8, 1.2, 6.4), mc); beam.position.y = 12.6; beam.castShadow = true; crane.add(beam);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.9, 14), mc); boom.position.set(0, 13.4, 8.5); boom.castShadow = true; crane.add(boom);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.6, 1.8), std(0xf0f2f4)); cab.position.set(0, 11.2, 4.2); crane.add(cab);
    const cable = new THREE.Mesh(new THREE.BoxGeometry(0.12, 6, 0.12), std(0x222222)); cable.position.set(0, 10, 10); crane.add(cable);
    crane.position.set(cx - 16 + i * 8.5, 2.1, cz + 5.5);
    g.add(crane);
  }
  function ship(x, z, rot, hullColor) {
    const s = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(16, 2.6, 4.6), std(hullColor, { roughness: 0.55, metalness: 0.3 }));
    hull.position.y = 0.6; hull.castShadow = true; s.add(hull);
    const bow = new THREE.Mesh(new THREE.ConeGeometry(2.3, 5, 4), std(hullColor, { roughness: 0.55, metalness: 0.3 }));
    bow.rotation.z = -Math.PI / 2; bow.rotation.y = Math.PI / 4; bow.position.set(10.2, 0.6, 0); bow.scale.y = 0.8; s.add(bow);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(3, 3.2, 3.6), std(0xf4f6f7)); cab.position.set(-5.5, 3.4, 0); cab.castShadow = true; s.add(cab);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 1.6, 10), std(0xd23c2e)); funnel.position.set(-5.5, 5.6, 0); s.add(funnel);
    s.position.set(x, 0, z); s.rotation.y = rot;
    s.userData.bobPhase = rng() * 6;
    scene.add(s); ships.push(s);
    return s;
  }
  ship(cx - 8, cz + 16, 0.1, 0xa93226);
  ship(cx + 14, cz + 20, -0.15, 0x1b4f72);
  const moving = ship(-40, 72, Math.PI * 0.5, 0x7b241c);
  moving.userData.lane = true;
  scene.add(g);
}

function buildIndustry(cx, cz) {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const hh = 5 + rng() * 2;
    const hall = new THREE.Mesh(new THREE.BoxGeometry(16 + rng() * 8, hh, 8), std([0x8a939b, 0x7d8b94, 0x939ca3][i % 3], { metalness: 0.25, roughness: 0.6 }));
    const hx = cx - 12 + i * 10, hz = cz - 6 + (i % 2) * 9;
    hall.position.set(hx, heightAt(hx, hz) + hh / 2, hz);
    hall.castShadow = hall.receiveShadow = true;
    g.add(hall);
  }
  const smokeTex = softCircleTexture('rgba(220,224,228,0.55)', 'rgba(220,224,228,0)');
  [[cx - 8, cz + 2], [cx + 6, cz - 2]].forEach(function (sc, k) {
    const sx = sc[0], sz = sc[1];
    const ch = new THREE.Group();
    const seg = 7;
    for (let i = 0; i < seg; i++) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(1.5 - i * 0.09, 1.6 - i * 0.09, 2.6, 14), std(i % 2 ? 0xd8d8d8 : 0xc0392b));
      c.position.y = 1.3 + i * 2.6; c.castShadow = true; ch.add(c);
    }
    ch.position.set(sx, heightAt(sx, sz), sz);
    g.add(ch);
    const n = 26, pts = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { pts[i * 3] = (rng() - 0.5) * 2; pts[i * 3 + 1] = rng() * 22; pts[i * 3 + 2] = (rng() - 0.5) * 2; }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pts, 3));
    const pm = new THREE.PointsMaterial({ size: 4.5, map: smokeTex, transparent: true, opacity: 0.5, depthWrite: false });
    const smoke = new THREE.Points(pg, pm);
    smoke.position.set(sx, heightAt(sx, sz) + 18, sz);
    scene.add(smoke);
    animated.push(function (dt) {
      const a = pg.attributes.position;
      for (let i = 0; i < n; i++) {
        let y = a.getY(i) + dt * (3.2 + k);
        if (y > 24) y = 0;
        a.setY(i, y);
        a.setX(i, a.getX(i) + dt * 0.7);
        if (a.getX(i) > 7) a.setX(i, (rng() - 0.5) * 2);
      }
      a.needsUpdate = true;
    });
  });
  for (let i = 0; i < 5; i++) {
    const pile = new THREE.Mesh(new THREE.ConeGeometry(3 + rng() * 2, 2.4 + rng(), 12), std([0x3b3b3b, 0x6e2c00, 0x515a5a][i % 3]));
    const x = cx - 14 + i * 7, z = cz + 10;
    pile.position.set(x, heightAt(x, z) + 1.2, z);
    pile.castShadow = true;
    g.add(pile);
  }
  scene.add(g);
}

function buildSaltField(cx, cz) {
  const colors = [0xf6b8c1, 0xf9d9a0, 0xaed9e0, 0xc5e1a5, 0xe6c6e8, 0xf4c7ab, 0xbfe3dd];
  const pans = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) {
    const x = cx - 14 + c * 4.1, z = cz - 8 + r * 4.1;
    pans.push({ x, y: heightAt(x, z) + 0.32, z, w: 3.7, h: 0.35, d: 3.7, rot: 0, c: colors[Math.floor(rng() * colors.length)] });
  }
  buildInstanced(pans, new THREE.BoxGeometry(1, 1, 1));
}

function buildIsland(cx, cz, rx, rz, kind) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.25, 3, 28), std(0xe0cd9e, { roughness: 1 }));
  base.scale.set(rx, 1, rz);
  base.position.set(cx, -0.6, cz);
  g.add(base);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.9, 28), std(kind === 'sand' ? 0xead9a8 : 0x5f9153, { roughness: 1 }));
  top.scale.set(rx * 0.94, 1, rz * 0.94);
  top.position.set(cx, 1.05, cz);
  top.receiveShadow = true;
  g.add(top);
  const y = 1.5;
  if (kind === 'puti') {
    const pg = new THREE.Group();
    let w = 3.2;
    for (let i = 0; i < 5; i++) {
      const lvl = new THREE.Mesh(new THREE.BoxGeometry(w, 1.1, w), std(0xa8703a));
      lvl.position.y = i * 1.5 + 0.55; lvl.castShadow = true; pg.add(lvl);
      const eave = new THREE.Mesh(new THREE.ConeGeometry(w * 0.85, 0.8, 4), std(0x8c2f23));
      eave.rotation.y = Math.PI / 4; eave.position.y = i * 1.5 + 1.45; pg.add(eave);
      w *= 0.8;
    }
    const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.2, 6), std(0xd4af37, { metalness: 0.7, roughness: 0.3 }));
    spire.position.y = 8.6; pg.add(spire);
    pg.position.set(cx, y, cz);
    g.add(pg);
    for (let i = 0; i < 14; i++) {
      const a = rng() * Math.PI * 2, r = Math.sqrt(rng());
      const x = cx + Math.cos(a) * r * rx * 0.7, z = cz + Math.sin(a) * r * rz * 0.7;
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.6, 6), std(0x6b4a2b));
      tr.position.set(x, y + 0.8, z); g.add(tr);
      const cr = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3 + rng() * 0.8, 0), std(0x3e7d3a));
      cr.position.set(x, y + 2.2, z); cr.castShadow = true; g.add(cr);
    }
  } else if (kind === 'yue') {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI * 0.25 + (i / 9) * Math.PI * 1.1;
      const x = cx + Math.cos(a) * rx * 0.55, z = cz + Math.sin(a) * rz * 0.55;
      const hut = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2, 1.6, 2.4), std([0xf39c12, 0xe74c3c, 0x3498db, 0xf1c40f][i % 4]));
      body.position.y = 1.2; body.castShadow = true; hut.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.2, 4), std(0x7e5109));
      roof.rotation.y = Math.PI / 4; roof.position.y = 2.6; hut.add(roof);
      hut.position.set(x, y, z); hut.rotation.y = -a;
      g.add(hut);
    }
  } else if (kind === 'sand') {
    for (let i = 0; i < 8; i++) {
      const x = cx + (rng() - 0.5) * rx * 1.2, z = cz + (rng() - 0.5) * rz;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.8, 5), std(0xeeeeee));
      pole.position.set(x, y + 0.9, z); g.add(pole);
      const um = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.8, 8), std([0xe74c3c, 0xf1c40f, 0x3498db][i % 3]));
      um.position.set(x, y + 1.9, z); g.add(um);
    }
  }
  scene.add(g);
}

function buildBeach(cx, cz) {
  const g = new THREE.Group();
  for (let i = 0; i < 14; i++) {
    const x = cx - 8 + rng() * 16, z = cz - 2 + rng() * 4;
    const y = Math.max(heightAt(x, z), 0.1);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.7, 5), std(0xf5f5f5));
    pole.position.set(x, y + 0.85, z); g.add(pole);
    const um = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.75, 8), std([0xe74c3c, 0xf39c12, 0x2e86c1, 0xf1c40f][i % 4]));
    um.position.set(x, y + 1.8, z); um.castShadow = true; g.add(um);
  }
  const hut = new THREE.Mesh(new THREE.BoxGeometry(4, 2.4, 2.6), std(0xf5b7b1));
  hut.position.set(cx - 6, Math.max(heightAt(cx - 6, cz - 3), 0.1) + 1.2, cz - 3);
  hut.castShadow = true; g.add(hut);
  scene.add(g);
}

function buildGov(cx, cz) {
  const g = new THREE.Group();
  const y = heightAt(cx, cz);
  const main = new THREE.Mesh(new THREE.BoxGeometry(12, 7, 6), std(0xd9d2c5, { roughness: 0.7 }));
  main.position.set(cx, y + 3.5, cz); main.castShadow = main.receiveShadow = true; g.add(main);
  const mid = new THREE.Mesh(new THREE.BoxGeometry(4.5, 10, 5), std(0xcfc7b8, { roughness: 0.7 }));
  mid.position.set(cx, y + 5, cz); mid.castShadow = true; g.add(mid);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.6, 5.7), std(0x8c2f23));
  roof.position.set(cx, y + 10.3, cz); g.add(roof);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 9, 6), std(0xcccccc, { metalness: 0.6, roughness: 0.4 }));
  pole.position.set(cx, y + 4.5, cz + 5.5); g.add(pole);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), new THREE.MeshStandardMaterial({ color: 0xd63031, side: THREE.DoubleSide }));
  flag.position.set(cx + 1.25, y + 8.1, cz + 5.5); g.add(flag);
  animated.push(function (dt, t) {
    flag.rotation.y = Math.sin(t * 2.4) * 0.25;
    flag.position.x = cx + 1.25 + Math.sin(t * 2.4) * 0.15;
  });
  scene.add(g);
}

function buildWindTurbine(x, z, offshore) {
  const g = new THREE.Group();
  const baseY = offshore ? -0.5 : heightAt(x, z);
  if (offshore) {
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.9, 1.4, 10), std(0xb8bec4));
    plat.position.y = 0.1; g.add(plat);
  }
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.5, 15, 10), std(0xf0f3f5, { metalness: 0.3, roughness: 0.4 }));
  tower.position.y = 8.1; tower.castShadow = true; g.add(tower);
  const nac = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1, 1), std(0xe8ecef));
  nac.position.set(0, 15.6, 0); g.add(nac);
  const rotor = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.4, 0.12), std(0xf7f9fa));
    blade.position.y = 3.2;
    const holder = new THREE.Group();
    holder.rotation.z = (i / 3) * Math.PI * 2;
    holder.add(blade);
    rotor.add(holder);
  }
  rotor.position.set(0.95, 15.6, 0);
  g.add(rotor);
  rotors.push(rotor);
  g.position.set(x, baseY, z);
  g.rotation.y = Math.PI / 2 + 0.3;
  scene.add(g);
}

function buildWetland(cx, cz) {
  const reeds = [];
  for (let i = 0; i < 120; i++) {
    const a = rng() * Math.PI * 2, r = Math.sqrt(rng()) * 9;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * 0.6;
    const y = Math.max(heightAt(x, z), 0);
    reeds.push({ x, y: y + 1, z, w: 0.16, h: 2 + rng() * 1.4, d: 0.16, rot: 0, c: [0x7a8c3f, 0x9aa54f, 0xb5a642][Math.floor(rng() * 3)] });
  }
  buildInstanced(reeds, new THREE.ConeGeometry(0.5, 1, 5));
  const pool = new THREE.Mesh(new THREE.CircleGeometry(5, 24), new THREE.MeshPhongMaterial({ color: 0x3d8bb1, shininess: 100, transparent: true, opacity: 0.85 }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(cx, 0.55, cz);
  scene.add(pool);
}

/* ---------------- 树木 ---------------- */
function scatterTrees() {
  const trunks = [], crowns = [];
  function avoid(x, z) {
    if (z > coastZ(x) - 5) return true;
    if (x > -16 && x < 28 && z > -16 && z < 14) return true;
    if (x > -88 && x < -40 && z > -12 && z < 22) return true;
    if (x > 28 && x < 82 && z > 16 && z < 48) return true;
    if (x > 76 && x < 110 && z > -12 && z < 24) return true;
    for (const p of POIS) if (p.cat === 'village' && Math.hypot(p.x - x, p.z - z) < 8) return true;
    return false;
  }
  let placed = 0, guard = 0;
  while (placed < 420 && guard++ < 6000) {
    const x = -125 + rng() * 250, z = -95 + rng() * 175;
    if (avoid(x, z)) continue;
    const y = heightAt(x, z);
    if (y < 0.1) continue;
    const h = 1.4 + rng() * 1.2;
    trunks.push({ x, y: y + h / 2, z, w: 0.3, h, d: 0.3, rot: 0, c: 0x6b4a2b });
    const s = 1.4 + rng() * 1.6;
    crowns.push({ x, y: y + h + s * 0.55, z, w: s, h: s, d: s, rot: rng() * 3, c: [0x3e7d3a, 0x4c8f43, 0x35703a, 0x5b9346][Math.floor(rng() * 4)] });
    placed++;
  }
  buildInstanced(trunks, new THREE.CylinderGeometry(0.5, 0.7, 1, 5));
  buildInstanced(crowns, new THREE.IcosahedronGeometry(0.6, 0));
}

/* ---------------- 云 / 雨 ---------------- */
const cloudGroup = new THREE.Group();
const cloudTex = softCircleTexture('rgba(255,255,255,0.95)', 'rgba(255,255,255,0)');
const clouds = [];
for (let i = 0; i < 22; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0, depthWrite: false }));
  const s = 22 + rng() * 26;
  sp.scale.set(s, s * 0.45, 1);
  sp.position.set(-140 + rng() * 280, 46 + rng() * 26, -100 + rng() * 200);
  sp.userData.speed = 0.8 + rng() * 1.4;
  cloudGroup.add(sp); clouds.push(sp);
}
scene.add(cloudGroup);

const RAIN_N = 1600;
const rainGeo = new THREE.BufferGeometry();
const rainPos = new Float32Array(RAIN_N * 3);
for (let i = 0; i < RAIN_N; i++) {
  rainPos[i * 3] = (rng() - 0.5) * 160;
  rainPos[i * 3 + 1] = rng() * 70;
  rainPos[i * 3 + 2] = (rng() - 0.5) * 160;
}
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainTexC = document.createElement('canvas');
rainTexC.width = 4; rainTexC.height = 32;
{
  const g = rainTexC.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 32);
  grad.addColorStop(0, 'rgba(180,200,220,0)');
  grad.addColorStop(0.5, 'rgba(180,200,220,0.85)');
  grad.addColorStop(1, 'rgba(180,200,220,0)');
  g.fillStyle = grad; g.fillRect(0, 0, 4, 32);
}
const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({
  size: 1.6, map: new THREE.CanvasTexture(rainTexC), transparent: true, opacity: 0, depthWrite: false,
}));
scene.add(rain);

/* ---------------- 天气系统 ---------------- */
const WEATHERS = {
  sunny:    { sky: 0x87b8dd, fog: 0.0,    fogC: 0x87b8dd, sun: 3.0,  hemi: 0.85, cloudN: 4,  cloudOp: 0.75, cloudC: 0xffffff, rain: 0 },
  cloudy:   { sky: 0xa8bccf, fog: 0.0012, fogC: 0xa8bccf, sun: 1.5,  hemi: 0.65, cloudN: 15, cloudOp: 0.9,  cloudC: 0xf2f5f7, rain: 0 },
  overcast: { sky: 0x8d979e, fog: 0.003,  fogC: 0x8d979e, sun: 0.7,  hemi: 0.5,  cloudN: 20, cloudOp: 0.95, cloudC: 0x9aa3ab, rain: 0 },
  rain:     { sky: 0x5f6b76, fog: 0.0045, fogC: 0x5f6b76, sun: 0.45, hemi: 0.45, cloudN: 20, cloudOp: 1,    cloudC: 0x6d7680, rain: 0.65 },
  fog:      { sky: 0xc3cbc9, fog: 0.0052, fogC: 0xc3cbc9, sun: 0.9,  hemi: 0.75, cloudN: 0,  cloudOp: 0,    cloudC: 0xdfe4e2, rain: 0 },
};
const weatherCur = { sky: new THREE.Color(0x87b8dd), fogC: new THREE.Color(0x87b8dd), fog: 0, sun: 3, hemi: 0.85, cloudN: 4, cloudOp: 0.75, cloudC: new THREE.Color(0xffffff), rain: 0 };
let weatherTarget = WEATHERS.sunny;
const _c1 = new THREE.Color();

function setWeather(name) {
  weatherTarget = WEATHERS[name];
  document.querySelectorAll('.wx-btn').forEach(b => b.classList.toggle('active', b.dataset.wx === name));
}
function updateWeather(dt) {
  const k = Math.min(1, dt * 1.6);
  const t = weatherTarget;
  weatherCur.sky.lerp(_c1.setHex(t.sky), k);
  weatherCur.fogC.lerp(_c1.setHex(t.fogC), k);
  weatherCur.cloudC.lerp(_c1.setHex(t.cloudC), k);
  weatherCur.fog += (t.fog - weatherCur.fog) * k;
  weatherCur.sun += (t.sun - weatherCur.sun) * k;
  weatherCur.hemi += (t.hemi - weatherCur.hemi) * k;
  weatherCur.cloudOp += (t.cloudOp - weatherCur.cloudOp) * k;
  weatherCur.cloudN += (t.cloudN - weatherCur.cloudN) * k;
  weatherCur.rain += (t.rain - weatherCur.rain) * k;

  scene.background.copy(weatherCur.sky);
  scene.fog.color.copy(weatherCur.fogC);
  scene.fog.density = weatherCur.fog;
  sun.intensity = weatherCur.sun;
  hemi.intensity = weatherCur.hemi;
  rain.material.opacity = weatherCur.rain;
  rain.visible = weatherCur.rain > 0.02;
  clouds.forEach((c, i) => {
    c.material.opacity = i < weatherCur.cloudN ? weatherCur.cloudOp * 0.9 : Math.max(0, c.material.opacity - dt);
    c.material.color.copy(weatherCur.cloudC);
  });
}

/* ---------------- 组装场景 ---------------- */
buildRoad(-78, 0, 30, 0, 2.6);
buildRoad(8, -42, 8, 22, 2.6);
buildRoad(-12, -8, 26, -8, 2.0);
buildRoad(-46, 26, 30, 21, 2.2, 0x4a4f55);
buildRoad(8, 2, 48, 24, 2.8);
buildRoad(-25, -16, -25, 2, 2.0);
buildRiver(96, -24, 100, 30, 3.2);
buildRiver(-42, -52, -32, 24, 2.2);

addCommunity(-1, 0, 2, 3);
addCommunity(13, -6, 2, 2);
addCommunity(-6, 9, 2, 2);
addCommunity(14, 9, 2, 3);
addCommunity(-4, -9, 2, 2);
addCommunity(22, 2, 2, 2);
addCommunity(24, -13, 2, 2);
buildGov(8, 4);

for (const p of POIS) if (p.cat === 'village') addHouseCluster(p.x, p.z, p.id === 'wangtan' ? 16 : 10, p.id === 'wangtan' ? 6.5 : 5);

buildPort(52, 30);
buildIndustry(-62, 6);
buildSaltField(92, 6);
for (let i = 0; i < 6; i++) buildWindTurbine(-88 + i * 11, coastZ(-88 + i * 11) - 3, false);
for (let i = 0; i < 4; i++) buildWindTurbine(-6 + i * 12, 44 + (i % 2) * 4, true);

buildIsland(-75, 56, 13, 8, 'puti');
buildIsland(-55, 64, 9, 6, 'yue');
buildIsland(-34, 50, 12, 4.5, 'sand');
{
  const z1 = coastZ(-34) - 1;
  const segs = 7;
  for (let i = 0; i < segs; i++) {
    const t01 = (i + 0.5) / segs;
    const zz = z1 + (46 - z1) * t01;
    const yy = 1.6 + Math.sin(t01 * Math.PI) * 2.2;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, (46 - z1) / segs + 0.3), std(0xe8e4da));
    seg.position.set(-34, yy, zz);
    seg.castShadow = true;
    scene.add(seg);
  }
}
buildBeach(-14, 28);
buildBeach(-32, 30);
buildWetland(104, 27);
scatterTrees();

buildInstanced(houseBases, new THREE.BoxGeometry(1, 1, 1));
buildInstanced(houseRoofs, new THREE.ConeGeometry(0.72, 1, 4));
buildInstanced(towers, new THREE.BoxGeometry(1, 1, 1));

const HIT_R = { village: 8, community: 7, port: 24, industry: 20, salt: 18, island: 13, beach: 9, wetland: 10, energy: 16, gov: 9 };
POIS.forEach(p => registerPoi(p, HIT_R[p.cat] || 8));

/* ---------------- 相机飞行 ---------------- */
const tweens = [];
function easeInOutCubic(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
function flyTo(pos, tgt, dur, done) {
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  const p1 = pos.clone(), t1 = tgt.clone();
  tweens.length = 0;
  controls.enabled = false;
  tweens.push({
    t: 0, dur: dur || 1.7,
    update(k) {
      const e = easeInOutCubic(k);
      camera.position.lerpVectors(p0, p1, e);
      controls.target.lerpVectors(t0, t1, e);
    },
    complete() { controls.enabled = true; if (done) done(); },
  });
}
function flyToPoi(poi) {
  const target = new THREE.Vector3(poi.x, poi.y + 3, poi.z);
  const dir = new THREE.Vector3().subVectors(camera.position, target);
  dir.y = 0;
  if (dir.lengthSq() < 0.01) dir.set(1, 0, 1);
  dir.normalize();
  const d = poi.fly || 30;
  const dest = target.clone().addScaledVector(dir, d).add(new THREE.Vector3(0, d * 0.62, 0));
  flyTo(dest, target, 1.8);
  showInfo(poi);
}
function flyOverview() {
  flyTo(OVERVIEW.pos, OVERVIEW.tgt, 1.8);
  hideInfo();
}

/* ---------------- 信息面板 / 列表 ---------------- */
const infoPanel = document.getElementById('info');
function showInfo(poi) {
  document.getElementById('info-name').textContent = poi.name;
  const badge = document.getElementById('info-cat');
  badge.textContent = CAT[poi.cat].name;
  badge.style.background = CAT[poi.cat].color;
  document.getElementById('info-desc').textContent = poi.desc;
  infoPanel.classList.add('show');
}
function hideInfo() { infoPanel.classList.remove('show'); }
document.getElementById('info-close').addEventListener('click', hideInfo);
document.getElementById('btn-overview').addEventListener('click', flyOverview);

{
  const list = document.getElementById('poi-list');
  const groups = {};
  POIS.forEach(p => { (groups[p.cat] = groups[p.cat] || []).push(p); });
  for (const cat of Object.keys(groups)) {
    const h = document.createElement('div');
    h.className = 'poi-cat';
    h.innerHTML = '<span class="dot" style="background:' + CAT[cat].color + '"></span>' + CAT[cat].name;
    list.appendChild(h);
    groups[cat].forEach(p => {
      const el = document.createElement('div');
      el.className = 'poi-item';
      el.textContent = p.name;
      el.addEventListener('click', () => flyToPoi(p));
      list.appendChild(el);
    });
  }
}
document.getElementById('list-toggle').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('collapsed');
});

/* ---------------- 拾取 ---------------- */
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downPos = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  downPos = [e.clientX, e.clientY];
  controls.autoRotate = false;
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!downPos) return;
  const moved = Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]);
  downPos = null;
  if (moved > 6) return;
  pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(clickable, false);
  if (hits.length && hits[0].object.userData.poi) flyToPoi(hits[0].object.userData.poi);
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (downPos) return;
  pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(clickable, false);
  renderer.domElement.style.cursor = hits.length ? 'pointer' : 'grab';
});

document.querySelectorAll('.wx-btn').forEach(b => {
  b.addEventListener('click', () => setWeather(b.dataset.wx));
});

/* ---------------- 主循环 ---------------- */
let last = performance.now();
let elapsed = 0;
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dt = Math.min(Math.max((now - last) / 1000, 0), 0.1);
  last = now;
  elapsed += dt;

  updateSea(elapsed);
  updateWeather(dt);

  for (const r of rotors) r.rotation.x += dt * 1.6;
  for (const s of ships) {
    s.position.y = Math.sin(elapsed * 1.2 + s.userData.bobPhase) * 0.18;
    s.rotation.z = Math.sin(elapsed * 0.9 + s.userData.bobPhase) * 0.015;
    if (s.userData.lane) {
      s.position.x += dt * 3.2;
      if (s.position.x > 90) s.position.x = -110;
    }
  }
  clouds.forEach(c => {
    c.position.x += dt * c.userData.speed;
    if (c.position.x > 150) c.position.x = -150;
  });
  if (rain.visible) {
    rain.position.set(controls.target.x, 0, controls.target.z);
    const a = rainGeo.attributes.position;
    for (let i = 0; i < RAIN_N; i++) {
      let y = a.getY(i) - dt * 55;
      if (y < 0) y = 70;
      a.setY(i, y);
    }
    a.needsUpdate = true;
  }
  animated.forEach(fn => fn(dt, elapsed));
  POIS.forEach(p => {
    if (p.ring) {
      p.ring.material.opacity = 0.35 + Math.sin(elapsed * 2.2) * 0.15;
      const s = 1 + Math.sin(elapsed * 2.2) * 0.06;
      p.ring.scale.set(s, s, 1);
    }
  });

  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    tw.t += dt;
    const k = Math.min(1, tw.t / tw.dur);
    tw.update(k);
    if (k >= 1) { tweens.splice(i, 1); tw.complete(); }
  }

  controls.update();
  renderer.render(scene, camera);

  if (!window.__ready) {
    window.__ready = true;
    const lo = document.getElementById('loading');
    if (lo) lo.remove();
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

Object.assign(window, { renderer, scene, camera, THREE });
