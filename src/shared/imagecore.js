// 그림 다듬기: 배경 지우기, 여백 자르기, 하얀 테두리 (RGBA 배열만 다루는 순수 함수)
(function (root) {
  const idx = (w, x, y) => (y * w + x) * 4;

  function hasTransparency(data) {
    for (let i = 3; i < data.length; i += 4) if (data[i] < 250) return true;
    return false;
  }

  // 테두리에서 시작해 배경색과 비슷한 픽셀을 이어서 투명하게 만든다 (안쪽 흰 부분은 남김)
  function removeBackground(data, w, h, tol = 40) {
    const out = new Uint8ClampedArray(data);
    const seen = new Uint8Array(w * h);
    // 네 모서리 색의 평균을 배경색으로 본다
    const cs = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => idx(w, x, y));
    const bg = [0, 1, 2].map((c) => cs.reduce((s, i) => s + data[i + c], 0) / 4);
    const near = (i) => Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]) <= tol * 3
      && data[i + 3] > 0;
    const stack = [];
    for (let x = 0; x < w; x++) { stack.push(x, 0, x, h - 1); }
    for (let y = 0; y < h; y++) { stack.push(0, y, w - 1, y); }
    while (stack.length) {
      const y = stack.pop();
      const x = stack.pop();
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const p = y * w + x;
      if (seen[p]) continue;
      seen[p] = 1;
      const i = p * 4;
      if (!near(i)) continue;
      out[i + 3] = 0;
      stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
    }
    return out;
  }

  // 불투명한 부분을 감싸는 사각형 (없으면 null)
  function alphaBounds(data, w, h, threshold = 20) {
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[idx(w, x, y) + 3] > threshold) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    return maxX < 0 ? null : { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  }

  // 불투명 영역을 r픽셀 넓힌 마스크 (하얀 테두리용)
  function dilateAlpha(data, w, h, r) {
    const src = new Uint8Array(w * h);
    for (let p = 0; p < w * h; p++) src[p] = data[p * 4 + 3] > 20 ? 1 : 0;
    const out = new Uint8Array(w * h);
    const r2 = r * r;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!src[y * w + x]) continue;
        for (let dy = -r; dy <= r; dy++) {
          const yy = y + dy;
          if (yy < 0 || yy >= h) continue;
          for (let dx = -r; dx <= r; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= w || dx * dx + dy * dy > r2) continue;
            out[yy * w + xx] = 1;
          }
        }
      }
    }
    return out;
  }

  // 한 줄씩 최대/최소 필터 (정사각형 팽창·침식)
  function morph(src, w, h, r, grow) {
    const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
    const pick = grow ? 1 : 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let v = 1 - pick;
        for (let k = Math.max(0, x - r); k <= Math.min(w - 1, x + r); k++) if (src[y * w + k] === pick) { v = pick; break; }
        tmp[y * w + x] = v;
      }
    }
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) {
        let v = 1 - pick;
        for (let k = Math.max(0, y - r); k <= Math.min(h - 1, y + r); k++) if (tmp[k * w + x] === pick) { v = pick; break; }
        out[y * w + x] = v;
      }
    }
    return out;
  }

  // 선으로 둘러싸인 안쪽(선에 r픽셀 이하 틈이 있어도)을 흰색으로 채운다.
  // 흰 몸통이 배경과 함께 지워지거나, 안이 투명한 PNG일 때 캐릭터 속이 비어 보이는 문제를 막는다.
  // orig: 배경 지우기 전 그림. 주면 안쪽은 흰색이 아니라 원래 색으로 되살린다
  function fillHoles(data, w, h, r = 6, orig = null) {
    const fg = new Uint8Array(w * h);
    for (let p = 0; p < w * h; p++) fg[p] = data[p * 4 + 3] > 20 ? 1 : 0;
    const closed = morph(morph(fg, w, h, r, true), w, h, r, false);
    const outside = new Uint8Array(w * h);
    const stack = [];
    const push = (p) => { if (!outside[p] && !closed[p]) { outside[p] = 1; stack.push(p); } };
    for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
    while (stack.length) {
      const p = stack.pop();
      const x = p % w, y = (p - x) / w;
      if (x > 0) push(p - 1);
      if (x < w - 1) push(p + 1);
      if (y > 0) push(p - w);
      if (y < h - 1) push(p + w);
    }
    const out = new Uint8ClampedArray(data);
    for (let p = 0; p < w * h; p++) {
      if (outside[p]) continue;
      const i = p * 4, a = data[i + 3] / 255;
      if (a >= 1) continue;
      if (orig && orig[i + 3] > 200) {
        out[i] = orig[i]; out[i + 1] = orig[i + 1]; out[i + 2] = orig[i + 2]; out[i + 3] = 255;
        continue;
      }
      out[i] = Math.round(data[i] * a + 255 * (1 - a));
      out[i + 1] = Math.round(data[i + 1] * a + 255 * (1 - a));
      out[i + 2] = Math.round(data[i + 2] * a + 255 * (1 - a));
      out[i + 3] = 255;
    }
    return out;
  }

  const api = { hasTransparency, removeBackground, alphaBounds, dilateAlpha, fillHoles };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ImageCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
