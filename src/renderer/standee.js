// 내 그림 캐릭터: 그림을 아크릴 스탠드처럼 세워서 움직인다 (sheep.js와 같은 인터페이스)
import * as THREE from 'three';

const STATES = ['base', 'study', 'sleep', 'happy'];

function makeTexture(url) {
  return new Promise((resolve, reject) => {
    new THREE.TextureLoader().load(url, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      resolve(t);
    }, undefined, reject);
  });
}

export function createStandee() {
  const root = new THREE.Group();
  const figure = new THREE.Group();
  root.add(figure);

  const holder = new THREE.Group(); // 기울이기·뒤집기용
  figure.add(holder);

  // 그림 색을 그린 그대로 보여 주려고 조명·색 보정을 받지 않는 재질을 쓴다
  // (반짝이는 재질은 연한 색을 회색으로 바래게 만들었음)
  const front = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.35, toneMapped: false, side: THREE.FrontSide }),
  );
  // 아크릴 느낌의 아주 옅은 광택만 얇게 얹는다
  const gloss = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.06, alphaTest: 0.35, roughness: 0.15, clearcoat: 1, color: 0xffffff, depthWrite: false }),
  );
  gloss.position.z = 0.002;
  const back = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshStandardMaterial({ transparent: true, alphaTest: 0.35, color: 0xf4f1ec, roughness: 0.4, side: THREE.BackSide }),
  );
  back.position.z = -0.03; // 아크릴 두께
  front.castShadow = true;
  holder.add(front, gloss, back);

  // 받침대
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.46, 0.06, 40),
    new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, roughness: 0.05, clearcoat: 1, transmission: 0.4 }),
  );
  base.position.y = 0.03;
  figure.add(base);

  const textures = {};
  let current = null;
  let aspect = 1;
  let facing = 0;
  let height = 2.2;

  function show(state) {
    const t = textures[state] || textures.base;
    if (!t || t === current) return;
    current = t;
    aspect = t.image.width / t.image.height;
    front.material.map = t; front.material.needsUpdate = true;
    back.material.alphaMap = t; back.material.needsUpdate = true;
    gloss.material.alphaMap = t; gloss.material.needsUpdate = true;
    const w = height * aspect;
    for (const m of [front, gloss, back]) {
      m.scale.set(Math.min(w, 2.4), Math.min(w, 2.4) / aspect, 1);
      m.position.y = m.scale.y / 2 + 0.05;
    }
  }

  async function setImages(urls) {
    for (const k of STATES) {
      if (urls[k]) textures[k] = await makeTexture(urls[k]);
      else delete textures[k];
    }
    current = null;
    show('base');
  }

  function stateFor(action) {
    if ((action === 'study' || action === 'rest') && textures.study) return 'study';
    if (action === 'sleep' && textures.sleep) return 'sleep';
    if ((action === 'happy' || action === 'celebrate') && textures.happy) return 'happy';
    return 'base';
  }

  function setPose(action, t) {
    show(stateFor(action));
    holder.rotation.set(0, 0, 0);
    holder.position.set(0, 0, 0);
    holder.scale.set(1, 1, 1);
    figure.position.set(0, 0, 0);
    const breathe = 1 + Math.sin(t * 2.2) * 0.015;
    holder.scale.set(1 / Math.sqrt(breathe), breathe, 1);
    switch (action) {
      case 'walk': {
        const w = t * 7;
        holder.position.y = Math.abs(Math.sin(w)) * 0.09;
        holder.rotation.z = Math.sin(w) * 0.08;
        break;
      }
      case 'encourage': holder.rotation.z = Math.sin(t * 5) * 0.12; break;
      case 'phone': holder.rotation.z = -0.1 + Math.sin(t * 3) * 0.03; break;
      case 'ipad': holder.rotation.x = 0.12; break;
      case 'study': holder.rotation.z = Math.sin(t * 0.8) * 0.04; holder.position.y = Math.abs(Math.sin(t * 1.6)) * 0.02; break;
      case 'rest': holder.scale.y *= 1.04 + Math.sin(t * 0.9) * 0.03; break;
      case 'sleep': holder.rotation.z = 0.28 + Math.sin(t * 1.2) * 0.03; holder.scale.y *= 0.97; break;
      case 'happy': {
        const squish = Math.abs(Math.sin(t * 9));
        holder.position.y = squish * 0.12;
        holder.scale.set(1 + (1 - squish) * 0.08, 1 - (1 - squish) * 0.08, 1);
        break;
      }
      case 'celebrate':
        holder.position.y = Math.abs(Math.sin(t * 6)) * 0.25;
        holder.rotation.y = (t * 6) % (Math.PI * 2);
        break;
      default: break;
    }
    if (facing < 0 && action !== 'celebrate') holder.scale.x *= -1; // 왼쪽으로 갈 땐 좌우 뒤집기
  }

  function setFacing(dir) { facing = dir; }

  return {
    root, setPose, setFacing, setImages,
    setOutfit() {}, setCostume() {},
    get hasImage() { return !!textures.base; },
  };
}

export const IMAGE_STATES = [
  ['base', '기본 그림'], ['study', '공부할 때'], ['sleep', '잘 때'], ['happy', '기쁠 때'],
];
