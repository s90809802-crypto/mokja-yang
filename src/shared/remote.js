// 원격 content.json 검증과 버전 비교 (메인 프로세스와 테스트에서 사용)
const LINE_KEYS = ['exam', 'encourage', 'countdown', 'ipad', 'phone', 'retreat', 'after', 'sleep'];
const ISO = /^\d{4}-\d{2}-\d{2}$/;

function parseVersion(v) {
  if (typeof v !== 'string') return null;
  const m = v.trim().replace(/^v/i, '').match(/^(\d+)\.(\d+)\.(\d+)/);
  return m ? m.slice(1).map(Number) : null;
}

function isNewerVersion(latest, current) {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

const isText = (s) => typeof s === 'string' && s.trim().length > 0;

function validateContent(c) {
  if (!c || typeof c !== 'object') return false;
  const ev = c.event;
  if (!ev || !isText(ev.name) || !isText(ev.short) || !isText(ev.place)) return false;
  if (!ISO.test(ev.start || '') || !ISO.test(ev.end || '')) return false;
  if (!c.examWeek || !ISO.test(c.examWeek.start || '') || !ISO.test(c.examWeek.end || '')) return false;
  if (!c.lines || typeof c.lines !== 'object') return false;
  return LINE_KEYS.every((k) => Array.isArray(c.lines[k]) && c.lines[k].length > 0 && c.lines[k].every(isText));
}

module.exports = { isNewerVersion, validateContent };
