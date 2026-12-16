// 저장소 루트에서 실제 앱을 띄우고 실행한다. 사용법은 연구노트 참조.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { APP_VERSION } from '../../js/version.js';
import { M } from '../../js/huff.js';

const [, , port, output, ...options] = process.argv;
const url = 'http://127.0.0.1:' + port + '/music-quiz/';
const require = createRequire(import.meta.url);
const core = process.env.PLAYWRIGHT_CORE || 'playwright-core';
const { chromium } = require(core);
const { PNG } = require(path.join(path.dirname(require.resolve(core)), 'lib/utilsBundle.js'));
const browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
const phone = { width: 390, height: 844 }, wide = { width: 1280, height: 860 };
const file = name => path.join(output, name);
const errors = [];
await mkdir(output, { recursive: true });

async function open(viewport, dark, before = false, dpr = 2.5) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: dpr, locale: 'ko-KR' });
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const request = route.request().url();
    if (!request.startsWith(url)) return route.abort();
    const name = request.slice(url.length);
    if (before && ['style.css', 'js/huff.js', 'js/egg.js'].includes(name)) {
      const body = execFileSync('git', ['show', '428c87b:music-quiz/' + name]);
      return route.fulfill({ body, contentType: name.endsWith('.css') ? 'text/css' : 'text/javascript' });
    }
    return route.continue();
  });
  await page.addInitScript(version => {
    localStorage.setItem('music-quiz:seen-version', JSON.stringify(version));
    Math.random = () => .42;
  }, APP_VERSION);
  await page.goto(url);
  if (dark) await page.click('#themeBtn');
  await page.keyboard.type('yyyyynny');
  await page.waitForSelector('#eggSheet[open]');
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await Promise.all(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished));
    // 브라우저가 그리는 실제 장면을 지정한 시각에 읽는다. 동작과 입력 처리는 앱이 맡는다.
    performance.now = () => window.시각;
    window.시각 = 0;
  });
  return page;
}

const at = (page, t) => page.evaluate(async t => {
  window.시각 = t;
  await new Promise(requestAnimationFrame);
}, t);
async function tap(page, t, x = 30) {
  await at(page, t);
  await page.mouse.click(x, 30);
}
const state = page => page.locator('#eggSheet').evaluate(d => {
  const css = getComputedStyle(d), panel = d.querySelector('.turning-panel');
  const get = (key, fallback) => Number(css.getPropertyValue('--' + key) || fallback);
  return { 단계: d.dataset.huff, 각도: Number(panel.style.transform.match(/rotateY\(([-.\d]+)/)?.[1] || 0),
    눈: get('eyes', 0), 영상: get('video', 1), 글자: get('ui', 1), 옆선: get('rim-left', .34),
    잠금: d.querySelector('.sheet-body').inert };
});

function ratio(a, b) {
  const luminance = rgb => rgb.reduce((sum, c, i) => {
    const x = c / 255;
    return sum + [.2126, .7152, .0722][i] * (x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
  }, .05);
  const r = luminance(a) / luminance(b);
  return Math.max(r, 1 / r).toFixed(2);
}

async function colors(page, shot) {
  const pts = await page.evaluate(() => {
    const point = (selector, x, y) => {
      const el = document.querySelector(selector), b = el.getBBox();
      const p = new DOMPoint(b.x + b.width * x, b.y + b.height * y).matrixTransform(el.getScreenCTM());
      return [p.x * devicePixelRatio, p.y * devicePixelRatio];
    };
    return [point('.aperture', .5, .52), point('.spark', .5, .5), point('.cheek-plane circle', .33, .56),
      point('.features', .50, .36), point('.glass-rim path', .5, 0)];
  });
  const { data, width } = PNG.sync.read(shot);
  const pixel = (x, y) => {
    const k = (Math.floor(y) * width + Math.floor(x)) * 4;
    return [...data.subarray(k, k + 3)];
  };
  const [눈, 반사점, 볼, 유리] = pts.map(([x, y]) => pixel(x, y));
  const [x, y] = pts[4];
  const edge = Array.from({ length: 260 }, (_, i) => pixel(x, y + i)).sort((a, b) => b[1] - a[1])[0];
  return { 눈, 반사점, 볼, 유리, 윗선: edge, 눈대비: ratio(눈, 유리), 빛대비: ratio(눈, 반사점), 윗선대비: ratio(edge, 유리) };
}
async function record(viewport, dark) {
  const page = await open(viewport, dark, false, 2);
  const name = '흥-' + (viewport === phone ? '휴대폰' : '넓은화면') + (dark ? '-다크' : '-라이트') + '.webm';
  const encoder = spawn(process.env.FFMPEG_PATH || 'ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe',
    '-framerate', '30', '-c:v', 'mjpeg', '-i', 'pipe:0', '-an', '-c:v', 'libvpx-vp9', '-crf', '13',
    '-b:v', '0', '-deadline', 'realtime', '-cpu-used', '6', '-pix_fmt', 'yuv420p', file(name)],
    { windowsHide: true, stdio: ['pipe', 'ignore', 'inherit'] });
  const done = once(encoder, 'exit');
  for (let i = 0; i < 138; i++) {
    const t = i * 1000 / 30;
    if ([9, 45, 81].includes(i)) await tap(page, t, i === 81 && dark ? viewport.width - 30 : 30);
    else await at(page, t);
    const s = await state(page);
    assert.equal(s.눈 * s.영상, 0);
    if (i === 96) assert.equal(s.단계, 'huff');
    const shot = await page.screenshot({ type: 'jpeg', quality: 98 });
    if (!encoder.stdin.write(shot)) await once(encoder.stdin, 'drain');
  }
  encoder.stdin.end();
  assert.equal((await done)[0], 0);
  const size = await page.evaluate(async data => {
    const v = document.createElement('video');
    v.src = 'data:video/webm;base64,' + data;
    await new Promise((ok, fail) => { v.onloadeddata = ok; v.onerror = fail; });
    v.currentTime = 3.2;
    await new Promise(ok => { v.onseeked = ok; });
    return [v.videoWidth, v.videoHeight, v.duration];
  }, (await readFile(file(name))).toString('base64'));
  assert.deepEqual(size, [viewport.width * 2, viewport.height * 2, 4.6]);
  console.log(name, size);
  await page.close();
}

async function timing(page) {
  return page.evaluate(async () => {
    const { M, SPEC, makeHuffMotion, makeTrack } = await import('./js/huff.js');
    const shake = makeHuffMotion(SPEC, M, 1, [0, 0], [0, 0], {}, true);
    const huff = makeHuffMotion(SPEC, M, 1);
    const end = M.HUFF_MS;
    const raw = key => makeTrack(M.흥목표, key, [0, 0], M.스프링[key === '각도' ? '회전' : '발광'])(end);
    const first = (t, condition) => {
      while (t < 2000 && !condition(t)) t++;
      return t;
    };
    const ease = n => { const u = Math.max(0, Math.min(1, n)); return u * u * (3 - 2 * u); };
    const eye = t => ease((huff.power(t)[0] - M.표면.눈켜짐) / (1 - M.표면.눈켜짐));
    const video = t => 1 - ease(huff.power(t)[0] / M.표면.영상꺼짐);
    const last = end - 1000 / 60;
    return {
      도리눈꺼짐: first(500, t => shake.power(t)[0] <= M.표면.눈켜짐),
      정면근접: first(980, t => Math.abs(huff.yaw(t)[0]) <= 1),
      눈소등: [.9, .1, 0].map(k => first(1000, t => eye(t) <= k)),
      영상복귀: [.1, .9].map(k => first(1000, t => video(t) >= k)),
      정면시선: huff.eyes.시선(1180)[0], 끝각도원본: raw('각도'), 끝발광원본: raw('발광'),
      직전각도: huff.yaw(last), 직전발광: huff.power(last), 직전영상: video(last),
      끝각도: huff.yaw(end), 끝발광: huff.power(end)
    };
  });
}

async function checkInput(page) {
  await tap(page, 5000);
  await tap(page, 5200);
  for (const t of [5670, 5800, 5896, 6100]) {
    await at(page, t);
    assert.equal((await state(page)).영상, 0, '예약된 도리도리 사이에 영상 노출');
  }
  await tap(page, 6150, 350);
  await at(page, 6659);
  const s = await state(page);
  assert.ok(s.각도 < -20 && s.잠금);
  await page.locator('#eggSheet [data-close]').evaluate(el => el.click());
  const closing = await state(page);
  assert.equal(closing.단계, 'closing');
  assert.equal(closing.각도, s.각도);
  await at(page, 6859);
  const back = await state(page);
  assert.ok(Math.abs(back.각도) < 1 && !back.눈);
  await page.waitForSelector('#eggSheet:not([open])', { state: 'attached' });
  assert.equal((await state(page)).잠금, false);
}

async function live(viewport, dark) {
  const page = await open(viewport, dark);
  await page.evaluate(() => {
    delete performance.now;
    document.querySelector('#eggSheet').addEventListener('click', () => { window.누름 = performance.now(); });
  });
  const elapsed = [];
  for (const phase of ['shake', 'shake', 'huff']) {
    await page.mouse.click(30, 30);
    assert.equal((await state(page)).단계, phase);
    await page.waitForFunction(() => document.querySelector('#eggSheet').dataset.huff === 'idle', null, { timeout: 3000 });
    elapsed.push(await page.evaluate(() => Math.round(performance.now() - window.누름)));
  }
  console.log(viewport.width, dark ? '다크' : '라이트', '실시간 복귀 관측', elapsed);
  await page.close();
}

async function accessibility(dark) {
  const page = await open(phone, dark);
  const session = await page.context().newCDPSession(page);
  for (const [i, [name, value]] of [['prefers-reduced-motion', 'reduce'], ['prefers-reduced-transparency', 'reduce'],
    ['prefers-contrast', 'more']].entries()) {
    await session.send('Emulation.setEmulatedMedia', { features: [{ name, value }] });
    const t = i * 4000;
    for (const dt of [0, 200, 400]) await tap(page, t + dt);
    await at(page, t + 909);
    const s = await state(page);
    assert.equal(s.단계, 'huff');
    assert.equal(s.눈, 1);
    const [fill, surface, blur] = await page.locator('#eggSheet').evaluate(d => [
      getComputedStyle(d.querySelector('.glass-rim path')).fill, getComputedStyle(d).getPropertyValue('--surface').trim(),
      getComputedStyle(d, '::backdrop').backdropFilter
    ]);
    if (i === 0) assert.equal(s.각도, 0);
    else assert.equal(fill, await page.evaluate(c => {
      const el = document.createElement('span');
      el.style.color = c;
      document.body.append(el);
      const color = getComputedStyle(el).color;
      el.remove();
      return color;
    }, surface));
    if (i === 1) assert.equal(blur, 'none');
    await at(page, t + 400 + M.HUFF_MS);
    assert.equal((await state(page)).잠금, false);
  }
  await page.close();
}

async function inspect(viewport, dark, before, shots) {
  const page = await open(viewport, dark, before);
  const tag = (before ? '11차' : '12차') + (dark ? ' 다크' : ' 라이트');
  const mobile = viewport === phone;
  const capture = async (time, key) => {
    await at(page, time);
    // 이전판 버튼에는 별도 전환이 남아 있어 고정 자세에서 끝날 때까지 기다린다.
    if (before) await page.evaluate(() => Promise.all(document.getAnimations()
      .filter(a => a instanceof CSSTransition).map(a => a.finished)));
    const shot = await page.screenshot();
    shots[tag + key] = shot.toString('base64');
    return shot;
  };
  if (mobile && !dark) console.log(tag, await timing(page));
  await tap(page, 0);
  if (mobile) {
    for (const t of before ? [920] : [265, 490, 655, 920]) await capture(t, '도리' + t);
    if (!before) assert.equal((await state(page)).잠금, false);
  }
  await tap(page, 1500);
  await at(page, 1765);
  assert.equal((await state(page)).단계, 'shake');
  await tap(page, 3000);
  const shot = await capture(3509, mobile ? '버팀' : '넓게');
  assert.equal((await state(page)).단계, 'huff');
  if (mobile) console.log(tag, await colors(page, shot));
  const shape = await page.locator('#eggSheet').evaluate(d => {
    const rim = d.querySelector('.glass-rim path');
    return [getComputedStyle(d.querySelector('.sheet-body')).overflowY, rim.getBBox().y + rim.getBBox().height - d.offsetHeight,
      rim.ownerSVGElement.getScreenCTM().b, Number(d.querySelector('.cheek-plane circle').getAttribute('r'))];
  });
  assert.ok(shape[0] === 'hidden' && Math.abs(shape[1]) < .01 && shape[2] === 0 && shape[3] > 12);
  if (mobile && !before) for (const t of [1040, 1180, 1240, 1360]) await capture(3000 + t, '복귀' + t);
  const end = 3000 + (before ? 1400 : M.HUFF_MS);
  await at(page, end - 1000 / 60);
  const last = await state(page);
  await at(page, end);
  const done = await state(page);
  if (mobile && !dark) console.log(tag, '마지막 두 장', last, done);
  if (!before) {
    assert.ok(!done.잠금 && done.영상 === 1 && Math.abs(last.옆선 - done.옆선) < .002);
    if (mobile) await checkInput(page);
  }
  await page.close();
}

async function contactSheet(shots) {
  const page = await browser.newPage();
  const data = await page.evaluate(async shots => {
    const canvas = document.createElement('canvas');
    canvas.width = 1800;
    canvas.height = 3620;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f6f4f8';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const label = (text, x, y, size, color = '#352b3c') => {
      ctx.font = '600 ' + size + 'px "Malgun Gothic", sans-serif';
      ctx.fillStyle = color;
      ctx.fillText(text, x, y);
    };
    label('흥   /   열두 번째 다듬기', 60, 85, 51);
    label('실제 앱 촬영   ·   화면 배율 2.5배   ·   누른 뒤 경과 시간은 밀리초', 60, 135, 25, '#79657e');
    let y = 215;
    async function row(title, keys, captions) {
      label(title, 60, y, 32);
      const wide = keys.length === 2;
      const w = wide ? 830 : 405, h = wide ? 558 : 398;
      for (const [i, key] of keys.entries()) {
        const img = new Image();
        img.src = 'data:image/png;base64,' + shots[key];
        await img.decode();
        const x = 60 + i * (w + 20);
        const srcH = wide ? img.height : 958;
        ctx.drawImage(img, 0, img.height - srcH, img.width, srcH, x, y + 26, w, h);
        label(captions[i], x, y + h + 68, 24, '#69566e');
      }
      y += h + 145;
    }
    const modes = ['라이트', '다크'];
    const compare = key => modes.flatMap(mode => ['11차 ', '12차 '].map(v => v + mode + key));
    const versions = ['라이트  ·  11차', '라이트  ·  12차', '다크  ·  11차', '다크  ·  12차'];
    await row('01    돌아서서 버티는 순간   ·   509', compare('버팀'), versions);
    await row('02    도리도리 뒤   ·   920', compare('도리920'), versions);
    await row('03    첫째와 둘째   ·   정면으로 오며 소등', [265, 490, 655, 920].map(t => '12차 라이트도리' + t),
      ['265   왼쪽', '490   오른쪽', '655   잦아듦', '920   곡 화면']);
    for (const [i, mode] of modes.entries()) {
      await row('0' + (4 + i) + '    셋째   ·   ' + mode, [1040, 1180, 1240, 1360].map(t => '12차 ' + mode + '복귀' + t),
        ['1040   돌아오기', '1180   곁눈질', '1240   소등', '1360   영상 복귀']);
    }
    await row('06    넓은 화면   ·   1280 × 860', modes.map(mode => '12차 ' + mode + '넓게'), modes);
    return canvas.toDataURL().split(',')[1];
  }, shots);
  await writeFile(file('장면표.png'), Buffer.from(data, 'base64'));
  await page.close();
}

try {
  if (options.includes('--영상')) {
    for (const viewport of [phone, wide]) for (const dark of [false, true]) await record(viewport, dark);
  }
  if (!options.includes('--영상')) {
    const shots = {};
    for (const dark of [false, true]) {
      for (const before of [true, false]) await inspect(phone, dark, before, shots);
      await inspect(wide, dark, false, shots);
      await accessibility(dark);
      for (const viewport of [phone, wide]) await live(viewport, dark);
    }
    await contactSheet(shots);
    console.log('장면표 · 누름 · 중단 · 접근성 확인 완료');
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}

