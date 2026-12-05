// 창 위치를 주 모니터 작업 영역(독/작업표시줄 제외) 안으로 제한
function clampToWorkArea(x, y, w, h, wa) {
  const cx = Math.min(Math.max(x, wa.x), wa.x + wa.width - w);
  const cy = Math.min(Math.max(y, wa.y), wa.y + wa.height - h);
  return { x: Math.round(cx), y: Math.round(cy) };
}

// 캐릭터가 서 있는 '바닥' 높이 (창 윗변 기준)
function floorY(w, h, wa) {
  return wa.y + wa.height - h;
}

module.exports = { clampToWorkArea, floorY };
