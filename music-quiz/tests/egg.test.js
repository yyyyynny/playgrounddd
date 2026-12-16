// 이스터에그 곡 목록 — 섞어 둔 문자열이 제대로 풀리는지
import test from 'node:test';
import assert from 'node:assert/strict';
import { eggSongs, refusalStreak, HUFF_AFTER, HUFF_GAP } from '../js/egg.js';

test('이스터에그 곡 목록이 풀리고, 곡마다 영상 ID(11자) · 시작 초 · 이름이 있다', () => {
  const songs = eggSongs();
  assert.equal(songs.length, 32);
  for (const s of songs) {
    assert.match(s.v, /^[\w-]{11}$/);
    assert.ok(Number.isInteger(s.s) && s.s >= 0, `시작 초: ${s.s}`);
    assert.ok(s.t.trim());
  }
});

test('「흥」은 연달아 세 번째 거절에서 — 간격이 벌어지면 처음부터 센다', () => {
  let n = 0;
  for (const gap of [Infinity, 400, 400]) n = refusalStreak(n, gap);
  assert.equal(n, HUFF_AFTER);                       // 도리도리 · 도리도리 · 흥
  assert.equal(refusalStreak(2, HUFF_GAP + 1), 1);   // 쉬었다 누르면 다시 첫 번째
  assert.ok(HUFF_AFTER > 2);                         // 두 번째부터 삐지면 너무 정신없다
});
