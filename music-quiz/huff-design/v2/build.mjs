import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('./proposals.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const m = data.시트움직임, pick = data.새얼굴.find(f => f.번호 === data.추천.번호);
assert(pick && new Set(data.새얼굴.map(f => f.번호)).size === data.새얼굴.length, '추천 번호와 얼굴 번호를 확인해 주세요.');
function ordered(keys) {
  return keys.length > 0 && keys[0].시각 === 0 && keys.every((k,i) => Number.isFinite(k.시각) && (!i || k.시각 > keys[i-1].시각));
}
for (const keys of [m.회전목표,m.높이곡선,m.눌림곡선,m.얼굴밝기,m.도리목표]) assert(ordered(keys), '시트 시간표는 0부터 오름차순이어야 합니다.');
for (const f of data.새얼굴) {
  assert(ordered(f.표정시간표) && f.표정시간표.at(-1).시각 < m.HUFF_MS, '얼굴 시간표의 순서와 마지막 시각을 확인해 주세요.');
  for (const p of f.표정시간표) assert(p.눈.length===2 && p.눈.every(key=>Object.hasOwn(data.공통그림.눈,key)) && Object.hasOwn(data.공통그림.입,p.입), '눈과 입의 그림 이름을 확인해 주세요.');
}
const escape = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const svg = '<svg viewBox="0 0 160 100" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"></svg>';
function icon(close=false) {
  const d=close?'M6.5 6.5l11 11M17.5 6.5l-11 11':'M5 12h13M13 6l6 6-6 6';
  return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
}
function phone(dark) {
  const theme=dark?'다크':'라이트', id=dark?'dark':'light';
  return `<figure><figcaption class="${dark?'dark-label':''}">${theme}</figcaption>
    <div class="device ${id}" data-theme="${id}">
      <div class="wall" aria-hidden="true"><header><b>감상 퀴즈</b><small>맞음 0 · 시도 0</small></header><div class="wall-nav"><span>전체 목록</span><span>집중 학습</span><span>다시 섞기</span></div><div class="quiz">문제 1 / 32<b>01</b></div></div>
      <button class="outside" type="button" aria-label="${theme} 모형 바깥 누르기"></button><i class="tap" aria-hidden="true"></i>
      <div class="mount"><dialog class="sheet" id="eggSheet-${id}" aria-labelledby="title-${id}" data-locked closedby="none" open>
        <div class="sheet-head"><h2 id="title-${id}"></h2><button class="next" type="button">다음 곡${icon()}</button><button class="close" type="button" data-close aria-label="닫기">${icon(true)}</button></div>
        <div class="sheet-body"><div class="egg-video" aria-label="영상 자리"><div class="vinyl" aria-hidden="true"></div><span class="track-artist"></span><span class="track-label"></span></div>
          <button class="egg-bar" aria-expanded="false" aria-controls="list-${id}"><span>목록</span><span class="song-count"></span>${icon()}</button><div id="list-${id}" class="egg-list" hidden></div>
        </div>
        <div class="huff" aria-hidden="true"><div class="face-set">${svg}<strong class="huff-word">흥!</strong></div></div>
      </dialog></div><button type="button" class="reopen" hidden>다시 열기</button>
    </div>
  </figure>`;
}

// 감쇠 스프링의 해를 위치와 초당 속도로 함께 구한다. 목표가 바뀌어도 둘 다 이어진다.
function spring(x, velocity, goal, dt, damping, response) {
  const w = 2 * Math.PI / response, a = x - goal, s = dt / 1000;
  const exp = Math.exp(-damping * w * s);
  if (damping === 1) {
    const b = velocity + w * a, z = a + b * s;
    return [goal + exp * z, exp * (b - w * z)];
  }
  const wd = w * Math.sqrt(1 - damping * damping), b = (velocity + damping * w * a) / wd;
  const c = Math.cos(wd * s), sin = Math.sin(wd * s), z = a * c + b * sin;
  return [goal + exp * z, exp * (wd * (b * c - a * sin) - damping * w * z)];
}
for(const [damping,response] of [[m.감쇠비,m.응답초],[m.도리감쇠비,m.도리응답초]]) {
  assert(damping>0 && damping<=1 && response>0, '감쇠비는 0 초과 1 이하, 응답 시간은 양수여야 합니다.');
}
// 목표가 바뀌는 바로 그 시각에 위치나 속도가 튀면 생성 검증이 실패한다.
const [position, velocity] = spring(0, 0, 40, 100, m.감쇠비, m.응답초);
const [continued, speed] = spring(position, velocity, 34, 0, m.감쇠비, m.응답초);
assert(Math.abs(continued-position)<1e-8 && Math.abs(speed-velocity)<1e-8, '회전 속도가 구간 경계에서 끊겼습니다.');


function runDemo() {
  'use strict';
  const data = JSON.parse(document.getElementById('proposals-data').textContent);
  const m = data.시트움직임;
  const $ = sel => document.querySelector(sel);
  const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => motionPreference.matches;
  const clamp = x => Math.max(0, Math.min(1, x));
  const mix = (a, b, k) => a + (b - a) * k;
  const smooth = k => clamp(k) ** 2 * (3 - 2 * clamp(k));
  const stages = [...document.querySelectorAll('.device')].map(el => ({
    el, sheet: el.querySelector('.sheet'), mount: el.querySelector('.mount'),
    head: el.querySelector('.sheet-head'), mask: el.querySelector('.huff'),
    drawing: el.querySelector('.face-set'), tap: el.querySelector('.tap'), anim: null
  }));
  let face, rate = 1, dir = 1, nextSide = 1, streak = 0, lastTap = -Infinity;
  let phase = 'idle', time = 0, elapsed = 0, clock = 0, auto = null, automatic = false;
  let lastFrame = performance.now(), model = () => ({x:0, v:0, y:0, vy:0, angle:0, spin:0, squash:0});
  let landed = false, drag = null, recoil = null, audio = null, song = 0;
  const status = $('#status'), loop = $('#loop'), speed = $('#slow');
  function say(text) { if (status.textContent !== text) status.textContent = text; }
  function setPhase(value) {
    phase = value; elapsed = 0;
    for (const stage of stages) {
      stage.el.dataset.phase = value;
      stage.sheet.classList.toggle('is-refused', value === 'shake');
      stage.sheet.classList.toggle('is-huffing', value === 'huff');
    }
  }

  function springTrack(keys, prop, initial, velocity, damping, response, sign = 1) {
    let x = initial, v = velocity;
    const segments = keys.map((key, i) => {
      if (i) [x, v] = spring(x, v, keys[i-1][prop] * sign, key.시각 - keys[i-1].시각, damping, response);
      return {at:key.시각, goal:key[prop] * sign, x, v};
    });
    return ms => {
      const key = segments.findLast(k => k.at <= ms) || segments[0];
      return spring(key.x, key.v, key.goal, Math.max(0, ms-key.at), damping, response);
    };
  }
  function interval(keys, t) {
    const i = keys.findIndex(k => k.시각 > t);
    return i < 0 ? [keys.at(-1), keys.at(-1), 1] :
      i === 0 ? [keys[0], keys[0], 0] : [keys[i-1], keys[i], (t-keys[i-1].시각)/(keys[i].시각-keys[i-1].시각)];
  }
  function heightAt(t) {
    const [a,b,k] = interval(m.높이곡선,t), span=(b.시각-a.시각)/1000;
    if (!span) return [a.높이,a.초당속도];
    const k2 = k*k, k3 = k2*k;
    return [(2*k3-3*k2+1)*a.높이+(k3-2*k2+k)*span*a.초당속도+(-2*k3+3*k2)*b.높이+(k3-k2)*span*b.초당속도,
      (6*k2-6*k)*(a.높이-b.높이)/span+(3*k2-4*k+1)*a.초당속도+(3*k2-2*k)*b.초당속도];
  }
  function huffModel(old) {
    const horizontal=springTrack(m.회전목표,'가로',old.x,old.v,m.감쇠비,m.응답초,dir);
    const rotation=springTrack(m.회전목표,'각도',old.angle,old.spin,m.감쇠비,m.응답초,dir);
    return t => {
      const [x,v]=horizontal(t), [a,w]=rotation(t), [y,vy]=heightAt(t);
      const [s,e,k]=interval(m.눌림곡선,t);
      const u=clamp((t-m.정면복귀[0])/(m.정면복귀[1]-m.정면복귀[0])), tail=1-smooth(u);
      const tailRate=-6000*u*(1-u)/(m.정면복귀[1]-m.정면복귀[0]);
      return {x:x*tail,v:v*tail+x*tailRate,angle:a*tail,spin:w*tail+a*tailRate,y,vy,squash:mix(s.눌림,e.눌림,smooth(k))};
    };
  }
  const flat = {x:0,v:0,y:0,vy:0,angle:0,spin:0,squash:0};
  function animateSheet(fn, duration) {
    model = fn;
    const frames = [];
    for (let i=0, n=Math.ceil(duration/8); i<=n; i++) {
      const s=fn(duration*i/n);
      frames.push({offset:i/n,transform:'perspective(var(--huff-p)) translate3d('+s.x+'px,'+s.y+'px,0) rotateY('+s.angle+'deg) scale('+(1+.025*s.squash)+','+(1-.032*s.squash)+')'});
    }
    for (const stage of stages) {
      stage.anim?.cancel(); stage.anim=null;
      if (!reduced()) {
        stage.anim=stage.sheet.animate(frames,{duration,fill:'both',easing:'linear'});
        stage.anim.pause(); stage.anim.currentTime=0;
      }
    }
  }
  function rest() {
    for (const s of stages) {
      s.anim?.cancel(); s.anim=null; s.mask.style.opacity=0; s.sheet.style.opacity='';
    }
    model=()=>flat; setPhase('idle');
  }

  // 각 부품은 한 번만 만든다. 모양이 바뀔 때 눈은 접혔다 뜨고 입은 다물렸다 열린다.
  function makeDrawing(svg, f) {
    const parts = ['왼볼','오른볼','특징','왼눈','오른눈','입'];
    svg.innerHTML = parts.map(name => '<g data-part="'+name+'"></g>').join('');
    const nodes=Object.fromEntries(parts.map((name,i)=>[name,svg.children[i]]));
    nodes.왼볼.innerHTML=nodes.오른볼.innerHTML=f.SVG부품.볼;
    nodes.특징.innerHTML=f.SVG부품.특징;
    for(const [i,part] of ['왼눈','오른눈','입'].entries()){
      const n=nodes[part], mouth=part==='입', library=mouth?data.공통그림.입:data.공통그림.눈;
      const names=new Set(f.표정시간표.map(p=>mouth?p.입:p.눈[i]));
      n.variants=new Map();
      for(const name of names){
        const variant=document.createElementNS('http://www.w3.org/2000/svg','g');
        variant.innerHTML=library[name];variant.style.opacity=0;n.append(variant);
        n.variants.set(name,variant);
      }
    }
    return nodes;
  }
  function draw(nodes, f, ms, still, side) {
    let [a,b,k]=interval(f.표정시간표,ms);
    if (still) {b=a; k=0;}
    const u=smooth(k);
    const val=(key,d=0)=>mix(a[key]??d,b[key]??d,u);
    const transform=(n,x,y,sx=1,sy=1)=>{ n.style.transform='translate('+x+'px,'+y+'px) scale('+sx+','+sy+')'; };
    function shape(n,left,right,x,y) {
      const swap=left!==right;
      const span=b.시각-a.시각;
      const blend=swap&&span ? clamp((k-.5)*span/72+.5) : 0;
      const name=blend>=.5?right:left;
      if(n.dataset.shape!==name){
        if(n.active)n.active.style.opacity=0;
        n.active=n.variants.get(name);n.active.style.opacity=1;
        n.dataset.shape=name;n.pupil=n.active.querySelector('[data-pupil]');
      }
      if(n.pupil){const gaze=val('시선');n.pupil.style.transform='translateX('+gaze*.86+'px)';x-=gaze;}
      const fold=swap ? .12+.88*smooth(Math.abs(2*blend-1)) : 1;
      transform(n,x,y,1,fold);
    }
    const gap=f.SVG부품.눈간격/2;
    for(const [i,n] of [nodes.왼눈,nodes.오른눈].entries()){
      shape(n,a.눈[i],b.눈[i],80+(i?gap:-gap)+val('시선'),40+val('눈높이'));
      const size=mix((a.볼??[1,1])[i],(b.볼??[1,1])[i],u);
      transform(i?nodes.오른볼:nodes.왼볼,i?121:39,58,size,1+(size-1)*.86);
    }
    shape(nodes.입,a.입,b.입,80+val('입옆'),62+val('입높이'));
    nodes.특징.style.opacity=val('특징');
    const svg=nodes.입.ownerSVGElement;
    svg.style.transform='scaleX('+side+') translateY('+val('얼굴높이')+'px) rotate('+val('기울기')+'deg)';
    return a.표정;
  }
  function renderFace(ms) {
    const s=model(ms), still=reduced();
    const [a,b,k]=interval(m.얼굴밝기,ms);
    const alpha=still?1:mix(a.불투명도,b.불투명도,smooth(k));
    for(const stage of stages){
      stage.mask.style.opacity=alpha;
      stage.drawing.style.transform=still?'none':'translateX('+(s.angle/32*face.가로이동률_퍼센트)+'%)';
      const pose=draw(stage.parts,face,ms,still,dir);
      if(stage.mask.dataset.pose!==pose)stage.mask.dataset.pose=pose;
    }
  }
  function tickSound() {
    if(!audio||audio.state!=='running'||!$('#sound').checked)return;
    const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
    osc.frequency.setValueAtTime(166,now);osc.frequency.exponentialRampToValueAtTime(83,now+.069);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.085,now+.004);
    gain.gain.exponentialRampToValueAtTime(.0001,now+.08);
    osc.connect(gain).connect(audio.destination);osc.start(now);osc.stop(now+.085);
    osc.onended=()=>{osc.disconnect();gain.disconnect();};
  }
  function vibrate(pattern) {
    if(!automatic && navigator.userActivation?.hasBeenActive && navigator.vibrate) navigator.vibrate(pattern);
  }
  function markTap(stage, side) {
    stage.tap.style.left=side===1?'20%':'80%';
    stage.pulse?.cancel();
    if(!reduced()) stage.pulse=stage.tap.animate([{opacity:.9,transform:'scale(.55)'},{opacity:0,transform:'scale(1.65)'}],{duration:310/rate,easing:'ease-out'});
  }
  function refuse(side, stamp, isAuto=false) {
    if(['huff','closed','closing'].includes(phase))return;
    automatic=isAuto;
    streak=stamp-lastTap<=m.HUFF_GAP ? streak+1 : 1;lastTap=stamp;
    const old=model(elapsed);
    if(streak<m.HUFF_AFTER) {
      setPhase('shake');
      const x=springTrack(m.도리목표,'가로',old.x,old.v,m.도리감쇠비,m.도리응답초);
      animateSheet(t=>{const [pos,v]=x(t);return {...flat,x:pos,v};},m.도리시간);
      vibrate([14,60,14]);say((streak===1?'첫 번째':'두 번째')+' 도리도리');
    } else {
      streak=0;dir=side??-dir;setPhase('huff');landed=false;
      for(const stage of stages){
        stage.sheet.style.setProperty('--huff-dir',dir);
        stage.sheet.style.setProperty('--huff-p',Math.round(stage.sheet.offsetWidth*m.원근너비배수)+'px');
      }
      animateSheet(huffModel(old),m.HUFF_MS);renderFace(0);
      say('세 번째 · '+(dir===1?'오른쪽':'왼쪽')+'으로 흥!');
    }
  }
  function stopAuto() {
    if(auto){auto=null;streak=0;lastTap=-Infinity;}
    loop.checked=false;
  }
  function openBoth() {
    for(const s of stages){
      if(!s.sheet.open)s.sheet.show();
      s.sheet.inert=false; s.mount.style.transform='';s.el.querySelector('.reopen').hidden=true;
    }
    drag=null;recoil=null;rest();
  }
  function replay() {
    openBoth();streak=0;lastTap=-Infinity;
    $('#poses [aria-current]')?.removeAttribute('aria-current');
    auto={start:clock,index:0,side:nextSide};nextSide=-nextSide;
    say('바깥 누름 대기');
  }
  function closeBoth() {
    if(phase==='closing'||phase==='closed')return;
    stopAuto(); const old=model(elapsed), remainingFace=stages[0].mask.style.opacity;
    const distance=Math.max(...stages.map(s=>s.sheet.offsetHeight))+90;
    setPhase('closing');
    for(const s of stages){s.sheet.inert=true;s.mask.style.opacity=remainingFace;}
    animateSheet(t=>{
      const [y,vy]=spring(old.y,old.vy,distance,t,1,.36),[a,w]=spring(old.angle,old.spin,0,t,.94,.38);
      const [x,v]=spring(old.x,old.v,0,t,1,.36);
      return {x,v,y,vy,angle:a,spin:w,squash:old.squash*(1-smooth(t/230))};
    },520); say('창 닫는 중');
  }
  function selectFace(id) {
    face=data.새얼굴.find(f=>f.번호===id);
    for(const s of stages)s.parts=makeDrawing(s.drawing.querySelector('svg'),face);
    for(const btn of document.querySelectorAll('.face-choice'))btn.setAttribute('aria-pressed',Number(btn.value)===id);
    $('#selected').textContent=face.이름; $('#description').textContent=face.설명;
    $('#poses').replaceChildren(...face.표정시간표.map(p=>{
      const li=document.createElement('li'), t=document.createElement('time');
      t.textContent=(p.시각/1000).toFixed(2)+'초';li.append(t,p.표정);return li;
    }));
    replay();
  }
  for(const btn of document.querySelectorAll('.face-choice')){
    const f=data.새얼굴.find(f=>f.번호===Number(btn.value));
    draw(makeDrawing(btn.querySelector('svg'),f),f,f.표정시간표[3].시각,true,1);
    btn.onclick=()=>selectFace(f.번호);
  }
  const tracks=data.모형곡목;
  function showSong(i) {
    song=(i+tracks.length)%tracks.length;
    for(const s of stages){
      s.head.querySelector('h2').textContent=(song+1)+'. '+tracks[song];
      s.el.querySelector('.song-count').textContent=(song+1)+' / '+tracks.length;
      s.el.querySelector('.track-label').textContent=tracks[song].split(' – ').at(-1);
      s.el.querySelector('.track-artist').textContent=tracks[song].split(' – ')[0];
    }
  }
  for(const s of stages){
    const outside=s.el.querySelector('.outside');
    const press=clientX=>{
      const box=s.sheet.getBoundingClientRect(),side=clientX<box.left+box.width/2?1:-1;
      stopAuto();markTap(s,side);refuse(side,performance.now());
    };
    outside.onclick=e=>press(e.detail===0?s.el.getBoundingClientRect().left:e.clientX);
    s.el.querySelector('[data-close]').onclick=closeBoth;
    s.el.querySelector('.reopen').onclick=replay;
    s.el.querySelector('.next').onclick=()=>showSong(song+1);
    const list=s.el.querySelector('.egg-list'),bar=s.el.querySelector('.egg-bar');
    tracks.forEach((name,i)=>{
      const item=document.createElement('button');item.type='button';item.textContent=(i+1)+'. '+name;
      item.onclick=()=>{showSong(i);bar.click();};list.append(item);
    });
    bar.onclick=()=>{list.hidden=!list.hidden;bar.setAttribute('aria-expanded',String(!list.hidden));};
    s.head.onpointerdown=e=>{
      if(e.target.closest('button')||e.button!==0||['huff','closed','closing'].includes(phase))return;
      stopAuto();const offset=recoil?recoil.y:0;recoil=null;
      drag={id:e.pointerId,origin:e.clientY,offset,y:offset,last:performance.now(),v:0,h:s.sheet.offsetHeight};
      s.head.setPointerCapture(e.pointerId);
    };
    s.head.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const delta=e.clientY-drag.origin,abs=Math.abs(delta),now=performance.now();
      const y=drag.offset+Math.sign(delta)*abs*drag.h*.55/(drag.h+.55*abs);
      drag.v=(y-drag.y)*1000/Math.max(1,now-drag.last);drag.last=now;drag.y=y;
      if(!reduced())for(const stage of stages)stage.mount.style.transform='translateY('+y+'px)';
    };
    const release=(e,cancel)=>{
      if(!drag||drag.id!==e.pointerId)return;
      const {y,v,last}=drag;drag=null;
      recoil={y,from:y,v:performance.now()-last>70?0:v,start:clock};
      if(!cancel && y>8)refuse(undefined,performance.now());
    };
    s.head.onpointerup=e=>release(e,false);
    s.head.onpointercancel=e=>release(e,true);
  }
  function update(now) {
    const dt=Math.max(0,now-lastFrame)*rate;lastFrame=now;
    if(!document.hidden) {
      clock+=dt;elapsed+=dt;
      if(phase==='shake' && elapsed>=m.도리시간)rest();
      if(phase==='huff'){
        time=Math.min(elapsed,m.HUFF_MS);renderFace(time);
        if(!landed&&time>=m.착지시각){landed=true;vibrate(40);tickSound();}
        const idx=face.표정시간표.findLastIndex(k=>k.시각<=time);
        const li=$('#poses').children[idx];
        if(li && li.getAttribute('aria-current')!=='step'){
          $('#poses [aria-current]')?.removeAttribute('aria-current');li.setAttribute('aria-current','step');
        }
        if(time>=m.HUFF_MS){rest();say('정면으로 돌아옴');}
      }
      if(phase==='closing') {
        for(const s of stages)s.sheet.style.opacity=1-smooth(elapsed/520);
        if(elapsed>=520){
          rest();setPhase('closed');
          for(const s of stages){s.sheet.close();s.el.querySelector('.reopen').hidden=false;}
          say('창 닫힘');
        }
      }
      for(const s of stages)if(s.anim)s.anim.currentTime=elapsed;
      if(recoil){
        const [y]=spring(recoil.from,recoil.v,0,clock-recoil.start,1,.25);
        recoil.y=y;for(const s of stages)s.mount.style.transform=reduced()?'none':'translateY('+y+'px)';
        if(clock-recoil.start>520){recoil=null;for(const s of stages)s.mount.style.transform='';}
      }
      if(auto){
        const t=clock-auto.start;
        if(auto.index<m.자동누름.length && t>=m.자동누름[auto.index]){
          for(const s of stages)markTap(s,auto.side);
          refuse(auto.side,clock,true);auto.index++;
        }
        if(auto.index===m.자동누름.length && t>=m.자동누름.at(-1)+m.HUFF_MS+m.반복쉼 && phase==='idle'){
          if(loop.checked)replay();else auto=null;
        }
      }
    }
    requestAnimationFrame(update);
  }
  $('#replay').onclick=replay;
  loop.onchange=()=>{if(loop.checked)replay();else stopAuto();};
  speed.onchange=()=>{rate=speed.checked ? .25 : 1;};
  $('#sound').onchange=async e=>{
    if(!e.target.checked)return;
    try {audio??=new AudioContext();await audio.resume();}
    catch {e.target.checked=false;say('이 브라우저에서는 착지음을 재생할 수 없습니다.');}
  };
  motionPreference.addEventListener('change',()=>{
    if(reduced())for(const s of stages){s.pulse?.cancel();s.mount.style.transform='';}
    if(['huff','shake','closing'].includes(phase)){
      animateSheet(model,phase==='huff'?m.HUFF_MS:phase==='shake'?m.도리시간:520);
      for(const s of stages)if(s.anim)s.anim.currentTime=elapsed;
      if(phase==='huff')renderFace(elapsed);
    }
  });
  document.addEventListener('visibilitychange',()=>{lastFrame=performance.now();});
  showSong(0);selectFace(data.추천.번호);requestAnimationFrame(update);
}

const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>돌아서며, 흥! · 음악 퀴즈 동작 시연</title><style>
:root{--ink:#14182a;--muted:#575b66;--paper:#f7f6f2;--rule:#d7d6cf;--accent:#e5484d;color-scheme:light;font:100%/1.5 system-ui,"맑은 고딕",sans-serif;color:var(--ink);background:var(--paper)}
*{box-sizing:border-box}body,h1,h2,h3,p,ol,figure{margin:0}body{word-break:keep-all}button,input{font:inherit;color:inherit}button,summary,label{cursor:pointer}button{border:0;background:none}button:focus-visible,summary:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:3px}button:active{opacity:.78}[hidden],dialog:not([open]){display:none!important}
main{max-width:1040px;margin:auto;padding:24px clamp(14px,4vw,44px) 52px}.intro{border-top:2px solid var(--ink);padding:18px 0 20px}.intro small{font-size:.78rem;font-weight:700;color:var(--muted)}.intro h1{font-size:clamp(2.2rem,5vw,3.9rem);letter-spacing:-.075em;line-height:1.15;margin:4px 0 7px}.intro em{font-style:normal;color:var(--accent)}.intro p,.description{font-size:.94rem;color:var(--muted)}
.choices{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:7px}.face-choice{display:grid;justify-items:center;align-content:center;gap:1px;position:relative;background:#fffcf8;border:1px solid var(--rule);border-radius:12px;min-height:77px;padding:5px 3px 8px;font-size:.83rem;font-weight:680;letter-spacing:-.035em}.face-choice svg{width:65px;height:40px}.face-choice[aria-pressed=true]{background:#fff;border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)}.face-choice[aria-pressed=true]::after{content:"";position:absolute;right:8px;top:8px;width:6px;height:6px;border-radius:50%;background:var(--accent)}
.player-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin:22px 0 11px}.player-head h2{font-size:1.38rem;letter-spacing:-.065em}.controls{display:flex;align-items:center;flex-wrap:wrap;gap:7px}.switch,#replay,.reopen{border:1px solid var(--rule);background:#fff;border-radius:999px;padding:6px 11px;min-height:35px;font-size:.81rem;font-weight:650;display:inline-flex;align-items:center;gap:5px}.switch input{accent-color:var(--ink);margin:0;width:14px;height:14px}#replay,.reopen{border-color:var(--ink);background:var(--ink);color:white}.description{margin-top:3px}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.device{--surface:#fff;--surface2:#eef1f8;--ink:#14182a;--muted:#6a7186;--line:#e3e7f0;--bg:#f3f5fa;--scrim:rgb(20 24 42/.32);--material:rgb(255 255 255/.91);--shadow:0 -8px 27px #14182a24;color:var(--ink);background:var(--bg);max-width:450px;width:100%;margin:auto}.device.dark{--surface:#191d27;--surface2:#222736;--ink:#eef1f8;--muted:#9097ab;--line:#2a3040;--bg:#0f1219;--scrim:rgb(0 0 0/.48);--material:rgb(25 29 39/.92);--shadow:0 -8px 27px #0005}
figcaption{font-size:.74rem;font-weight:730;display:flex;align-items:center;gap:6px;margin:0 0 5px 3px;color:var(--muted)}figcaption::before{content:"";width:8px;height:8px;background:#fff;border:1px solid #85858b;border-radius:50%}.dark-label::before{background:#191d27;border-color:#191d27}
.device{position:relative;isolation:isolate;height:clamp(365px,36vw,406px);border:1px solid var(--line);border-radius:22px;overflow:hidden}.wall{position:absolute;inset:0;pointer-events:none;padding:16px 6.5%;transform:scale(.95);transform-origin:top}.wall header{display:flex;align-items:center;justify-content:space-between;gap:8px}.wall b{font-size:1.08rem;letter-spacing:-.05em}.wall small{font-size:.68rem;color:var(--muted)}.wall-nav{margin:12px 0 16px;display:flex;gap:7px}.wall-nav span{padding:5px 10px;border:1px solid var(--line);border-radius:20px;background:var(--surface);font-size:.69rem}.quiz{padding:16px;background:var(--surface);border-radius:24px;text-align:left;color:var(--muted);font-size:.72rem}.quiz b{display:grid;place-items:center;width:100px;height:100px;margin:14px auto;background:var(--surface2);border-radius:18px;font-size:2.5rem;color:var(--ink)}
.outside{position:absolute;inset:0;width:100%;height:100%;background:var(--scrim);touch-action:manipulation}.outside:active{opacity:1}.outside:focus-visible{outline-offset:-4px}.tap{position:absolute;top:15%;width:21px;height:21px;margin:-10px;border:2px solid var(--accent);border-radius:50%;box-shadow:inset 0 0 0 3px #fff9;opacity:0;pointer-events:none}.mount{position:absolute;inset:auto 0 0;pointer-events:none;display:flex;justify-content:center}.sheet{--huff-dir:1;--huff-p:750px;pointer-events:auto;display:flex;flex-direction:column;position:relative;inset:auto;width:calc(100% - 14px);max-width:390px;max-height:354px;margin:0;padding:0;border:0;border-radius:28px 28px 0 0;background:var(--material);color:var(--ink);box-shadow:var(--shadow);overflow:hidden;transform-origin:50% 58%;backdrop-filter:none;-webkit-backdrop-filter:none}.sheet.is-huffing,.device[data-phase=closing] .sheet{background:var(--surface);backdrop-filter:none;-webkit-backdrop-filter:none}
.sheet-head{position:relative;display:flex;align-items:center;gap:6px;flex:none;padding:22px 12px 8px 22px;touch-action:none;cursor:grab}.sheet-head::before{content:"";position:absolute;left:50%;top:8px;margin-left:-18px;width:36px;height:5px;background:var(--muted);opacity:.44;border-radius:4px}.sheet-head h2{font-size:1.12rem;line-height:1.2;font-weight:800;letter-spacing:-.025em;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.next,.close{display:inline-flex;align-items:center;justify-content:center;color:var(--ink);flex:none}.next{border:1px solid var(--line);background:var(--surface2);padding:4px 8px;border-radius:20px;font-size:.74rem;gap:3px}.close{width:34px;height:34px;border-radius:50%}.icon{width:16px;height:16px}.close .icon{width:21px;height:21px}.sheet-body{overflow:auto;overscroll-behavior:contain;padding:0 22px 18px}
.egg-video{aspect-ratio:16/9;position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden;padding:0 16px 18px;color:#fff;border-radius:18px;background:linear-gradient(120deg,#191a20,#30323a 76%,#262830)}.vinyl{width:65%;aspect-ratio:1;position:absolute;z-index:-1;right:-7%;top:-18%;border-radius:50%;background:repeating-radial-gradient(circle,#303139 0 2px,#41424a 3px,#26272e 4px 6px);border:1px solid #55555d;box-shadow:-6px 10px 18px #1114}.vinyl::after{content:"";position:absolute;inset:32%;border-radius:50%;background:radial-gradient(circle,#202128 0 5%,#e6e2db 6% 100%)}.track-artist{font-size:.66rem;color:#dfdfe3}.track-label{font-weight:800;font-size:1.2rem;letter-spacing:-.035em;max-width:80%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.egg-video::after{content:"";position:absolute;left:16px;right:16px;bottom:10px;height:2px;background:linear-gradient(to right,#eee 0 19%,#ffffff45 19% 100%)}
.egg-bar{display:flex;align-items:center;gap:8px;width:100%;margin-top:10px;padding:9px 12px;border:0;border-radius:18px;background:var(--surface2);color:var(--ink);font-size:.84rem;font-weight:600}.egg-bar span:first-child{flex:1;text-align:left}.song-count,.egg-bar .icon{color:var(--muted)}.egg-bar .icon{transform:rotate(90deg)}.egg-bar[aria-expanded=true] .icon{transform:rotate(-90deg)}.egg-list{padding-block:5px}.egg-list button{display:block;padding:5px;font-size:.8rem;text-align:left}
.huff{position:absolute;inset:0;pointer-events:none;display:grid;align-items:center;border-radius:inherit;background:var(--surface);color:var(--ink);opacity:0}.face-set{width:100%;display:grid;justify-items:center;gap:1px}.face-set svg{width:clamp(155px,17vw,195px);height:auto;overflow:visible;transform-origin:50% 58%}.face-set strong{font-size:1.6rem;font-weight:850;letter-spacing:-.04em;line-height:1.05}.dark .face-set ellipse{fill-opacity:.8}.reopen{position:absolute;inset:50% auto auto 50%;transform:translate(-50%,-50%)}
.readout{display:flex;align-items:baseline;gap:10px;margin:13px 0}.readout strong{font-size:.88rem}.readout span{font-size:.85rem;color:var(--muted)}.timeline{list-style:none;padding:0;display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:4px}.timeline li{border-top:2px solid var(--rule);padding-top:5px;letter-spacing:-.035em;font-size:.72rem}.timeline time{display:block;color:var(--muted);font-size:.68rem;font-variant-numeric:tabular-nums}.timeline li[aria-current]{border-color:var(--accent);font-weight:750}.notes{margin-top:26px;border-top:1px solid var(--ink)}.notes p,.notes dl{margin:8px 0;font-size:.89rem}.notes section,.notes details{padding:10px 0;border-bottom:1px solid var(--rule)}.notes h2,summary{font-weight:760;font-size:1rem}.notes dl>div{display:grid;grid-template-columns:7.5rem 1fr;gap:12px;padding:5px 0}.notes dt{font-weight:700}.notes dd{margin:0;color:var(--muted)}
@media(max-width:720px){main{padding-top:14px}.intro{padding:12px 0}.player-head{margin:13px 0 8px}.pair{gap:10px}.choices{grid-template-columns:repeat(3,1fr);gap:4px}.face-choice{min-height:44px;display:flex;justify-content:center;gap:2px;padding:4px 3px}.face-choice svg{width:38px;height:25px}.timeline{display:flex;flex-wrap:wrap}.timeline li{flex:1 0 17%}.pair{grid-template-columns:1fr}.device{max-width:420px;height:385px}figure{width:100%;max-width:420px;margin:auto}.notes dl>div{grid-template-columns:1fr;gap:0}}
@media(max-width:390px){.face-choice{font-size:.75rem}.face-choice svg{width:30px}.pair .device{height:355px}.controls{gap:4px}.switch,#replay{padding:5px 8px}.sheet-head{padding-left:16px}.sheet-body{padding-inline:16px}}
@media(prefers-reduced-motion:reduce){.sheet,.mount,.face-set{transform:none!important}.tap{display:none}}
@media(prefers-reduced-transparency:reduce){.sheet{background:var(--surface);backdrop-filter:none;-webkit-backdrop-filter:none}}
@media(prefers-contrast:more){.sheet,.face-choice{outline:1px solid currentColor}}
</style></head><body><main>
<header class="intro"><small>음악 퀴즈 · 이스터에그</small><h1>돌아서며, <em>흥!</em></h1><p>어두운 바깥을 연달아 세 번 눌러 보세요. 두 번은 도리도리, 세 번째에는 누른 쪽을 등지고 돌아섭니다.</p></header>
<div class="choices" role="group" aria-label="재생할 얼굴">${data.새얼굴.map(f=>'<button type="button" class="face-choice" value="'+f.번호+'">'+svg+'<span>'+String(f.번호).padStart(2,'0')+' '+escape(f.이름)+'</span></button>').join('')}</div>
<section aria-labelledby="selected"><div class="player-head"><div><h2 id="selected"></h2><p class="description" id="description"></p></div><div class="controls">
<button id="replay" type="button">다시 보기</button><label class="switch"><input id="loop" type="checkbox" checked>자동 반복</label><label class="switch"><input id="slow" type="checkbox">0.25배</label><label class="switch"><input id="sound" type="checkbox">착지음</label></div></div>
<div class="pair">${phone(false)}${phone(true)}</div><div class="readout"><strong>재생 상태</strong><span id="status" role="status"></span></div>
<ol id="poses" class="timeline" aria-label="선택한 얼굴의 표정 시간표"></ol></section>
<div class="notes"><section><h2>추천 · ${String(pick.번호).padStart(2,'0')} ${escape(pick.이름)}</h2><p>${escape(data.추천.이유)}</p></section>
<details><summary>창과 얼굴의 움직임</summary><dl>${data.움직임설명.map(([label,body])=>'<div><dt>'+escape(label)+'</dt><dd>'+escape(body)+'</dd></div>').join('')}</dl></details>
<details><summary>기존 후보 열 가지 비교</summary><dl>${data.기존후보.map(c=>'<div><dt>'+c.번호+' '+escape(c.이름)+'</dt><dd>'+escape(c.판정)+' · '+escape(c.이유)+'</dd></div>').join('')}</dl></details></div></main>
<script type="application/json" id="proposals-data">${JSON.stringify(data).replaceAll('<','\\u003c')}</script>
<script>${spring.toString()}\n(${runDemo.toString()})();</script></body></html>
`;
writeFileSync(new URL('./proposals.html',import.meta.url),html,'utf8');
console.log('움직이는 얼굴 시안 화면을 만들었습니다.');

