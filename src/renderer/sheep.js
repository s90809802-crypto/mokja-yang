// 목자 양: 3D 피규어풍 오리지널 캐릭터 (three.js 기본 도형으로 구성)
import * as THREE from 'three';

const COLORS = {
  skin: 0xf3cba6,
  wool: 0xfffcf6,
  woolShade: 0xf4ede2,
  earIn: 0xf3b3bd,
  blush: 0xf59aa8,
  eye: 0x2b211c,
  brow: 0x8a6a55,
  suit: 0x26335c,
  suitDark: 0x1c2647,
  shirt: 0xfafafa,
  tie: 0x8e2f3b,
  gold: 0xe2b44f,
  hoof: 0x4a3a32,
  wood: 0xb98a5e,
  woodDark: 0x8d6440,
  paper: 0xfffdf7,
  ipad: 0x9aa3b2,
  screen: 0xcfe2fb,
  phone: 0x2e2e36,
  band: 0xd8454f,
  pencil: 0xf2c94c,
};

function vinyl(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color, roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.35, sheen: 0.2, ...opts,
  });
}
function fabric(color, opts = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.82, metalness: 0, ...opts });
}

function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

function ellipsoid(r, sx, sy, sz, mat) {
  const m = mesh(new THREE.SphereGeometry(r, 40, 28), mat);
  m.scale.set(sx, sy, sz);
  return m;
}

function capsule(r, len, mat) {
  return mesh(new THREE.CapsuleGeometry(r, len, 10, 24), mat);
}

function buildHead(M) {
  const head = new THREE.Group();

  // 귀 (양옆으로 살짝 처진 타원)
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(0.56 * s, 0.6, -0.02);
    ear.rotation.z = -0.35 * s;
    const outer = ellipsoid(0.2, 1.15, 0.48, 0.5, M.skin);
    outer.position.x = 0.12 * s;
    const inner = ellipsoid(0.13, 1.1, 0.4, 0.3, M.earIn);
    inner.position.set(0.13 * s, -0.005, 0.06);
    ear.add(outer, inner);
    ear.userData.side = s;
    head.add(ear);
    head.userData[s < 0 ? 'earL' : 'earR'] = ear;
  }

  // 얼굴
  const face = ellipsoid(0.56, 1.08, 0.96, 0.92, M.skin);
  face.position.y = 0.55;
  head.add(face);

  // 털 구름 (머리 위·뒤를 감싸는 구들)
  const wool = new THREE.Group();
  const spots = [];
  for (let ring = 0; ring < 3; ring++) {
    const elev = 0.55 + ring * 0.33; // 위도 (라디안)
    const count = [11, 9, 5][ring];
    for (let i = 0; i < count; i++) {
      const az = (i / count) * Math.PI * 2 + ring * 0.4;
      spots.push([elev, az, [0.2, 0.21, 0.22][ring]]);
    }
  }
  spots.push([Math.PI / 2, 0, 0.24]);
  for (const [elev, az, r] of spots) {
    const front = Math.cos(az) > 0.55 && elev < 0.95; // 얼굴 앞쪽 아래는 비움
    if (front) continue;
    const R = 0.56;
    const x = Math.cos(elev) * Math.sin(az) * R * 1.08;
    const z = Math.cos(elev) * Math.cos(az) * R * 0.92;
    const y = 0.55 + Math.sin(elev) * R * 0.96;
    const puff = mesh(new THREE.SphereGeometry(r, 28, 20), (Math.round(az * 10) % 2) ? M.wool : M.woolShade, x, y, z);
    wool.add(puff);
  }
  // 앞머리 몽글이
  for (const [x, y, r] of [[-0.2, 1.02, 0.17], [0.0, 1.07, 0.19], [0.2, 1.02, 0.17], [-0.36, 0.92, 0.14], [0.36, 0.92, 0.14]]) {
    wool.add(mesh(new THREE.SphereGeometry(r, 28, 20), M.wool, x, y, 0.33));
  }
  head.add(wool);

  // 눈 (뜬 눈 / 감은 눈)
  const eyesOpen = new THREE.Group();
  const eyesClosed = new THREE.Group();
  for (const s of [-1, 1]) {
    const eye = ellipsoid(0.075, 0.9, 1.1, 0.6, M.eye);
    eye.position.set(0.2 * s, 0.53, 0.5);
    const hl = mesh(new THREE.SphereGeometry(0.022, 12, 8), M.white, 0.2 * s + 0.022, 0.565, 0.54);
    eyesOpen.add(eye, hl);
    const closed = mesh(new THREE.TorusGeometry(0.06, 0.014, 8, 20, Math.PI), M.eye, 0.2 * s, 0.52, 0.51);
    closed.rotation.z = Math.PI;
    eyesClosed.add(closed);
  }
  eyesClosed.visible = false;
  head.add(eyesOpen, eyesClosed);

  // 눈썹 (순한 표정)
  for (const s of [-1, 1]) {
    const brow = capsule(0.016, 0.07, M.brow);
    brow.rotation.z = Math.PI / 2 + 0.25 * s;
    brow.position.set(0.21 * s, 0.67, 0.49);
    head.add(brow);
  }

  // 볼터치
  for (const s of [-1, 1]) {
    const b = ellipsoid(0.085, 1.2, 0.7, 0.35, M.blush);
    b.position.set(0.34 * s, 0.42, 0.42);
    b.castShadow = false;
    head.add(b);
  }

  // 코·입
  head.add(ellipsoid(0.035, 1.3, 0.8, 0.8, M.nose).translateX(0).translateY(0.45).translateZ(0.53));
  const mouth = mesh(new THREE.TorusGeometry(0.045, 0.013, 8, 20, Math.PI), M.eye, 0, 0.385, 0.5);
  mouth.rotation.z = Math.PI;
  head.add(mouth);

  // 머리띠 (시험공부용)
  const band = mesh(new THREE.TorusGeometry(0.53, 0.05, 14, 40, 2.1), M.band, 0, 0.84, 0);
  band.rotation.set(Math.PI / 2, 0, Math.PI / 2 - 1.05);
  band.scale.set(1.06, 1, 0.98);
  band.visible = false;
  head.add(band);

  head.userData.eyesOpen = eyesOpen;
  head.userData.eyesClosed = eyesClosed;
  head.userData.mouth = mouth;
  head.userData.band = band;
  return head;
}

function buildTorso(M) {
  const torso = new THREE.Group();
  const jacket = capsule(0.4, 0.32, M.suit);
  jacket.scale.set(1.02, 1, 0.86);
  jacket.position.y = 0.42;
  torso.add(jacket);

  // 셔츠 V, 넥타이, 라펠
  const shirt = mesh(new THREE.ConeGeometry(0.14, 0.34, 3), M.shirt, 0, 0.74, 0.31);
  shirt.rotation.set(Math.PI, 0, 0);
  shirt.scale.set(1, 1, 0.35);
  torso.add(shirt);
  const knot = mesh(new THREE.BoxGeometry(0.07, 0.06, 0.04), M.tie, 0, 0.84, 0.35);
  const tie = mesh(new THREE.ConeGeometry(0.05, 0.26, 4), M.tie, 0, 0.68, 0.36);
  tie.rotation.set(Math.PI, Math.PI / 4, 0);
  tie.scale.set(1, 1, 0.4);
  torso.add(knot, tie);
  for (const s of [-1, 1]) {
    const lapel = mesh(new THREE.BoxGeometry(0.08, 0.34, 0.03), M.suitDark, 0.12 * s, 0.7, 0.33);
    lapel.rotation.z = 0.35 * s;
    lapel.rotation.x = -0.15;
    torso.add(lapel);
  }
  // 단추
  for (const y of [0.45, 0.3]) torso.add(mesh(new THREE.SphereGeometry(0.028, 12, 8), M.suitDark, 0, y, 0.35));
  // 금 십자가 배지
  const cross = new THREE.Group();
  cross.add(mesh(new THREE.BoxGeometry(0.028, 0.1, 0.02), M.gold));
  cross.add(mesh(new THREE.BoxGeometry(0.07, 0.028, 0.02), M.gold, 0, 0.018, 0));
  cross.position.set(-0.22, 0.66, 0.33);
  cross.rotation.y = -0.35;
  torso.add(cross);
  return torso;
}

function buildArm(M, s) {
  const arm = new THREE.Group();
  arm.position.set(0.4 * s, 0.78, 0);
  const sleeve = capsule(0.11, 0.3, M.suit);
  sleeve.position.y = -0.2;
  const hand = ellipsoid(0.1, 1, 1, 1, M.skin);
  hand.position.y = -0.44;
  arm.add(sleeve, hand);
  arm.userData.hand = hand;
  return arm;
}

function buildLeg(M, s) {
  const leg = new THREE.Group();
  leg.position.set(0.17 * s, 0.32, 0);
  const pant = capsule(0.12, 0.14, M.suit);
  pant.position.y = -0.12;
  const hoof = ellipsoid(0.12, 1, 0.75, 1.15, M.hoof);
  hoof.position.set(0, -0.27, 0.03);
  leg.add(pant, hoof);
  return leg;
}

function buildProps(M) {
  const ipad = new THREE.Group();
  ipad.add(mesh(new THREE.BoxGeometry(0.5, 0.36, 0.03), M.ipad));
  const scr = mesh(new THREE.PlaneGeometry(0.45, 0.31), M.screen, 0, 0, 0.017);
  scr.castShadow = false;
  ipad.add(scr);
  ipad.visible = false;

  const phone = new THREE.Group();
  phone.add(mesh(new THREE.BoxGeometry(0.1, 0.2, 0.025), M.phone));
  phone.visible = false;

  const desk = new THREE.Group();
  desk.add(mesh(new THREE.BoxGeometry(1.5, 0.07, 0.62), M.wood, 0, 0.6, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) desk.add(mesh(new THREE.BoxGeometry(0.07, 0.6, 0.07), M.woodDark, 0.66 * sx, 0.3, 0.25 * sz));
  for (const s of [-1, 1]) {
    const page = mesh(new THREE.BoxGeometry(0.3, 0.012, 0.38), M.paper, 0.155 * s, 0.645, 0.05);
    page.rotation.z = 0.08 * s;
    desk.add(page);
  }
  const books = mesh(new THREE.BoxGeometry(0.34, 0.12, 0.26), M.tie, -0.5, 0.7, -0.05);
  const books2 = mesh(new THREE.BoxGeometry(0.3, 0.08, 0.24), M.suit, -0.5, 0.8, -0.05);
  books2.rotation.y = 0.2;
  desk.add(books, books2);
  desk.visible = false;

  const pencil = mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.26, 10), M.pencil);
  pencil.visible = false;

  const sweat = ellipsoid(0.045, 0.8, 1.2, 0.6, M.sweat);
  sweat.visible = false;

  return { ipad, phone, desk, pencil, sweat };
}

export function createSheep() {
  const M = {
    skin: vinyl(COLORS.skin),
    wool: vinyl(COLORS.wool, { roughness: 0.6, clearcoat: 0.2 }),
    woolShade: vinyl(COLORS.woolShade, { roughness: 0.65, clearcoat: 0.15 }),
    earIn: vinyl(COLORS.earIn),
    blush: new THREE.MeshStandardMaterial({ color: COLORS.blush, roughness: 0.9, transparent: true, opacity: 0.75 }),
    nose: vinyl(0xf3c4b8),
    eye: vinyl(COLORS.eye, { roughness: 0.15, clearcoat: 1 }),
    white: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    brow: vinyl(COLORS.brow),
    suit: fabric(COLORS.suit),
    suitDark: fabric(COLORS.suitDark),
    shirt: fabric(COLORS.shirt, { roughness: 0.6 }),
    tie: fabric(COLORS.tie, { roughness: 0.55 }),
    gold: new THREE.MeshStandardMaterial({ color: COLORS.gold, metalness: 0.75, roughness: 0.3 }),
    hoof: vinyl(COLORS.hoof),
    wood: vinyl(COLORS.wood, { clearcoat: 0.3, roughness: 0.55 }),
    woodDark: vinyl(COLORS.woodDark, { clearcoat: 0.2, roughness: 0.6 }),
    paper: fabric(COLORS.paper, { roughness: 0.7 }),
    ipad: vinyl(COLORS.ipad, { metalness: 0.4, roughness: 0.3 }),
    screen: new THREE.MeshStandardMaterial({ color: COLORS.screen, emissive: 0x8fb4e8, emissiveIntensity: 0.5, roughness: 0.2 }),
    phone: vinyl(COLORS.phone, { roughness: 0.2, clearcoat: 1 }),
    band: fabric(COLORS.band, { roughness: 0.6 }),
    pencil: vinyl(COLORS.pencil),
    sweat: vinyl(0xa9d8f5, { transparent: true, opacity: 0.85, roughness: 0.05 }),
  };

  const root = new THREE.Group();
  const figure = new THREE.Group(); // 앉기 등으로 전체 높이를 바꿀 때 사용
  root.add(figure);

  const legL = buildLeg(M, -1);
  const legR = buildLeg(M, 1);
  const torso = buildTorso(M);
  torso.position.y = 0.2;
  const armL = buildArm(M, -1);
  const armR = buildArm(M, 1);
  torso.add(armL, armR);
  const head = buildHead(M);
  head.position.y = 0.92;
  torso.add(head);
  figure.add(legL, legR, torso);

  const props = buildProps(M);
  armR.add(props.phone);
  props.phone.position.set(0.02, -0.5, 0.05);
  torso.add(props.ipad);
  root.add(props.desk);
  armR.add(props.pencil);
  props.pencil.position.set(0, -0.52, 0.06);
  head.add(props.sweat);
  props.sweat.position.set(0.5, 0.85, 0.35);

  const parts = { figure, torso, head, armL, armR, legL, legR, props };
  let facing = 0;

  function reset() {
    figure.position.set(0, 0, 0);
    figure.rotation.set(0, 0, 0);
    torso.rotation.set(0, 0, 0);
    torso.scale.set(1, 1, 1);
    head.rotation.set(0, 0, 0);
    for (const a of [armL, armR]) a.rotation.set(0, 0, 0);
    armL.rotation.z = -0.18;
    armR.rotation.z = 0.18;
    for (const l of [legL, legR]) { l.rotation.set(0, 0, 0); l.visible = true; }
    for (const k of Object.keys(props)) props[k].visible = false;
    head.userData.eyesOpen.visible = true;
    head.userData.eyesClosed.visible = false;
    head.userData.band.visible = false;
    head.userData.mouth.scale.set(1, 1, 1);
    head.userData.earL.rotation.z = 0.35;
    head.userData.earR.rotation.z = -0.35;
  }

  function sit() {
    figure.position.y = -0.2;
    legL.rotation.x = -1.35;
    legR.rotation.x = -1.35;
  }

  const poses = {
    idle(t) {
      if (Math.sin(t * 1.3) > 0.985) { head.userData.eyesOpen.visible = false; head.userData.eyesClosed.visible = true; }
    },
    walk(t) {
      const w = t * 7;
      legL.rotation.x = Math.sin(w) * 0.55;
      legR.rotation.x = -Math.sin(w) * 0.55;
      armL.rotation.x = -Math.sin(w) * 0.45;
      armR.rotation.x = Math.sin(w) * 0.45;
      figure.position.y = Math.abs(Math.sin(w)) * 0.06;
      torso.rotation.z = Math.sin(w) * 0.04;
      head.rotation.z = Math.sin(w) * 0.05;
      head.userData.earL.rotation.z = 0.35 + Math.sin(w) * 0.15;
      head.userData.earR.rotation.z = -0.35 + Math.sin(w) * 0.15;
    },
    encourage(t) {
      armR.rotation.set(0.47, 0, 2.58 + Math.sin(t * 6) * 0.22);
      head.rotation.z = -0.12 + Math.sin(t * 2) * 0.03;
      head.rotation.x = -0.05;
    },
    ipad(t) {
      sit();
      props.ipad.visible = true;
      props.ipad.position.set(0, 0.42, 0.52);
      props.ipad.rotation.set(0.9, Math.PI, 0);
      armL.rotation.set(-1.1, 0, -0.35);
      armR.rotation.set(-1.1, 0, 0.35);
      head.rotation.x = 0.32 + Math.sin(t * 1.5) * 0.05;
      head.rotation.z = Math.sin(t * 0.7) * 0.06;
    },
    study(t) {
      sit();
      figure.position.z = -0.15;
      props.desk.visible = true;
      props.desk.position.set(0, -0.08, 0.38);
      head.userData.band.visible = true;
      props.pencil.visible = true;
      armL.rotation.set(-1.2, 0, -0.3);
      armR.rotation.set(-1.15 + Math.sin(t * 9) * 0.06, 0, 0.3 + Math.cos(t * 9) * 0.06);
      head.rotation.x = 0.38;
      head.rotation.z = Math.sin(t * 0.8) * 0.05;
      props.sweat.visible = Math.sin(t * 0.9) > 0.2;
    },
    phone(t) {
      props.phone.visible = true;
      props.phone.rotation.set(0, 0, 0.15);
      armR.rotation.set(0.72, 0, 2.9);
      armL.rotation.set(-0.5, 0, -0.5);
      head.rotation.z = -0.2;
      head.rotation.x = Math.sin(t * 3) * 0.04;
      head.userData.mouth.scale.y = 1 + Math.abs(Math.sin(t * 10)) * 0.9;
      head.userData.mouth.scale.x = 1 - Math.abs(Math.sin(t * 10)) * 0.2;
    },
    sleep(t) {
      sit();
      head.userData.eyesOpen.visible = false;
      head.userData.eyesClosed.visible = true;
      head.rotation.x = 0.25 + Math.max(0, Math.sin(t * 1.2)) * 0.2;
      head.rotation.z = 0.12;
      armL.rotation.set(-0.6, 0, -0.1);
      armR.rotation.set(-0.6, 0, 0.1);
    },
  };

  function setPose(action, t) {
    reset();
    const breathe = 1 + Math.sin(t * 2.2) * 0.012;
    torso.scale.set(1 / Math.sqrt(breathe), breathe, 1);
    poses.idle(t);
    (poses[action] || (() => {}))(t);
    figure.rotation.y = facing;
  }

  function setFacing(dir) {
    // dir: -1 왼쪽, 1 오른쪽, 0 정면
    facing = dir * 0.95;
  }

  return { root, parts, setPose, setFacing };
}
