// 내가 넣은 소리 파일: 언제 울릴지 고르는 순수 함수
(function (root) {
  const EVENTS = [
    ['click', '눌렀을 때'], ['pat', '쓰다듬을 때'], ['happy', '기분 좋을 때'], ['hello', '앱 켤 때'],
    ['bubble', '말풍선 나올 때'], ['mine', '내 말이 나올 때'],
    ['focus', '공부 시작'], ['brk', '휴식 시작'], ['done', '뽀모도로 끝'],
  ];
  const KEYS = EVENTS.map(([k]) => k);
  const EVERY = [0, 5, 10, 15, 30, 60, 120]; // 분, 0 = 끔
  const EXTS = ['mp3', 'm4a', 'aac', 'wav', 'ogg', 'oga', 'webm', 'flac'];

  function normalizeSound(s = {}) {
    const every = Number(s.every) || 0;
    const nearest = EVERY.reduce((a, b) => (Math.abs(b - every) < Math.abs(a - every) ? b : a), 0);
    const vol = Number.isFinite(Number(s.vol)) ? Math.min(1, Math.max(0, Number(s.vol))) : 0.8;
    return {
      id: String(s.id || ''),
      name: String(s.name || '소리').slice(0, 40),
      ext: EXTS.includes(s.ext) ? s.ext : 'mp3',
      on: [...new Set((s.on || []).filter((k) => KEYS.includes(k)))],
      every: nearest,
      vol,
      enabled: s.enabled !== false,
    };
  }

  const candidates = (sounds, event) => sounds.filter((s) => s.enabled && s.on.includes(event));
  function pickSound(sounds, event, rng = Math.random) {
    const c = candidates(sounds, event);
    return c.length ? c[Math.floor(rng() * c.length) % c.length] : null;
  }

  // lastAt: { id: 마지막으로 울린 시각 }, startedAt: 앱 켠 시각
  function dueByInterval(sounds, lastAt, startedAt, now) {
    return sounds.filter((s) => s.enabled && s.every > 0 && now - (lastAt[s.id] ?? startedAt) >= s.every * 60e3);
  }

  function soundForLine(lineSounds, sounds, line) {
    const id = lineSounds && lineSounds[line];
    return (id && sounds.find((s) => s.id === id && s.enabled)) || null;
  }

  const api = { EVENTS, EVERY, EXTS, normalizeSound, candidates, pickSound, dueByInterval, soundForLine };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Sounds = api;
})(typeof window !== 'undefined' ? window : globalThis);
