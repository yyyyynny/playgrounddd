// 「흥」 동작 — 스프링 궤적이 이어지는지, 첫째 · 둘째 거절이 늘 같은 반응인지(코덱스 11차 시안의 재제작 검사를 옮김)
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHuffMotion, makeTrack, M, SPEC } from '../js/huff.js';

test('첫째 · 둘째 도리도리는 창과 얼굴 궤적이 똑같다(두 종류처럼 보이던 문제)', () => {
  const one = makeHuffMotion(SPEC, M, 1, [0, 0], [0, 0], {}, true);
  const end = M.도리시간;
  const two = makeHuffMotion(SPEC, M, 1, one.yaw(end), one.power(end),
    Object.fromEntries(Object.entries(one.eyes).map(([k, track]) => [k, track(end)])), true);
  for (let t = 0; t <= end; t += 16) {
    assert.deepEqual(one.yaw(t), two.yaw(t));
    for (const k of Object.keys(one.eyes)) assert.deepEqual(one.eyes[k](t), two.eyes[k](t), k);
  }
  assert.ok(one.power(M.HUFF_GAP)[0] > 0.999, '연달아 누르는 동안 얼굴이 먼저 꺼졌다');
});

test('목표가 바뀌는 순간에도 위치 · 속도가 끊기지 않는다', () => {
  const cut = M.흥목표[2].시각;
  const follow = makeTrack(M.흥목표, '각도', [0, 0], M.스프링.회전);
  const single = makeTrack(M.흥목표.slice(0, 2), '각도', [0, 0], M.스프링.회전);
  follow(cut).forEach((v, i) => assert.ok(Math.abs(v - single(cut)[i]) < 1e-8));
});
