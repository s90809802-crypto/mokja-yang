// 사용자 설정(내 D-day, 말풍선 빈도, 조용한 시간, 내 멘트) 관련 순수 함수
(function (root) {
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  const DAY = 86400000;
  const FREQ = { often: [5, 8], normal: [15, 20], rare: [40, 60] };

  function bubbleDelayMs(freq, rng) {
    const [a, b] = FREQ[freq] || FREQ.normal;
    return Math.floor((a + rng() * (b - a)) * 60e3);
  }

  function validDday(e) {
    return !!e && typeof e.name === 'string' && e.name.trim().length > 0 && ISO.test(e.date || '');
  }

  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function parseDay(iso) { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); }
  function daysUntil(date, iso) { return Math.round((parseDay(iso) - startOfDay(date)) / DAY); }

  // 공동체 일정(content.events) + 내 D-day, 지난 것 빼고 가까운 순
  function allEvents(date, content, mine = [], limit = 5) {
    const fromContent = (Array.isArray(content.events) ? content.events : [])
      .filter(validDday).map((e) => ({ name: e.name, date: e.date, mine: false }));
    const fromMe = (Array.isArray(mine) ? mine : [])
      .filter(validDday).map((e) => ({ id: e.id, name: e.name.trim(), date: e.date, mine: true }));
    const seen = new Set();
    return [...fromMe, ...fromContent]
      .map((e) => ({ ...e, days: daysUntil(date, e.date) }))
      .filter((e) => e.days >= 0)
      .filter((e) => { const k = `${e.name}|${e.date}`; if (seen.has(k)) return false; seen.add(k); return true; })
      .sort((a, b) => a.days - b.days)
      .slice(0, limit);
  }

  // 카드 맨 위 큰 D-day: 내가 고른 것이 있으면 그것, 아니면 공동체 행사
  function mainEvent(content, mine = [], chosenId = null) {
    const pick = chosenId && (mine || []).find((e) => e.id === chosenId && validDday(e));
    if (!pick) return { ...content.event, mine: false };
    return { name: pick.name.trim(), short: pick.name.trim(), start: pick.date, end: pick.date, place: '', mine: true };
  }

  function pickCustomLine(lines, rng) {
    const list = (lines || []).filter((l) => typeof l === 'string' && l.trim());
    if (!list.length || rng() >= 0.35) return null;
    return list[Math.floor(rng() * list.length) % list.length].trim();
  }

  // 조용한 시간 (예: 23시~7시, 9시~18시) 안인지
  function inQuietHours(date, quiet) {
    if (!quiet || !quiet.on) return false;
    const h = date.getHours() + date.getMinutes() / 60;
    const { from, to } = quiet;
    if (from === to) return false;
    return from < to ? h >= from && h < to : h >= from || h < to;
  }

  const api = { FREQ, bubbleDelayMs, validDday, allEvents, mainEvent, pickCustomLine, inQuietHours };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Prefs = api;
})(typeof window !== 'undefined' ? window : globalThis);
