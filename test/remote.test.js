const test = require('node:test');
const assert = require('node:assert');
const { isNewerVersion, validateContent } = require('../src/shared/remote.js');
const content = require('../content.json');

test('isNewerVersion compares semver numerically', () => {
  assert.strictEqual(isNewerVersion('v1.1.0', '1.0.3'), true);
  assert.strictEqual(isNewerVersion('1.0.10', '1.0.9'), true);
  assert.strictEqual(isNewerVersion('v1.0.3', '1.0.3'), false);
  assert.strictEqual(isNewerVersion('1.0.2', '1.0.3'), false);
  assert.strictEqual(isNewerVersion('2.0.0', '1.9.9'), true);
  assert.strictEqual(isNewerVersion('garbage', '1.0.0'), false);
  assert.strictEqual(isNewerVersion(undefined, '1.0.0'), false);
});

test('validateContent accepts the bundled content', () => {
  assert.strictEqual(validateContent(content), true);
});

test('validateContent rejects broken content', () => {
  assert.strictEqual(validateContent(null), false);
  assert.strictEqual(validateContent({}), false);
  const badDate = JSON.parse(JSON.stringify(content));
  badDate.event.start = '12월 28일';
  assert.strictEqual(validateContent(badDate), false);
  const emptyLines = JSON.parse(JSON.stringify(content));
  emptyLines.lines.phone = [];
  assert.strictEqual(validateContent(emptyLines), false);
  const missingList = JSON.parse(JSON.stringify(content));
  delete missingList.lines.sleep;
  assert.strictEqual(validateContent(missingList), false);
  const nonString = JSON.parse(JSON.stringify(content));
  nonString.lines.exam = [1, 2];
  assert.strictEqual(validateContent(nonString), false);
});
