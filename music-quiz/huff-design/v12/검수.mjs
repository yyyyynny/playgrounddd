// 저장소 루트에서 실제 앱을 띄우고 실행한다. 사용법은 연구노트 참조.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { APP_VERSION } from '../../js/version.js';
import { M, SPEC, makeHuffMotion } from '../../js/huff.js';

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
  if (options.includes('--복귀')) await page.clock.install();
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', route => {
    const request = route.request().url();
    if (!request.startsWith(url)) return route.abort();
    const name = request.slice(url.length);
    if (before && ['style.css', 'js/huff.js', 'js/egg.js'].includes(name)) {
      const ref = before === true ? '428c87b' : before;
      const body = execFileSync('git', ['show', ref + ':music-quiz/' + name]);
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
    await Promise.allSettled(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished));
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
    return [point('.aperture', .5, .52), point('.spark', .5, .5), point('.cheek-plane > *', .33, .56),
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
  const page = await open(viewport, dark);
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
  assert.deepEqual(size, [viewport.width * 2.5, viewport.height * 2.5, 4.6]);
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
    const body = d.querySelector('.sheet-body'), css = getComputedStyle(body);
    return [body.inert && (css.overflowY === 'hidden' || css.opacity === '0'), rim.getBBox().y + rim.getBBox().height - d.offsetHeight,
      rim.ownerSVGElement.getScreenCTM().b, d.querySelector('.cheek-plane > *').getBBox().width];
  });
  assert.ok(shape[0] && Math.abs(shape[1]) < .01 && shape[2] === 0 && shape[3] > (before ? 24 : 19));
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

async function frame(page) {
  return page.locator('#eggSheet').evaluate(d => {
    const find = s => d.querySelector(s);
    const body = find('.sheet-body'), panel = find('.turning-panel'), rim = find('.glass-rim path');
    const box = d.getBoundingClientRect();
    const parts = { 영상: '.egg-video', 제목: 'h2', 다음: '#eggNext', 닫기: '[data-close]', 목록: '.egg-bar', 곡: '.egg-list ol', 유리: '.glass-rim path' };
    const sizes = {};
    for (const [name, selector] of Object.entries(parts)) {
      const el = find(selector), r = el.getBoundingClientRect(), css = getComputedStyle(el);
      const opacity = +css.opacity * (body.contains(el) ? +getComputedStyle(body).opacity : 1);
      sizes[name] = [r.x - box.x, r.y - box.y, r.width, r.height, opacity, parseFloat(css.borderRadius)];
    }
    return { 단계: d.dataset.huff, 너비: body.clientWidth, 막대: body.offsetWidth - body.clientWidth,
      스크롤: body.scrollTop, 옆선: +getComputedStyle(find('.glass-rim stop')).stopOpacity,
      회전: getComputedStyle(panel).transform, 외곽: rim.getAttribute('d'), 안쪽: panel.style.clipPath,
      채움: getComputedStyle(rim).fill, 요소: sizes };
  });
}

async function list(page, on) {
  await page.locator('#eggListBtn').click();
  await page.evaluate(async () => {
    await new Promise(requestAnimationFrame);
    await Promise.allSettled(document.getAnimations().filter(a => a instanceof CSSTransition).map(a => a.finished));
  });
  assert.equal(await page.locator('#eggListBtn').getAttribute('aria-expanded'), String(on));
}

function pixels(a, b) {
  const first = PNG.sync.read(a), second = PNG.sync.read(b);
  let count = 0, max = 0, strong = 0;
  for (let i = 0; i < first.data.length; i += 4) {
    const diff = Math.max(Math.abs(first.data[i] - second.data[i]), Math.abs(first.data[i+1] - second.data[i+1]), Math.abs(first.data[i+2] - second.data[i+2]));
    if (diff) count++;
    if (diff > 15) strong++;
    max = Math.max(max, diff);
  }
  return [count, strong, max];
}

function peakPressure(shake) {
  const { eyes, power } = makeHuffMotion(SPEC, M, 1, [0, 0], [0, 0], {}, shake);
  let peak = 0, pressure = 0;
  for (let t = 0; t <= (shake ? M.도리시간 : M.HUFF_MS); t++) {
    const value = eyes.볼압력(t)[0] * power(t)[0];
    if (value > pressure) { peak = t; pressure = value; }
  }
  return { peak, pressure };
}

// 영역만 촬영하면 크로미움에서 뒤쪽 흐림이 달라진다. 전체를 먼저 그린 뒤 필요한 부분만 읽는다.
async function cropScreen(page, box) {
  const screen = PNG.sync.read(await page.screenshot()), scale = screen.width / page.viewportSize().width;
  const crop = new PNG({ width: Math.round(box.width * scale), height: Math.round(box.height * scale) });
  PNG.bitblt(screen, crop, Math.floor(box.x * scale), Math.floor(box.y * scale), crop.width, crop.height, 0, 0);
  return PNG.sync.write(crop);
}

async function sameRest(old, page, box, lastTap = 2200) {
  for (const p of [old, page]) await at(p, lastTap + M.HUFF_MS);
  // 같은 색도 혼합식에서는 문자열 표기가 달라져 채움은 아래의 실제 화소로 비교한다.
  const { 채움: a, ...before } = await frame(old), { 채움: b, ...after } = await frame(page);
  assert.deepEqual(after, before);
  const clip = { ...box, y: Math.floor(box.y), height: Math.ceil(box.height) };
  const [diff] = pixels(await cropScreen(old, clip), await cropScreen(page, clip));
  assert.equal(diff, 0);
  return diff;
}

async function faceClip(page, viewport) {
  const box = await page.locator('#eggSheet').boundingBox();
  const width = viewport === phone ? 250 : 620, height = width * .6;
  return { x: (viewport.width - width) / 2, y: Math.floor(box.y + box.height / 2 - height * .39), width, height };
}

async function inspectCheeks() {
  const shake = peakPressure(true).peak, huff = peakPressure(false).peak;
  const rows = [], palette = [];
  for (const viewport of [phone, wide]) for (const dark of [false, true]) {
    const label = viewport.width + (dark ? '-다크' : '-라이트');
    const old = await open(viewport, dark, '561ddc1'), page = await open(viewport, dark);
    const box = await page.locator('#eggSheet').boundingBox();
    const clip = await faceClip(page, viewport);
    const shots = [];
    for (const [name, t] of [['도리', shake], ['흥', 2200 + huff]]) {
      for (const p of [old, page]) {
        for (const tapTime of t === shake ? [0] : [1100, 2200]) await tap(p, tapTime);
        await at(p, t);
        const shot = await cropScreen(p, clip);
        shots.push(shot.toString('base64'));
        if (p === page) await writeFile(file(name + '-' + label + '.png'), shot);
        // 볼 안의 표본을 눈의 좌표계로 옮겨 실제 눈 윤곽에 가린 면적을 추정한다.
        const overlap = await p.locator('.cheek-plane > *').evaluateAll(cheeks => cheeks.map((el, i) => {
          const eye = document.querySelectorAll('.aperture')[i], b = el.getBBox();
          const matrix = eye.getScreenCTM().inverse().multiply(el.getScreenCTM());
          let hits = 0, total = 0;
          for (let x = -99; x <= 99; x += 2) for (let y = -99; y <= 99; y += 2) {
            if (x * x + y * y > 10000) continue;
            const pt = new DOMPoint(b.x + b.width * (100 + x) / 200, b.y + b.height * (100 + y) / 200);
            if (eye.isPointInFill(pt.matrixTransform(matrix))) hits++;
            total++;
          }
          return +(100 * hits / total).toFixed(2);
        }));
        // 같은 자세에서 퀴즈만 숨겨 얼굴 안에 남은 배경의 영향을 센다.
        const quiz = p.locator('.page');
        await quiz.evaluate(el => el.style.visibility = 'hidden');
        const diff = pixels(shot, await cropScreen(p, clip));
        await quiz.evaluate(el => el.style.visibility = '');
        if (p === page) {
          assert.equal(diff[0], 0);
          assert.ok(Math.max(...overlap) < 1);
          assert.equal(await page.locator('.mouth').getAttribute('d'), await old.locator('.mouth').getAttribute('d'));
        }
        console.log(label, name, p === old ? '이전' : '수정', '양쪽 가림률', overlap, '배경 영향 화소·15 초과·최대', diff);
      }
    }
    rows.push([label, shots]);
    if (viewport === wide && dark) {
      const face = page.locator('.face-set svg');
      for (const tone of ['#ffa3bb', '#f7a8cf', '#ffb8c8']) {
        await face.evaluate((svg, c) => svg.style.setProperty('--cheek-tone', c), tone);
        const pic = await cropScreen(page, clip);
        const { data, width } = PNG.sync.read(pic);
        const b = await page.locator('.cheek-plane ellipse').first().boundingBox();
        const i = 4 * (Math.floor((b.y + b.height / 2 - clip.y) * 2.5) * width + Math.floor((b.x + b.width / 2 - clip.x) * 2.5));
        const rgb = [...data.subarray(i, i + 3)].join(' · ');
        console.log('다크 볼 중심', tone, rgb);
        palette.push([tone + '    /    ' + rgb, pic.toString('base64')]);
      }
      await face.evaluate(svg => svg.style.removeProperty('--cheek-tone'));
    }
    console.log(label, '곡 화면 차이', await sameRest(old, page, box));
    await old.close();
    await page.close();
  }
  const page = await browser.newPage();
  await sheet(page, '볼의 위치와 뒷화면 비침   /   실제 앱 2.5배', ['도리도리 전', '수정 후  ·  ' + shake + '밀리초', '흥 전', '수정 후  ·  ' + huff + '밀리초'], rows, '볼-장면표');
  await sheet(page, '다크 홍조   /   같은 자세와 농도에서 볼 중심의 빨강 · 초록 · 파랑 비교', palette.map(([c]) => c),
    [['1280 × 860    ·    흥 ' + huff + '밀리초    ·    왼쪽 채택', palette.map(([, shot]) => shot)]], '채색비교');
  await page.close();
}

async function sheet(page, title, columns, rows, name) {
  const data = await page.evaluate(async ({ title, columns, rows }) => {
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    const w = columns.length === 3 ? 670 : columns.length === 4 ? 530 : 400, h = w * .6;
    canvas.width = (w + 16) * columns.length + 80;
    canvas.height = 140 + rows.length * (h + 80);
    ctx.fillStyle = '#f7f5f8';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#382c43';
    ctx.font = 'bold 38px "Malgun Gothic"';
    ctx.fillText(title, 48, 62);
    ctx.font = 'bold 25px "Malgun Gothic"';
    columns.forEach((text, i) => ctx.fillText(text, 48 + i * (w + 16), 116));
    for (const [j, [label, shots]] of rows.entries()) {
      const y = 140 + j * (h + 80);
      for (const [i, shot] of shots.entries()) {
        const img = new Image();
        img.src = 'data:image/png;base64,' + shot;
        await img.decode();
        ctx.drawImage(img, 48 + i * (w + 16), y, w, h);
      }
      ctx.fillText(label, 48, y + h + 40);
    }
    return canvas.toDataURL().split(',')[1];
  }, { title, columns, rows });
  await writeFile(file(name + '.png'), Buffer.from(data, 'base64'));
}

async function inspectPuff() {
  const moments = [['도리 시작', 420], ['도리 최고', 300 + peakPressure(true).peak], ['흥 시작', 2820],
    ['첫 버팀', 2960], ['흥 최고', 2700 + peakPressure(false).peak], ['숨 고르기', 3490], ['끝', 3890]];
  const columns = moments.map(([name, t]) => name + '   ·   ' + t / 1000 + '초');
  const board = await browser.newPage(), candidates = [];
  for (const viewport of [phone, wide]) {
    const rows = [];
    for (const dark of [false, true]) {
      const mode = dark ? '다크' : '라이트', key = viewport.width + '-' + mode;
      const old = await open(viewport, dark, '2c1370f'), page = await open(viewport, dark);
      const clip = await faceClip(page, viewport);
      async function capture(p, radii) {
        // 실제 앱의 볼 반경만 바꿔 같은 시각과 농도로 비교한다.
        if (radii) await p.evaluate(async ([홍조반경, 팽창반경]) => {
          const { SPEC } = await import('./js/huff.js');
          Object.assign(SPEC.눈, { 홍조반경, 팽창반경 });
        }, radii);
        const shots = [];
        await tap(p, 300);
        for (const [name, t] of moments) {
          if (t === 2820) {
            await tap(p, 1500);
            await tap(p, 2700, dark ? viewport.width - 30 : 30);
          }
          await at(p, t);
          const shot = await cropScreen(p, clip);
          shots.push(shot.toString('base64'));
          if (p === page) await writeFile(file(key + '-' + t + '.png'), shot);
          if (!radii && viewport === wide && dark) {
            const shape = await p.locator('.cheek-plane').evaluate(g => {
              const b = g.firstElementChild.getBBox();
              return [b.width, b.height, b.height / b.width, +getComputedStyle(g).opacity];
            });
            console.log(name, p === old ? '이전' : '수정', '너비·높이·비율·농도', shape.map(v => +v.toFixed(3)));
          }
        }
        return shots;
      }
      const before = await capture(old), after = await capture(page);
      rows.push([mode + '   ·   이전', before], [mode + '   ·   수정', after]);
      console.log(key, '곡 화면 차이', await sameRest(old, page, await page.locator('#eggSheet').boundingBox(), 2700));
      await old.close();
      await page.close();
      if (viewport === wide) {
        for (const [label, radii] of [['가   ·   가로형', [[7.6, 3], [11.5, 7.7]]],
          ['나   ·   둥근 타원   /   채택'], ['다   ·   원형에 가까운 볼', [[9.2, 3.9], [13.6, 12.6]]]]) {
          const p = radii && await open(viewport, dark);
          candidates.push([mode + '   /   ' + label, p ? await capture(p, radii) : after]);
          if (p) await p.close();
        }
      }
    }
    await sheet(board, '홍조와 볼 부풀기   /   ' + viewport.width + ' × ' + viewport.height + '   ·   시연 영상 기준', columns, rows, '볼-' + viewport.width);
  }
  await sheet(board, '볼 모양 세 가지   /   1280 × 860   ·   같은 자세와 농도', columns, candidates, '볼-후보');
  await board.close();
}

async function inspectBulge() {
  const { peak, pressure } = peakPressure(false);
  // 직선 끝과 볼 정점의 가로 거리. 회전한 유리와 회전 전 내용의 경로를 각각 읽는다.
  function edges(path) {
    const points = path.match(/[MLC][^MLCZ]+/g).map(s => [s[0], ...s.slice(1).trim().split(/\s+/).slice(-2).map(Number)]);
    const lines = points.filter(([cmd]) => cmd === 'L').map(([, x]) => x);
    const [, left, y] = points.reduce((a, b) => a[1] < b[1] ? a : b);
    const right = Math.max(...points.map(([, x]) => x));
    return { left, right, y, widths: [Math.min(...lines) - left, right - Math.max(...lines)] };
  }
  for (const viewport of [phone, wide]) for (const dark of [false, true]) {
    const label = viewport.width + (dark ? '-다크' : '-라이트');
    const old = await open(viewport, dark, '35a5e46'), page = await open(viewport, dark);
    for (const p of [old, page]) {
      for (const t of [0, 1100, 2200]) await tap(p, t);
      await at(p, 2200 + peak);
    }
    const box = await page.locator('#eggSheet').boundingBox();
    const current = await frame(page), rim = edges(current.외곽), panel = edges(current.안쪽);
    const [left, right] = panel.widths, [before] = edges((await frame(old)).안쪽).widths;
    // 세로축으로 도는 판의 실제 행렬에서 가로 배율과 원근 항을 읽어 유리 양끝과 맞춘다.
    const [m11, , , m14] = current.회전.match(/^matrix3d\((.+)\)$/)[1].split(',').map(Number);
    for (const side of ['left', 'right']) {
      const x = panel[side] - box.width / 2;
      assert.ok(Math.abs(box.width / 2 + x * m11 / (1 + x * m14) - rim[side]) < .002);
    }
    const stroke = await page.locator('.glass-rim path').evaluate(el => parseFloat(getComputedStyle(el).strokeWidth));
    assert.ok(Math.abs(left - right) < .002 && Math.abs(left - 10.5 * pressure * box.width / 390) < .002);
    assert.ok(box.x + rim.left >= stroke / 2 - .001 && box.x + rim.right <= viewport.width - stroke / 2 + .001);
    const shot = await page.screenshot({ path: file('최고-' + label + '.png') });
    if (viewport === wide) {
      // 대화창 바깥에서 유리를 숨겼을 때 실제로 색이 달라져야 한다.
      const x = box.x + rim.left + 3;
      assert.ok(x < box.x);
      const glass = page.locator('.glass-rim');
      await glass.evaluate(el => el.style.visibility = 'hidden');
      const bare = await page.screenshot();
      await glass.evaluate(el => el.style.visibility = '');
      const pixel = pic => {
        const { width, data } = PNG.sync.read(pic), scale = width / viewport.width;
        const i = 4 * (Math.floor((box.y + rim.y) * scale) * width + Math.floor(x * scale));
        return data.subarray(i, i + 3);
      };
      assert.notDeepEqual(pixel(shot), pixel(bare));
    }
    const diff = await sameRest(old, page, box);
    console.log(label, peak, '밀리초', '상자', box.width, '한쪽 폭', before.toFixed(3), '→', left.toFixed(3),
      '비율', (100 * left / box.width).toFixed(3) + '%', '투영 후 양쪽 폭', rim.widths.map(x => x.toFixed(3)), '복귀 차이', diff);
    await old.close();
    await page.close();
  }
}

async function inspectReturn(viewport, dark, expanded, before) {
  const page = await open(viewport, dark, before);
  // 외부 재생기가 없어도 실제 목록 제목의 글자 가장자리까지 확인한다.
  await page.evaluate(() => {
    document.querySelector('#eggTitle').textContent = document.querySelector('.egg-item span:last-child').textContent;
  });
  if (expanded) await list(page, true);
  const label = [viewport.width, dark ? '다크' : '라이트', expanded ? '펼침' : '접힘', before || '수정'].join(' ');
  const idle = await frame(page);
  const box = await page.locator('#eggSheet').boundingBox();
  const x = Math.max(0, box.x - 4), y = Math.max(0, Math.floor(box.y) - 4);
  const clip = { x, y, width: viewport.width - 2 * x, height: viewport.height - (viewport === phone ? y : 2 * y) };
  const shots = [];
  async function pair(name, end, phase) {
    async function step(t) {
      if (phase !== 'closing') return at(page, t);
      await page.evaluate(t => { window.시각 = t; }, t);
      await page.clock.runFor(16);
    }
    for (let i = 12; i > 0; i--) await step(end - i * 1000 / 60);
    const left = await frame(page), a = await cropScreen(page, clip);
    await step(end);
    const right = await frame(page), b = await cropScreen(page, clip);
    assert.equal(left.단계, phase);
    assert.equal(right.단계, 'idle');
    const delta = Object.fromEntries(Object.entries(left.요소).map(([k, v]) => [k, v.map((x, i) => Math.abs(x - right.요소[k][i]))]));
    const geometry = Object.values(delta).flatMap(v => v.slice(0, 4));
    const diff = a.equals(b) ? [0, 0, 0] : pixels(a, b);
    console.log(label, name, '위치·크기 최댓값', Math.max(...geometry).toFixed(5), '영상 농도', delta.영상[4],
      '옆선', left.옆선, '화소 차이·15 초과·최대', diff);
    if (!before) {
      assert.deepEqual({ ...left, 단계: 'idle' }, right, label + name);
      assert.deepEqual(right.요소, idle.요소);
      assert.equal(diff[0], 0, label + name);
    }
    shots.push(before ? diff[0] : [a, b].map(pic => pic.toString('base64')));
  }
  async function press(t) {
    if (!expanded) return tap(page, t);
    await at(page, t);
    const box = await page.locator('#eggSheet .sheet-head').boundingBox();
    await page.mouse.move(box.x + 40, box.y + 32);
    await page.mouse.down();
    await page.mouse.move(box.x + 40, box.y + 62);
    await page.mouse.up();
    await page.evaluate(() => document.getAnimations().filter(a => a instanceof CSSTransition).forEach(a => a.finish()));
  }
  await press(0);
  await pair('도리', M.도리시간, 'shake');
  await press(1100);
  await press(2200);
  await pair('흥', 2200 + M.HUFF_MS, 'huff');
  if (expanded) {
    await list(page, false);
    const closed = await frame(page);
    console.log(label, '다시 접은 뒤 막대', closed.막대);
    if (!before) assert.equal(closed.막대, 0);
    await list(page, true);
  }
  for (const t of [4500, 4700, 4900]) await press(t);
  await at(page, 5409);
  assert.equal((await state(page)).단계, 'huff');
  // 촬영 중 실제 시간이 흘러도 창을 닫는 예비 타이머가 먼저 실행되지 않게 한다.
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  // 창 전체의 정상 하강은 따로 검증한다. 여기서는 그 이동만 멈춰 내부 복귀를 같은 자리에서 비교한다.
  await page.addStyleTag({ content: `
    #eggSheet.is-closing { transform: translateY(0); }
    #eggSheet.is-closing::backdrop { opacity: 1; }
    body:has(#eggSheet.is-closing) .page { transform: scale(.94) translateY(6px); filter: saturate(.9); }
  ` });
  const close = page.locator('#eggSheet [data-close]');
  await close.evaluate(el => el.click());
  // 키보드 눌림 표시와 창 하강을 제외해 내부 초기화만 비교한다.
  await page.clock.runFor(200);
  await close.evaluate(el => el.getAnimations().forEach(a => a.finish()));
  await pair('중단', 5409 + 420, 'closing');
  await page.close();
  return shots;
}

async function resize(before) {
  const short = { ...wide, height: 600 };
  for (const [from, to] of [[wide, short], [short, wide]]) {
    const page = await open(from, false, before);
    await tap(page, 0);
    await at(page, 300);
    await page.setViewportSize(to);
    await page.waitForFunction(h => document.documentElement.style.getPropertyValue('--app-h') === h + 'px', to.height);
    await at(page, 600);
    await at(page, M.도리시간 - 1000 / 60);
    const width = () => page.locator('.egg-video').evaluate(el => el.clientWidth);
    const last = await width();
    await at(page, M.도리시간);
    const end = await width();
    console.log(before || '수정', '높이 변경', from.height, to.height, '영상 너비', last, end);
    if (!before) {
      assert.equal(last, end);
      assert.equal((await frame(page)).막대 > 0, to === short);
    }
    await page.close();
  }
}

async function compareReturns() {
  const sheet = await browser.newPage();
  await sheet.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 2400;
    c.height = 3870;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f5f3f7';
    ctx.fillRect(0, 0, c.width, c.height);
    const text = (s, x, y, size, color = '#392e41') => {
      ctx.fillStyle = color;
      ctx.font = '600 ' + size + 'px "Malgun Gothic", sans-serif';
      ctx.fillText(s, x, y);
    };
    text('흥   /   곡 화면으로 돌아오는 순간', 55, 78, 46);
    text('실제 앱  ·  배율 2.5배  ·  각 쌍은 초기화 직전과 직후  ·  수치는 두 장에서 달라진 기기 화소 수  ·  중간 닫기는 하강과 눌림 효과를 분리', 55, 132, 24, '#756781');
    let y = 200;
    window.addRow = async ({ label, old, shots }) => {
      text(label, 55, y, 28);
      for (const [i, title] of ['도리도리', '흥', '중간 닫기'].entries()) {
        const x = 55 + 770 * i;
        text(title + '   ·   직전  /  직후', x, y + 42, 23, '#645571');
        text(old[i].toLocaleString('ko-KR') + ' → 0화소', x + 505, y + 42, 23, '#097161');
        for (const [j, data] of shots[i].entries()) {
          const img = new Image();
          img.src = 'data:image/png;base64,' + data;
          await img.decode();
          const k = Math.min(364 / img.width, 325 / img.height);
          ctx.drawImage(img, x + j * 373 + (364 - img.width * k) / 2, y + 60 + (325 - img.height * k) / 2, img.width * k, img.height * k);
        }
      }
      y += 460;
    };
    window.result = () => c.toDataURL().split(',')[1];
  });
  for (const viewport of [phone, wide]) for (const expanded of [false, true]) for (const dark of [false, true]) {
    const label = [viewport.width + ' × ' + viewport.height, dark ? '다크' : '라이트', expanded ? '목록 펼침' : '목록 접힘'].join('   ·   ');
    const old = await inspectReturn(viewport, dark, expanded, 'fe24bfa');
    const shots = await inspectReturn(viewport, dark, expanded, false);
    await sheet.evaluate(row => window.addRow(row), { label, old, shots });
  }
  await writeFile(file('복귀-프레임.png'), Buffer.from(await sheet.evaluate(() => window.result()), 'base64'));
  await sheet.close();
}

try {
  if (options.includes('--팽창')) {
    await inspectPuff();
  } else if (options.includes('--볼')) {
    await inspectCheeks();
  } else if (options.includes('--옆선')) {
    await inspectBulge();
  } else if (options.includes('--복귀')) {
    await resize('fe24bfa');
    await resize(false);
    await compareReturns();
  } else if (options.includes('--영상')) {
    for (const viewport of [phone, wide]) for (const dark of [false, true]) await record(viewport, dark);
  } else {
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

