// 양순장: 털 후드를 쓴 대학생 아기 양 순장 (three.js 기본 도형으로 만든 3D 피규어풍 오리지널 캐릭터)
import * as THREE from 'three';

const C = {
  face: 0xf8e8d6,
  muzzle: 0xfbefe2,
  wool: 0xfffdf8,
  woolShade: 0xf3ece2,
  earIn: 0xf4a9b6,
  blush: 0xf78fa0,
  eye: 0x2a1f1a,
  suit: 0x26335c,
  suitDark: 0x1c2647,
  shirt: 0xfafafa,
  tie: 0x8e2f3b,
  gold: 0xe2b44f,
  hoof: 0x5a463a,
  staff: 0xa8774a,
  wood: 0xb98a5e,
  woodDark: 0x8d6440,
  paper: 0xfffdf7,
  ipad: 0x9aa3b2,
  screen: 0xcfe2fb,
  phone: 0x2e2e36,
  band: 0xd8454f,
  pencil: 0xf2c94c,
  santa: 0xd23b3b,
  scarf: 0xc83a3a,
  scarf2: 0x2f7a4d,
};

const vinyl = (color, o = {}) => new THREE.MeshPhysicalMaterial({
  color, roughness: 0.36, clearcoat: 0.6, clearcoatRoughness: 0.32, ...o,
});
const fabric = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function ball(r, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = mesh(new THREE.SphereGeometry(r, 36, 24), mat, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}
const capsule = (r, len, mat) => mesh(new THREE.CapsuleGeometry(r, len, 10, 24), mat);
function arc(r, tube, mat, angle = Math.PI) {
  return mesh(new THREE.TorusGeometry(r, tube, 8, 24, angle), mat);
}

function buildHead(M) {
  const head = new THREE.Group();
  const u = head.userData;

  // 얼굴 + 동그란 주둥이
  head.add(ball(0.5, M.face, 0, 0.55, 0.1, 0.96, 0.9, 0.86));
  head.add(ball(0.27, M.muzzle, 0, 0.38, 0.4, 1.15, 0.78, 0.72));

  // 축 처진 귀
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(0.47 * s, 0.6, 0.06);
    ear.add(ball(0.2, M.face, 0.2 * s, 0, 0, 1.2, 0.5, 0.55));
    ear.add(ball(0.13, M.earIn, 0.21 * s, -0.01, 0.07, 1.12, 0.42, 0.3));
    ear.rotation.z = -0.55 * s;
    head.add(ear);
    u[s < 0 ? 'earL' : 'earR'] = ear;
  }

  // 털 후드: 얼굴 앞쪽만 비워 두고 머리·볼·뒤통수를 감싼다
  const wool = new THREE.Group();
  const N = 90;
  for (let i = 0; i < N; i++) {
    const y = 1 - (i / (N - 1)) * 2;
    const rr = Math.sqrt(1 - y * y);
    const th = i * 2.399963;
    const d = new THREE.Vector3(Math.cos(th) * rr, y, Math.sin(th) * rr);
    if (d.y < -0.25) continue; // 아래쪽은 목 털로 따로
    if (d.z > 0.05 && d.y < 0.62 && Math.abs(d.x) < 0.86) continue; // 얼굴 창
    if (d.y < 0.35 && Math.abs(d.x) > 0.55 && d.z > -0.3) continue; // 귀 자리
    const r = 0.14 + ((i * 37) % 5) * 0.007;
    wool.add(ball(r, i % 3 ? M.wool : M.woolShade, d.x * 0.5, 0.64 + d.y * 0.5, d.z * 0.46 - 0.04));
  }
  // 이마 앞머리 몽글이
  for (const [x, y, r] of [[-0.22, 0.93, 0.13], [-0.07, 0.98, 0.14], [0.08, 0.98, 0.14], [0.23, 0.93, 0.13]]) {
    wool.add(ball(r, M.wool, x, y, 0.27));
  }
  // 정수리 곱슬 (트레이드마크)
  const curl = arc(0.09, 0.055, M.wool, Math.PI * 1.6);
  curl.position.set(0.04, 1.2, 0.1);
  curl.rotation.set(0.3, 0, 0.6);
  wool.add(curl, ball(0.1, M.wool, -0.05, 1.13, 0.06));
  head.add(wool);

  // 눈: 뜬 눈 / 감은 눈 / 웃는 눈(^^)
  const open = new THREE.Group();
  const closed = new THREE.Group();
  const happy = new THREE.Group();
  for (const s of [-1, 1]) {
    open.add(ball(0.1, M.eye, 0.16 * s, 0.56, 0.47, 0.85, 1.05, 0.5));
    open.add(ball(0.036, M.white, 0.16 * s + 0.035, 0.6, 0.52));
    open.add(ball(0.016, M.white, 0.16 * s - 0.03, 0.52, 0.52));
    const c = arc(0.065, 0.016, M.eye);
    c.position.set(0.16 * s, 0.54, 0.5);
    c.rotation.z = Math.PI;
    closed.add(c);
    const h = arc(0.065, 0.018, M.eye);
    h.position.set(0.16 * s, 0.52, 0.5);
    happy.add(h);
  }
  closed.visible = false;
  happy.visible = false;
  head.add(open, closed, happy);
  Object.assign(u, { eyesOpen: open, eyesClosed: closed, eyesHappy: happy });

  // 볼터치
  for (const s of [-1, 1]) {
    const b = ball(0.08, M.blush, 0.3 * s, 0.42, 0.4, 1.3, 0.7, 0.35);
    b.castShadow = false;
    head.add(b);
  }

  // 입 ω
  const mouth = new THREE.Group();
  for (const s of [-1, 1]) {
    const m = arc(0.034, 0.012, M.eye);
    m.position.set(0.034 * s, 0.33, 0.6);
    m.rotation.z = Math.PI;
    mouth.add(m);
  }
  head.add(mouth);
  u.mouth = mouth;

  // 시험공부 머리띠
  const band = arc(0.5, 0.05, M.band, 2.2);
  band.position.set(0, 0.9, 0.02);
  band.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 1.1);
  band.scale.set(1.05, 1.05, 1);
  band.visible = false;
  head.add(band);
  u.band = band;

  // 산타 모자 (계절 옷)
  const hat = new THREE.Group();
  const cone = mesh(new THREE.ConeGeometry(0.34, 0.55, 32), M.santa, 0, 0.27, 0);
  hat.add(cone);
  const brim = mesh(new THREE.TorusGeometry(0.34, 0.08, 12, 32), M.wool, 0, 0, 0);
  brim.rotation.x = Math.PI / 2;
  hat.add(brim, ball(0.08, M.wool, 0.02, 0.56, 0));
  hat.position.set(0.06, 1.06, 0.0);
  hat.scale.setScalar(1.15);
  hat.rotation.z = -0.3;
  hat.visible = false;
  head.add(hat);
  u.hat = hat;

  // 비니 (그래놀라 코어)
  const beanie = new THREE.Group();
  const cap = mesh(new THREE.SphereGeometry(0.56, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.beanie, 0, 0, 0);
  cap.scale.set(1.08, 0.95, 1.02);
  const cuff = mesh(new THREE.TorusGeometry(0.56, 0.07, 10, 36), M.beanie, 0, 0.02, 0);
  cuff.rotation.x = Math.PI / 2;
  cuff.scale.set(1.08, 1.02, 1);
  beanie.add(cap, cuff);
  beanie.position.set(0, 0.82, -0.02);
  beanie.rotation.x = -0.2;
  beanie.scale.setScalar(0.96);
  beanie.visible = false;
  head.add(beanie);
  u.beanie = beanie;
  return head;
}

function buildTorso(M) {
  const torso = new THREE.Group();
  // 대학생 후드티 (남색)
  const body = capsule(0.38, 0.14, M.suit);
  body.scale.set(1.08, 1, 0.9);
  body.position.y = 0.34;
  torso.add(body);
  // 밑단 고무단
  const hem = mesh(new THREE.TorusGeometry(0.36, 0.045, 10, 32), M.suitDark, 0, 0.06, 0);
  hem.rotation.x = Math.PI / 2;
  hem.scale.set(1.08, 0.9, 1);
  torso.add(hem);
  // 캥거루 주머니
  const pocket = mesh(new THREE.BoxGeometry(0.36, 0.16, 0.06), M.suitDark, 0, 0.24, 0.31);
  pocket.rotation.x = -0.18;
  torso.add(pocket);
  // 등 뒤로 넘긴 후드
  const hood = mesh(new THREE.TorusGeometry(0.22, 0.09, 12, 24, Math.PI), M.suit, 0, 0.72, -0.2);
  hood.rotation.set(-0.5, 0, Math.PI);
  torso.add(hood);
  // 후드 끈
  const cords = new THREE.Group();
  for (const s of [-1, 1]) {
    const cord = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.2, 8), M.shirt, 0.07 * s, 0.6, 0.33);
    cord.rotation.x = -0.25;
    cords.add(cord, ball(0.022, M.shirt, 0.07 * s, 0.49, 0.36));
  }
  torso.add(cords);

  // 쿼터집·패딩·바람막이용 스탠드 칼라와 지퍼
  const collar = mesh(new THREE.CylinderGeometry(0.27, 0.3, 0.14, 32, 1, true), M.suit, 0, 0.78, -0.01);
  collar.scale.set(1.05, 1, 0.9);
  collar.material = M.suit;
  const zip = new THREE.Group();
  zip.add(mesh(new THREE.BoxGeometry(0.025, 0.34, 0.02), M.zip, 0, 0.64, 0.335));
  zip.add(mesh(new THREE.BoxGeometry(0.04, 0.06, 0.03), M.zip, 0, 0.8, 0.27));
  const fullZip = mesh(new THREE.BoxGeometry(0.022, 0.62, 0.02), M.zip, 0, 0.42, 0.345);
  // 경량 패딩 퀼팅 라인
  const quilt = new THREE.Group();
  for (const y of [0.16, 0.32, 0.48, 0.64]) {
    const q = mesh(new THREE.TorusGeometry(0.4 - Math.abs(y - 0.4) * 0.15, 0.03, 8, 40), M.suitDark, 0, y, 0);
    q.rotation.x = Math.PI / 2;
    q.scale.set(1.08, 0.9, 1);
    quilt.add(q);
  }
  // 반팔티 목선 (체크 셔츠 안에)
  const tee = mesh(new THREE.TorusGeometry(0.16, 0.035, 8, 24), M.shirt, 0, 0.78, 0.12);
  tee.rotation.x = Math.PI / 2 - 0.35;
  // 셔츠 단추
  const buttons = new THREE.Group();
  for (const y of [0.6, 0.46, 0.32, 0.18]) buttons.add(ball(0.022, M.shirt, 0, y, 0.35));
  torso.add(collar, zip, fullZip, quilt, tee, buttons);
  // 작은 십자가 목걸이
  const chain = mesh(new THREE.TorusGeometry(0.1, 0.006, 6, 24, Math.PI), M.gold, 0, 0.7, 0.3);
  chain.rotation.set(-0.2, 0, Math.PI);
  torso.add(chain);
  const cross = new THREE.Group();
  cross.add(mesh(new THREE.BoxGeometry(0.022, 0.07, 0.016), M.gold));
  cross.add(mesh(new THREE.BoxGeometry(0.05, 0.02, 0.016), M.gold, 0, 0.012, 0));
  cross.position.set(0, 0.57, 0.33);
  torso.add(cross);
  // 백팩
  const pack = capsule(0.2, 0.14, M.bag);
  pack.scale.set(1.25, 1, 0.6);
  pack.position.set(0, 0.38, -0.36);
  torso.add(pack, mesh(new THREE.BoxGeometry(0.26, 0.12, 0.05), M.bagDark, 0, 0.3, -0.47));
  for (const s of [-1, 1]) {
    const strap = mesh(new THREE.BoxGeometry(0.06, 0.42, 0.03), M.bagDark, 0.2 * s, 0.5, 0.3);
    strap.rotation.x = -0.2;
    strap.rotation.z = 0.12 * s;
    torso.add(strap);
  }

  // 동글한 꼬리 (백팩 아래로 살짝)
  torso.add(ball(0.12, M.wool, 0, 0.06, -0.33));
  // 목 털
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    torso.add(ball(0.11, i % 2 ? M.wool : M.woolShade, Math.sin(a) * 0.3, 0.78, Math.cos(a) * 0.24 - 0.02));
  }

  // 목도리 (계절 옷)
  const scarf = new THREE.Group();
  const ring = mesh(new THREE.TorusGeometry(0.31, 0.08, 12, 32), M.scarf, 0, 0.8, 0);
  ring.rotation.x = Math.PI / 2;
  ring.scale.set(1, 0.82, 1);
  const tail = mesh(new THREE.BoxGeometry(0.12, 0.3, 0.05), M.scarf, 0.16, 0.62, 0.3);
  tail.rotation.z = 0.15;
  const stripe = mesh(new THREE.BoxGeometry(0.125, 0.04, 0.055), M.scarf2, 0.15, 0.52, 0.3);
  stripe.rotation.z = 0.15;
  scarf.add(ring, tail, stripe);
  scarf.visible = false;
  torso.add(scarf);

  // 수련회 이름표
  const tag = new THREE.Group();
  tag.add(mesh(new THREE.BoxGeometry(0.17, 0.11, 0.02), M.paper));
  tag.add(mesh(new THREE.BoxGeometry(0.17, 0.025, 0.022), M.tie, 0, 0.045, 0));
  tag.position.set(0.2, 0.46, 0.33);
  tag.rotation.y = 0.35;
  tag.visible = false;
  torso.add(tag);

  torso.userData = { scarf, tag, hood, cords, pocket, hem, collar, zip, fullZip, quilt, tee, buttons };
  return torso;
}

function buildArm(M, s) {
  const arm = new THREE.Group();
  arm.position.set(0.38 * s, 0.62, 0);
  const sleeve = capsule(0.1, 0.2, M.suit);
  sleeve.position.y = -0.15;
  arm.add(sleeve, ball(0.095, M.face, 0, -0.33, 0));
  return arm;
}

function buildLeg(M, s) {
  const leg = new THREE.Group();
  leg.position.set(0.16 * s, 0.26, 0);
  const pant = capsule(0.12, 0.06, M.jeans);
  pant.position.y = -0.08;
  leg.add(pant, ball(0.12, M.sneaker, 0, -0.19, 0.04, 1, 0.7, 1.2), mesh(new THREE.BoxGeometry(0.2, 0.03, 0.26), M.sole, 0, -0.26, 0.05));
  return leg;
}

function buildStaff(M) {
  // 목자 지팡이: 손에서 아래로 땅까지, 위로 갈고리
  // 순모임 교재: 노란 표지의 작은 책 (옆구리에 끼고 다닌다)
  const book = new THREE.Group();
  book.add(mesh(new THREE.BoxGeometry(0.26, 0.32, 0.05), M.bookCover));
  const pages = mesh(new THREE.BoxGeometry(0.245, 0.3, 0.042), M.paper, 0.012, 0, 0);
  book.add(pages);
  book.add(mesh(new THREE.BoxGeometry(0.02, 0.32, 0.054), M.bookSpine, -0.125, 0, 0));
  book.rotation.set(0.05, 0.55, 0.1);
  book.position.set(-0.02, 0.06, 0.1);
  book.scale.setScalar(1.15);
  const holder = new THREE.Group();
  holder.add(book);
  return holder;
}

function buildProps(M) {
  const ipad = new THREE.Group();
  ipad.add(mesh(new THREE.BoxGeometry(0.46, 0.33, 0.03), M.ipad));
  const scr = mesh(new THREE.PlaneGeometry(0.41, 0.28), M.screen, 0, 0, 0.017);
  scr.castShadow = false;
  ipad.add(scr);

  const phone = new THREE.Group();
  phone.add(mesh(new THREE.BoxGeometry(0.09, 0.18, 0.025), M.phone));

  const desk = new THREE.Group();
  desk.add(mesh(new THREE.BoxGeometry(1.4, 0.07, 0.6), M.wood, 0, 0.55, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) desk.add(mesh(new THREE.BoxGeometry(0.07, 0.55, 0.07), M.woodDark, 0.62 * sx, 0.27, 0.24 * sz));
  for (const s of [-1, 1]) {
    const page = mesh(new THREE.BoxGeometry(0.28, 0.012, 0.36), M.paper, 0.145 * s, 0.595, 0.05);
    page.rotation.z = 0.08 * s;
    desk.add(page);
  }
  desk.add(mesh(new THREE.BoxGeometry(0.32, 0.11, 0.24), M.tie, -0.46, 0.64, -0.05));
  const b2 = mesh(new THREE.BoxGeometry(0.28, 0.08, 0.22), M.suit, -0.46, 0.73, -0.05);
  b2.rotation.y = 0.2;
  desk.add(b2);

  const pencil = mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.24, 10), M.pencil);
  const sweat = ball(0.045, M.sweat, 0, 0, 0, 0.8, 1.2, 0.6);
  return { ipad, phone, desk, pencil, sweat };
}

// ---------- 옷장 ----------
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
let checkTex, nordicTex, knitTex;
const textures = {
  check: () => (checkTex ||= canvasTexture(256, 256, (g, w) => {
    g.fillStyle = '#b8333a'; g.fillRect(0, 0, w, w);
    g.globalAlpha = 0.55;
    g.fillStyle = '#1f2a4a';
    for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 20, 0, 18, w); g.fillRect(0, i * 64 + 20, w, 18); }
    g.globalAlpha = 0.5; g.fillStyle = '#f2e6d0';
    for (let i = 0; i < 4; i++) { g.fillRect(i * 64 + 50, 0, 3, w); g.fillRect(0, i * 64 + 50, w, 3); }
  })),
  nordic: () => (nordicTex ||= canvasTexture(256, 256, (g, w, h) => {
    g.fillStyle = '#3f5e45'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#efe7d6';
    g.fillRect(0, 40, w, 50);
    g.fillStyle = '#3f5e45';
    for (let x = 0; x < w; x += 32) {
      g.beginPath(); g.moveTo(x, 65); g.lineTo(x + 16, 46); g.lineTo(x + 32, 65); g.lineTo(x + 16, 84); g.closePath(); g.fill();
    }
    g.fillStyle = '#c98f2e';
    for (let x = 8; x < w; x += 16) g.fillRect(x, 100, 6, 6);
    g.fillStyle = '#efe7d6';
    for (let x = 0; x < w; x += 16) g.fillRect(x, 28, 8, 4);
  })),
  knit: () => (knitTex ||= canvasTexture(128, 128, (g, w, h) => {
    g.fillStyle = '#ede3d2'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(160,140,110,0.25)';
    for (let x = 0; x < w; x += 8) g.fillRect(x, 0, 3, h);
  })),
};
const COSTUMES = {
  hoodie: { label: '남색 후드티', top: 0x2c3c6b, trim: 0x22305a, parts: ['hood', 'cords', 'pocket', 'hem'] },
  puffer: { label: '모카 경량 패딩', top: 0x8b6b55, trim: 0x6e5242, rough: 0.45, parts: ['collar', 'fullZip', 'quilt'], zipColor: 0x3a2c22 },
  quarterzip: { label: '크림 쿼터집 니트', top: 0xffffff, trim: 0xd9ccb7, texture: textures.knit, parts: ['collar', 'zip', 'hem'], zipColor: 0x8a7a66 },
  granola: { label: '그래놀라 코어', top: 0xffffff, trim: 0x34503a, texture: textures.nordic, parts: ['hem', 'beanie'] },
  gorp: { label: '고프코어 바람막이', top: 0x23262b, trim: 0x1a1c20, rough: 0.35, parts: ['hood', 'collar', 'fullZip'], zipColor: 0xb8d438 },
  check: { label: '레드 체크 셔츠', top: 0xffffff, trim: 0x8e2a30, texture: textures.check, parts: ['tee', 'buttons'] },
};
export const COSTUME_LIST = Object.entries(COSTUMES).map(([key, c]) => ({ key, label: c.label }));

export function createSheep() {
  const M = {
    face: vinyl(C.face),
    muzzle: vinyl(C.muzzle),
    wool: vinyl(C.wool, { roughness: 0.62, clearcoat: 0.18 }),
    woolShade: vinyl(C.woolShade, { roughness: 0.66, clearcoat: 0.15 }),
    earIn: vinyl(C.earIn),
    blush: new THREE.MeshStandardMaterial({ color: C.blush, roughness: 0.9, transparent: true, opacity: 0.8 }),
    eye: vinyl(C.eye, { roughness: 0.12, clearcoat: 1 }),
    white: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    suit: fabric(0x2c3c6b),
    zip: new THREE.MeshStandardMaterial({ color: 0xc9c9cf, metalness: 0.6, roughness: 0.35 }),
    beanie: fabric(0xc98f2e, { roughness: 0.9 }),
    jeans: fabric(0x5b7fb3),
    sneaker: vinyl(0xfbfbf7, { roughness: 0.5 }),
    sole: vinyl(0xd9d2c5),
    bag: fabric(0xd9a04a, { roughness: 0.7 }),
    bagDark: fabric(0x8a5a2b, { roughness: 0.7 }),
    suitDark: fabric(0x22305a),
    shirt: fabric(C.shirt, { roughness: 0.6 }),
    tie: fabric(C.tie, { roughness: 0.55 }),
    gold: new THREE.MeshStandardMaterial({ color: C.gold, metalness: 0.75, roughness: 0.3 }),
    hoof: vinyl(C.hoof),
    staff: vinyl(C.staff, { clearcoat: 0.35, roughness: 0.5 }),
    wood: vinyl(C.wood, { clearcoat: 0.3, roughness: 0.55 }),
    woodDark: vinyl(C.woodDark, { clearcoat: 0.2, roughness: 0.6 }),
    paper: fabric(C.paper, { roughness: 0.7 }),
    bookCover: vinyl(0xf3dc3c, { roughness: 0.45, clearcoat: 0.3 }),
    bookSpine: vinyl(0xe0c52a, { roughness: 0.5 }),
    ipad: vinyl(C.ipad, { metalness: 0.4, roughness: 0.3 }),
    screen: new THREE.MeshStandardMaterial({ color: C.screen, emissive: 0x8fb4e8, emissiveIntensity: 0.5, roughness: 0.2 }),
    phone: vinyl(C.phone, { roughness: 0.2, clearcoat: 1 }),
    band: fabric(C.band, { roughness: 0.6 }),
    pencil: vinyl(C.pencil),
    sweat: vinyl(0xa9d8f5, { transparent: true, opacity: 0.85, roughness: 0.05 }),
    santa: fabric(C.santa, { roughness: 0.75 }),
    scarf: fabric(C.scarf),
    scarf2: fabric(C.scarf2),
  };

  const root = new THREE.Group();
  const figure = new THREE.Group();
  root.add(figure);

  const legL = buildLeg(M, -1);
  const legR = buildLeg(M, 1);
  const torso = buildTorso(M);
  torso.position.y = 0.2;
  const armL = buildArm(M, -1);
  const armR = buildArm(M, 1);
  torso.add(armL, armR);
  const head = buildHead(M);
  head.position.y = 0.74;
  head.scale.setScalar(1.1);
  torso.add(head);
  figure.add(legL, legR, torso);

  const staff = buildStaff(M);
  armL.add(staff);
  staff.position.set(0, -0.33, 0.06);

  const props = buildProps(M);
  armR.add(props.phone);
  props.phone.position.set(0.02, -0.42, 0.06);
  torso.add(props.ipad);
  root.add(props.desk);
  armR.add(props.pencil);
  props.pencil.position.set(0, -0.42, 0.06);
  head.add(props.sweat);
  props.sweat.position.set(0.5, 0.86, 0.32);

  const hu = head.userData;
  const tu = torso.userData;
  const parts = { figure, torso, head, armL, armR, legL, legR, staff, props };
  let facing = 0;
  let outfit = { hat: false, scarf: false, nametag: false };

  function reset() {
    figure.position.set(0, 0, 0);
    figure.rotation.set(0, 0, 0);
    torso.rotation.set(0, 0, 0);
    torso.scale.set(1, 1, 1);
    head.rotation.set(0, 0, 0);
    armL.rotation.set(0, 0, -0.15);
    armR.rotation.set(0, 0, 0.15);
    for (const l of [legL, legR]) l.rotation.set(0, 0, 0);
    for (const k of Object.keys(props)) props[k].visible = false;
    staff.visible = true;
    staff.rotation.set(0, 0, 0);
    hu.eyesOpen.visible = true;
    hu.eyesClosed.visible = false;
    hu.eyesHappy.visible = false;
    hu.band.visible = false;
    hu.mouth.scale.set(1, 1, 1);
    hu.earL.rotation.z = 0.55;
    hu.earR.rotation.z = -0.55;
    hu.hat.visible = outfit.hat;
    tu.scarf.visible = outfit.scarf;
    tu.tag.visible = outfit.nametag;
  }

  function sit() {
    figure.position.y = -0.16;
    legL.rotation.x = -1.35;
    legR.rotation.x = -1.35;
    staff.visible = false;
  }

  const blink = (t) => {
    if (Math.sin(t * 1.3) > 0.985) { hu.eyesOpen.visible = false; hu.eyesClosed.visible = true; }
  };

  const poses = {
    idle() {},
    walk(t) {
      const w = t * 7;
      legL.rotation.x = Math.sin(w) * 0.55;
      legR.rotation.x = -Math.sin(w) * 0.55;
      armL.rotation.x = -Math.sin(w) * 0.25;
      armR.rotation.x = Math.sin(w) * 0.45;
      figure.position.y = Math.abs(Math.sin(w)) * 0.05;
      torso.rotation.z = Math.sin(w) * 0.04;
      head.rotation.z = Math.sin(w) * 0.05;
      hu.earL.rotation.z = 0.55 + Math.sin(w) * 0.18;
      hu.earR.rotation.z = -0.55 + Math.sin(w) * 0.18;
    },
    encourage(t) {
      armR.rotation.set(0.47, 0, 2.58 + Math.sin(t * 6) * 0.22);
      head.rotation.z = -0.12 + Math.sin(t * 2) * 0.03;
    },
    ipad(t) {
      sit();
      props.ipad.visible = true;
      props.ipad.position.set(0, 0.36, 0.48);
      props.ipad.rotation.set(0.9, Math.PI, 0);
      armL.rotation.set(-1.1, 0, -0.35);
      armR.rotation.set(-1.1, 0, 0.35);
      head.rotation.x = 0.3 + Math.sin(t * 1.5) * 0.05;
      head.rotation.z = Math.sin(t * 0.7) * 0.06;
    },
    study(t) {
      sit();
      figure.position.z = -0.12;
      props.desk.visible = true;
      props.desk.position.set(0, -0.06, 0.36);
      hu.band.visible = true;
      props.pencil.visible = true;
      armL.rotation.set(-1.2, 0, -0.3);
      armR.rotation.set(-1.15 + Math.sin(t * 9) * 0.06, 0, 0.3 + Math.cos(t * 9) * 0.06);
      head.rotation.x = 0.3;
      head.rotation.z = Math.sin(t * 0.8) * 0.05;
      props.sweat.visible = Math.sin(t * 0.9) > 0.2;
    },
    phone(t) {
      props.phone.visible = true;
      props.phone.rotation.set(0, 0, 0.15);
      armR.rotation.set(0.72, 0, 2.9);
      head.rotation.z = -0.2;
      head.rotation.x = Math.sin(t * 3) * 0.04;
      hu.mouth.scale.y = 1 + Math.abs(Math.sin(t * 10)) * 0.8;
    },
    rest(t) {
      // 뽀모도로 휴식: 책상에 앉은 채로 기지개
      sit();
      figure.position.z = -0.12;
      props.desk.visible = true;
      props.desk.position.set(0, -0.06, 0.36);
      hu.eyesOpen.visible = false;
      hu.eyesHappy.visible = true;
      const s = (Math.sin(t * 0.9) + 1) / 2;
      armL.rotation.set(0.1, 0, -2.2 - s * 0.6);
      armR.rotation.set(0.1, 0, 2.2 + s * 0.6);
      head.rotation.x = -0.12;
      head.rotation.z = Math.sin(t * 0.9) * 0.08;
    },
    sleep(t) {
      sit();
      hu.eyesOpen.visible = false;
      hu.eyesClosed.visible = true;
      head.rotation.x = 0.25 + Math.max(0, Math.sin(t * 1.2)) * 0.2;
      head.rotation.z = 0.12;
      armL.rotation.set(-0.6, 0, -0.1);
      armR.rotation.set(-0.6, 0, 0.1);
    },
    happy(t) {
      hu.eyesOpen.visible = false;
      hu.eyesHappy.visible = true;
      figure.position.y = Math.abs(Math.sin(t * 9)) * 0.06;
      hu.earL.rotation.z = 0.55 + Math.sin(t * 14) * 0.35;
      hu.earR.rotation.z = -0.55 - Math.sin(t * 14) * 0.35;
      head.rotation.z = Math.sin(t * 4) * 0.08;
    },
    celebrate(t) {
      hu.eyesOpen.visible = false;
      hu.eyesHappy.visible = true;
      figure.position.y = Math.abs(Math.sin(t * 6)) * 0.16;
      armL.rotation.set(0.2, 0, -2.6 - Math.sin(t * 12) * 0.15);
      armR.rotation.set(0.2, 0, 2.6 + Math.sin(t * 12) * 0.15);
      staff.rotation.set(0, 0, 0.1);
    },
  };

  function setPose(action, t) {
    reset();
    const breathe = 1 + Math.sin(t * 2.2) * 0.012;
    torso.scale.set(1 / Math.sqrt(breathe), breathe, 1);
    if (!['sleep', 'happy', 'celebrate'].includes(action)) blink(t);
    (poses[action] || poses.idle)(t);
    figure.rotation.y = facing;
  }

  function setFacing(dir) {
    facing = dir * 0.95;
  }

  const costume = { name: 'hoodie' };
  function applyCostume() {
    const c = COSTUMES[costume.name] || COSTUMES.hoodie;
    M.suit.color.setHex(c.top);
    M.suit.map = c.texture ? c.texture() : null;
    M.suit.roughness = c.rough ?? 0.85;
    M.suit.needsUpdate = true;
    M.suitDark.color.setHex(c.trim);
    M.zip.color.setHex(c.zipColor ?? 0xc9c9cf);
    const show = new Set(c.parts);
    for (const k of ['hood', 'cords', 'pocket', 'hem', 'collar', 'zip', 'fullZip', 'quilt', 'tee', 'buttons']) tu[k].visible = show.has(k);
    hu.beanie.visible = show.has('beanie') && !outfit.hat;
  }
  function setCostume(name) {
    costume.name = COSTUMES[name] ? name : 'hoodie';
    applyCostume();
  }

  function setOutfit(o) {
    outfit = { ...outfit, ...o };
    applyCostume();
  }

  applyCostume();
  return { root, parts, setPose, setFacing, setOutfit, setCostume };
}
