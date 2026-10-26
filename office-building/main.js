import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* =========================================================================
   기본 상수 · 유틸
   ========================================================================= */
const W = 26, D = 16;            // 건물 가로(x) · 세로(z), 단위 m
const FH = 4.2, SLAB = 0.32;     // 층고, 슬래브 두께
const BASE = 0.3;                // 기단 높이
const NF = 7;                    // 층 수
const LIFT = 46;                 // 위층을 들어 올리는 거리
const PI = Math.PI;

const isSmall = Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer: coarse)').matches;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

let seed = 20261026;
function rand() {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rr = (a, b) => a + (b - a) * rand();
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
function angleLerp(a, b, k) {
  let d = ((b - a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
  return a + d * k;
}

/* =========================================================================
   층 정보
   ========================================================================= */
const FLOORS = [
  { label: '1F', name: '로비 · 고객경험팀', en: 'Lobby & Customer Experience', accent: '#d38b4f',
    desc: '방문객을 맞이하고, 고객 문의를 가장 먼저 듣는 층입니다.',
    lines: ['안녕하세요!', '방문증 드릴게요', '문의 접수 완료', '잠시만요~', '몇 층 가세요?'],
    roles: ['리셉셔니스트', 'CX 매니저', '고객상담 리드', '보안 담당', '방문객'] },
  { label: '2F', name: '경영지원팀', en: 'People & Finance', accent: '#5f9475',
    desc: '채용, 급여, 예산까지. 회사가 굴러가게 만드는 사람들이 일합니다.',
    lines: ['결재 올렸어요', '정산 끝!', '면접 3시예요', '엑셀 마법 중', '예산 확인해 주세요'],
    roles: ['HR 매니저', '재무 담당', '채용 담당', '총무', '회계사'] },
  { label: '3F', name: '마케팅팀', en: 'Brand & Marketing', accent: '#d9694a',
    desc: '캠페인을 기획하고, 반응을 숫자로 확인합니다.',
    lines: ['카피 어때요?', 'CTR 올랐다!', '아이디어 있어요', '포스트잇 더 주세요', '런칭 D-3'],
    roles: ['브랜드 마케터', '퍼포먼스 마케터', '콘텐츠 에디터', 'PR 매니저', '그로스 리드'] },
  { label: '4F', name: '디자인팀', en: 'Product Design', accent: '#b8678f',
    desc: '화면 하나, 픽셀 하나까지 함께 고민하는 곳입니다.',
    lines: ['1px만 옮길게요', '컬러 바꿔볼까요', '시안 공유했어요', '이 폰트 좋다', '프로토타입 완성'],
    roles: ['프로덕트 디자이너', 'UX 리서처', '브랜드 디자이너', '모션 디자이너', '디자인 리드'] },
  { label: '5F', name: '개발팀', en: 'Engineering', accent: '#4d84c4',
    desc: '서비스를 만들고, 배포하고, 안 터지게 지켜봅니다.',
    lines: ['빌드 성공!', 'PR 올렸어요', '버그 잡았다', '배포 갑니다', '테스트 통과'],
    roles: ['프론트엔드 개발자', '백엔드 개발자', 'iOS 개발자', 'SRE', '테크 리드'] },
  { label: '6F', name: '데이터 · AI팀', en: 'Data & AI', accent: '#2e9e94',
    desc: '데이터를 모아 모델을 학습시키고, 지표를 읽어 냅니다.',
    lines: ['학습 90%', '대시보드 갱신', '쿼리 도는 중', '정확도 올랐어요', 'GPU 비었어요'],
    roles: ['데이터 엔지니어', 'ML 엔지니어', '데이터 분석가', '인프라 엔지니어', '리서처'] },
  { label: '7F', name: '임원실 · 라운지', en: 'Executive & Lounge', accent: '#c49a4a',
    desc: '경영진 회의가 열리고, 쉬는 시간엔 탁구 소리가 들립니다.',
    lines: ['좋습니다', '다음 분기 계획', '한 게임 더!', '라떼 나왔습니다', '숫자 좋네요'],
    roles: ['CEO', 'CFO', 'COO', '전략 담당', '바리스타'] },
];

const ACT = {
  type: '업무 중', laptop: '업무 중', sleep: '쉬는 중', listen: '회의 중', talkSeat: '대화 중',
  talk: '대화 중', present: '발표 중', walk: '이동 중', phone: '통화 중', drink: '커피 타임',
  idle: '근무 중', pingpong: '탁구 중', inspect: '점검 중', barista: '커피 내리는 중',
};

const SURN = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '류', '홍'];
const GIVEN = ['민준', '서연', '지호', '하은', '도윤', '수아', '시우', '지유', '예준', '하린', '주원', '유나', '건우', '채원', '현우',
  '지안', '우진', '다은', '선우', '소율', '은호', '나연', '태오', '윤서', '하람', '이준', '서아', '지환', '가온', '로아'];

/* =========================================================================
   렌더러 · 씬
   ========================================================================= */
const canvas = document.getElementById('scene');
const loadingEl = document.getElementById('loading');

function fail(msg) {
  loadingEl.innerHTML = `<strong>LUMEN TOWER</strong><span class="error">${msg}</span>`;
}

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (e) {
  fail('이 브라우저에서 WebGL을 켤 수 없어요. 하드웨어 가속을 켜거나 다른 브라우저로 열어 주세요.');
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, isSmall ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.62;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc4d2dd, 160, 620);

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.3, 3000);

// 하늘 + 환경광(IBL)
const sky = new Sky();
sky.scale.setScalar(4500);
const su = sky.material.uniforms;
su.turbidity.value = 4.2;
su.rayleigh.value = 1.15;
su.mieCoefficient.value = 0.004;
su.mieDirectionalG.value = 0.82;
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 40), THREE.MathUtils.degToRad(138));
su.sunPosition.value.copy(sunDir);
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.add(sky);
  const groundDisc = new THREE.Mesh(new THREE.CircleGeometry(90, 32), new THREE.MeshBasicMaterial({ color: 0x5f625d }));
  groundDisc.rotation.x = -PI / 2; groundDisc.position.y = -6;
  envScene.add(groundDisc);
  scene.environment = pmrem.fromScene(envScene, 0.02).texture;
  scene.add(sky);
}

const sun = new THREE.DirectionalLight(0xfff0dc, 3.1);
sun.castShadow = true;
sun.shadow.mapSize.set(isSmall ? 2048 : 4096, isSmall ? 2048 : 4096);
sun.shadow.bias = -0.0003;
sun.shadow.normalBias = 0.035;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xd6e6ff, 0x8a7d6a, 0.55));

function setShadowFocus(center, half) {
  sun.target.position.copy(center);
  sun.position.copy(center).addScaledVector(sunDir, 120);
  const c = sun.shadow.camera;
  c.left = -half; c.right = half; c.top = half; c.bottom = -half;
  c.near = 20; c.far = 260;
  c.updateProjectionMatrix();
}

/* =========================================================================
   텍스처 (캔버스로 절차적으로 생성)
   ========================================================================= */
// 간판·말풍선 글꼴이 캔버스에 쓰이기 전에 로드되도록 잠깐 기다림
try {
  await Promise.race([
    Promise.all([document.fonts.load('600 40px "IBM Plex Mono"'), document.fonts.load('600 34px "IBM Plex Sans KR"', '가나다')]),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
} catch (e) { /* 글꼴 없이도 동작 */ }
function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}
function toTex(c, repeat, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function speckle(g, w, h, n, a, size = 2) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rand() < 0.5 ? `rgba(0,0,0,${a * rand()})` : `rgba(255,255,255,${a * rand()})`;
    const s = rand() * size + 0.5;
    g.fillRect(rand() * w, rand() * h, s, s);
  }
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

function woodCanvas(h = 32, s = 34, l = 52) {
  const [c, g] = makeCanvas(1024, 1024);
  const rows = 8, rh = 1024 / rows;
  for (let r = 0; r < rows; r++) {
    let x = -rand() * 500;
    while (x < 1024) {
      const len = 280 + rand() * 420;
      g.fillStyle = `hsl(${h + rr(-3, 3)},${s + rr(-4, 4)}%,${l + rr(-7, 6)}%)`;
      g.fillRect(x, r * rh, len, rh);
      for (let k = 0; k < 16; k++) {
        g.strokeStyle = `rgba(70,40,15,${rr(0.03, 0.1)})`;
        g.lineWidth = rr(0.5, 2.2);
        const y = r * rh + 4 + rand() * (rh - 8), f = rr(0.004, 0.012), amp = rr(1, 3.5);
        g.beginPath(); g.moveTo(x, y);
        for (let xx = x; xx < x + len; xx += 24) g.lineTo(xx, y + Math.sin(xx * f + k) * amp);
        g.stroke();
      }
      g.fillStyle = 'rgba(35,20,8,0.45)'; g.fillRect(x, r * rh, 2, rh);
      x += len;
    }
    g.fillStyle = 'rgba(35,20,8,0.4)'; g.fillRect(0, r * rh, 1024, 2);
  }
  return c;
}
function carpetCanvas(hex) {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = hex; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
    g.fillStyle = (i + j) % 2 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    g.fillRect(i * 128, j * 128, 128, 128);
    const vertical = (i + j) % 2;
    g.strokeStyle = 'rgba(0,0,0,0.06)';
    for (let k = 0; k < 128; k += 4) {
      g.beginPath();
      if (vertical) { g.moveTo(i * 128 + k, j * 128); g.lineTo(i * 128 + k, j * 128 + 128); }
      else { g.moveTo(i * 128, j * 128 + k); g.lineTo(i * 128 + 128, j * 128 + k); }
      g.stroke();
    }
  }
  speckle(g, 512, 512, 9000, 0.12, 1.5);
  g.strokeStyle = 'rgba(0,0,0,0.12)';
  for (let k = 0; k <= 512; k += 128) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 512); g.moveTo(0, k); g.lineTo(512, k); g.stroke(); }
  return c;
}
function stoneCanvas() {
  const [c, g] = makeCanvas(1024, 1024);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    const l = rr(84, 89);
    g.fillStyle = `hsl(36,10%,${l}%)`; g.fillRect(i * 512, j * 512, 512, 512);
    for (let v = 0; v < 6; v++) {
      g.strokeStyle = `rgba(120,112,100,${rr(0.08, 0.2)})`;
      g.lineWidth = rr(0.6, 2.2);
      g.beginPath();
      let x = i * 512 + rand() * 512, y = j * 512;
      g.moveTo(x, y);
      for (let s = 0; s < 12; s++) { x += rr(-40, 40); y += 512 / 12; g.lineTo(x, y); }
      g.stroke();
    }
  }
  speckle(g, 1024, 1024, 6000, 0.08);
  g.fillStyle = 'rgba(80,72,64,0.5)';
  g.fillRect(0, 511, 1024, 2); g.fillRect(511, 0, 2, 1024); g.fillRect(0, 0, 1024, 1); g.fillRect(0, 0, 1, 1024);
  return c;
}
function concreteCanvas(l = 74, n = 14000) {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = `hsl(30,4%,${l}%)`; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40; i++) {
    const x = rand() * 512, y = rand() * 512, r = rr(30, 140);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const a = rr(0.02, 0.06);
    gr.addColorStop(0, rand() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  }
  speckle(g, 512, 512, n, 0.1);
  return c;
}
function paverCanvas() {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = '#8d8a84'; g.fillRect(0, 0, 512, 512);
  const rows = 8, rh = 64;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 64;
    for (let x = -off; x < 512; x += 128) {
      g.fillStyle = `hsl(35,${rr(4, 8)}%,${rr(60, 70)}%)`;
      g.fillRect(x + 2, r * rh + 2, 124, rh - 4);
    }
  }
  speckle(g, 512, 512, 12000, 0.12);
  return c;
}
function grassCanvas() {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = '#5b7438'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 26000; i++) {
    g.fillStyle = `hsl(${rr(78, 98)},${rr(30, 45)}%,${rr(22, 42)}%)`;
    g.fillRect(rand() * 512, rand() * 512, 1.5, rr(1, 4));
  }
  return c;
}
function asphaltCanvas() {
  const [c, g] = makeCanvas(512, 512);
  g.fillStyle = '#3b3d40'; g.fillRect(0, 0, 512, 512);
  speckle(g, 512, 512, 20000, 0.18, 1.5);
  g.fillStyle = 'rgba(235,235,225,0.85)';
  for (let x = 0; x < 512; x += 128) g.fillRect(x + 20, 254, 70, 5); // 중앙 차선
  return c;
}
function facadeCanvas(hue) {
  const [c, g] = makeCanvas(256, 512);
  g.fillStyle = `hsl(${hue},8%,${rr(55, 72)}%)`; g.fillRect(0, 0, 256, 512);
  const cols = 8, rows = 24, cw = 256 / cols, rh = 512 / rows;
  for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) {
    const lit = rand() < 0.08;
    g.fillStyle = lit ? `hsl(45,40%,${rr(70, 80)}%)` : `hsl(${205 + rr(-8, 8)},${rr(10, 25)}%,${rr(22, 42)}%)`;
    g.fillRect(k * cw + 3, r * rh + 4, cw - 6, rh - 7);
  }
  return c;
}

// 모니터 화면들
function screenCanvas(kind) {
  const [c, g] = makeCanvas(256, 160);
  const line = (x, y, w, col, h = 4) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  if (kind === 'code') {
    g.fillStyle = '#1c1f26'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#15171c'; g.fillRect(0, 0, 40, 160);
    const cols = ['#c678dd', '#61afef', '#98c379', '#e5c07b', '#abb2bf', '#e06c75', '#56b6c2'];
    let ind = 0;
    for (let i = 0; i < 14; i++) {
      const y = 8 + i * 10.8;
      line(10, y, 18, '#4b5263', 3);
      ind = clamp(ind + (rand() < 0.3 ? 1 : rand() < 0.3 ? -1 : 0), 0, 4);
      let x = 46 + ind * 12;
      const n = 1 + Math.floor(rand() * 4);
      for (let k = 0; k < n; k++) { const w = rr(10, 46); line(x, y, w, pick(cols)); x += w + 5; }
    }
  } else if (kind === 'design') {
    g.fillStyle = '#2c2e33'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#1f2125'; g.fillRect(0, 0, 256, 12); g.fillRect(0, 12, 42, 148); g.fillRect(214, 12, 42, 148);
    for (let i = 0; i < 9; i++) line(6, 20 + i * 12, rr(16, 30), '#5b5f68', 3);
    const bx = 62, by = 24, bw = 130, bh = 120;
    g.fillStyle = '#fafafa'; g.fillRect(bx, by, bw, bh);
    const pal = ['#ff7a59', '#5b8def', '#ffc857', '#7bd389', '#c779d0', '#2f3542'];
    g.fillStyle = pick(pal); g.fillRect(bx + 8, by + 8, bw - 16, 46);
    g.fillStyle = pick(pal); g.beginPath(); g.arc(bx + 30, by + 80, 16, 0, PI * 2); g.fill();
    line(bx + 54, by + 70, 60, '#2f3542', 6); line(bx + 54, by + 82, 44, '#a4a9b3', 4);
    g.fillStyle = pick(pal); roundRect(g, bx + 10, by + 100, 50, 12, 6); g.fill();
    g.strokeStyle = '#5b8def'; g.lineWidth = 2; g.strokeRect(bx + 8, by + 8, bw - 16, 46);
    for (let i = 0; i < 6; i++) { g.fillStyle = pal[i]; g.fillRect(220 + (i % 2) * 16, 24 + Math.floor(i / 2) * 16, 12, 12); }
  } else if (kind === 'chart') {
    g.fillStyle = '#f6f6f3'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#e8e6e0'; g.fillRect(0, 0, 256, 16);
    line(8, 6, 50, '#585a5e', 4);
    for (let i = 0; i < 8; i++) { const h = rr(20, 80); g.fillStyle = i === 5 ? '#d9694a' : '#e7a487'; g.fillRect(14 + i * 15, 140 - h, 10, h); }
    g.strokeStyle = '#3b6fb6'; g.lineWidth = 2.5; g.beginPath();
    for (let i = 0; i < 9; i++) { const x = 140 + i * 13, y = 120 - i * 7 - rr(0, 18); i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    g.fillStyle = '#585a5e'; g.fillRect(14, 142, 228, 1);
  } else if (kind === 'sheet') {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#1f7a4d'; g.fillRect(0, 0, 256, 14);
    g.fillStyle = '#e9efe9'; g.fillRect(0, 14, 256, 10); g.fillRect(0, 14, 18, 146);
    g.strokeStyle = '#d3d8d3'; g.lineWidth = 1;
    for (let y = 24; y < 160; y += 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
    for (let x = 18; x < 256; x += 40) { g.beginPath(); g.moveTo(x, 14); g.lineTo(x, 160); g.stroke(); }
    for (let y = 26; y < 158; y += 10) for (let x = 22; x < 250; x += 40) if (rand() < 0.75) line(x, y + 2, rr(12, 32), '#5d6670', 4);
    g.fillStyle = 'rgba(31,122,77,0.18)'; g.fillRect(58, 54, 80, 30);
  } else if (kind === 'mail') {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#f1f3f6'; g.fillRect(0, 0, 54, 160);
    g.fillStyle = '#d38b4f'; roundRect(g, 6, 8, 42, 12, 6); g.fill();
    for (let i = 0; i < 6; i++) line(8, 30 + i * 12, rr(20, 36), '#9aa3ad', 3);
    for (let i = 0; i < 10; i++) {
      const y = 8 + i * 15;
      g.fillStyle = i === 2 ? '#e8f0fb' : '#ffffff'; g.fillRect(56, y - 3, 200, 15);
      line(62, y, rr(30, 50), i < 4 ? '#2b2f36' : '#6b737d', 4);
      line(122, y, rr(60, 110), '#a6adb6', 3);
    }
  } else if (kind === 'dash') {
    g.fillStyle = '#0f1923'; g.fillRect(0, 0, 256, 160);
    const card = (x, y, w, h) => { g.fillStyle = '#16232f'; g.fillRect(x, y, w, h); };
    card(6, 6, 78, 40); card(89, 6, 78, 40); card(172, 6, 78, 40);
    line(12, 14, 30, '#5a7083', 3); line(12, 26, 46, '#e9f2f7', 10);
    line(95, 14, 30, '#5a7083', 3); line(95, 26, 38, '#2fd3c1', 10);
    line(178, 14, 30, '#5a7083', 3); line(178, 26, 50, '#ffb454', 10);
    card(6, 52, 160, 102); card(172, 52, 78, 102);
    for (const [col, off] of [['#2fd3c1', 0], ['#ffb454', 20]]) {
      g.strokeStyle = col; g.lineWidth = 2; g.beginPath();
      for (let i = 0; i < 16; i++) { const x = 12 + i * 9.6, y = 120 - off - Math.sin(i * 0.6 + off) * 14 - rr(0, 12) - i * 1.4; i ? g.lineTo(x, y) : g.moveTo(x, y); }
      g.stroke();
    }
    for (let i = 0; i < 6; i++) { const w = rr(20, 60); line(180, 62 + i * 14, w, i % 2 ? '#2fd3c1' : '#3b8bd9', 7); }
  } else if (kind === 'kanban') {
    g.fillStyle = '#eef0f3'; g.fillRect(0, 0, 256, 160);
    const cols = ['#4d84c4', '#e5a33a', '#47a36c'];
    for (let k = 0; k < 3; k++) {
      const x = 8 + k * 83;
      line(x, 8, 40, cols[k], 5);
      for (let i = 0; i < 2 + Math.floor(rand() * 4); i++) {
        g.fillStyle = '#ffffff'; g.fillRect(x, 20 + i * 27, 74, 22);
        g.fillStyle = cols[k]; g.fillRect(x, 20 + i * 27, 3, 22);
        line(x + 8, 26 + i * 27, rr(30, 58), '#6a717b', 3); line(x + 8, 33 + i * 27, rr(20, 40), '#b1b7bf', 3);
      }
    }
  } else if (kind === 'slides') {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#c49a4a'; g.fillRect(0, 0, 8, 160);
    line(24, 22, 120, '#20252b', 10); line(24, 40, 80, '#8e959e', 5);
    for (let i = 0; i < 5; i++) { const h = 16 + i * 14; g.fillStyle = i === 4 ? '#c49a4a' : '#cdd3da'; g.fillRect(30 + i * 34, 140 - h, 22, h); }
  } else {
    // brand
    const gr = g.createLinearGradient(0, 0, 256, 160);
    gr.addColorStop(0, '#20303f'); gr.addColorStop(1, '#5a4630');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 160);
    g.fillStyle = '#ecd092'; g.font = '600 30px "IBM Plex Mono", monospace'; g.textAlign = 'center';
    g.fillText('LUMEN', 128, 84);
    g.font = '500 11px "IBM Plex Mono", monospace'; g.fillStyle = '#d8d2c4';
    g.fillText('WELCOME  ·  환영합니다', 128, 108);
  }
  return c;
}

function whiteboardCanvas(notes = true) {
  const [c, g] = makeCanvas(512, 256);
  g.fillStyle = '#f7f8f6'; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#3a5a8c'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(30, 40); g.bezierCurveTo(100, 20, 140, 70, 200, 40); g.stroke();
  g.strokeStyle = '#2d2f33'; g.lineWidth = 2;
  for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(30, 80 + i * 22); g.lineTo(30 + rr(80, 160), 80 + i * 22 + rr(-2, 2)); g.stroke(); }
  g.strokeStyle = '#c0392b'; g.beginPath(); g.arc(380, 70, 34, 0, PI * 2); g.stroke();
  if (notes) {
    const cols = ['#ffe27a', '#ffb3c1', '#a8e0ff', '#b6f0b0', '#ffd099'];
    for (let i = 0; i < 14; i++) {
      const x = 230 + (i % 5) * 54 + rr(-4, 4), y = 120 + Math.floor(i / 5) * 44 + rr(-3, 3);
      g.fillStyle = pick(cols); g.fillRect(x, y, 42, 36);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 6, y + 10, rr(16, 28), 2); g.fillRect(x + 6, y + 18, rr(12, 24), 2);
    }
  }
  return c;
}
function moodboardCanvas() {
  const [c, g] = makeCanvas(1024, 384);
  g.fillStyle = '#c9a77c'; g.fillRect(0, 0, 1024, 384);
  speckle(g, 1024, 384, 16000, 0.18);
  for (let i = 0; i < 16; i++) {
    const w = rr(90, 160), h = rr(80, 140), x = rr(10, 1024 - w - 10), y = rr(10, 384 - h - 10);
    const gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, `hsl(${rr(0, 360)},${rr(30, 70)}%,${rr(45, 75)}%)`);
    gr.addColorStop(1, `hsl(${rr(0, 360)},${rr(30, 70)}%,${rr(35, 70)}%)`);
    g.fillStyle = '#fff'; g.fillRect(x - 4, y - 4, w + 8, h + 8);
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.fillStyle = '#c0392b'; g.beginPath(); g.arc(x + w / 2, y + 2, 4, 0, PI * 2); g.fill();
  }
  return c;
}
function posterCanvas(i) {
  const [c, g] = makeCanvas(256, 360);
  const pals = [['#d9694a', '#f4e3cf', '#24313d'], ['#24313d', '#e7c35a', '#f4f0e6'], ['#5f9475', '#f1ede4', '#1f2a24']];
  const [a, b, t] = pals[i % 3];
  g.fillStyle = b; g.fillRect(0, 0, 256, 360);
  g.fillStyle = a;
  if (i % 3 === 0) { g.beginPath(); g.arc(128, 150, 90, 0, PI * 2); g.fill(); }
  else if (i % 3 === 1) { g.fillRect(30, 40, 196, 200); g.fillStyle = b; g.fillRect(70, 80, 116, 120); }
  else { g.beginPath(); g.moveTo(128, 40); g.lineTo(230, 240); g.lineTo(26, 240); g.closePath(); g.fill(); }
  g.fillStyle = t; g.font = '700 30px "IBM Plex Sans KR", sans-serif'; g.fillText(['봄 캠페인', 'NEW', '함께 성장'][i % 3], 28, 300);
  g.font = '500 13px "IBM Plex Mono", monospace'; g.fillText('LUMEN 2026', 28, 330);
  return c;
}
function signCanvas(text, sub, opts = {}) {
  const [c, g] = makeCanvas(1024, 256);
  if (opts.bg) { g.fillStyle = opts.bg; g.fillRect(0, 0, 1024, 256); }
  g.fillStyle = opts.color ?? '#f3efe6';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `600 ${opts.size ?? 150}px "IBM Plex Mono", monospace`;
  if ('letterSpacing' in g) g.letterSpacing = `${opts.spacing ?? 24}px`;
  g.fillText(text, 512, sub ? 104 : 128);
  if (sub) {
    if ('letterSpacing' in g) g.letterSpacing = '6px';
    g.font = '500 44px "IBM Plex Sans KR", sans-serif';
    g.fillStyle = opts.subColor ?? opts.color ?? '#f3efe6';
    g.fillText(sub, 512, 210);
  }
  return c;
}
function solarCanvas() {
  const [c, g] = makeCanvas(128, 128);
  g.fillStyle = '#1b2a44'; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(170,190,220,0.55)'; g.lineWidth = 1;
  for (let x = 0; x <= 128; x += 21) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); }
  for (let y = 0; y <= 128; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
  return c;
}
function rackCanvas() {
  const [c, g] = makeCanvas(128, 256);
  g.fillStyle = '#16181b'; g.fillRect(0, 0, 128, 256);
  for (let y = 6; y < 250; y += 14) {
    g.fillStyle = '#23272c'; g.fillRect(6, y, 116, 11);
    g.fillStyle = '#0c0d0f';
    for (let x = 30; x < 118; x += 5) g.fillRect(x, y + 3, 2, 5);
  }
  return c;
}

/* =========================================================================
   재질
   ========================================================================= */
const std = (o) => new THREE.MeshStandardMaterial(o);
const T = {
  concrete: toTex(concreteCanvas(), [4, 4]),
  wood: woodCanvas(),
  stone: stoneCanvas(),
  pavers: toTex(paverCanvas(), [36, 24]),
  grass: toTex(grassCanvas(), [220, 220]),
  asphalt: toTex(asphaltCanvas(), [120, 1]),
};

const M = {
  slabSide: std({ color: 0x262b31, roughness: 0.4, metalness: 0.5 }),
  ceiling: std({ color: 0xeae8e3, roughness: 0.95 }),
  spandrel: std({ color: 0x2a3036, roughness: 0.3, metalness: 0.65 }),
  alu: std({ color: 0xaeb4b9, roughness: 0.3, metalness: 0.9 }),
  aluDark: std({ color: 0x3a3f45, roughness: 0.35, metalness: 0.8 }),
  glass: new THREE.MeshPhysicalMaterial({
    color: 0x86a7bb, roughness: 0.03, metalness: 0.15, transparent: true, opacity: 0.42,
    envMapIntensity: 1.8, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.05,
  }),
  partition: new THREE.MeshPhysicalMaterial({
    color: 0xdfe9ee, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.16,
    envMapIntensity: 1.2, side: THREE.DoubleSide, depthWrite: false,
  }),
  frost: std({ color: 0xffffff, roughness: 0.6, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
  plaster: std({ color: 0xdedad2, roughness: 0.92, map: T.concrete }),
  stainless: std({ color: 0xc9ccce, roughness: 0.22, metalness: 1 }),
  deskTop: std({ color: 0xeeebe5, roughness: 0.45 }),
  deskWood: std({ color: 0xa7774b, roughness: 0.5, map: toTex(woodCanvas(30, 40, 50), [0.6, 0.6]) }),
  darkWood: std({ color: 0x6d4a31, roughness: 0.45, map: toTex(woodCanvas(24, 38, 42), [0.6, 0.6]) }),
  metalDark: std({ color: 0x2b2e33, roughness: 0.45, metalness: 0.7 }),
  metalWhite: std({ color: 0xe8e7e3, roughness: 0.4, metalness: 0.3 }),
  fabricDark: std({ color: 0x30353b, roughness: 0.95 }),
  fabricGray: std({ color: 0x7b8087, roughness: 0.95 }),
  monitor: std({ color: 0x17181b, roughness: 0.35, metalness: 0.4 }),
  keyboard: std({ color: 0xd9d9d6, roughness: 0.6 }),
  felt: std({ color: 0x5d6d72, roughness: 1 }),
  ceramic: std({ color: 0xf2efe8, roughness: 0.35 }),
  potDark: std({ color: 0x3a3b3e, roughness: 0.7 }),
  soil: std({ color: 0x3b2c20, roughness: 1 }),
  leaf1: std({ color: 0x3f6a35, roughness: 0.75 }),
  leaf2: std({ color: 0x4f7f3c, roughness: 0.75 }),
  leaf3: std({ color: 0x2e5a2e, roughness: 0.75 }),
  paper: std({ color: 0xfbfaf6, roughness: 0.8 }),
  white: std({ color: 0xf4f3ef, roughness: 0.6 }),
  black: std({ color: 0x141518, roughness: 0.5 }),
  lightPanel: std({ color: 0xffffff, emissive: 0xfff3e2, emissiveIntensity: 1.4, roughness: 0.4 }),
  roof: std({ color: 0x8f8d88, roughness: 0.95, map: toTex(concreteCanvas(58, 30000), [6, 4]) }),
  solar: std({ map: toTex(solarCanvas()), roughness: 0.2, metalness: 0.5 }),
  rack: std({ map: toTex(rackCanvas()), roughness: 0.5, metalness: 0.6 }),
  tableGreen: std({ color: 0x1d4f73, roughness: 0.55 }),
  bark: std({ color: 0x5a4636, roughness: 1 }),
  tree1: std({ color: 0x4d6e33, roughness: 0.9 }),
  tree2: std({ color: 0x5f7f3a, roughness: 0.9 }),
  tree3: std({ color: 0x3e5d2e, roughness: 0.9 }),
  book: [0x9b3d33, 0x2f4f6f, 0xd8b45a, 0x3e6b52, 0xe8e2d4, 0x6b4b7a].map((c) => std({ color: c, roughness: 0.75 })),
};

const fabrics = {
  sofaGray: std({ color: 0x8c9096, roughness: 0.95 }),
  sofaGreen: std({ color: 0x51695b, roughness: 0.95 }),
  sofaRust: std({ color: 0xa65f3f, roughness: 0.95 }),
  sofaNavy: std({ color: 0x2f3e57, roughness: 0.95 }),
  leather: std({ color: 0x6a4630, roughness: 0.55 }),
  rugBeige: std({ color: 0xcfc2ab, roughness: 1 }),
  rugBlue: std({ color: 0x5b6f85, roughness: 1 }),
  rugTerracotta: std({ color: 0xb4785a, roughness: 1 }),
  rugGreen: std({ color: 0x7d8e6b, roughness: 1 }),
};

const screenMats = new Map();
function screenMat(kind) {
  const key = kind + (Math.floor(rand() * 3));
  if (!screenMats.has(key)) {
    screenMats.set(key, std({
      color: 0x050505, emissive: 0xffffff, emissiveMap: toTex(screenCanvas(kind)),
      emissiveIntensity: kind === 'chart' || kind === 'sheet' || kind === 'mail' || kind === 'slides' || kind === 'kanban' ? 0.9 : 1.6,
      roughness: 0.2, metalness: 0,
    }));
  }
  return screenMats.get(key);
}
const texMat = (canvas, o = {}) => std({ map: toTex(canvas), roughness: 0.6, ...o });

/* =========================================================================
   지오메트리 캐시 · 배치 도우미
   ========================================================================= */
const geoCache = new Map();
const cached = (k, make) => { let g = geoCache.get(k); if (!g) { g = make(); geoCache.set(k, g); } return g; };
const G = {
  box: (w, h, d) => cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)),
  rbox: (w, h, d, r = 0.02) => cached(`r${w},${h},${d},${r}`, () =>
    new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002))),
  cyl: (rt, rb, h, s = 18) => cached(`c${rt},${rb},${h},${s}`, () => new THREE.CylinderGeometry(rt, rb, h, s)),
  sph: (r, ws = 16, hs = 12) => cached(`s${r},${ws},${hs}`, () => new THREE.SphereGeometry(r, ws, hs)),
  ico: (r, d = 1) => cached(`i${r},${d}`, () => new THREE.IcosahedronGeometry(r, d)),
  plane: (w, h) => cached(`p${w},${h}`, () => new THREE.PlaneGeometry(w, h)),
};

function add(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
}
function grp(parent, x = 0, z = 0, ry = 0, y = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z); g.rotation.y = ry;
  parent.add(g);
  return g;
}
// 그룹 로컬 좌표 → 부모(층) 좌표
function local(g, lx, lz, face = 0) {
  const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y);
  return { x: g.position.x + lx * c + lz * s, z: g.position.z - lx * s + lz * c, ry: face + g.rotation.y };
}
const faceTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

// 정적 가구를 재질별로 합쳐서 draw call을 크게 줄임
const KEEP = ['position', 'normal', 'uv'];
function bake(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  root.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.morphAttributes = {};
    g.clearGroups();
    const b = buckets.get(o.material) ?? [];
    b.push(g);
    buckets.set(o.material, b);
  });
  const out = new THREE.Group();
  for (const [mat, geos] of buckets) {
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    m.castShadow = !mat.transparent;
    m.receiveShadow = true;
    out.add(m);
    geos.forEach((g) => g.dispose());
  }
  return out;
}

/* =========================================================================
   캐릭터 (단순하고 귀엽게)
   ========================================================================= */
const charMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0, envMapIntensity: 0.9 });
const CH = {
  head: new THREE.SphereGeometry(0.27, 22, 16),
  hairShort: new THREE.SphereGeometry(0.29, 22, 10, 0, PI * 2, 0, PI * 0.5),
  hairBob: new THREE.SphereGeometry(0.296, 22, 12, 0, PI * 2, 0, PI * 0.64),
  hairBack: new THREE.CapsuleGeometry(0.2, 0.16, 6, 14),
  bun: new THREE.SphereGeometry(0.12, 16, 12),
  eye: new THREE.SphereGeometry(0.034, 12, 10),
  hi: new THREE.SphereGeometry(0.012, 8, 6),
  blush: new THREE.SphereGeometry(0.05, 12, 8),
  smile: new THREE.TorusGeometry(0.03, 0.008, 6, 14, PI),
  lens: new THREE.TorusGeometry(0.068, 0.011, 8, 20),
  bridge: new THREE.BoxGeometry(0.05, 0.012, 0.012),
  band: new THREE.TorusGeometry(0.305, 0.022, 8, 24, PI),
  cup: new THREE.CylinderGeometry(0.06, 0.06, 0.06, 14),
  mic: new THREE.BoxGeometry(0.02, 0.02, 0.16),
  brim: new THREE.CylinderGeometry(0.17, 0.17, 0.02, 20),
  torso: new THREE.CapsuleGeometry(0.2, 0.22, 4, 14),
  pants: new THREE.SphereGeometry(0.206, 18, 8, 0, PI * 2, PI * 0.5, PI * 0.5),
  tie: new THREE.BoxGeometry(0.055, 0.2, 0.03),
  arm: new THREE.CapsuleGeometry(0.065, 0.16, 4, 10),
  hand: new THREE.SphereGeometry(0.07, 12, 10),
  leg: new THREE.CapsuleGeometry(0.085, 0.14, 4, 10),
  shoe: new THREE.SphereGeometry(0.09, 12, 10),
};
function M4(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
}
function part(geo, hex, m) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (m) g.applyMatrix4(m);
  const c = new THREE.Color(hex);
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  for (const k of Object.keys(g.attributes)) if (![...KEEP, 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
function cmesh(parts) {
  const m = new THREE.Mesh(mergeGeometries(parts), charMat);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

const SKINS = [0xf6d5bb, 0xf0c6a2, 0xe2b08a, 0xcf9670, 0xab7452, 0xf4dfcc];
const HAIRS = [0x2a2320, 0x1c1a19, 0x4a3226, 0x6b4630, 0x8c5a3a, 0x3b2f2a, 0xb08850, 0x9c9a98];
const SHIRTS = [0xf4f1ea, 0xa9c6e8, 0xe9b8a8, 0xf2d27c, 0x9cc9a6, 0xc7b7e6, 0x7d8da6, 0xe58f6b, 0x5b7fa8, 0xd7d2c8, 0xf1a7b9, 0x8fd0c9];
const PANTS = [0x2f3640, 0x3b4252, 0x5a5048, 0x22272e, 0x6b7a8f, 0x8a7a63];
const STYLES = ['short', 'short', 'fringe', 'bob', 'long', 'bun', 'pony'];

function randomLook(accent, extra = {}) {
  const shirt = rand() < 0.3 ? new THREE.Color(accent).lerp(new THREE.Color(0xffffff), 0.3).getHex() : pick(SHIRTS);
  return {
    skin: pick(SKINS), hair: pick(HAIRS), style: pick(STYLES), shirt, pants: pick(PANTS), shoes: pick([0x2a2a2e, 0x6b4a33, 0xf1f1ee]),
    glasses: rand() < 0.28, ...extra,
  };
}

function headParts(L) {
  const P = [part(CH.head, L.skin)];
  for (const s of [-1, 1]) {
    P.push(part(CH.eye, 0x1b1b1f, M4(s * 0.095, -0.01, 0.243, 0, 0, 0, 1, 1.18, 0.6)));
    P.push(part(CH.hi, 0xffffff, M4(s * 0.095 + 0.012, 0.008, 0.266)));
    P.push(part(CH.blush, 0xf2a19c, M4(s * 0.165, -0.075, 0.205, 0, s * 0.5, 0, 1, 0.55, 0.35)));
  }
  P.push(part(CH.smile, 0x7a3b33, M4(0, -0.065, 0.262, 0, 0, PI)));
  const hair = L.hair;
  switch (L.style) {
    case 'fringe': P.push(part(CH.hairShort, hair, M4(0, 0, 0, -0.22))); break;
    case 'bob': P.push(part(CH.hairBob, hair, M4(0, 0, 0, -0.5))); break;
    case 'long':
      P.push(part(CH.hairBob, hair, M4(0, 0, 0, -0.5)));
      P.push(part(CH.hairBack, hair, M4(0, -0.17, -0.14, 0.12, 0, 0, 1.3, 1, 0.55)));
      break;
    case 'bun':
      P.push(part(CH.hairShort, hair, M4(0, 0, 0, -0.42)));
      P.push(part(CH.bun, hair, M4(0, 0.25, -0.17)));
      break;
    case 'pony':
      P.push(part(CH.hairShort, hair, M4(0, 0, 0, -0.38)));
      P.push(part(CH.arm, hair, M4(0, -0.06, -0.3, 0.5, 0, 0, 1.1, 1, 1.1)));
      break;
    case 'cap':
      P.push(part(CH.hairShort, hair, M4(0, -0.02, 0, -0.5)));
      P.push(part(CH.hairShort, L.cap ?? 0x2f3e57, M4(0, 0.01, 0, -0.18, 0, 0, 1.03, 1.03, 1.03)));
      P.push(part(CH.brim, L.cap ?? 0x2f3e57, M4(0, 0.12, 0.25, 0.22, 0, 0, 1, 1, 1.1)));
      break;
    case 'bald': break;
    default: P.push(part(CH.hairShort, hair, M4(0, 0, 0, -0.42)));
  }
  if (L.glasses) {
    for (const s of [-1, 1]) P.push(part(CH.lens, 0x26272b, M4(s * 0.095, -0.01, 0.272)));
    P.push(part(CH.bridge, 0x26272b, M4(0, 0.0, 0.282)));
  }
  if (L.headset) {
    P.push(part(CH.band, 0x2b2c30, M4(0, 0, 0)));
    for (const s of [-1, 1]) P.push(part(CH.cup, 0x2b2c30, M4(s * 0.29, 0, 0, 0, 0, PI / 2)));
    P.push(part(CH.mic, 0x2b2c30, M4(0.24, -0.1, 0.1, 0, -0.5, 0)));
  }
  return P;
}

function makeCharacter(L) {
  const root = new THREE.Group();
  const hips = new THREE.Group(); hips.position.y = 0.305; root.add(hips);
  const tp = [part(CH.torso, L.shirt, M4(0, 0.31, 0)), part(CH.pants, L.pants, M4(0, 0.2, 0))];
  if (L.tie) tp.push(part(CH.tie, L.tie, M4(0, 0.4, 0.192, -0.18)));
  const torso = cmesh(tp); hips.add(torso);
  const head = new THREE.Group(); head.position.y = 0.86; hips.add(head);
  head.add(cmesh(headParts(L)));
  const arm = (s) => {
    const g = new THREE.Group(); g.position.set(0.235 * s, 0.5, 0); g.rotation.z = 0.1 * s; hips.add(g);
    g.add(cmesh([part(CH.arm, L.shirt, M4(0, -0.13, 0)), part(CH.hand, L.skin, M4(0, -0.28, 0))]));
    return g;
  };
  const leg = (s) => {
    const g = new THREE.Group(); g.position.set(0.1 * s, 0.04, 0); hips.add(g);
    g.add(cmesh([part(CH.leg, L.pants, M4(0, -0.13, 0)), part(CH.shoe, L.shoes, M4(0, -0.29, 0.035, 0, 0, 0, 1, 0.6, 1.4))]));
    return g;
  };
  return { root, hips, torso, head, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1) };
}

// 손에 드는 소품
const PROPS = {
  cup: () => { const g = new THREE.Group(); add(g, G.cyl(0.05, 0.04, 0.12, 14), M.ceramic, 0, -0.32, 0.03); return g; },
  phone: () => { const g = new THREE.Group(); add(g, G.box(0.07, 0.14, 0.015), M.black, 0, -0.33, 0.05); return g; },
  paddle: (col) => {
    const g = new THREE.Group();
    add(g, G.cyl(0.11, 0.11, 0.02, 20), std({ color: col, roughness: 0.6 }), 0, -0.47, 0.04, PI / 2);
    add(g, G.box(0.04, 0.12, 0.03), M.deskWood, 0, -0.33, 0.04);
    return g;
  },
  tablet: () => { const g = new THREE.Group(); add(g, G.box(0.24, 0.17, 0.012), M.black, 0, -0.3, 0.1, -0.7); return g; },
};

/* =========================================================================
   말풍선
   ========================================================================= */
const bubbleCache = new Map();
function bubbleMaterial(text) {
  if (bubbleCache.has(text)) return bubbleCache.get(text);
  const font = '600 34px "IBM Plex Sans KR", "Apple SD Gothic Neo", sans-serif';
  const [m, mg] = makeCanvas(8, 8); mg.font = font;
  const tw = Math.ceil(mg.measureText(text).width);
  const w = tw + 44, h = 78;
  const [c, g] = makeCanvas(w, h);
  g.fillStyle = 'rgba(0,0,0,0.18)'; roundRect(g, 3, 5, w - 6, 56, 26); g.fill();
  g.fillStyle = '#ffffff'; roundRect(g, 2, 2, w - 6, 56, 26); g.fill();
  g.beginPath(); g.moveTo(w / 2 - 10, 56); g.lineTo(w / 2, 74); g.lineTo(w / 2 + 10, 56); g.closePath(); g.fill();
  g.fillStyle = '#20252b'; g.font = font; g.textBaseline = 'middle'; g.textAlign = 'center';
  g.fillText(text, w / 2 - 1, 31);
  const mat = new THREE.SpriteMaterial({ map: toTex(c), depthTest: false, transparent: true, toneMapped: false });
  mat.userData.aspect = w / h;
  bubbleCache.set(text, mat);
  m.width = 0;
  return mat;
}

/* =========================================================================
   Actor: 캐릭터 + 행동
   ========================================================================= */
let nameIdx = 0;
class Actor {
  constructor(F, look, mode, o = {}) {
    this.F = F;
    this.rig = makeCharacter(look);
    this.root = this.rig.root;
    this.mode = mode;
    this.o = o;
    this.ph = rand() * 100;
    this.seatH = o.seatH ?? 0.52;
    this.root.position.set(o.x, 0, o.z);
    this.root.rotation.y = o.ry ?? 0;
    this.baseRy = this.root.rotation.y;
    this.face = this.root.rotation.y;
    this.activity = ACT[mode] ?? '근무 중';
    this.name = SURN[(nameIdx * 7 + 3) % SURN.length] + GIVEN[(nameIdx * 11 + 5) % GIVEN.length];
    nameIdx++;
    this.role = o.role ?? pick(F.cfg.roles);
    this.lines = o.lines ?? F.cfg.lines;
    if (o.hold) { const p = PROPS[o.hold](o.holdColor); this.rig.armR.add(p); }
    if (mode === 'walk') { this.path = o.path; this.i = 0; this.wait = rr(0, 2); this.walkPh = 0; this.speed = o.speed ?? rr(0.85, 1.1); }
    if (mode === 'laptop') {
      const lap = grp(this.root, 0, 0.26, 0, this.seatH + 0.13);
      add(lap, G.box(0.34, 0.016, 0.24), M.metalWhite, 0, 0, 0);
      add(lap, G.box(0.34, 0.22, 0.012), M.metalWhite, 0, 0.11, 0.13, 0.25);
      add(lap, G.plane(0.31, 0.19), screenMat(F.cfg.screen ?? 'code'), 0, 0.11, 0.122, 0.25, PI, 0);
      lap.children.forEach((c) => (c.castShadow = false));
    }
    this.bubble = new THREE.Sprite(bubbleMaterial('…'));
    this.bubble.center.set(0.5, 0);
    this.bubble.renderOrder = 20;
    this.bubble.visible = false;
    this.root.add(this.bubble);
    this.bubbleT = rr(1.5, 9);
    this.bubbleOn = 0;
    this.root.traverse((c) => { if (c.isMesh) c.userData.actor = this; });
    F.dyn.add(this.root);
    F.actors.push(this);
  }

  seated(h = this.seatH) {
    const r = this.rig;
    r.hips.position.y = h;
    r.legL.rotation.x = r.legR.rotation.x = -1.42;
  }
  standing() {
    const r = this.rig;
    r.hips.position.y = 0.305;
    r.legL.rotation.x = r.legR.rotation.x = 0;
  }
  arms(lx, rx, lz = -0.1, rz = 0.1) {
    const r = this.rig;
    r.armL.rotation.x = lx; r.armR.rotation.x = rx;
    r.armL.rotation.z = lz; r.armR.rotation.z = rz;
  }
  turnTo(target, dt, speed = 5) {
    this.root.rotation.y = angleLerp(this.root.rotation.y, target, Math.min(1, dt * speed));
  }
  headLook(worldPt, k = 1) {
    if (!worldPt) return;
    const a = Math.atan2(worldPt.x - this.root.position.x, worldPt.z - this.root.position.z) - this.root.rotation.y;
    const d = ((a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI;
    this.rig.head.rotation.y = clamp(d, -0.9, 0.9) * k;
  }

  update(t, dt, showBubbles) {
    const r = this.rig, o = this.o, T = t + this.ph;
    r.hips.rotation.set(0, 0, 0);
    r.head.rotation.set(0, 0, 0);
    switch (this.mode) {
      case 'type': {
        this.seated();
        const cyc = T % 13;
        if (cyc > 11.2) {
          const k = Math.sin(((cyc - 11.2) / 1.8) * PI);
          this.arms(-1.15 - k * 1.9, -1.15 - k * 1.9, 0.3 - k * 0.2, -0.3 + k * 0.2);
          r.head.rotation.x = -0.25 * k;
          r.hips.rotation.x = -0.08 * k;
        } else {
          this.arms(-1.22 + Math.sin(T * 17) * 0.07, -1.22 + Math.sin(T * 17 + 2.1) * 0.07, 0.32, -0.32);
          r.head.rotation.x = 0.1 + Math.sin(T * 1.1) * 0.04;
          r.head.rotation.y = Math.sin(T * 0.37) * 0.15;
          r.hips.rotation.x = 0.06;
        }
        break;
      }
      case 'laptop': {
        this.seated();
        this.arms(-0.85 + Math.sin(T * 15) * 0.06, -0.85 + Math.sin(T * 15 + 2) * 0.06, 0.38, -0.38);
        r.head.rotation.x = 0.3 + Math.sin(T * 0.9) * 0.04;
        break;
      }
      case 'sleep': {
        this.seated();
        this.arms(-1.4, -1.4, 0.55, -0.55);
        r.head.rotation.x = 0.55 + Math.sin(T * 1.3) * 0.05;
        r.head.rotation.z = 0.25;
        r.hips.rotation.x = 0.18 + Math.sin(T * 1.3) * 0.02;
        break;
      }
      case 'listen':
      case 'talkSeat': {
        this.seated();
        if (this.mode === 'talkSeat' && T % 7 < 3.5) {
          this.arms(-1.0, -0.9 + Math.sin(T * 3.2) * 0.4, 0.15, -0.25 + Math.sin(T * 2) * 0.15);
          r.head.rotation.x = Math.sin(T * 4) * 0.05;
        } else {
          this.arms(-0.95, -0.95, 0.15, -0.15);
          r.head.rotation.x = Math.sin(T * 0.9) > 0.92 ? 0.18 : 0.02;
        }
        this.headLook(o.look, 0.9);
        break;
      }
      case 'idle': {
        this.standing();
        this.arms(0, 0, -0.1, 0.1);
        r.head.rotation.y = Math.sin(T * 0.4) * 0.6;
        r.hips.rotation.z = Math.sin(T * 0.8) * 0.02;
        break;
      }
      case 'talk': {
        this.standing();
        const g = T % 6 < 3.2;
        this.arms(g ? -0.4 + Math.sin(T * 2.8) * 0.3 : 0, g ? -0.7 + Math.sin(T * 3.3 + 1) * 0.45 : 0.02, -0.12, g ? 0.25 : 0.1);
        r.head.rotation.x = Math.sin(T * 3) * 0.05;
        r.hips.rotation.y = Math.sin(T * 0.7) * 0.08;
        r.hips.rotation.z = Math.sin(T * 1.1) * 0.02;
        if (o.look) this.headLook(o.look, 0.6);
        break;
      }
      case 'present': {
        this.standing();
        const toBoard = T % 9 < 5;
        this.turnTo(toBoard ? o.boardRy : o.audRy, dt, 3);
        if (toBoard) {
          this.arms(-0.1, -1.9 + Math.sin(T * 2) * 0.15, -0.1, 0.1);
          r.head.rotation.x = -0.1;
        } else {
          this.arms(-0.7 + Math.sin(T * 2.6) * 0.3, -0.8 + Math.sin(T * 3.1) * 0.35, -0.3, 0.3);
          r.head.rotation.y = Math.sin(T * 0.8) * 0.4;
        }
        break;
      }
      case 'phone': {
        this.standing();
        this.arms(Math.sin(T * 0.7) * 0.15, -0.25, -0.15, -(PI - 0.32));
        this.root.rotation.y = this.baseRy + Math.sin(T * 0.35) * 0.9;
        r.head.rotation.z = -0.15;
        r.head.rotation.x = Math.sin(T * 2.2) * 0.04;
        break;
      }
      case 'drink': {
        this.standing();
        const sip = Math.max(0, Math.sin(T * 0.9) - 0.6) / 0.4;
        this.arms(0, -0.6 - sip * 1.5, -0.1, -0.15 - sip * 0.4);
        r.head.rotation.x = -0.12 * sip;
        if (o.look) this.headLook(o.look, 0.7);
        break;
      }
      case 'inspect':
      case 'barista': {
        this.standing();
        const busy = T % 8 < 5.5;
        this.arms(busy ? -1.3 + Math.sin(T * 5) * 0.12 : 0, busy ? -1.3 + Math.sin(T * 5 + 1.5) * 0.12 : 0, 0.15, -0.15);
        r.head.rotation.x = this.mode === 'inspect' ? Math.sin(T * 0.5) * 0.25 - 0.1 : 0.2;
        if (!busy) r.head.rotation.y = Math.sin(T * 1.2) * 0.5;
        break;
      }
      case 'pingpong': {
        this.standing();
        const g = o.game, near = g.side === o.side ? g.u : 0;
        const swing = o.side === g.hitter ? Math.max(0, 1 - g.u * 3) : 0;
        this.arms(-0.2, -0.9 - swing * 0.9 + near * 0.2, -0.1, 0.25 + swing * 0.6);
        r.hips.rotation.y = swing * 0.4;
        r.hips.position.y = 0.305 + Math.abs(Math.sin(T * 6)) * 0.02;
        this.root.position.z = o.z + Math.sin(T * 1.7) * 0.25;
        break;
      }
      case 'walk': {
        this.standing();
        const p = this.root.position;
        if (this.wait > 0) {
          this.wait -= dt;
          const wp = this.path[(this.i + this.path.length - 1) % this.path.length];
          if (wp.face !== undefined) this.turnTo(wp.face, dt, 4);
          if (o.hold === 'cup') this.arms(0, -0.6 - Math.max(0, Math.sin(T * 1.2) - 0.5) * 2.4, -0.1, -0.2);
          else this.arms(0, 0, -0.1, 0.1);
          r.head.rotation.y = Math.sin(T * 0.6) * 0.4;
        } else {
          const wp = this.path[this.i];
          const dx = wp.x - p.x, dz = wp.z - p.z, dist = Math.hypot(dx, dz);
          if (dist < 0.04) {
            this.wait = wp.wait ?? 0;
            this.i = (this.i + 1) % this.path.length;
          } else {
            const step = Math.min(dist, this.speed * dt);
            p.x += (dx / dist) * step; p.z += (dz / dist) * step;
            this.turnTo(Math.atan2(dx, dz), dt, 7);
            this.walkPh += dt * this.speed * 6.2;
            const s = Math.sin(this.walkPh);
            r.legL.rotation.x = s * 0.55; r.legR.rotation.x = -s * 0.55;
            const holding = o.hold === 'cup' ? -0.6 : null;
            this.arms(-s * 0.5, holding ?? s * 0.5, -0.12, holding !== null ? -0.2 : 0.12);
            r.hips.position.y = 0.305 + Math.abs(Math.cos(this.walkPh)) * 0.045;
            r.hips.rotation.z = s * 0.04;
          }
        }
        break;
      }
    }

    // 말풍선
    if (!showBubbles) { this.bubble.visible = false; return; }
    if (this.bubbleOn > 0) {
      this.bubbleOn -= dt;
      if (this.bubbleOn <= 0) { this.bubble.visible = false; this.bubbleT = rr(5, 14); }
    } else {
      this.bubbleT -= dt;
      if (this.bubbleT <= 0) {
        const text = this.mode === 'sleep' ? 'Zzz…' : pick(this.lines);
        this.showBubble(text, 2.8);
      }
    }
  }
  showBubble(text, dur) {
    const mat = bubbleMaterial(text);
    this.bubble.material = mat;
    const h = 0.42;
    this.bubble.scale.set(h * mat.userData.aspect, h, 1);
    const seatedModes = ['type', 'laptop', 'sleep', 'listen', 'talkSeat'];
    this.bubble.position.y = (seatedModes.includes(this.mode) ? this.seatH : 0.305) + 1.28;
    this.bubble.visible = true;
    this.bubbleOn = dur;
  }
}

/* =========================================================================
   가구 · 소품
   ========================================================================= */
function monitor(g, x, y, z, kind, yaw = 0, big = false) {
  const m = grp(g, x, z, yaw, y);
  const w = big ? 0.86 : 0.6, h = big ? 0.5 : 0.36;
  add(m, G.box(0.22, 0.015, 0.16), M.monitor, 0, 0.008, 0);
  add(m, G.box(0.04, 0.26, 0.03), M.monitor, 0, 0.14, -0.04);
  add(m, G.rbox(w, h, 0.03, 0.008), M.monitor, 0, 0.28 + h / 2, -0.02);
  const s = add(m, G.plane(w - 0.03, h - 0.03), screenMat(kind), 0, 0.28 + h / 2, -0.004);
  s.castShadow = false;
}

function desk(S, x, z, ry, o = {}) {
  const g = grp(S, x, z, ry);
  const w = o.w ?? 1.6, d = o.d ?? 0.8;
  add(g, G.rbox(w, 0.04, d, 0.012), o.top ?? M.deskTop, 0, 0.74, 0);
  for (const sx of [-1, 1]) add(g, G.box(0.04, 0.72, d * 0.86), M.metalDark, sx * (w / 2 - 0.07), 0.36, 0);
  add(g, G.box(w - 0.16, 0.28, 0.02), M.metalDark, 0, 0.56, -d / 2 + 0.06);
  const mons = o.dual ? [-0.34, 0.34] : [0];
  for (const mx of mons) monitor(g, mx, 0.76, -0.16, o.screen ?? 'code', o.dual ? -mx * 0.5 : 0, o.big);
  add(g, G.rbox(0.42, 0.02, 0.14, 0.006), M.keyboard, 0, 0.77, 0.14);
  add(g, G.rbox(0.06, 0.02, 0.1, 0.008), M.keyboard, 0.32, 0.77, 0.15);
  if (rand() < 0.55) add(g, G.cyl(0.04, 0.035, 0.1, 12), M.ceramic, -0.6, 0.81, rr(0, 0.2));
  if (rand() < 0.35) add(g, G.box(0.22, 0.01, 0.3), M.paper, rr(0.45, 0.6), 0.765, rr(-0.1, 0.1), 0, rr(-0.3, 0.3));
  if (rand() < 0.3) miniPlant(g, -0.62, -0.25);
  return g;
}
function miniPlant(g, x, z) {
  add(g, G.cyl(0.06, 0.05, 0.1, 12), M.ceramic, x, 0.81, z);
  for (let i = 0; i < 3; i++) add(g, G.ico(0.06, 0), pick([M.leaf1, M.leaf2]), x + rr(-0.03, 0.03), 0.9 + i * 0.03, z + rr(-0.03, 0.03));
}
function chair(S, x, z, ry, o = {}) {
  const g = grp(S, x, z, ry);
  const fab = o.fabric ?? M.fabricDark;
  for (let i = 0; i < 5; i++) add(g, G.box(0.04, 0.03, 0.3), M.metalDark, Math.sin((i / 5) * PI * 2) * 0.15, 0.05, Math.cos((i / 5) * PI * 2) * 0.15, 0, (i / 5) * PI * 2, 0);
  add(g, G.cyl(0.025, 0.025, 0.36, 8), M.metalDark, 0, 0.26, 0);
  add(g, G.rbox(0.5, 0.08, 0.48, 0.03), fab, 0, 0.48, 0);
  add(g, G.rbox(0.46, 0.56, 0.07, 0.03), fab, 0, 0.86, -0.24, -0.12);
  if (o.arms !== false) for (const s of [-1, 1]) add(g, G.box(0.04, 0.2, 0.3), M.metalDark, s * 0.25, 0.62, -0.02);
  return g;
}
function stool(S, x, z, h = 0.72) {
  const g = grp(S, x, z);
  add(g, G.cyl(0.18, 0.18, 0.05, 18), M.leather ?? fabrics.leather, 0, h, 0);
  add(g, G.cyl(0.025, 0.025, h, 8), M.metalDark, 0, h / 2, 0);
  add(g, G.cyl(0.2, 0.22, 0.03, 18), M.metalDark, 0, 0.015, 0);
}
function plant(S, x, z, s = 1, pot = M.ceramic) {
  const g = grp(S, x, z, rand() * PI);
  add(g, G.cyl(0.24, 0.18, 0.5, 20), pot, 0, 0.25, 0, 0, 0, 0, s, s, s);
  add(g, G.cyl(0.22, 0.22, 0.02, 16), M.soil, 0, 0.49 * s, 0, 0, 0, 0, s, s, s);
  add(g, G.cyl(0.02, 0.03, 0.8, 6), M.bark, 0, (0.5 + 0.4) * s, 0, 0, 0, 0, s, s, s);
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = rand() * PI * 2, rad = rr(0.05, 0.28) * s;
    add(g, G.ico(rr(0.16, 0.24), 1), pick([M.leaf1, M.leaf2, M.leaf3]),
      Math.cos(a) * rad, (0.85 + rr(0, 0.75)) * s, Math.sin(a) * rad, rand(), rand(), 0, s, s * rr(0.8, 1.2), s);
  }
}
function sofa(S, x, z, ry, w = 2.0, mat = fabrics.sofaGray) {
  const g = grp(S, x, z, ry);
  add(g, G.rbox(w, 0.34, 0.9, 0.05), mat, 0, 0.2, 0);
  const n = Math.max(1, Math.round(w / 0.9));
  for (let i = 0; i < n; i++) add(g, G.rbox((w - 0.36) / n - 0.02, 0.14, 0.68, 0.06), mat, -((w - 0.36) / 2) + ((w - 0.36) / n) * (i + 0.5), 0.43, 0.06);
  add(g, G.rbox(w, 0.5, 0.22, 0.07), mat, 0, 0.58, -0.34);
  for (const s of [-1, 1]) add(g, G.rbox(0.18, 0.56, 0.9, 0.06), mat, s * (w / 2 - 0.09), 0.3, 0);
  for (const s of [-1, 1]) for (const t of [-1, 1]) add(g, G.cyl(0.02, 0.02, 0.06, 6), M.metalDark, s * (w / 2 - 0.1), 0.02, t * 0.38);
  const seats = [];
  for (let i = 0; i < n; i++) seats.push(local(g, -((w - 0.36) / 2) + ((w - 0.36) / n) * (i + 0.5), 0.02, 0));
  return seats;
}
function rug(S, x, z, w, d, mat, ry = 0) { const r = add(S, G.box(w, 0.012, d), mat, x, 0.006, z, 0, ry, 0); r.castShadow = false; }
function coffeeTable(S, x, z, w = 1.1, d = 0.6, ry = 0) {
  const g = grp(S, x, z, ry);
  add(g, G.rbox(w, 0.04, d, 0.015), M.darkWood, 0, 0.4, 0);
  for (const s of [-1, 1]) for (const t of [-1, 1]) add(g, G.cyl(0.018, 0.018, 0.38, 6), M.metalDark, s * (w / 2 - 0.06), 0.19, t * (d / 2 - 0.06));
  add(g, G.box(0.24, 0.03, 0.3), M.book[rand() * 6 | 0], rr(-0.2, 0.2), 0.435, 0, 0, rr(-0.4, 0.4), 0);
  add(g, G.cyl(0.04, 0.035, 0.09, 12), M.ceramic, w / 2 - 0.2, 0.465, 0.1);
}
function table(S, x, z, len, wid, ry = 0, mat = M.deskWood, h = 0.74) {
  const g = grp(S, x, z, ry);
  add(g, G.rbox(len, 0.05, wid, 0.02), mat, 0, h, 0);
  for (const s of [-1, 1]) {
    add(g, G.box(0.08, h - 0.03, wid * 0.4), M.metalDark, s * (len / 2 - 0.4), (h - 0.03) / 2, 0);
    add(g, G.box(0.5, 0.02, wid * 0.6), M.metalDark, s * (len / 2 - 0.4), 0.01, 0);
  }
  return g;
}
function roundTable(S, x, z, r = 0.6, h = 0.74, mat = M.deskTop) {
  add(S, G.cyl(r, r, 0.04, 32), mat, x, h, z);
  add(S, G.cyl(0.04, 0.04, h, 10), M.metalDark, x, h / 2, z);
  add(S, G.cyl(0.28, 0.3, 0.03, 24), M.metalDark, x, 0.015, z);
}
function screen(S, x, y, z, ry, w, h, kind) {
  const g = grp(S, x, z, ry, y);
  add(g, G.rbox(w + 0.06, h + 0.06, 0.05, 0.01), M.monitor, 0, 0, 0);
  const s = add(g, G.plane(w, h), screenMat(kind), 0, 0, 0.027);
  s.castShadow = false;
  return g;
}
function tvStand(S, x, z, ry, kind) {
  const g = grp(S, x, z, ry);
  for (const s of [-1, 1]) { add(g, G.box(0.05, 1.7, 0.05), M.metalDark, s * 0.5, 0.85, 0); add(g, G.box(0.08, 0.04, 0.6), M.metalDark, s * 0.5, 0.04, 0); }
  screen(g, 0, 1.3, 0.04, 0, 1.4, 0.8, kind);
}
function whiteboard(S, x, z, ry, w = 2.4, canvasTex = null) {
  const g = grp(S, x, z, ry);
  add(g, G.box(w + 0.06, 1.16, 0.04), M.alu, 0, 1.45, 0);
  const b = add(g, G.plane(w, 1.1), canvasTex ?? texMat(whiteboardCanvas(), { roughness: 0.3 }), 0, 1.45, 0.021);
  b.castShadow = false;
  for (const s of [-1, 1]) { add(g, G.box(0.04, 2.0, 0.04), M.alu, s * (w / 2 + 0.03), 1.0, 0); add(g, G.box(0.06, 0.03, 0.6), M.alu, s * (w / 2 + 0.03), 0.02, 0); }
  add(g, G.box(w * 0.6, 0.02, 0.06), M.alu, 0, 0.88, 0.04);
  return g;
}
function bookshelf(S, x, z, ry, w = 1.6, h = 2.0, mat = M.white) {
  const g = grp(S, x, z, ry);
  const d = 0.36, rows = 5;
  for (const s of [-1, 1]) add(g, G.box(0.03, h, d), mat, s * (w / 2 - 0.015), h / 2, 0);
  add(g, G.box(w, h, 0.02), mat, 0, h / 2, -d / 2 + 0.01);
  for (let r = 0; r <= rows; r++) add(g, G.box(w - 0.04, 0.025, d), mat, 0, 0.02 + (r * (h - 0.04)) / rows, 0);
  for (let r = 0; r < rows; r++) {
    let bx = -w / 2 + 0.06;
    const y0 = 0.035 + (r * (h - 0.04)) / rows;
    while (bx < w / 2 - 0.12) {
      if (rand() < 0.15) { bx += rr(0.1, 0.3); continue; }
      const bw = rr(0.03, 0.06), bh = rr(0.2, 0.3);
      add(g, G.box(bw, bh, 0.24), pick(M.book), bx + bw / 2, y0 + bh / 2, 0.02);
      bx += bw + 0.005;
    }
  }
}
function glassRoom(S, x0, z0, x1, z1, sides, door = null) {
  const H = FH - SLAB - 0.02;
  const wall = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az);
    const g = grp(S, (ax + bx) / 2, (az + bz) / 2, Math.atan2(-(bz - az), bx - ax));
    const gl = add(g, G.plane(len, H), M.partition, 0, H / 2, 0); gl.castShadow = false;
    const fr = add(g, G.plane(len, 0.36), M.frost, 0, 1.3, 0.005); fr.castShadow = false;
    add(g, G.box(len, 0.06, 0.08), M.aluDark, 0, 0.03, 0);
    add(g, G.box(len, 0.06, 0.08), M.aluDark, 0, H - 0.03, 0);
    const n = Math.max(1, Math.round(len / 2));
    for (let i = 0; i <= n; i++) add(g, G.box(0.05, H, 0.07), M.aluDark, -len / 2 + (len * i) / n, H / 2, 0);
  };
  const seg = (ax, az, bx, bz, hasDoor) => {
    if (!hasDoor) return wall(ax, az, bx, bz);
    const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
    const a = len / 2 - 0.55, b = len / 2 + 0.55;
    wall(ax, az, ax + dx * a, az + dz * a);
    wall(ax + dx * b, az + dz * b, bx, bz);
    const lintel = grp(S, ax + dx * (len / 2), az + dz * (len / 2), Math.atan2(-dz, dx));
    add(lintel, G.box(1.1, 0.06, 0.08), M.aluDark, 0, 2.4, 0);
  };
  if (sides.includes('front')) seg(x0, z1, x1, z1, door === 'front');
  if (sides.includes('back')) seg(x0, z0, x1, z0, door === 'back');
  if (sides.includes('left')) seg(x0, z0, x0, z1, door === 'left');
  if (sides.includes('right')) seg(x1, z0, x1, z1, door === 'right');
}
function pantry(S, x, z, ry, len = 3.2) {
  const g = grp(S, x, z, ry);
  add(g, G.box(len, 0.86, 0.6), M.white, 0, 0.43, 0);
  add(g, G.box(len + 0.04, 0.04, 0.64), std({ color: 0x5a5e63, roughness: 0.25, metalness: 0.2 }), 0, 0.88, 0);
  add(g, G.box(len, 0.7, 0.36), M.white, 0, 1.85, -0.12);
  // 커피 머신
  add(g, G.rbox(0.38, 0.46, 0.4, 0.03), M.stainless, -len / 2 + 0.4, 1.13, -0.04);
  add(g, G.box(0.3, 0.12, 0.05), M.black, -len / 2 + 0.4, 1.25, 0.17);
  add(g, G.cyl(0.04, 0.035, 0.09, 12), M.ceramic, -len / 2 + 0.4, 0.95, 0.1);
  // 싱크 · 과일 바구니
  add(g, G.box(0.5, 0.02, 0.36), M.stainless, 0.2, 0.905, 0);
  add(g, G.cyl(0.015, 0.015, 0.3, 8), M.stainless, 0.2, 1.05, -0.2);
  add(g, G.cyl(0.18, 0.12, 0.08, 16), M.darkWood, len / 2 - 0.4, 0.94, 0);
  for (let i = 0; i < 5; i++) add(g, G.sph(0.045, 10, 8), pick([std({ color: 0xd23b2f, roughness: 0.4 }), std({ color: 0xe8b02c, roughness: 0.4 })]), len / 2 - 0.4 + rr(-0.08, 0.08), 0.99, rr(-0.06, 0.06));
  // 냉장고
  add(g, G.rbox(0.7, 1.9, 0.66, 0.03), M.stainless, len / 2 + 0.38, 0.95, 0);
}
function bar(S, x, z, ry, len) {
  const g = grp(S, x, z, ry);
  add(g, G.rbox(len, 1.04, 0.55, 0.02), M.darkWood, 0, 0.52, 0);
  add(g, G.rbox(len + 0.1, 0.05, 0.7, 0.02), std({ color: 0xe9e5dc, roughness: 0.2 }), 0, 1.06, 0);
  add(g, G.rbox(0.55, 0.45, 0.42, 0.03), M.stainless, -len / 2 + 0.6, 1.31, -0.05);
  add(g, G.cyl(0.11, 0.1, 0.25, 16), M.black, -len / 2 + 1.1, 1.21, -0.05);
  for (let i = 0; i < 4; i++) add(g, G.cyl(0.04, 0.035, 0.09, 12), M.ceramic, 0.2 + i * 0.18, 1.13, 0.12);
}
function serverRack(S, x, z, ry) {
  const g = grp(S, x, z, ry);
  const r = add(g, G.box(0.66, 2.1, 1.0), M.metalDark, 0, 1.05, 0);
  add(g, G.plane(0.6, 2.0), M.rack, 0, 1.05, 0.501).castShadow = false;
  return g;
}
function phoneBooth(S, x, z, ry) {
  const g = grp(S, x, z, ry);
  add(g, G.box(1.2, 0.08, 1.2), M.darkWood, 0, 2.3, 0);
  add(g, G.box(1.2, 0.05, 1.2), fabrics.rugBlue, 0, 0.025, 0);
  add(g, G.box(1.2, 2.3, 0.05), fabrics.sofaGreen, 0, 1.15, -0.58);
  for (const s of [-1, 1]) { const p = add(g, G.box(0.04, 2.3, 1.2), M.partition, s * 0.58, 1.15, 0); p.castShadow = false; }
  const f = add(g, G.box(1.2, 2.3, 0.04), M.partition, 0, 1.15, 0.58); f.castShadow = false;
  add(g, G.box(0.6, 0.04, 0.35), M.deskWood, 0, 1.05, -0.38);
}
function beanBag(S, x, z, mat) { add(S, G.sph(0.45, 20, 14), mat, x, 0.24, z, 0, rand() * PI, 0, 1.05, 0.55, 1.05); }
function corePoster(S, x, w, h, mat, y = 1.7) {
  const p = add(S, G.plane(w, h), mat, x, y, -3.59); p.castShadow = false;
}

// 데스크 4개짜리 포드 → 좌석 4개 반환
function pod(F, cx, cz, ry, o = {}) {
  const g = grp(F.S, cx, cz, ry);
  const seats = [];
  for (const row of [1, -1]) for (const col of [-1, 1]) {
    const dx = col * 0.8, dz = row * 0.4;
    desk(g, dx, dz, row > 0 ? 0 : PI, o);
    const face = row > 0 ? PI : 0;
    const off = rr(-0.05, 0.12);
    chair(g, dx + rr(-0.05, 0.05), row * (1.15 + off), face + rr(-0.1, 0.1));
    seats.push(local(g, dx, row * (1.15 + off), face));
  }
  add(g, G.box(3.2, 0.38, 0.03), M.felt, 0, 0.95, 0);
  return seats;
}
function staff(F, seats, n, o = {}) {
  const idx = seats.map((_, i) => i).sort(() => rand() - 0.5).slice(0, n);
  return idx.map((i, k) => new Actor(F, randomLook(F.cfg.accent, o.look), (o.modes && o.modes[k]) || 'type', { ...seats[i], ...o.opts }));
}

/* =========================================================================
   건물
   ========================================================================= */
const building = new THREE.Group();
scene.add(building);
const floors = [];
const hitboxes = [];
const floorY = (i) => BASE + i * FH;

const floorFinish = [
  () => std({ map: toTex(T.stone, [W / 2.4, D / 2.4]), roughness: 0.22, metalness: 0.0, envMapIntensity: 0.9 }),
  () => std({ map: toTex(carpetCanvas('#7c8790'), [W / 2.4, D / 2.4]), roughness: 0.95 }),
  () => std({ map: toTex(carpetCanvas('#8a7f77'), [W / 2.4, D / 2.4]), roughness: 0.95 }),
  () => std({ map: toTex(concreteCanvas(80, 9000), [W / 6, D / 6]), roughness: 0.38 }),
  () => std({ map: toTex(carpetCanvas('#4f565e'), [W / 2.4, D / 2.4]), roughness: 0.95 }),
  () => std({ map: toTex(carpetCanvas('#6d7b80'), [W / 2.4, D / 2.4]), roughness: 0.95 }),
  () => std({ map: toTex(T.wood, [W / 4, D / 4]), roughness: 0.42 }),
];

function buildFacade(group, i) {
  const glassH = FH - SLAB - 0.55, yG = SLAB + glassH / 2;
  const sides = {};
  const defs = { front: [W, 0, D / 2, 0], back: [W, 0, -D / 2, PI], left: [D, -W / 2, 0, -PI / 2], right: [D, W / 2, 0, PI / 2] };
  const mullGeo = G.box(0.07, FH, 0.2);
  for (const [key, [len, x, z, ry]] of Object.entries(defs)) {
    const g = grp(group, x, z, ry);
    const gl = new THREE.Mesh(G.plane(len, glassH), M.glass);
    gl.position.y = yG; gl.renderOrder = 2; g.add(gl);
    const sp = add(g, G.box(len, 0.55, 0.1), M.spandrel, 0, FH - 0.275, 0);
    sp.castShadow = true;
    add(g, G.box(len, 0.06, 0.16), M.alu, 0, SLAB + 0.03, 0.05);
    const n = Math.round(len / 2);
    const im = new THREE.InstancedMesh(mullGeo, M.alu, n + 1);
    const m = new THREE.Matrix4();
    for (let k = 0; k <= n; k++) { m.makeTranslation(-len / 2 + (len * k) / n, FH / 2, 0.09); im.setMatrixAt(k, m); }
    im.castShadow = true; im.receiveShadow = true;
    g.add(im);
    sides[key] = g;
  }
  // 1층 정문: 회전문 + 캐노피
  if (i === 0) {
    const f = sides.front;
    for (const s of [-1, 1]) add(f, G.box(0.14, 2.9, 0.16), M.aluDark, s * 2.05, SLAB + 1.45, 0.06);
    add(f, G.box(4.24, 0.16, 0.16), M.aluDark, 0, SLAB + 2.9, 0.06);
  }
  return sides;
}

function ceilingLights(group) {
  const geo = G.box(1.2, 0.03, 0.6);
  const pos = [];
  for (let x = -10.8; x <= 10.8; x += 3.6) for (let z = -5.4; z <= 5.41; z += 2.7) {
    if (Math.abs(x) < 3.6 && z < -3.0) continue;
    pos.push([x, z]);
  }
  const im = new THREE.InstancedMesh(geo, M.lightPanel, pos.length);
  const m = new THREE.Matrix4();
  pos.forEach(([x, z], k) => { m.makeTranslation(x, -0.02, z); im.setMatrixAt(k, m); });
  group.add(im);
}

function buildCore(F) {
  const S = F.S, h = FH - SLAB;
  add(S, G.box(6, h, 4.2), M.plaster, 0, h / 2, -5.7);
  for (const s of [-1, 1]) {
    add(S, G.box(0.06, 2.6, 1.6), M.aluDark, s * 3.0, 1.3, -5.7);
    add(S, G.box(0.05, 2.38, 0.68), M.stainless, s * 3.02, 1.19, -5.36);
    add(S, G.box(0.05, 2.38, 0.68), M.stainless, s * 3.02, 1.19, -6.04);
    add(S, G.box(0.04, 0.16, 0.08), M.black, s * 3.02, 1.1, -4.7);
  }
}

function makeFloor(i) {
  const cfg = FLOORS[i];
  const group = new THREE.Group();
  group.position.y = floorY(i);
  building.add(group);
  const F = { i, cfg, group, S: new THREE.Group(), dyn: new THREE.Group(), actors: [], ticks: [], lift: 0, liftTarget: 0 };

  const slab = new THREE.Mesh(G.box(W + 0.3, SLAB, D + 0.3), [M.slabSide, M.slabSide, M.slabSide, M.ceiling, M.slabSide, M.slabSide]);
  slab.position.y = SLAB / 2; slab.castShadow = slab.receiveShadow = true;
  group.add(slab);
  const fin = new THREE.Mesh(G.plane(W - 0.25, D - 0.25), floorFinish[i]());
  fin.rotation.x = -PI / 2; fin.position.y = SLAB + 0.003; fin.receiveShadow = true;
  group.add(fin);

  F.sides = buildFacade(group, i);
  if (i > 0) ceilingLights(group);

  buildCore(F);
  BUILDERS[i](F);

  // 바닥 위 가구는 SLAB 높이 위에 놓이도록
  F.S.position.y = 0;
  const fixY = new THREE.Group(); fixY.position.y = SLAB; fixY.add(F.S);
  const holder = new THREE.Group(); holder.add(fixY);
  const baked = bake(holder);
  group.add(baked);
  F.dyn.position.y = SLAB;
  group.add(F.dyn);

  const hb = new THREE.Mesh(G.box(W + 0.8, FH, D + 0.8), new THREE.MeshBasicMaterial({ visible: false }));
  hb.position.y = FH / 2; hb.userData.floor = i;
  group.add(hb);
  hitboxes.push(hb);
  F.hit = hb;
  floors.push(F);
  return F;
}

/* ---------- 층별 인테리어 ---------- */
const BUILDERS = [
  // 1F 로비 · 고객경험팀
  (F) => {
    const S = F.S;
    F.cfg.screen = 'mail';
    // 로고 월 + 리셉션
    const wall = grp(S, -7.3, -3.25);
    add(wall, G.box(7.2, 3.6, 0.16), M.darkWood, 0, 1.8, 0);
    for (let k = 0; k < 24; k++) add(wall, G.box(0.08, 3.5, 0.06), M.deskWood, -3.45 + k * 0.3, 1.8, 0.1);
    add(wall, G.plane(4.2, 1.05), texMat(signCanvas('LUMEN', '루멘 타워', { color: '#f1e3c4', size: 170, spacing: 30 }), { transparent: true, roughness: 0.3, metalness: 0.6 }), 0, 2.2, 0.14).castShadow = false;
    const desk1 = grp(S, -7.3, -0.9);
    add(desk1, G.rbox(4.4, 1.08, 0.7, 0.04), M.white, 0, 0.54, 0);
    add(desk1, G.rbox(4.6, 0.05, 0.9, 0.02), M.darkWood, 0, 1.1, 0.06);
    add(desk1, G.box(4.3, 0.06, 0.02), std({ color: 0xffe2b0, emissive: 0xffc979, emissiveIntensity: 1.5 }), 0, 0.1, 0.36);
    monitor(desk1, -0.9, 1.12, -0.25, 'mail', PI); monitor(desk1, 0.9, 1.12, -0.25, 'mail', PI);
    for (const x of [-0.9, 0.9]) {
      chair(desk1, x, -0.95, 0);
      new Actor(F, randomLook(F.cfg.accent, { shirt: 0x2f3e57, tie: null }), 'type', { ...local(desk1, x, -0.95, 0), role: '리셉셔니스트' });
    }
    // 스피드 게이트
    for (const x of [-2.4, -0.8, 0.8, 2.4]) {
      add(S, G.rbox(0.22, 1.0, 1.3, 0.05), M.stainless, x, 0.5, -1.7);
      add(S, G.box(0.18, 0.04, 1.1), M.black, x, 1.01, -1.7);
    }
    screen(S, 0, 2.0, -3.57, 0, 4.6, 2.2, 'brand');
    // 대기 라운지
    rug(S, 7.4, 2.4, 5.2, 3.6, fabrics.rugBeige);
    const s1 = sofa(S, 7.4, 3.75, PI, 2.6, fabrics.leather);
    const s2 = sofa(S, 5.2, 2.2, PI / 2, 2.0, fabrics.sofaGray);
    coffeeTable(S, 7.4, 2.2, 1.4, 0.7);
    new Actor(F, randomLook('#888888', { shirt: 0x6b7a8f }), 'laptop', { ...s1[0], seatH: 0.5, role: '방문객' });
    new Actor(F, randomLook('#888888'), 'talkSeat', { ...s1[2], seatH: 0.5, role: '방문객', look: { x: 7.4, z: 2.2 } });
    new Actor(F, randomLook('#888888', { shirt: 0xe58f6b }), 'listen', { ...s2[1], seatH: 0.5, role: '방문객', look: s1[2] });
    // 고객경험팀 포드
    const seats = pod(F, 8.6, -5.4, 0, { screen: 'mail' });
    staff(F, seats, 3, { look: { headset: true }, opts: { role: '고객상담 매니저' } });
    // 경비
    new Actor(F, randomLook('#333', { shirt: 0x22272e, pants: 0x22272e, style: 'short', glasses: false }), 'idle', { x: 3.1, z: -1.0, ry: 0.3, role: '보안 담당' });
    // 방문객 동선
    new Actor(F, randomLook('#999'), 'walk', {
      x: 0, z: 6.6, role: '방문객',
      path: [{ x: 0, z: 6.6, wait: 2, face: PI }, { x: 0, z: 0.4 }, { x: 0, z: -3.0 }, { x: 3.7, z: -3.4 }, { x: 3.7, z: -5.7, wait: 3, face: -PI / 2 }, { x: 3.7, z: -3.4 }, { x: 0, z: -3.0 }, { x: 0, z: 0.4 }],
    });
    new Actor(F, randomLook('#999', { style: 'long' }), 'walk', {
      x: -2, z: 5.5, role: '방문객', hold: 'phone',
      path: [{ x: -2, z: 5.5 }, { x: -6.4, z: 0.8, wait: 4, face: PI }, { x: -3.4, z: 2.8 }, { x: -1.2, z: 6.6, wait: 2.5, face: 0 }],
    });
    new Actor(F, randomLook(F.cfg.accent), 'phone', { x: 11.2, z: 1.0, ry: -PI / 2 });
    plant(S, -11.8, 6.9, 1.3); plant(S, 11.8, 6.9, 1.3); plant(S, 4.2, 6.9, 1.0); plant(S, -4.2, 6.9, 1.0);
    plant(S, 11.6, -1.4, 1.1); plant(S, -11.8, -1.8, 1.2);
    // 회전문
    const rev = new THREE.Group(); rev.position.set(0, 0, D / 2 - 0.4 - 0); F.dyn.add(rev);
    const ring = add(rev, new THREE.CylinderGeometry(1.25, 1.25, 2.6, 32, 1, true), M.partition, 0, 1.3, 0.4); ring.castShadow = false;
    add(rev, G.cyl(1.3, 1.3, 0.12, 32), M.alu, 0, 2.66, 0.4);
    const wings = grp(rev, 0, 0.4);
    for (let k = 0; k < 4; k++) add(wings, G.box(1.18, 2.4, 0.04), M.partition, Math.cos((k * PI) / 2) * 0.6, 1.25, Math.sin((k * PI) / 2) * 0.6, 0, -(k * PI) / 2, 0).castShadow = false;
    F.ticks.push((t, dt) => { wings.rotation.y += dt * 0.35; });
  },

  // 2F 경영지원팀
  (F) => {
    const S = F.S;
    F.cfg.screen = 'sheet';
    const scr = () => pick(['sheet', 'mail', 'sheet']);
    for (const [x, z] of [[-9.4, -4.6], [-5.2, -4.6], [-9.4, 0.9], [-5.2, 0.9]]) staff(F, pod(F, x, z, 0, { screen: scr() }), 3);
    glassRoom(S, 4.4, -7.65, 12.65, -2.5, ['front', 'left'], 'front');
    table(S, 8.4, -5.1, 3.6, 1.2);
    screen(S, 12.5, 1.55, -5.1, -PI / 2, 1.9, 1.07, 'chart');
    const meet = [];
    for (const x of [7.2, 8.4, 9.6]) for (const s of [-1, 1]) {
      const p = { x, z: -5.1 + s * 0.95, ry: s < 0 ? 0 : PI };
      chair(S, p.x, p.z, p.ry); meet.push(p);
    }
    const presenter = { x: 11.3, z: -5.1 };
    new Actor(F, randomLook(F.cfg.accent, { tie: 0x7a2f2f }), 'present', { ...presenter, ry: -PI / 2, boardRy: PI / 2, audRy: -PI / 2, role: 'HR 매니저' });
    [0, 1, 2, 5].forEach((k) => new Actor(F, randomLook(F.cfg.accent), 'listen', { ...meet[k], look: presenter }));
    pantry(S, 12.0, 2.2, -PI / 2, 3.0);
    table(S, 8.6, 2.4, 1.6, 0.7, 0, M.white, 1.05);
    stool(S, 8.0, 3.05, 0.75); stool(S, 9.2, 3.05, 0.75);
    new Actor(F, randomLook(F.cfg.accent), 'drink', { x: 7.6, z: 2.4, ry: PI / 2, hold: 'cup', look: { x: 9.6, z: 2.4 } });
    new Actor(F, randomLook(F.cfg.accent), 'talk', { x: 9.6, z: 2.4, ry: -PI / 2, look: { x: 7.6, z: 2.4 } });
    new Actor(F, randomLook(F.cfg.accent), 'walk', {
      x: -11, z: 4.4, hold: 'cup',
      path: [{ x: -11.2, z: 4.4, wait: 2, face: 0 }, { x: 10.6, z: 4.4 }, { x: 11.2, z: 1.4, wait: 3.5, face: PI / 2 }, { x: 10.6, z: 4.4 }],
    });
    add(S, G.rbox(1.0, 1.05, 0.7, 0.04), M.metalWhite, 2.4, 0.525, -3.0);
    bookshelf(S, -1.6, -3.4, 0, 2.2, 1.2);
    plant(S, -12.0, 7.0, 1.2); plant(S, 12.0, 6.9, 1.2); plant(S, 3.2, -2.8, 1.0); plant(S, -12.0, -7.1, 1.1);
  },

  // 3F 마케팅팀
  (F) => {
    const S = F.S;
    F.cfg.screen = 'chart';
    for (const [x, z] of [[-9.4, -4.6], [-9.4, 0.9], [-5.2, 0.9]]) staff(F, pod(F, x, z, 0, { screen: pick(['chart', 'design', 'chart']) }), 3);
    bookshelf(S, -6.2, -7.35, 0, 1.6); bookshelf(S, -4.4, -7.35, 0, 1.6);
    new Actor(F, randomLook(F.cfg.accent), 'phone', { x: -5.2, z: -5.2, ry: 0.4 });
    [0, 1, 2].forEach((k) => corePoster(S, -1.9 + k * 1.9, 1.3, 1.83, texMat(posterCanvas(k), { roughness: 0.5 })));
    // 브레인스토밍
    whiteboard(S, 8.4, -6.9, 0, 3.6);
    whiteboard(S, 11.6, -4.6, -PI / 2, 2.4);
    const board = { x: 8.4, z: -6.9 };
    new Actor(F, randomLook(F.cfg.accent, { style: 'bun' }), 'present', { x: 7.1, z: -6.1, ry: 0, boardRy: PI, audRy: 0.2, role: '그로스 리드' });
    for (const p of [{ x: 6.6, z: -3.9 }, { x: 8.4, z: -3.5 }, { x: 10.2, z: -4.0 }]) {
      new Actor(F, randomLook(F.cfg.accent), pick(['talk', 'drink']), { ...p, ry: faceTo(p, board), hold: rand() < 0.4 ? 'cup' : undefined, look: { x: 7.1, z: -6.1 } });
    }
    // 라운지
    rug(S, 8.4, 3.2, 5.0, 3.4, fabrics.rugTerracotta);
    const sA = sofa(S, 8.4, 4.85, PI, 2.4, fabrics.sofaGreen);
    const sB = sofa(S, 5.9, 3.0, PI / 2, 1.8, fabrics.sofaGray);
    coffeeTable(S, 8.4, 3.0, 1.3, 0.6);
    new Actor(F, randomLook(F.cfg.accent), 'laptop', { ...sA[0], seatH: 0.5 });
    new Actor(F, randomLook(F.cfg.accent), 'talkSeat', { ...sA[2], seatH: 0.5, look: sB[1] });
    new Actor(F, randomLook(F.cfg.accent), 'talkSeat', { ...sB[1], seatH: 0.5, look: sA[2] });
    new Actor(F, randomLook(F.cfg.accent), 'walk', {
      x: -11, z: 6.3,
      path: [{ x: -11, z: 6.3, wait: 1.5, face: 0 }, { x: 3.6, z: 6.3 }, { x: 3.6, z: -1.6 }, { x: -2.4, z: -1.6, wait: 2, face: PI }, { x: -2.4, z: 6.3 }],
    });
    plant(S, -12.0, 7.0, 1.2); plant(S, 12.0, 7.0, 1.3); plant(S, 4.0, -7.1, 1.1); plant(S, 12.0, -1.4, 1.0);
  },

  // 4F 디자인팀
  (F) => {
    const S = F.S;
    F.cfg.screen = 'design';
    for (const [x, z] of [[-9.4, -4.6], [-5.2, -4.6], [-9.4, 0.9], [-5.2, 0.9]]) staff(F, pod(F, x, z, 0, { screen: 'design', big: true }), 3);
    // 무드보드 (코어 전면)
    corePoster(S, 0, 5.6, 2.1, texMat(moodboardCanvas(), { roughness: 0.85 }), 1.6);
    new Actor(F, randomLook(F.cfg.accent), 'talk', { x: -0.9, z: -2.2, ry: PI + 0.2, look: { x: 0.9, z: -2.2 } });
    new Actor(F, randomLook(F.cfg.accent, { style: 'long' }), 'present', { x: 0.9, z: -2.3, ry: PI, boardRy: PI, audRy: -PI / 2 - 0.4, role: '디자인 리드' });
    // 작업 테이블
    table(S, 8.4, 0.6, 3.6, 1.6, 0, M.deskWood, 0.92);
    for (let k = 0; k < 9; k++) add(S, G.box(rr(0.3, 0.5), 0.006, rr(0.3, 0.45)), pick([M.paper, M.book[2], M.book[0], M.book[3]]), 8.4 + rr(-1.5, 1.5), 0.95 + k * 0.003, 0.6 + rr(-0.6, 0.6), 0, rr(-0.5, 0.5), 0);
    const tc = { x: 8.4, z: 0.6 };
    for (const p of [{ x: 6.2, z: 0.6 }, { x: 8.4, z: 1.95 }, { x: 10.6, z: 0.3 }]) new Actor(F, randomLook(F.cfg.accent), 'talk', { ...p, ry: faceTo(p, tc), look: tc });
    new Actor(F, randomLook(F.cfg.accent), 'inspect', { x: 8.0, z: -0.65, ry: 0, hold: 'tablet' });
    // 폰 부스
    phoneBooth(S, 11.6, -6.9, 0); phoneBooth(S, 10.2, -6.9, 0);
    new Actor(F, randomLook(F.cfg.accent), 'phone', { x: 11.6, z: -6.8, ry: 0 });
    glassRoom(S, 4.4, -7.65, 9.4, -3.6, ['front', 'right', 'left'], 'front');
    roundTable(S, 6.9, -5.6, 0.75);
    for (const a of [0, 2.1, 4.2]) chair(S, 6.9 + Math.sin(a) * 1.05, -5.6 + Math.cos(a) * 1.05, a + PI, { arms: false });
    new Actor(F, randomLook(F.cfg.accent), 'talkSeat', { x: 6.9 + Math.sin(0) * 1.05, z: -5.6 + Math.cos(0) * 1.05, ry: PI, look: { x: 6.9, z: -5.6 } });
    new Actor(F, randomLook(F.cfg.accent), 'listen', { x: 6.9 + Math.sin(2.1) * 1.05, z: -5.6 + Math.cos(2.1) * 1.05, ry: 2.1 + PI, look: { x: 6.9, z: -4.55 } });
    new Actor(F, randomLook(F.cfg.accent), 'walk', {
      x: 11, z: 5.4, hold: 'cup',
      path: [{ x: 11.4, z: 5.4, wait: 2, face: 0 }, { x: -11.4, z: 5.4, wait: 2, face: 0 }],
    });
    plant(S, -12.0, 7.0, 1.3); plant(S, 12.0, 7.0, 1.2); plant(S, 3.3, -2.9, 1.0); plant(S, 12.0, 3.2, 1.0);
  },

  // 5F 개발팀
  (F) => {
    const S = F.S;
    F.cfg.screen = 'code';
    const all = [];
    for (const [x, z] of [[-9.4, -4.6], [-5.2, -4.6], [-9.4, 0.9], [-5.2, 0.9]]) all.push(...pod(F, x, z, 0, { screen: 'code', dual: true }));
    const chosen = all.sort(() => rand() - 0.5).slice(0, 12);
    chosen.forEach((s, k) => new Actor(F, randomLook(F.cfg.accent, k === 3 ? { style: 'cap', cap: 0xd9694a } : {}), k === 5 ? 'sleep' : 'type', s));
    corePoster(S, 0, 5.4, 1.9, screenMat('kanban'), 1.7);
    // 스탠드업 미팅
    tvStand(S, 8.4, 4.2, PI, 'kanban');
    const c = { x: 8.4, z: 2.0 };
    [-1.2, -0.4, 0.4, 1.2, PI].forEach((a, k) => {
      const p = { x: c.x + Math.sin(a + PI) * 1.25, z: c.z + Math.cos(a + PI) * 1.25 };
      new Actor(F, randomLook(F.cfg.accent), k === 4 ? 'present' : 'talk', { ...p, ry: faceTo(p, c), look: c, boardRy: 0, audRy: PI, hold: k === 1 ? 'cup' : undefined });
    });
    // 빈백 라운지
    rug(S, 8.6, -5.4, 5.2, 3.6, fabrics.rugBlue);
    beanBag(S, 7.2, -5.0, fabrics.sofaRust); beanBag(S, 8.8, -6.2, fabrics.sofaGreen); beanBag(S, 10.3, -4.8, fabrics.sofaNavy);
    new Actor(F, randomLook(F.cfg.accent), 'laptop', { x: 7.2, z: -5.0, ry: 0.6, seatH: 0.38 });
    new Actor(F, randomLook(F.cfg.accent), 'laptop', { x: 10.3, z: -4.8, ry: -0.6, seatH: 0.38 });
    bookshelf(S, 12.3, -5.4, -PI / 2, 2.4, 1.4);
    new Actor(F, randomLook(F.cfg.accent), 'walk', {
      x: -11, z: 5.8, hold: 'cup',
      path: [{ x: -11.2, z: 5.8, wait: 1, face: 0 }, { x: 5.2, z: 5.8 }, { x: 5.2, z: -1.6 }, { x: -2.6, z: -1.6, wait: 2, face: PI }, { x: -2.6, z: 5.8 }],
    });
    plant(S, -12.0, 7.0, 1.2); plant(S, 12.0, 7.0, 1.2); plant(S, 3.3, -2.9, 1.0);
  },

  // 6F 데이터 · AI팀
  (F) => {
    const S = F.S;
    F.cfg.screen = 'dash';
    for (const [x, z] of [[-9.4, -4.6], [-5.2, -4.6], [-9.4, 0.9]]) staff(F, pod(F, x, z, 0, { screen: 'dash', dual: rand() < 0.6 }), 3);
    staff(F, pod(F, -5.2, 0.9, 0, { screen: 'code', dual: true }), 2);
    // 비디오 월
    screen(S, -1.4, 1.8, -3.57, 0, 2.6, 1.46, 'dash');
    screen(S, 1.4, 1.8, -3.57, 0, 2.6, 1.46, 'dash');
    // 서버실
    glassRoom(S, 4.6, -7.65, 12.65, -3.2, ['front', 'left'], 'front');
    const leds = [];
    for (let k = 0; k < 9; k++) {
      const x = 5.4 + k * 0.78;
      serverRack(S, x, -6.95, 0);
      for (let l = 0; l < 10; l++) leds.push([x - 0.22 + rand() * 0.06, 0.3 + l * 0.19 + rand() * 0.04, -6.44]);
    }
    const ledMesh = new THREE.InstancedMesh(G.box(0.03, 0.015, 0.01), std({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: 2.2 }), leds.length);
    const m4 = new THREE.Matrix4(), col = new THREE.Color();
    leds.forEach((p, k) => { m4.makeTranslation(p[0], p[1], p[2]); ledMesh.setMatrixAt(k, m4); ledMesh.setColorAt(k, col.set(0x2fd36b)); });
    F.dyn.add(ledMesh);
    let acc = 0;
    F.ticks.push((t, dt) => {
      acc += dt; if (acc < 0.12) return; acc = 0;
      for (let k = 0; k < 8; k++) ledMesh.setColorAt((rand() * leds.length) | 0, col.set(rand() < 0.5 ? 0x0a0a0a : rand() < 0.85 ? 0x2fd36b : 0x3fa8ff));
      ledMesh.instanceColor.needsUpdate = true;
    });
    new Actor(F, randomLook(F.cfg.accent, { style: 'cap', cap: 0x2e9e94 }), 'inspect', { x: 8.2, z: -5.8, ry: PI, role: '인프라 엔지니어' });
    // 원형 테이블 회의
    roundTable(S, 8.6, 2.4, 0.8);
    const rc = { x: 8.6, z: 2.4 };
    [0.4, 2.4, 4.4].forEach((a, k) => {
      const p = { x: rc.x + Math.sin(a) * 1.15, z: rc.z + Math.cos(a) * 1.15 };
      chair(S, p.x, p.z, a + PI, { arms: false });
      new Actor(F, randomLook(F.cfg.accent), k === 0 ? 'talkSeat' : 'listen', { ...p, ry: a + PI, look: k === 0 ? { x: rc.x, z: rc.z - 1 } : { x: rc.x + Math.sin(0.4) * 1.15, z: rc.z + Math.cos(0.4) * 1.15 } });
    });
    new Actor(F, randomLook(F.cfg.accent), 'walk', {
      x: -11, z: 5.2,
      path: [{ x: -11.2, z: 5.2, wait: 1.5, face: 0 }, { x: 5.0, z: 5.2 }, { x: 5.0, z: -2.3 }, { x: 8.6, z: -2.3, wait: 3, face: PI }, { x: 5.0, z: -2.3 }, { x: 5.0, z: 5.2 }],
    });
    plant(S, -12.0, 7.0, 1.2); plant(S, 12.0, 7.0, 1.3); plant(S, 12.0, -1.2, 1.0);
  },

  // 7F 임원실 · 라운지
  (F) => {
    const S = F.S;
    F.cfg.screen = 'slides';
    // CEO 실
    glassRoom(S, -12.65, -7.65, -4.6, -2.2, ['front', 'right'], 'front');
    desk(S, -8.6, -5.0, PI, { w: 2.2, d: 1.0, top: M.darkWood, screen: 'slides', big: true });
    chair(S, -8.6, -5.8, 0, { fabric: fabrics.leather });
    new Actor(F, randomLook(F.cfg.accent, { shirt: 0xf4f1ea, tie: 0x2f3e57, pants: 0x22272e, style: 'short', hair: 0x9c9a98, glasses: true }), 'type', { x: -8.6, z: -5.8, ry: 0, role: 'CEO' });
    bookshelf(S, -10.6, -7.35, 0, 1.8, 2.1, M.darkWood); bookshelf(S, -6.7, -7.35, 0, 1.8, 2.1, M.darkWood);
    chair(S, -9.2, -3.6, PI, { fabric: fabrics.leather }); chair(S, -8.0, -3.6, PI, { fabric: fabrics.leather });
    plant(S, -12.0, -2.8, 1.2);
    // 임원 회의실
    glassRoom(S, 4.6, -7.65, 12.65, -2.4, ['front', 'left'], 'left');
    table(S, 8.4, -5.0, 4.2, 1.3, 0, M.darkWood);
    screen(S, 12.5, 1.55, -5.0, -PI / 2, 2.0, 1.12, 'slides');
    const presenter = { x: 11.4, z: -5.0 };
    new Actor(F, randomLook(F.cfg.accent, { tie: 0x7a2f2f }), 'present', { ...presenter, ry: -PI / 2, boardRy: PI / 2, audRy: -PI / 2, role: '전략 담당' });
    for (const x of [6.8, 8.0, 9.2]) for (const s of [-1, 1]) {
      const p = { x, z: -5.0 + s * 1.0, ry: s < 0 ? 0 : PI };
      chair(S, p.x, p.z, p.ry, { fabric: fabrics.leather });
      if (rand() < 0.75) new Actor(F, randomLook(F.cfg.accent, { tie: rand() < 0.5 ? 0x2f3e57 : null }), 'listen', { ...p, look: presenter, role: pick(['CFO', 'COO', '전략 담당']) });
    }
    // 커피 바
    bar(S, 0, -1.9, 0, 4.0);
    new Actor(F, randomLook(F.cfg.accent, { shirt: 0x3b2f2a, style: 'bun' }), 'barista', { x: 0.7, z: -2.8, ry: 0, role: '바리스타' });
    new Actor(F, randomLook(F.cfg.accent), 'drink', { x: -0.6, z: -0.9, ry: PI, hold: 'cup', look: { x: 0.7, z: -2.8 } });
    // 라운지
    rug(S, -6.0, 3.6, 5.4, 3.8, fabrics.rugGreen);
    const a = sofa(S, -6.0, 2.0, 0, 2.4, fabrics.sofaNavy);
    const b = sofa(S, -6.0, 5.2, PI, 2.4, fabrics.leather);
    coffeeTable(S, -6.0, 3.6, 1.3, 0.7);
    new Actor(F, randomLook(F.cfg.accent), 'talkSeat', { ...a[1], seatH: 0.5, look: b[1] });
    new Actor(F, randomLook(F.cfg.accent), 'talkSeat', { ...b[1], seatH: 0.5, look: a[1] });
    // 탁구대
    const pp = grp(S, 7.0, 3.4);
    add(pp, G.box(2.74, 0.04, 1.525), M.tableGreen, 0, 0.74, 0);
    add(pp, G.box(2.74, 0.002, 0.02), M.white, 0, 0.761, 0);
    add(pp, G.box(0.02, 0.002, 1.525), M.white, 0, 0.761, 0);
    add(pp, G.box(0.02, 0.16, 1.7), std({ color: 0xffffff, roughness: 0.9, transparent: true, opacity: 0.7 }), 0, 0.84, 0).castShadow = false;
    for (const s of [-1, 1]) for (const t of [-1, 1]) add(pp, G.box(0.05, 0.72, 0.05), M.metalDark, s * 1.2, 0.36, t * 0.6);
    const game = { u: 0, side: 0, hitter: 0 };
    const ball = add(F.dyn, G.sph(0.03, 10, 8), std({ color: 0xffffff, roughness: 0.3 }), 0, 1, 3.4);
    const xA = 4.95, xB = 9.05;
    new Actor(F, randomLook(F.cfg.accent), 'pingpong', { x: xA, z: 3.4, ry: PI / 2, hold: 'paddle', holdColor: 0xc0392b, game, side: 0 });
    new Actor(F, randomLook(F.cfg.accent), 'pingpong', { x: xB, z: 3.4, ry: -PI / 2, hold: 'paddle', holdColor: 0x2c3e50, game, side: 1 });
    let gt = 0;
    F.ticks.push((t, dt) => {
      gt += dt / 1.1;
      const leg = Math.floor(gt) % 2, u = gt % 1;
      game.u = u; game.hitter = leg; game.side = 1 - leg;
      const from = leg === 0 ? xA + 0.35 : xB - 0.35, to = leg === 0 ? xB - 0.35 : xA + 0.35;
      const bounceX = from + (to - from) * 0.62;
      let x, y;
      if (u < 0.62) { const k = u / 0.62; x = from + (bounceX - from) * k; y = 1.05 + (0.785 - 1.05) * k + Math.sin(k * PI) * 0.25; }
      else { const k = (u - 0.62) / 0.38; x = bounceX + (to - bounceX) * k; y = 0.785 + (1.05 - 0.785) * k + Math.sin(k * PI) * 0.2; }
      ball.position.set(x, y, 3.4 + Math.sin(gt * 2.3) * 0.25);
    });
    new Actor(F, randomLook(F.cfg.accent), 'walk', {
      x: 11.0, z: 6.6,
      path: [{ x: 11.2, z: 6.6, wait: 2, face: 0 }, { x: -11.2, z: 6.6, wait: 2, face: 0 }],
    });
    plant(S, -12.0, 7.0, 1.4); plant(S, 12.0, 7.0, 1.4); plant(S, 3.2, 6.9, 1.1); plant(S, -2.8, -3.0, 1.0);
  },
];

for (let i = 0; i < NF; i++) makeFloor(i);

// 지붕
const roof = { group: new THREE.Group(), lift: 0, liftTarget: 0 };
{
  const g = roof.group;
  g.position.y = floorY(NF);
  building.add(g);
  const slab = new THREE.Mesh(G.box(W + 0.3, 0.5, D + 0.3), [M.slabSide, M.slabSide, M.roof, M.ceiling, M.slabSide, M.slabSide]);
  slab.position.y = 0.25; slab.castShadow = slab.receiveShadow = true; g.add(slab);
  ceilingLights(g);
  const P = new THREE.Group();
  for (const [w, d, x, z] of [[W + 0.3, 0.25, 0, D / 2 + 0.025], [W + 0.3, 0.25, 0, -D / 2 - 0.025], [0.25, D + 0.3, W / 2 + 0.025, 0], [0.25, D + 0.3, -W / 2 - 0.025, 0]]) {
    add(P, G.box(w, 1.0, d), M.spandrel, x, 1.0, z);
    add(P, G.box(w + 0.04, 0.05, d + 0.04), M.alu, x, 1.52, z);
  }
  // 기계실 · 실외기 · 태양광
  add(P, G.box(7, 3, 5), std({ color: 0xb9bcbd, roughness: 0.6, metalness: 0.3 }), 0, 2.0, -5.0);
  for (let k = 0; k < 12; k++) add(P, G.box(6.6, 0.04, 0.08), M.aluDark, 0, 1.0 + k * 0.22, -2.48, 0.5, 0, 0);
  for (const [x, z] of [[6.4, -4.6], [9.2, -4.6], [6.4, -1.8], [9.2, -1.8]]) {
    add(P, G.rbox(2.2, 1.3, 2.0, 0.05), std({ color: 0xd6d7d4, roughness: 0.5, metalness: 0.2 }), x, 1.15, z);
    add(P, G.cyl(0.5, 0.5, 0.06, 24), M.black, x - 0.5, 1.83, z);
    add(P, G.cyl(0.5, 0.5, 0.06, 24), M.black, x + 0.5, 1.83, z);
  }
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
    const x = -10.4 + c * 1.9, z = -0.8 + r * 1.9;
    add(P, G.box(1.7, 0.04, 1.0), M.solar, x, 1.0, z, -0.42);
    add(P, G.box(0.05, 0.5, 0.05), M.alu, x, 0.75, z - 0.35);
  }
  add(P, G.cyl(1.1, 1.1, 2.2, 24), M.metalWhite, 9.6, 1.6, 4.6);
  g.add(bake(P));
  // 옥상 사인
  const sign = new THREE.Mesh(G.plane(7.6, 1.9), std({ map: toTex(signCanvas('LUMEN', null, { size: 200, spacing: 46 })), transparent: true, alphaTest: 0.4, emissive: 0xffffff, emissiveIntensity: 0.25, roughness: 0.4, side: THREE.DoubleSide }));
  sign.position.set(0, 4.5, -2.45); sign.castShadow = true;
  g.add(sign);
  add(g, G.box(7.0, 0.12, 0.3), M.aluDark, 0, 3.56, -2.6);
}

// 정문 캐노피 + 사인
{
  const g = new THREE.Group(); g.position.y = BASE; building.add(g);
  add(g, G.box(8, 0.35, 3.4), M.aluDark, 0, 3.55, D / 2 + 1.7);
  add(g, G.box(7.6, 0.04, 3.0), M.lightPanel, 0, 3.36, D / 2 + 1.7);
  for (const s of [-1, 1]) add(g, G.cyl(0.02, 0.02, 2.4, 6), M.alu, s * 3.6, 4.6, D / 2 + 2.8, -0.75);
  const sign = new THREE.Mesh(G.plane(5.4, 1.35), std({ map: toTex(signCanvas('LUMEN TOWER', null, { size: 120, spacing: 20 })), transparent: true, alphaTest: 0.4, roughness: 0.3, metalness: 0.7, color: 0xf1e7d0 }));
  sign.position.set(0, 4.05, D / 2 + 3.25); g.add(sign);
  floors[0].canopy = g;
}

/* =========================================================================
   주변 환경
   ========================================================================= */
{
  const E = new THREE.Group();
  const ground = new THREE.Mesh(G.plane(1400, 1400), std({ map: T.grass, roughness: 1 }));
  ground.rotation.x = -PI / 2; ground.position.y = -0.02; ground.receiveShadow = true; scene.add(ground);
  const plaza = new THREE.Mesh(G.plane(76, 52), std({ map: T.pavers, roughness: 0.9 }));
  plaza.rotation.x = -PI / 2; plaza.position.set(0, 0.0, 6); plaza.receiveShadow = true; scene.add(plaza);
  const road = new THREE.Mesh(G.plane(1400, 12), std({ map: T.asphalt, roughness: 0.92 }));
  road.rotation.x = -PI / 2; road.position.set(0, 0.01, 39); road.receiveShadow = true; scene.add(road);
  const road2 = new THREE.Mesh(G.plane(12, 1400), std({ map: toTex(asphaltCanvas(), [1, 120]), roughness: 0.92 }));
  road2.rotation.x = -PI / 2; road2.rotation.z = PI / 2; road2.position.set(-46, 0.008, 0); road2.receiveShadow = true; scene.add(road2);
  // 기단
  add(E, G.box(W + 3.2, BASE, D + 3.2), std({ color: 0xbdb8ae, roughness: 0.6, map: T.concrete }), 0, BASE / 2, 0);
  for (let k = 0; k < 6; k++) add(E, G.box(1.4, 0.05, 4.0), M.white, -5 + k * 2, 0.012, 30.5 + 8.5);
  // 화단 · 나무
  const tree = (x, z, s = 1) => {
    add(E, G.cyl(0.14 * s, 0.2 * s, 3.2 * s, 8), M.bark, x, 1.6 * s, z);
    for (let k = 0; k < 6; k++) {
      add(E, G.ico(1.0, 1), pick([M.tree1, M.tree2, M.tree3]), x + rr(-0.9, 0.9) * s, (3.4 + rr(0, 1.6)) * s, z + rr(-0.9, 0.9) * s, rand(), rand(), 0, s * rr(0.9, 1.4), s * rr(0.8, 1.1), s * rr(0.9, 1.4));
    }
  };
  for (let x = -32; x <= 32; x += 8) { if (Math.abs(x) > 6) tree(x, 28, rr(0.9, 1.15)); }
  for (const z of [-14, -6, 2, 10, 18]) { tree(-34, z, rr(0.9, 1.2)); tree(34, z, rr(0.9, 1.2)); }
  for (const [x, z] of [[-18, 16], [18, 16], [-22, -16], [22, -16]]) {
    add(E, G.rbox(6, 0.6, 2.4, 0.05), std({ color: 0x9a948a, roughness: 0.8 }), x, 0.3, z);
    add(E, G.box(5.6, 0.1, 2.0), M.soil, x, 0.58, z);
    for (let k = 0; k < 7; k++) add(E, G.ico(0.5, 1), pick([M.tree1, M.tree2, M.tree3]), x + rr(-2.4, 2.4), 0.8, z + rr(-0.6, 0.6), 0, 0, 0, 1, 0.7, 1);
    tree(x, z, 0.8);
  }
  // 벤치 · 가로등
  for (const x of [-14, 14]) {
    const g = grp(E, x, 22);
    add(g, G.box(2.2, 0.06, 0.5), M.deskWood, 0, 0.45, 0);
    add(g, G.box(2.2, 0.4, 0.06), M.deskWood, 0, 0.7, -0.22);
    for (const s of [-1, 1]) add(g, G.box(0.06, 0.45, 0.5), M.metalDark, s * 0.9, 0.22, 0);
  }
  for (let x = -36; x <= 36; x += 12) {
    add(E, G.cyl(0.06, 0.08, 6, 8), M.metalDark, x, 3, 32.4);
    add(E, G.box(0.9, 0.12, 0.3), M.metalDark, x + 0.35, 6, 32.4);
  }
  scene.add(bake(E));

  // 원경 빌딩
  const mats = [205, 30, 210, 200].map((h) => {
    const t = toTex(facadeCanvas(h), [1, 1]);
    return std({ map: t, roughness: 0.4, metalness: 0.3, envMapIntensity: 1.2 });
  });
  const roofMat = std({ color: 0x8c8f92, roughness: 0.9 });
  for (let k = 0; k < 44; k++) {
    const a = rand() * PI * 2, r = rr(170, 380);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (z > 30 && Math.abs(x) < 80) continue;
    const w = rr(14, 30), d = rr(14, 30), h = rr(12, 48);
    const mat = pick(mats).clone();
    mat.map = mat.map.clone(); mat.map.repeat.set(w / 14, h / 22); mat.map.wrapS = mat.map.wrapT = THREE.RepeatWrapping;
    const b = new THREE.Mesh(G.box(w, h, d), [mat, mat, roofMat, roofMat, mat, mat]);
    b.position.set(x, h / 2, z); b.rotation.y = rand() * PI;
    b.receiveShadow = true;
    scene.add(b);
  }
}

/* =========================================================================
   하이라이트 · 카메라 · 컨트롤
   ========================================================================= */
const hl = new THREE.Group();
const hlFill = new THREE.Mesh(G.box(W + 0.9, FH - 0.04, D + 0.9), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, depthWrite: false, toneMapped: false }));
const hlEdge = new THREE.LineSegments(new THREE.EdgesGeometry(G.box(W + 0.9, FH - 0.04, D + 0.9)), new THREE.LineBasicMaterial({ color: 0xffffff, toneMapped: false }));
hl.add(hlFill, hlEdge);
hl.visible = false;
scene.add(hl);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = 1.45;
controls.screenSpacePanning = false;
controls.enablePan = false;

const state = { sel: null, hover: null, hoverActor: null };
const OVERVIEW = { target: new THREE.Vector3(0, 15, 0), offset: new THREE.Vector3(40, 18, 58) };

function fitFactor() {
  const a = camera.aspect;
  return a < 1.2 ? clamp(1.25 / a, 1, 2.4) : 1;
}
function viewFor(i) {
  if (i === null) {
    return { target: OVERVIEW.target.clone(), pos: OVERVIEW.target.clone().add(OVERVIEW.offset.clone().multiplyScalar(fitFactor())) };
  }
  const t = new THREE.Vector3(0, floorY(i) + 0.8, 0.4);
  return { target: t, pos: t.clone().add(new THREE.Vector3(9, 18, 22).multiplyScalar(Math.min(2.0, fitFactor()))) };
}
function applyViewOffset() {
  const wide = innerWidth > 760;
  if (wide) {
    const shift = state.sel === null ? 150 : 0;
    camera.setViewOffset(innerWidth, innerHeight, -shift + (state.sel === null ? 0 : 0), 0, innerWidth, innerHeight);
  } else camera.clearViewOffset();
  camera.updateProjectionMatrix();
}

let tween = null;
function flyTo(view, dur = 1.5) {
  tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: view.pos, t1: view.target, s: performance.now(), dur: reduceMotion ? 0.01 : dur };
  controls.enabled = false;
}

/* =========================================================================
   UI
   ========================================================================= */
const listEl = document.getElementById('floorList');
const detailEl = document.getElementById('detail');
const tipEl = document.getElementById('tip');
const hintEl = document.getElementById('hint');
const buttons = [];
for (let i = NF - 1; i >= 0; i--) {
  const f = FLOORS[i], F = floors[i];
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.className = 'fl'; b.type = 'button'; b.dataset.i = i;
  b.style.setProperty('--c', f.accent);
  b.innerHTML = `<span class="num">${f.label}</span><span class="txt"><b>${f.name}</b><small>${f.en}</small></span><span class="cnt"><span class="dot"></span>${F.actors.length}명</span>`;
  b.setAttribute('aria-label', `${f.label} ${f.name}, ${F.actors.length}명`);
  b.addEventListener('click', () => select(i));
  b.addEventListener('mouseenter', () => setHover(i));
  b.addEventListener('mouseleave', () => setHover(null));
  li.appendChild(b); listEl.appendChild(li);
  buttons[i] = b;
}
document.getElementById('overviewBtn').addEventListener('click', () => select(null));
document.getElementById('backBtn').addEventListener('click', () => select(null));
document.getElementById('upBtn').addEventListener('click', () => state.sel !== null && state.sel < NF - 1 && select(state.sel + 1));
document.getElementById('downBtn').addEventListener('click', () => state.sel !== null && state.sel > 0 && select(state.sel - 1));
if (matchMedia('(pointer: coarse)').matches) hintEl.textContent = '층을 탭해 내부 보기 · 드래그로 회전 · 핀치로 확대';

function renderDetail() {
  const i = state.sel;
  detailEl.hidden = i === null;
  document.getElementById('mobileBrand').hidden = i !== null;
  hintEl.hidden = i !== null;
  buttons.forEach((b, k) => { b.classList.toggle('is-active', k === i); b.setAttribute('aria-pressed', k === i); });
  if (i === null) return;
  const f = FLOORS[i], F = floors[i];
  document.getElementById('dNum').textContent = f.label;
  document.getElementById('dNum').style.color = f.accent;
  document.getElementById('dName').textContent = f.name;
  document.getElementById('dEn').textContent = f.en;
  document.getElementById('dDesc').textContent = f.desc;
  document.getElementById('dCount').textContent = `${F.actors.length}명 근무 중`;
  const counts = {};
  F.actors.forEach((a) => (counts[a.activity] = (counts[a.activity] ?? 0) + 1));
  document.getElementById('dChips').innerHTML = Object.entries(counts).sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `<span class="chip">${k} <i>${v}</i></span>`).join('');
  document.getElementById('upBtn').disabled = i === NF - 1;
  document.getElementById('downBtn').disabled = i === 0;
  buttons[i].scrollIntoView({ block: 'nearest', inline: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
}

function select(i) {
  if (i === state.sel) return;
  state.sel = i;
  floors.forEach((F, j) => {
    F.liftTarget = i !== null && j > i ? LIFT : 0;
    F.sides.front.visible = !(i !== null && j === i);
    if (F.canopy) F.canopy.visible = !(i === 0);
  });
  roof.liftTarget = i !== null ? LIFT : 0;
  if (i === null) setShadowFocus(new THREE.Vector3(0, 12, 6), 42);
  else setShadowFocus(new THREE.Vector3(0, floorY(i), 0), 17);
  applyViewOffset();
  flyTo(viewFor(i));
  controls.minDistance = i === null ? 25 : 8;
  controls.maxDistance = i === null ? 170 : 70;
  setHover(null);
  renderDetail();
}

function setHover(i) {
  state.hover = i;
  buttons.forEach((b, k) => b.classList.toggle('is-hover', k === i));
  if (i === null || i === state.sel) { hl.visible = false; return; }
  const F = floors[i];
  hl.visible = true;
  hl.position.set(0, floorY(i) + FH / 2, 0);
  hlFill.material.color.set(FLOORS[i].accent);
  hlEdge.material.color.set(FLOORS[i].accent).multiplyScalar(1.4);
}

/* ---------- 포인터 ---------- */
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let down = null, lastMove = null;
canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved > 6) return;
  const hit = pickAt(e.clientX, e.clientY);
  if (hit.actor) { hit.actor.showBubble(`${hit.actor.name} · ${hit.actor.role}`, 3.5); return; }
  if (hit.floor !== null) select(hit.floor);
});
canvas.addEventListener('pointermove', (e) => { lastMove = e; });
canvas.addEventListener('pointerleave', () => { lastMove = null; setHover(null); tipEl.hidden = true; });

function pickAt(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (state.sel !== null) {
    const F = floors[state.sel];
    const hits = ray.intersectObject(F.dyn, true).filter((h) => h.object.userData.actor);
    if (hits.length) return { actor: hits[0].object.userData.actor, floor: state.sel };
  }
  const live = hitboxes.filter((h) => floors[h.userData.floor].lift < 1);
  const hits = ray.intersectObjects(live, false);
  return { actor: null, floor: hits.length ? hits[0].object.userData.floor : null };
}

function handleHover() {
  if (!lastMove || tween || down) return;
  const e = lastMove; lastMove = null;
  if (e.pointerType === 'touch') return;
  const hit = pickAt(e.clientX, e.clientY);
  if (hit.actor) {
    const a = hit.actor;
    tipEl.innerHTML = `<b>${a.name}</b>${a.role}<small>${a.activity}</small>`;
    tipEl.hidden = false;
    setHover(null);
    canvas.style.cursor = 'pointer';
  } else if (hit.floor !== null && hit.floor !== state.sel) {
    const f = FLOORS[hit.floor];
    tipEl.innerHTML = `<b>${f.label}</b>${f.name}<small>클릭해서 내부 보기 · ${floors[hit.floor].actors.length}명</small>`;
    tipEl.hidden = false;
    setHover(hit.floor);
    canvas.style.cursor = 'pointer';
  } else {
    tipEl.hidden = true;
    setHover(null);
    canvas.style.cursor = 'grab';
  }
  tipEl.style.left = e.clientX + 'px';
  tipEl.style.top = e.clientY + 'px';
  const r = tipEl.getBoundingClientRect();
  if (r.right > innerWidth - 8) tipEl.style.left = (e.clientX - r.width - 28) + 'px';
}

addEventListener('keydown', (e) => {
  if (e.key === 'Escape') select(null);
  else if (e.key === 'ArrowUp') { e.preventDefault(); select(state.sel === null ? 0 : Math.min(NF - 1, state.sel + 1)); }
  else if (e.key === 'ArrowDown') { e.preventDefault(); select(state.sel === null ? NF - 1 : Math.max(0, state.sel - 1)); }
  else if (/^[1-7]$/.test(e.key)) select(Number(e.key) - 1);
});

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  renderer.setSize(innerWidth, innerHeight);
  applyViewOffset();
});

/* =========================================================================
   루프
   ========================================================================= */
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // 위층 들어올리기
  for (const F of [...floors, roof]) {
    F.lift += (F.liftTarget - F.lift) * Math.min(1, dt * 3.2);
    if (Math.abs(F.liftTarget - F.lift) < 0.01) F.lift = F.liftTarget;
    const base = F === roof ? floorY(NF) : floorY(F.i);
    F.group.position.y = base + F.lift;
    F.group.visible = F.lift < LIFT * 0.8;
  }

  // 캐릭터
  for (const F of floors) {
    if (!F.group.visible) continue;
    const focused = state.sel === F.i;
    const near = state.sel === null || focused || Math.abs(state.sel - F.i) <= 1;
    if (!near) continue;
    for (const a of F.actors) a.update(t, dt, focused);
    for (const tick of F.ticks) tick(t, dt);
  }

  if (tween) {
    const k = ease(Math.min(1, (performance.now() - tween.s) / (tween.dur * 1000)));
    camera.position.lerpVectors(tween.p0, tween.p1, k);
    controls.target.lerpVectors(tween.t0, tween.t1, k);
    camera.lookAt(controls.target);
    if (k >= 1) { tween = null; controls.enabled = true; controls.update(); }
  } else {
    controls.update();
  }

  if (hl.visible) hlFill.material.opacity = 0.08 + Math.sin(t * 4) * 0.04;
  handleHover();
  renderer.render(scene, camera);
}

/* ---------- 시작 ---------- */
camera.aspect = innerWidth / innerHeight;
setShadowFocus(new THREE.Vector3(0, 12, 6), 42);
{
  const v = viewFor(null);
  const start = v.pos.clone().sub(v.target).multiplyScalar(1.35).add(v.target).add(new THREE.Vector3(-30, 6, 0));
  camera.position.copy(start);
  controls.target.copy(v.target);
  applyViewOffset();
  controls.minDistance = 25; controls.maxDistance = 170;
  flyTo(v, 2.6);
}
renderDetail();
renderer.setAnimationLoop(frame);
requestAnimationFrame(() => requestAnimationFrame(() => loadingEl.classList.add('done')));
