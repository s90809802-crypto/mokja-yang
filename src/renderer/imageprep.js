// 사용자가 고른 그림을 캐릭터용으로 다듬는다: 크기 맞추기 → 배경 지우기 → 여백 자르기 → 하얀 테두리
const IC = window.ImageCore;

function loadImage(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('그림을 열 수 없어요'));
    img.src = url;
  });
}

export async function prepareImage(dataUrl, { maxSide = 640, outline = 12 } = {}) {
  const img = await loadImage(dataUrl);
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0, w, h);
  let data = g.getImageData(0, 0, w, h);
  let px = data.data;
  if (!IC.hasTransparency(px)) px = IC.removeBackground(px, w, h, 40);
  const box = IC.alphaBounds(px, w, h);
  if (!box) throw new Error('그림에서 캐릭터를 찾지 못했어요');

  // 잘라낸 그림 + 테두리 여백
  const pad = outline + 4;
  const ow = box.w + pad * 2, oh = box.h + pad * 2;
  const crop = new Uint8ClampedArray(ow * oh * 4);
  for (let y = 0; y < box.h; y++) {
    for (let x = 0; x < box.w; x++) {
      const si = ((box.y + y) * w + (box.x + x)) * 4;
      const di = ((y + pad) * ow + (x + pad)) * 4;
      crop[di] = px[si]; crop[di + 1] = px[si + 1]; crop[di + 2] = px[si + 2]; crop[di + 3] = px[si + 3];
    }
  }
  const mask = IC.dilateAlpha(crop, ow, oh, outline);
  const out = new Uint8ClampedArray(ow * oh * 4);
  for (let p = 0; p < ow * oh; p++) {
    const i = p * 4;
    const a = crop[i + 3] / 255;
    if (!mask[p] && a === 0) continue;
    // 하얀 테두리 위에 그림을 얹는다
    out[i] = Math.round(crop[i] * a + 255 * (1 - a));
    out[i + 1] = Math.round(crop[i + 1] * a + 255 * (1 - a));
    out[i + 2] = Math.round(crop[i + 2] * a + 255 * (1 - a));
    out[i + 3] = 255;
  }
  const oc = document.createElement('canvas');
  oc.width = ow; oc.height = oh;
  oc.getContext('2d').putImageData(new ImageData(out, ow, oh), 0, 0);
  return oc.toDataURL('image/png');
}
