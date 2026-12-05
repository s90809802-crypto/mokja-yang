// 날짜·행동·멘트를 정하는 순수 함수 모음 (Node 테스트와 렌더러에서 함께 사용)
(function (root) {
  const DAY = 24 * 60 * 60 * 1000;

  function startOfDay(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function parseDay(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function daysUntil(date, isoDay) {
    return Math.round((parseDay(isoDay) - startOfDay(date)) / DAY);
  }

  function inRange(date, startIso, endIso) {
    const t = startOfDay(date);
    return t >= parseDay(startIso) && t <= parseDay(endIso);
  }

  function getPhase(date, content) {
    if (inRange(date, content.examWeek.start, content.examWeek.end)) return 'exam';
    if (inRange(date, content.event.start, content.event.end)) return 'retreat';
    if (startOfDay(date) > parseDay(content.event.end)) return 'after';
    return 'countdown';
  }

  function retreatDay(date, content) {
    return -daysUntil(date, content.event.start) + 1;
  }

  const WEIGHTS = {
    exam: [['study', 0.5], ['encourage', 0.3], ['phone', 0.1], ['ipad', 0.1]],
    other: [['encourage', 0.35], ['ipad', 0.3], ['phone', 0.35]],
  };

  function pickAction(phase, hour, rng) {
    if (hour >= 0 && hour < 6) return 'sleep';
    const table = phase === 'exam' ? WEIGHTS.exam : WEIGHTS.other;
    let r = rng();
    for (const [name, w] of table) {
      if (r < w) return name;
      r -= w;
    }
    return table[table.length - 1][0];
  }

  function candidates(phase, action, lines, rng) {
    if (action === 'sleep') return lines.sleep;
    if (action === 'phone') return lines.phone;
    if (action === 'ipad') return lines.ipad;
    if (phase === 'exam') return action === 'study' ? lines.exam : lines.exam.concat(lines.encourage);
    if (phase === 'retreat') return lines.retreat;
    if (phase === 'after') return lines.after;
    return rng() < 0.5 ? lines.countdown : lines.encourage;
  }

  function pickLine(phase, action, content, used, date, rng) {
    const all = candidates(phase, action, content.lines, rng);
    let pool = all.filter((l) => !used.has(l));
    if (pool.length === 0) pool = all;
    const raw = pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))];
    used.add(raw);
    return raw
      .replace(/\{d\}/g, String(Math.max(0, daysUntil(date, content.event.start))))
      .replace(/\{n\}/g, String(retreatDay(date, content)));
  }

  function nextBubbleDelayMs(rng) {
    return Math.floor(15 * 60e3 + rng() * 5 * 60e3);
  }

  function pad(n) { return String(n).padStart(2, '0'); }
  function dayKey(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  // 받침이 있으면 '아', 없으면 '야' (서윤아 / 희재야)
  function nameCall(name) {
    const n = (name || '').trim();
    if (!n) return '';
    const code = n.charCodeAt(n.length - 1);
    if (code < 0xac00 || code > 0xd7a3) return `${n},`;
    return n + ((code - 0xac00) % 28 ? '아' : '야');
  }

  function addressLine(line, name, rng) {
    const call = nameCall(name);
    if (line.includes('{call}')) return line.replace(/\{call\}\s?/g, call ? `${call} ` : '').trim();
    if (call && rng() < 0.5) return `${call}, ${line}`.replace(',,', ',');
    return line;
  }

  function qtStreak(days, date) {
    let cur = startOfDay(date);
    if (!days.has(dayKey(cur))) cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() - 1);
    let n = 0;
    while (days.has(dayKey(cur))) {
      n++;
      cur = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate() - 1);
    }
    return n;
  }

  function outfitFor(date, content) {
    const xmas = date.getMonth() === 11 && date.getDate() >= 20 && date.getDate() <= 26;
    return { hat: xmas, scarf: xmas, nametag: getPhase(date, content) === 'retreat' };
  }

  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  function upcomingEvents(date, content) {
    const list = Array.isArray(content.events) ? content.events : [];
    return list
      .filter((e) => e && typeof e.name === 'string' && ISO.test(e.date || ''))
      .map((e) => ({ name: e.name, date: e.date, days: daysUntil(date, e.date) }))
      .filter((e) => e.days >= 0)
      .sort((a, b) => a.days - b.days)
      .slice(0, 3);
  }

  function verseFor(date, content) {
    const list = Array.isArray(content.verses) ? content.verses.filter((v) => v && v.ref && v.text) : [];
    if (!list.length) return null;
    const idx = Math.floor(startOfDay(date).getTime() / DAY + 0.5);
    return list[((idx % list.length) + list.length) % list.length];
  }

  function activeNotice(date, content) {
    const n = content.notice;
    if (!n || typeof n.text !== 'string' || !n.text.trim()) return null;
    if (n.until && ISO.test(n.until) && startOfDay(date) > parseDay(n.until)) return null;
    return n.text.trim();
  }

  const api = {
    getPhase, daysUntil, retreatDay, pickAction, pickLine, nextBubbleDelayMs,
    dayKey, nameCall, addressLine, qtStreak, outfitFor, upcomingEvents, verseFor, activeNotice,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Schedule = api;
})(typeof window !== 'undefined' ? window : globalThis);
