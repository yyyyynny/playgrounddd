// 「흥」 동작 — 스프링 궤적이 이어지는지, 첫째 · 둘째 거절이 늘 같은 반응인지(코덱스 11차 시안의 재제작 검사를 옮김)
import test from 'node:test';
import assert from 'node:assert/strict';
import { cheekShape, makeHuffMotion, makeTrack, M, SPEC, setOutline } from '../js/huff.js';

test('볼은 시선을 따라가고 부풀수록 커지고 둥글어지며 눈과 입을 덮지 않는다', () => {
  const g = SPEC.눈;
  for (const side of [-1, 1]) {
    const front = cheekShape(g, side, 0, 0, .9), glance = cheekShape(g, side, 1, .6, .9);
    const offset = side * (glance.cx - 80 - g.이동폭) - g.간격 / 2;
    assert.ok(glance.cx > front.cx && glance.cx < front.cx + g.이동폭 && glance.cy < front.cy);
    assert.ok(offset > 0 && offset < g.너비 * .25);
    let last = cheekShape(g, side, 0, 0, 0);
    assert.ok(last.rx * 2 > g.너비 * .6 && glance.ry / glance.rx > .75);
    for (const v of [.2, .5, .9, 1]) {
      const next = cheekShape(g, side, 0, 0, v);
      assert.ok(next.rx > last.rx && next.ry / next.rx > last.ry / last.rx);
      last = next;
    }
    for (const shake of [true, false]) {
      const { eyes } = makeHuffMotion(SPEC, M, 1, [0, 0], [0, 0], {}, shake);
      for (let t = 0; t < (shake ? M.도리시간 : M.HUFF_MS); t += 16) {
        const v = eyes.볼압력(t)[0], chin = eyes.턱(t)[0] + .29 * eyes.잔힘(t)[0];
        const { cx, cy, rx, ry } = cheekShape(g, side, eyes.시선(t)[0], chin, v);
        const mouth = 80 + SPEC.입.쏠림 * eyes.입위치(t)[0] * (1 - .95 * v);
        assert.ok(cy - ry > g.중심높이 + g.높이 * .47 - 3.65 * v - 3.5 * chin);
        assert.ok(side * (cx - mouth) - rx > SPEC.입.너비 * .53 + .9);
      }
    }
  }
});

test('옆선은 얼굴에 비례해 부풀고 쉬는 유리의 여백은 그대로다', () => {
  for (const width of [390, 960]) {
    const stage = { width, height: 650, faceWidth: 322 * width / 390, room: 160,
      edgeRoom: M.시각재질.옆선폭, depth: M.원근너비배수, panel: { style: {} }, rim: { setAttribute() {} } };
    setOutline(stage, 1);
    assert.ok(Math.abs(stage.lastBulge / width - 10.5 / 390) < 1e-10);
    setOutline(stage, 0);
    assert.ok(stage.outline.startsWith('M 10.5 '));
  }
});

test('첫째 · 둘째 도리도리는 창과 얼굴 궤적이 똑같다(두 종류처럼 보이던 문제)', () => {
  const one = makeHuffMotion(SPEC, M, 1, [0, 0], [0, 0], {}, true);
  const end = M.도리시간;
  const two = makeHuffMotion(SPEC, M, 1, one.yaw(end), one.power(end),
    Object.fromEntries(Object.entries(one.eyes).map(([k, track]) => [k, track(end)])), true);
  for (let t = 0; t <= end; t += 16) {
    assert.deepEqual(one.yaw(t), two.yaw(t));
    assert.deepEqual(one.power(t), two.power(t));
    for (const k of Object.keys(one.eyes)) assert.deepEqual(one.eyes[k](t), two.eyes[k](t), k);
  }
  assert.ok(one.power(500)[0] > .999 && one.power(720)[0] < M.표면.눈켜짐);
  assert.ok(one.power(end).every(v => v === 0));
  assert.ok(end < M.HUFF_GAP);
});

test('흥은 정면에서 옆눈과 삐죽한 입을 남기고 꺼진다', () => {
  const { yaw, power, eyes } = makeHuffMotion(SPEC, M, 1);
  const t = 1200;
  assert.ok(Math.abs(yaw(t)[0]) < 1 && power(t)[0] > .9);
  assert.ok(eyes.시선(t)[0] > .1 && eyes.시선(t)[0] < .4 && eyes.입모음(t)[0] > .7);
  assert.ok([...yaw(M.HUFF_MS), ...power(M.HUFF_MS)].every(v => v === 0));
});

test('도리도리와 흥은 잠금 해제 한 장 전에 정면과 곡 화면에 도달한다', () => {
  for (const shake of [true, false]) {
    const { yaw, power } = makeHuffMotion(SPEC, M, 1, [0, 0], [0, 0], {}, shake);
    const t = (shake ? M.도리시간 : M.HUFF_MS) - 1000 / 30;
    assert.ok([...yaw(t), ...power(t)].every(v => v === 0));
  }
});

test('목표가 바뀌는 순간에도 위치 · 속도가 끊기지 않는다', () => {
  const cut = M.흥목표[2].시각;
  const follow = makeTrack(M.흥목표, '각도', [0, 0], M.스프링.회전);
  const single = makeTrack(M.흥목표.slice(0, 2), '각도', [0, 0], M.스프링.회전);
  follow(cut).forEach((v, i) => assert.ok(Math.abs(v - single(cut)[i]) < 1e-8));
});
