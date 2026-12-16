import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
const data=JSON.parse(readFileSync(new URL('./proposals.json',import.meta.url),'utf8').replace(/^\uFEFF/,''));
const m=data.시트, pick=data.시안.find(f=>f.번호===data.추천.번호);
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const svg='<svg viewBox="0 0 160 100" aria-hidden="true"></svg>';
function icon(close=false) {
  const d=close?'M6.5 6.5l11 11M17.5 6.5l-11 11':'M5 12h13M13 6l6 6-6 6';
  return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
}

function phone(withMouth) {
  const id=withMouth?'on':'off', label=withMouth?'입 있음':'입 없음';
  return `<figure><figcaption>${label}</figcaption>
    <div class="device light" data-theme="light" data-mouth="${id}">
      <div class="wall" aria-hidden="true"><header><b>감상 퀴즈</b><small>맞음 0 · 시도 0</small></header><div class="wall-nav"><span>전체 목록</span><span>집중 학습</span><span>다시 섞기</span></div><div class="library"><strong>감상할 곡</strong><ol class="records">${data.모형곡목.slice(0,8).map((song,i)=>'<li><i class="cover cover-'+i%4+'"></i><span><b>'+escape(song.split(' – ').at(-1))+'</b><small>'+escape(song.split(' – ')[0])+'</small></span></li>').join('')}</ol></div></div>
      <button class="outside" type="button" aria-label="${label} 모형 바깥 누르기"></button><i class="tap" aria-hidden="true"></i>
      <div class="mount"><dialog class="sheet" id="${withMouth?'eggSheet':'eggSheet-off'}" aria-labelledby="title-${id}" data-locked closedby="none" open>
        <div class="sheet-head"><h2 id="title-${id}"></h2><button class="next" type="button" aria-label="다음 곡">다음 곡${icon()}</button><button class="close" type="button" data-close aria-label="닫기">${icon(true)}</button></div>
        <div class="sheet-body"><div class="egg-video" aria-label="영상 자리"><div class="vinyl" aria-hidden="true"></div><span class="track-artist"></span><span class="track-label"></span></div>
          <button class="egg-bar" aria-expanded="false" aria-controls="list-${id}"><span>목록</span><span class="song-count"></span>${icon()}</button><div id="list-${id}" class="egg-list" hidden></div>
        </div>
        <div class="huff" aria-hidden="true"><div class="face-set">${svg}</div></div>
      </dialog></div><button type="button" class="reopen" hidden>다시 열기</button>
    </div>
  </figure>`;
}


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

function makeTrack(keys, property, initial, settings, sign=1, end=0, rest=0) {
  const events=keys.filter(key=>key[property]!==undefined);
  let [x,v]=initial, prev=0, goal=x;
  let response=settings.응답초;
  const frames=[{at:0,x,v,goal,response}];
  for(const e of events){
    [x,v]=spring(x,v,goal,e.시각-prev,settings.감쇠비,response);
    prev=e.시각;goal=e[property]*sign;
    response=goal<x && settings.회복응답초 ? settings.회복응답초 : settings.응답초;
    frames.push({at:prev,x,v,goal,response});
  }
  return ms=>{
    const f=frames.findLast(k=>k.at<=ms)??frames[0];
    const [position,velocity]=spring(f.x,f.v,f.goal,Math.max(0,ms-f.at),settings.감쇠비,f.response);
    if(!end || ms<end-48)return [position,velocity];
    const u=Math.min(1,(ms-end+48)/48), weight=1-u*u*(3-2*u);
    return [rest+weight*(position-rest),weight*velocity-125*u*(1-u)*(position-rest)];
  };
}
assert(pick && new Set(data.시안.map(f=>f.번호)).size===data.시안.length,'시안 번호와 추천 번호를 확인해 주세요.');
for(const track of [m.도리목표,m.흥목표,...data.시안.map(f=>f.눈목표)]){
  assert(track[0].시각===0 && track.every((k,i)=>!i||k.시각>track[i-1].시각),'시간표는 0부터 오름차순이어야 합니다.');
}
for(const s of Object.values(m.스프링))assert(s.감쇠비>0&&s.감쇠비<=1&&s.응답초>0,'스프링의 감쇠비와 응답 시간을 확인해 주세요.');
for(const f of data.시안)assert(f.대표시각.length===5&&f.대표시각.every(t=>t>=0&&t<m.HUFF_MS),'대표 장면 다섯 개의 시각을 확인해 주세요.');
// 목표를 바꾸는 시각에 직전 궤적의 위치와 속도가 그대로 전달되는지 검사한다.
const follow=makeTrack(m.흥목표,'각도',[0,0],m.스프링.회전);
const cut=m.흥목표[2].시각;
const single=makeTrack(m.흥목표.slice(0,2),'각도',[0,0],m.스프링.회전);
assert(follow(cut).every((v,i)=>Math.abs(v-single(cut)[i])<1e-8),'회전 경계에서 위치나 속도가 끊겼습니다.');

const clamp = n => Math.max(0, Math.min(1,n));
const ease = n => { const k=clamp(n); return k*k*(3-2*k); };

// 각 눈의 닫힌 윤곽 하나를 재생 내내 유지한다.
function mountEyes(svg,withMouth=true) {
  svg.dataset.mouth=withMouth?'on':'off';
  const eye='<g class="eye"><path class="lash"/><path class="aperture"/><ellipse class="spark"/></g>';
  const light='볼빛-'+(mountEyes.serial=(mountEyes.serial||0)+1);
  svg.style.setProperty('--cheek-light','url(#'+light+')');
  svg.innerHTML='<defs><radialGradient id="'+light+'" cx=".87" cy=".60" r=".80"><stop offset="0" stop-opacity=".96"/><stop offset=".48" stop-opacity=".76"/><stop offset=".80" stop-opacity=".25"/><stop offset="1" stop-opacity="0"/></radialGradient></defs><g class="features"><g class="cheek-plane"><path/><path/></g><g class="cheek-volume"><path/><path/></g><g class="cheeks"><ellipse/><ellipse/></g><g class="gaze">'+eye+eye+'</g><path class="mouth" data-line="on"/></g>';
  return {svg, planes:[...svg.querySelectorAll('.cheek-plane path')], features:svg.querySelector('.features'),volume:[...svg.querySelectorAll('.cheek-volume path')], gaze:svg.querySelector('.gaze'), cheeks:svg.querySelector('.cheeks'), mouth:svg.querySelector('.mouth'),
    pair:[...svg.querySelectorAll('.eye')].map(el=>({el, lash:el.children[0], aperture:el.children[1], spark:el.children[2]}))};
}

function paintEyes(parts,spec,pose,side,fx={},tilt=0) {
  const g=spec.눈, mouth=spec.입, blink=clamp(pose.감김), gaze=pose.시선*side;
  if(parts.spec!==spec){
    parts.spec=spec;
    parts.svg.style.setProperty('--day-ink',g.밝은색);
    parts.svg.style.setProperty('--night-ink',g.어두운색);
    for(const {spark} of parts.pair){
      spark.setAttribute('cy',-.35);spark.setAttribute('rx',g.반사점);spark.setAttribute('ry',g.반사점*g.너비/g.높이);
    }
  }
  const puff=(pose.볼압력||0)*(fx.볼||0), settle=(pose.잔힘||0)*(fx.버팀||0);
  const release=(pose.풀림||0)*(fx.복귀||0), stretch=1+(pose.탄성||0)*(fx.탄력||0);
  const chin=pose.턱+.29*settle, volume=puff*(fx.빵빵||0), turn=(pose.얼굴축||0)*side;
  parts.features.setAttribute('transform','translate('+(turn*2.6)+' 0)');
  parts.cheeks.setAttribute('opacity',(g.볼빛+.045*puff)*(1-.60*volume));
  const hand=pose.입방향??side, y0=g.중심높이+g.높이*.17;
  const shoulder=g.간격/2+g.너비*.13;
  for(const [i,cheek] of [...parts.cheeks.children].entries()){
    const outer=i*2-1, pressure=puff*(.74+.26*outer*(pose.입방향??side));
    const air=volume*(.74+.26*outer*hand);
    const far=80+outer*(shoulder+3.2*air), depth=9.2+15.6*air, height=13+12.4*air, top=y0+2*air;
    const lip=parts.volume[i];
    const local='translate('+far+' '+top+') scale('+outer+' 1)';
    const plane=parts.planes[i];
    plane.setAttribute('transform',local);
    plane.setAttribute('d',['M',-10,2,'Q',0,-2,depth*.48,-1,'C',depth*.89,-1,depth+2,height*.30,depth,height*.63,
      'C',depth-1,height*.90,depth*.45,height+2,0,height+1,'Q',-10,height,-15,height*.63,'Q',-15,height*.24,-10,2,'Z'].join(' '));
    plane.setAttribute('opacity',.52*air);
    lip.setAttribute('transform',local);
    lip.setAttribute('d',['M',depth*.72,height*.17,'Q',depth+2,height*.39,depth,height*.64,'C',depth-2,height*1.06,1,height+2,-7,height+1,'C',1,height+.4,depth-2,height*.89,depth-1,height*.62,'Q',depth+.2,height*.39,depth*.72,height*.17,'Z'].join(' '));
    lip.setAttribute('opacity',air*.40);
    cheek.setAttribute('cx',80+outer*((g.간격+g.너비*1.20)/2+3.1*volume+.55*pressure));
    cheek.setAttribute('cy',g.중심높이+g.높이*.52-2.3*pressure+1.4*air);
    cheek.setAttribute('rx',g.볼너비/2+1.8*pressure+1.3*air);cheek.setAttribute('ry',g.볼높이/2+.92*pressure+.55*air);
  }
  parts.gaze.setAttribute('transform','translate('+gaze*g.이동폭+' '+(-3.5*chin)+')');
  parts.pair.forEach(({el,lash,aperture,spark},i)=>{
    const outer=i*2-1, near=outer*side;
    const open=clamp(pose.열림+near*pose.눈차-.044*settle);
    const halfW=g.너비*.5*(1-.17*blink-near*pose.시선*.023)*stretch;
    const lift=(1.40*puff+2.9*volume)*(.74+.26*outer*(pose.입방향??side))*(1-blink);
    const halfH=(1.25+(g.높이*open*.5-1.25)*(1-blink))/stretch-lift/2;
    const base=g.중심높이+g.높이*(.47-.055*blink)-lift;
    const y=base-halfH, x=80+(i-.5)*g.간격;
    const shoulder=(g.어깨-.5)*2, crown=g.윗둥글기, belly=g.아랫둥글기;
    // 감길 때 윗선이 내려오고 양쪽 귀퉁이는 닫힌 짧은 선으로 모인다.
    const lid=clamp((1-open)*3);
    const k=crown+(.88-crown)*lid+(.90-crown)*blink*(1-lid), b=belly+(.92-belly)*blink;
    const lean=g.비낌*(.42+.58*pose.시선)*side*(1-blink);
    const outline=['M',lean,-1,'C',lean+k*(1-lean),-1,1,shoulder-.60,1,shoulder,
      'C',1,shoulder+.59,b*(1+lean)-lean,1,-lean,1,'C',-lean-b*(1-lean),1,-1,shoulder+.59,-1,shoulder,
      'C',-1,shoulder-.60,lean-k*(1+lean),-1,lean,-1,'Z'].join(' ');
    el.setAttribute('transform','translate('+x+' '+y+') skewY('+(-side*pose.기울기*(1-blink))+') scale('+halfW+' '+halfH+')');
    aperture.setAttribute('d',outline);
    spark.setAttribute('cx',-.24+.04*gaze-(fx.반사||0)*(.082*tilt+.040*gaze));

    spark.setAttribute('opacity',(1-blink)**2);
    const tip=g.속눈썹/halfW;
    lash.setAttribute('d',['M',outer*.76,-.63,'Q',outer*(.96+tip*.22),-.58,outer*(.96+tip),-.79,
      'Q',outer*(1.02+tip*.70),-.55,outer*.95,-.43,'Q',outer*.85,-.44,outer*.76,-.63,'Z'].join(' '));
    lash.setAttribute('opacity',g.속눈썹?1-blink:0);
  });
  const p=clamp(pose.입모음*(1-.55*release)), closedLine=mouth.모양==='다문 선';
  const press=clamp(pose.다물기||0)*p*(fx.거절입||0);
  const w=mouth.너비*(1-(closedLine ? .52 : .29)*p-.13*press-.27*volume), h=mouth.두께*(1-.55*press)*(1-.16*volume);
  const mx=80+mouth.쏠림*(side*pose.입위치*(1-.52*release)+hand*.18*volume), my=mouth.높이-1.8*chin+1.6*p;
  parts.mouth.setAttribute('transform','translate('+mx+' '+my+')');
  const wave=.69*p*(fx.입선||0);
  const points=closedLine
    ? [[-w*.5,h*(.08+.15*p)],[-w*.20,-h*(.13+.65*p)],[w*.5,h*(.09-.15*p)]]
    : [[-w*.50,-h*(.23*p+.08*wave)],[-w*(.06+.13*wave),-h*(.36*p+.29*wave)],[w*.26-w*.22*wave,-h*.18*p+h*.38*wave],
       [w*.53,h*.04*p+h*.30*wave],[w*.43,h*.27*p-h*.14*wave],[w*.40,h*.37*p-h*.32*wave],[w*(.43-.28*p+.24*wave),h*(.52*p-.50*wave)]];
  // 반대쪽을 연달아 눌러도 왼쪽 끝에서 오른쪽 끝으로 그리는 순서는 유지한다.
  const handed=clamp(((pose.입방향??side)+1)/2);
  const commands=points.map(([x,y],i)=>{
    const [otherX,otherY]=points[points.length-1-i];
    return (i===0?'M':i%2?'Q':' ')+(handed*x-(1-handed)*otherX)+' '+(handed*y+(1-handed)*otherY);
  });
  parts.mouth.setAttribute('d',commands.join(' '));
}
function poseAt(eyes,t){
  return Object.fromEntries(Object.entries(eyes).map(([name,track])=>[name,track(t)[0]]));
}
function heldPose(spec,m) {
  const pose={...spec.시작};
  for(const key of [...spec.눈목표,...(spec.보조목표??[])])if(key.시각<=m.정지시각)Object.assign(pose,key);
  return pose;
}
function makeHuffMotion(spec,m,dir,old=[0,0],energy=[0,0],from={},shake=false,mode={고정:true,차분:true}) {
  const gesture=mode.차분?m:m.이전거절;
  const end=shake?gesture.도리시간:m.HUFF_MS;
  const endLight=shake&&mode.고정?m.HUFF_GAP+m.소등시간:end;
  const yaw=makeTrack(shake?gesture.도리목표:m.흥목표,'각도',old,shake?(mode.차분?m.스프링.도리:gesture.회전스프링):m.스프링.회전,dir,end);
  const light=mode.고정?[{시각:0,발광:1},{시각:m.HUFF_GAP,발광:0}]:m.이전거절.도리점등;
  const power=makeTrack(shake?light:m.흥목표,'발광',energy,m.스프링.발광,1,endLight);
  const keys=(shake?[{시각:0,...spec.시작},...gesture.도리표정,...gesture.얼굴길]:[{시각:0,얼굴축:0},...spec.눈목표,...(spec.보조목표??[])]).sort((a,b)=>a.시각-b.시각);
  const channels={열림:'눈꺼풀',눈차:'눈꺼풀',시선:'시선',턱:'턱',기울기:'기울기',감김:'깜빡임',입모음:'입',입위치:'입',볼압력:'볼',잔힘:'잔힘',탄성:'눈꺼풀',풀림:'입',얼굴축:'턱'};
  const eyes={};
  for(const [name,kind] of Object.entries(channels)){
    const settings=kind==='시선'?(spec.시선스프링??m.스프링.시선):m.스프링[kind];
    eyes[name]=makeTrack(keys,name,from[name]??[spec.시작[name]??0,0],settings,1,shake&&mode.고정?end:0,spec.시작[name]??0);
  }
  eyes.다물기=makeTrack([{시각:0,힘:shake?1:0}],'힘',from.다물기??[0,0],m.스프링.입,1,shake&&mode.고정?end:0);
  eyes.입방향=makeTrack([{시각:0,방향:dir}],'방향',from.입방향??[dir,0],m.스프링.입);
  return {yaw,power,eyes};
}
for(const spec of data.시안){
  const one=makeHuffMotion(spec,m,1,[0,0],[0,0],{},true);
  const opposite=makeHuffMotion(spec,m,1,one.yaw(m.도리시간),one.power(m.도리시간),Object.fromEntries(Object.entries(one.eyes).map(([k,track])=>[k,track(m.도리시간)])),true);
  for(let t=0;t<=m.도리시간;t+=16){
    assert.deepEqual(one.yaw(t),opposite.yaw(t),'두 거절의 창 궤적이 달라졌습니다.');
    for(const k of Object.keys(one.eyes))assert.deepEqual(one.eyes[k](t),opposite.eyes[k](t),'두 거절의 얼굴 궤적이 달라졌습니다. '+k);
  }
  assert(one.power(m.HUFF_GAP)[0]>.999,'연속 누름 중 얼굴이 먼저 꺼졌습니다.');
  const visible=[80,300,824].map(t=>one.eyes.입모음(t)[0]);
  assert(visible[1]>visible[0]+.25&&visible[1]>visible[2]+.25,'거절 입은 얼굴이 보일 때 다물렸다가 풀려야 합니다.');
  const from=Object.fromEntries(Object.entries(one.eyes).map(([k,track])=>[k,track(248)]));
  const next=makeHuffMotion(spec,m,1,one.yaw(248),one.power(248),from);
  for(const k of ['입모음','입위치','입방향','다물기'])assert(next.eyes[k](0).every((value,i)=>Math.abs(value-from[k][i])<1e-8),'입의 상태 경계에서 위치나 속도가 끊겼습니다.');
}
function paintHuffSurface(sheet,parts,spec,pose,dir,energy,angle,m,fx) {
  const material=m.표면;
  sheet.style.setProperty('--video',1-ease(energy/material.영상꺼짐));
  sheet.style.setProperty('--ui',1-ease(energy/material.글자꺼짐));
  sheet.style.setProperty('--eyes',ease((energy-material.눈켜짐)/(1-material.눈켜짐)));
  sheet.style.setProperty('--grid',energy*material.점불투명도);
  sheet.style.setProperty('--edge',(clamp(Math.abs(angle)/m.흥목표[1].각도)*energy*material.가장자리농도*100)+'%');
  const tilt=Math.max(-1,Math.min(1,angle/m.흥목표[1].각도));
  sheet.style.setProperty('--rim-left',(.20+.16*tilt).toFixed(2));
  sheet.style.setProperty('--rim-right',(.20-.16*tilt).toFixed(2));
  paintEyes(parts,spec,pose,dir,fx,tilt);
}

function runDemo() {
  'use strict';
  const data = JSON.parse(document.getElementById('proposals-data').textContent);
  const m = data.시트;
  const $ = selector => document.querySelector(selector);
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const transparency=matchMedia('(prefers-reduced-transparency: reduce)'), solid=$('#solid');
  const setSurface=()=>document.documentElement.dataset.solid=solid.checked?'on':'off';
  solid.checked=transparency.matches;solid.onchange=setSurface;transparency.addEventListener('change',()=>{solid.checked=transparency.matches;setSurface();});setSurface();
  const reduce=$('#reduce');
  reduce.checked=media.matches;document.documentElement.dataset.still=reduce.checked?'on':'off';
  const stages = [...document.querySelectorAll('.device')].map(el=>({
    el, sheet:el.querySelector('.sheet'), mount:el.querySelector('.mount'), head:el.querySelector('.sheet-head'),
    records:el.querySelector('.records'), face:el.querySelector('.face-set'), tap:el.querySelector('.tap'), pulseAt:null, reopen:el.querySelector('.reopen')
  }));
  const loop=$('#loop'), slow=$('#slow'), status=$('#status');
  let listTime=0, selected, phase='idle', started=0, clock=0, lastFrame=performance.now(), rate=1;
  let yaw=()=>[0,0], power=()=>[0,0], eyes=null, dir=1, nextSide=1;
  let auto=null, count=0, lastTap=-Infinity, drag=null, recoil=null, song=0;
  let frame=null, inputClock=0, inputWall=performance.now();
  function inputTime(){
    const now=performance.now();inputClock+=(now-inputWall)*rate;inputWall=now;return inputClock;
  }
  const moving=()=>auto||recoil||['shake','huff','closing'].includes(phase)||stages.some(s=>s.pulseAt!==null);
  function wake(){if(frame!==null||document.hidden)return;lastFrame=performance.now();frame=requestAnimationFrame(update);}
  const age=()=>Math.max(0,clock-started);
  function say(value){if(status.textContent!==value)status.textContent=value;}
  function phaseTo(name) {
    phase=name; started=clock;
    for(const s of stages){
      s.el.dataset.phase=name;
      s.sheet.querySelector('.next').disabled=name==='shake'||name==='huff'||name==='closing';
      s.sheet.querySelector('.sheet-body').inert=name==='shake'||name==='huff'||name==='closing';
      s.sheet.classList.toggle('is-refused',name==='shake');
      s.sheet.classList.toggle('is-huffing',name==='huff');
    }
  }
  function resetFace() {
    for(const s of stages){
      s.sheet.style.setProperty('--ui','1');s.sheet.style.setProperty('--video','1');s.sheet.style.setProperty('--eyes','0');
      s.sheet.style.setProperty('--grid','0');s.sheet.style.setProperty('--edge','0%');s.sheet.style.removeProperty('--rim-left');s.sheet.style.removeProperty('--rim-right');
    }
  }
  const freeze=$('#inspect');
  const option=k=>switches.find(el=>el.dataset.effect===k).checked;
  const readMode=()=>({고정:option('고정'),차분:option('차분')});
  let mode={고정:true,차분:true};
  const pending=[];
  let shaking=false, inspected='거절입';
  const switches=[...document.querySelectorAll('[data-effect]')], blends={};
  for(const opt of data.비교)blends[opt.키]=()=>[Number(opt.추천),0];
  function effects(){
    return Object.fromEntries(data.비교.map(opt=>[opt.키,opt.공통||selected.번호===1?blends[opt.키](clock)[0]:0]));
  }
  function syncControls(){
    for(const btn of document.querySelectorAll('[data-preset]'))btn.setAttribute('aria-pressed',switches.every((el,i)=>el.checked===data.비교[i][btn.dataset.preset]));
    for(const input of switches){
      const opt=data.비교.find(o=>o.키===input.dataset.effect);
      input.disabled=(!opt.공통&&selected.번호!==1)||
        (opt.키==='거절입'&&!option('등장'))||(opt.키==='빵빵'&&!option('볼'))||
        (['거절입','입선'].includes(opt.키)&&$('#view').value==='off');
    }
  }
  function describe(key){
    const opt=data.비교.find(o=>o.키===key);
    const unavailable=(selected.번호===2&&!opt.공통)||($('#view').value==='off'&&['거절입','입선'].includes(key));
    $('#effect-tip').textContent=unavailable?'지금 보는 판은 같은 시각의 비교 기준입니다.':opt.이름+' · '+opt.설명;
  }
  function applySwitch(input){
    const k=input.dataset.effect, goal=Number(input.checked), at=clock, [x,v]=blends[k](at);
    blends[k]=reduce.checked||freeze.checked?()=>[goal,0]:t=>spring(x,v,goal,Math.max(0,t-at),1,.14);
  }
  function snapshot(){
    describe(inspected);
    const opt=data.비교.find(o=>o.키===inspected);
    replay(false);freeze.checked=true;
    for(const item of switches)applySwitch(item);
    mode=readMode();shaking=opt.동작==='shake';if(shaking&&mode.고정)dir=1;phaseTo(opt.동작);
    ({yaw,power,eyes}=makeHuffMotion(selected,m,dir,[0,0],[0,0],{},shaking,mode));
    started=clock-opt.시각;
    for(const s of stages)s.sheet.style.setProperty('--huff-dir',dir);
    placeSheet(opt.시각);say(opt.이름+' · '+(opt.시각/1000).toFixed(2)+'초 고정');
  }
  freeze.onchange=()=>{if(freeze.checked)snapshot();else replay(true,dir);};
  function applySettings(restart=false){
    syncControls();describe(inspected);
    if(freeze.checked){snapshot();return;}
    if(restart||phase==='idle'&&!auto)replay(true,dir);
    else if(phase!=='closed')placeSheet(age());
  }
  for(const input of switches){
    input.onfocus=()=>describe(input.dataset.effect);
    input.onchange=()=>{inspected=input.dataset.effect;applySwitch(input);applySettings(['고정','차분'].includes(inspected));};
  }
  for(const btn of document.querySelectorAll('[data-preset]'))btn.onclick=()=>{
    const previous=readMode();
    for(const input of switches){
      const opt=data.비교.find(o=>o.키===input.dataset.effect);
      input.checked=opt[btn.dataset.preset];applySwitch(input);
    }
    applySettings(previous.고정!==option('고정')||previous.차분!==option('차분'));
  };
  function placeSheet(t) {
    if(phase==='idle'||phase==='closed')return;
    const a=yaw(t)[0];
    for(const s of stages)if(!s.el.parentElement.hidden)s.sheet.style.transform=reduce.checked?'none':'perspective(var(--huff-p)) rotateY('+a+'deg)';
    const fx=effects(), energy=clamp(power(t)[0])*(shaking?fx.등장:1);
    const pose=reduce.checked
      ? (shaking?{...selected.시작,...(mode.차분?m:m.이전거절).도리표정[1],다물기:1}:heldPose(selected,m))
      : eyes?poseAt(eyes,t):{...selected.시작};
    if(shaking){pose.입모음*=fx.거절입;pose.입위치*=fx.거절입;}
    for(const s of stages){
      if(s.el.parentElement.hidden)continue;
      paintHuffSurface(s.sheet,s.parts,selected,pose,dir,energy,reduce.checked?0:a,m,fx);
    }
  }
  function springFor(name){return m.스프링[name];}
  function resetMotion() {
    yaw=()=>[0,0];power=()=>[0,0];eyes=null;
    pending.length=0;shaking=false;phaseTo('idle');resetFace();
    for(const s of stages){s.sheet.style.transform='';s.sheet.style.opacity='';}
  }
  function paintTap(s,progress) {
    const remaining=(1-clamp(progress))**2;
    s.tap.style.opacity=.9*remaining;
    s.tap.style.transform='scale('+(1.5-.9*remaining)+')';
    if(progress>=1)s.pulseAt=null;
  }
  function pulse(s,side,x,y) {
    if(reduce.checked)return;
    s.tap.style.left=x===undefined?(side===1?'19%':'81%'):x+'px';
    s.tap.style.top=y===undefined?'12.5%':y+'px';
    s.pulseAt=clock;paintTap(s,0);
  }
  function refuse(side, stamp, manual) {
    if(['huff','closed','closing'].includes(phase))return;
    count=stamp-lastTap<=m.HUFF_GAP?count+1:1;lastTap=stamp;
    const shake=count<m.HUFF_AFTER;
    if(manual&&shake&&!reduce.checked&&navigator.userActivation?.hasBeenActive)navigator.vibrate?.(10);
    if(shake&&phase==='shake'&&mode.고정&&age()<(mode.차분?m.도리시간:m.이전거절.도리시간)){
      pending.push({side,number:count});say((count===1?'첫 번째':'두 번째')+' · 같은 도리도리 대기');return;
    }
    if(!shake)pending.length=0;
    beginRefusal(side,shake,count);
  }
  function beginRefusal(side,shake,number){
    const t=age(), old=yaw(t), energy=power(t), previous=dir;
    const from=eyes?Object.fromEntries(Object.entries(eyes).map(([k,track])=>[k,track(t)])):{};
    mode=readMode();
    if(shaking&&!shake){
      const [amount,rate]=blends.거절입(clock), [light,lightRate]=blends.등장(clock);
      for(const k of ['입모음','입위치'])if(from[k]){
        const [x,v]=from[k];from[k]=[x*amount,v*amount+x*rate];
      }
      energy[1]=energy[1]*light+energy[0]*lightRate;energy[0]*=light;
    }
    shaking=shake;
    dir=shake&&mode.고정?1:(side??(shake?dir:-dir));
    if(previous!==dir)for(const k of ['시선','기울기','눈차','입위치','얼굴축']){
      if(from[k])from[k]=from[k].map(v=>-v);
    }
    phaseTo(shake?'shake':'huff');
    for(const s of stages)s.sheet.style.setProperty('--huff-dir',dir);
    ({yaw,power,eyes}=makeHuffMotion(selected,m,dir,old,energy,from,shake,mode));
    placeSheet(0);wake();
    if(shake){
      say((number===1?'첫 번째':'두 번째')+' · 도리도리');

    }else{
      count=0;say('세 번째 · '+(dir===1?'오른쪽':'왼쪽')+'으로 돌아섬');
    }
  }
  function stopAuto() {
    auto=null;
    loop.checked=false;
  }
  function replay(play=true,side=nextSide) {
    freeze.checked=false;
    listTime=0;for(const s of stages)s.records.style.transform='';
    resetMotion();count=0;lastTap=-Infinity;drag=null;recoil=null;
    for(const s of stages){
      paintTap(s,1);s.mount.style.transform='';s.reopen.hidden=true;
      if(!s.sheet.open)s.sheet.show();s.sheet.inert=false;
    }
    auto=play?{start:clock,step:0,side}:null;
    if(play){nextSide=option('고정')?1:-side;wake();}
    say('바깥 누름 대기');
  }
  function closeBoth() {
    freeze.checked=false;pending.length=0;
    if(phase==='closed'||phase==='closing')return;
    const t=age(),angle=yaw(t),energy=power(t);
    if(eyes)eyes=Object.fromEntries(Object.entries(eyes).map(([k,track])=>[k,dt=>track(t+dt)]));
    stopAuto();phaseTo('closing');
    yaw=makeTrack([{시각:0,각도:0}],'각도',angle,springFor('회전'));
    power=makeTrack([{시각:0,발광:0}],'발광',energy,springFor('발광'));
    for(const s of stages)s.sheet.inert=true;wake();
  }
  function selectFace(id) {
    selected=data.시안.find(f=>f.번호===id);
    for(const s of stages)s.parts??=mountEyes(s.face.querySelector('svg'),s.el.dataset.mouth==='on');
    for(const btn of document.querySelectorAll('.choice'))btn.setAttribute('aria-pressed',Number(btn.value)===id);
    $('#selected').textContent=String(id).padStart(2,'0')+' '+selected.이름;
    $('#beat1').textContent=selected.박자[0];$('#beat2').textContent=selected.박자[1];$('#principle').textContent=selected.원칙;
    syncControls();describe(inspected);
    if(freeze.checked)snapshot();else replay();
  }
  for(const btn of document.querySelectorAll('.choice')){
    const f=data.시안.find(v=>v.번호===Number(btn.value)),p=heldPose(f,m);
    paintEyes(mountEyes(btn.querySelector('svg')),f,p,1);
    btn.onclick=()=>selectFace(f.번호);
  }
  const view=$('#view'), theme=$('#theme'), pair=$('.pair');
  function updateView(){
    pair.dataset.view=view.value;
    for(const s of stages){
      s.el.closest('figure').hidden=view.value!=='both'&&view.value!==s.el.dataset.mouth;
      s.el.dataset.theme=theme.value;
      s.el.classList.toggle('dark',theme.value==='dark');
      s.el.classList.toggle('light',theme.value==='light');
      if(s.sheet.offsetWidth)s.sheet.style.setProperty('--huff-p',Math.round(s.sheet.offsetWidth*m.원근너비배수)+'px');
    }
  }
  view.onchange=theme.onchange=()=>{updateView();if(selected){syncControls();if(freeze.checked)snapshot();else placeSheet(age());}};updateView();
  const tracks=data.모형곡목;
  function showSong(i) {
    song=(i+tracks.length)%tracks.length;
    for(const s of stages){
      s.head.querySelector('h2').textContent=(song+1)+'. '+tracks[song];
      s.el.querySelector('.song-count').textContent=(song+1)+' / '+tracks.length;
      const names=tracks[song].split(' – ');
      s.el.querySelector('.track-label').textContent=names.at(-1);s.el.querySelector('.track-artist').textContent=names[0];
    }
  }
  function stretch(amount) {
    for(const s of stages)s.mount.style.transform=reduce.checked?'none':'scaleY('+(1-amount/s.height)+')';
  }
  for(const s of stages){
    s.sheet.style.transformOrigin=m.회전축;
    const resize=()=>{s.height=s.sheet.offsetHeight || s.height || 260;
      if(s.sheet.offsetWidth)s.sheet.style.setProperty('--huff-p',Math.round(s.sheet.offsetWidth*m.원근너비배수)+'px');};
    new ResizeObserver(resize).observe(s.sheet);resize();
    const outside=s.el.querySelector('.outside');
    function manual(x,y){
      if(freeze.checked)replay(false);
      const bounds=s.sheet.getBoundingClientRect(),box=s.el.getBoundingClientRect(), side=x<bounds.left+bounds.width/2?1:-1;
      stopAuto();
      for(const stage of stages){
        const r=stage.el.getBoundingClientRect();
        if(r.width)pulse(stage,side,(x-box.left)*r.width/box.width,(y-box.top)*r.height/box.height);
      }
      refuse(side,inputTime(),true);
    }
    outside.onpointerdown=e=>{if(e.isPrimary&&e.button===0)manual(e.clientX,e.clientY);};
    outside.onclick=e=>{if(e.detail===0){const r=s.el.getBoundingClientRect();manual(r.left+r.width*.2,r.top+r.height*.12);}};
    s.el.querySelector('[data-close]').onclick=closeBoth;s.reopen.onclick=()=>replay(false);
    s.el.querySelector('.next').onclick=()=>showSong(song+1);
    const list=s.el.querySelector('.egg-list'), bar=s.el.querySelector('.egg-bar');
    tracks.forEach((name,i)=>{const item=document.createElement('button');item.type='button';
      item.textContent=(i+1)+'. '+name;item.onclick=()=>{showSong(i);bar.click();};list.append(item);});
    bar.onclick=()=>{
      const open=list.hidden;
      for(const stage of stages){
        stage.el.querySelector('.egg-list').hidden=!open;
        stage.el.querySelector('.egg-bar').setAttribute('aria-expanded',String(open));
      }
    };
    s.head.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||e.target.closest('button'))return;
      if(freeze.checked)replay(false);
      if(['huff','closed','closing'].includes(phase))return;
      stopAuto();const y=recoil?.y??0;recoil=null;
      drag={id:e.pointerId,start:e.clientY,offset:y,y,v:0,last:performance.now(),h:s.height};
      s.head.setPointerCapture(e.pointerId);
    };
    s.head.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const delta=e.clientY-drag.start, over=Math.abs(delta), now=performance.now();
      const y=drag.offset+Math.sign(delta)*over*drag.h*.55/(drag.h+.55*over);
      drag.v=(y-drag.y)*1000/Math.max(1,now-drag.last);drag.last=now;drag.y=y;stretch(y);
    };
    const release=(e,cancel)=>{
      if(!drag||drag.id!==e.pointerId)return;
      const {y,v,last}=drag;drag=null;
      // ponytail: 멈춘 손은 마지막 이동 뒤의 짧은 쉼으로 가린다 — 입력 간격이 긴 펜은 이동 이력을 사용한다.
      recoil={y,from:y,v:performance.now()-last<72?v:0,start:clock};
      wake();
      if(!cancel&&y>8)refuse(undefined,inputTime(),true);
    };
    s.head.onpointerup=e=>release(e,false);s.head.onpointercancel=e=>release(e,true);
  }
  function update(now) {
    if(!document.hidden&&!freeze.checked){
      const delta=Math.max(0,now-lastFrame)*rate;clock+=delta;
      if(!reduce.checked&&(phase==='shake'||phase==='huff')){
        listTime+=delta;const y=-18*(1-Math.cos(listTime/1150));
        for(const s of stages)if(!s.el.parentElement.hidden)s.records.style.transform='translateY('+y+'px)';
      }
      for(const s of stages)if(s.pulseAt!==null)paintTap(s,(clock-s.pulseAt)/260);
      const t=age();
      if(phase==='shake'||phase==='huff'){
        const motionEnd=mode.차분?m.도리시간:m.이전거절.도리시간;
        const limit=phase==='shake'?(mode.고정?m.HUFF_GAP+m.소등시간:motionEnd):m.HUFF_MS;
        if(phase==='shake'&&pending.length&&t>=motionEnd){
          const next=pending.shift();beginRefusal(next.side,true,next.number);
        }
        else if(t<limit)placeSheet(t);
        else {if(phase==='huff')say('정면으로 돌아옴');resetMotion();}
      }
      if(phase==='closing'){
        placeSheet(t);
        for(const s of stages){
          s.mount.style.transform=reduce.checked?'none':'translateY('+((1-spring(1,0,0,t,1,.32)[0])*s.height)+'px)';
          s.sheet.style.opacity=1-ease(t/420);
        }
        if(t>=420){resetMotion();phaseTo('closed');for(const s of stages){s.sheet.close();s.reopen.hidden=false;}say('창 닫힘');}
      }
      if(recoil && phase!=='closing'){
        recoil.y=spring(recoil.from,recoil.v,0,clock-recoil.start,1,.26)[0];stretch(recoil.y);
        if(clock-recoil.start>530){recoil=null;for(const s of stages)s.mount.style.transform='';}
      }
      if(auto){
        const since=clock-auto.start;
        if(auto.step<m.자동누름.length && since>=m.자동누름[auto.step]){
          for(const s of stages)pulse(s,auto.side);
          refuse(auto.side,inputTime(),false);auto.step++;
        }
        if(auto.step===m.자동누름.length && phase==='idle' && since>=m.자동누름.at(-1)+m.HUFF_MS+m.반복쉼){
          if(loop.checked)replay();else auto=null;
        }
      }
    }
    lastFrame=now;frame=!document.hidden&&!freeze.checked&&moving()?requestAnimationFrame(update):null;
  }
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!e.repeat){if(freeze.checked)replay(false);stopAuto();refuse(undefined,inputTime(),true);}
  });
  $('#replay').onclick=()=>replay(true,auto?.side??dir);loop.onchange=()=>{if(loop.checked)replay();else stopAuto();};
  slow.onchange=()=>{inputTime();rate=slow.checked ? .25 : 1;};
  reduce.onchange=()=>{
    document.documentElement.dataset.still=reduce.checked?'on':'off';
    if(reduce.checked){
      stopAuto();
      for(const s of stages){paintTap(s,1);s.mount.style.transform='';}
    }
    if(phase!=='closed')placeSheet(age());
  };
  media.addEventListener('change',()=>{reduce.checked=media.matches;reduce.onchange();});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden){cancelAnimationFrame(frame);frame=null;}
    else if(moving())wake();
  });
  loop.checked=!reduce.checked;
  showSong(0);selectFace(data.추천.번호);if(reduce.checked)stopAuto();
}
const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>모른 척, 곁눈질 · 음악 퀴즈 표정 시안</title><style>
:root{color-scheme:light;--ink:#191b24;--muted:#5b5c65;--rule:#d5d3cb;--accent:#e5484d;--paper:#f7f6f2;font:100%/1.5 system-ui,"맑은 고딕",sans-serif;color:var(--ink);background:var(--paper)}
*{box-sizing:border-box}body,h1,h2,h3,p,figure,ol{margin:0}body{word-break:keep-all;overflow-wrap:break-word}button,input{font:inherit;color:inherit}button,label,summary{cursor:pointer}button{border:0;background:none}button:focus-visible,summary:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:3px}[hidden],dialog:not([open]){display:none!important}
main{max-width:1040px;margin:auto;padding:26px clamp(14px,4vw,44px) 44px}.intro{display:grid;grid-template-columns:1fr 1fr;align-items:end;gap:16px;border-top:2px solid var(--ink);padding:16px 0 20px}.intro small{font-weight:680;color:var(--muted);font-size:.8rem}.intro h1{font-size:clamp(2.6rem,5.6vw,4.1rem);line-height:1.08;letter-spacing:-.085em}.intro em{color:var(--accent);font-style:normal}.intro p{max-width:29em;font-size:.93rem;color:var(--muted);line-height:1.7}
.choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.choice{display:flex;align-items:center;justify-content:center;gap:10px;padding:6px 9px;border:1px solid var(--rule);border-radius:12px;background:#fffcf7;font-weight:750;letter-spacing:-.045em}.choice svg{width:78px;height:45px;flex-shrink:0}.choice span{text-align:left}.choice small{display:block;color:var(--muted);font-size:.64rem;font-weight:650;letter-spacing:.03em}.choice[aria-pressed=true]{background:white;border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)}
.player-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin:16px 0 8px}.player-head h2{font-size:1.32rem;letter-spacing:-.055em}.controls{display:flex;align-items:center;flex-wrap:wrap;gap:6px}.switch,#replay,.reopen{border:1px solid var(--rule);background:#fff;border-radius:999px;padding:6px 11px;min-height:44px;font-size:.82rem;font-weight:650;display:inline-flex;align-items:center;gap:5px}.switch input{accent-color:var(--ink);margin:0}#replay,.reopen{background:var(--ink);color:white;border-color:var(--ink)}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.device{--surface:#fff;--surface2:#eef1f8;--ink:#14182a;--muted:#6a7186;--line:#e3e7f0;--bg:#f3f5fa;--scrim:rgb(20 24 42/.32);--material:rgb(255 255 255/.91);--shadow:0 -8px 27px #14182a24;color:var(--ink);background:var(--bg);max-width:450px;width:100%;margin:auto}.device.dark{--surface:#191d27;--surface2:#222736;--ink:#eef1f8;--muted:#9097ab;--line:#2a3040;--bg:#0f1219;--scrim:rgb(0 0 0/.48);--material:rgb(25 29 39/.92);--shadow:0 -8px 27px #0005}
figcaption{font-size:.74rem;font-weight:730;display:flex;align-items:center;gap:6px;margin:0 0 5px 3px;color:var(--muted)}figcaption::before{content:"";width:8px;height:8px;background:#fff;border:1px solid #85858b;border-radius:50%}.dark-label::before{background:#191d27;border-color:#191d27}
.device{position:relative;isolation:isolate;height:clamp(365px,36vw,406px);border:1px solid var(--line);border-radius:22px;overflow:hidden}.wall{position:absolute;inset:0;pointer-events:none;padding:16px 6.5%;transform:scale(.95);transform-origin:top}.wall header{display:flex;align-items:center;justify-content:space-between;gap:8px}.wall b{font-size:1.08rem;letter-spacing:-.05em}.wall small{font-size:.68rem;color:var(--muted)}.wall-nav{margin:12px 0 16px;display:flex;gap:7px}.wall-nav span{padding:5px 10px;border:1px solid var(--line);border-radius:20px;background:var(--surface);font-size:.69rem}.quiz{padding:16px;background:var(--surface);border-radius:24px;text-align:left;color:var(--muted);font-size:.72rem}.quiz b{display:grid;place-items:center;width:100px;height:100px;margin:14px auto;background:var(--surface2);border-radius:18px;font-size:2.5rem;color:var(--ink)}
.outside{position:absolute;inset:0;width:100%;height:100%;background:var(--scrim);touch-action:manipulation}.outside:active{opacity:1}.outside:focus-visible{outline-offset:-4px}.tap{position:absolute;top:15%;width:21px;height:21px;margin:-10px;border:2px solid var(--accent);border-radius:50%;box-shadow:inset 0 0 0 3px #fff9;opacity:0;pointer-events:none}.mount{position:absolute;inset:auto 0 0;pointer-events:none;display:flex;justify-content:center}.sheet{--huff-dir:1;--huff-p:750px;pointer-events:auto;display:flex;flex-direction:column;position:relative;inset:auto;width:calc(100% - 14px);max-width:390px;max-height:354px;margin:0;padding:0;border:0;border-radius:28px 28px 0 0;background:var(--surface);color:var(--ink);box-shadow:var(--shadow);overflow:hidden;transform-origin:50% 100%}
.sheet-head{position:relative;display:flex;align-items:center;gap:6px;flex:none;padding:22px 12px 8px 22px;touch-action:none;cursor:grab}.sheet-head::before{content:"";position:absolute;left:50%;top:8px;margin-left:-18px;width:36px;height:5px;background:var(--muted);opacity:.44;border-radius:4px}.sheet-head h2{font-size:1.12rem;line-height:1.2;font-weight:800;letter-spacing:-.025em;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.next,.close{display:inline-flex;align-items:center;justify-content:center;color:var(--ink);flex:none}.next{border:1px solid var(--line);background:var(--surface2);padding:4px 8px;border-radius:20px;font-size:.74rem;gap:3px}.close{width:44px;height:44px;border-radius:50%}.icon{width:16px;height:16px}.close .icon{width:21px;height:21px}.sheet-body{overflow:auto;overscroll-behavior:contain;padding:0 22px 18px}
.egg-video{aspect-ratio:16/9;position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden;padding:0 16px 18px;color:#fff;border-radius:18px;background:linear-gradient(120deg,#191a20,#30323a 76%,#262830)}.vinyl{width:65%;aspect-ratio:1;position:absolute;z-index:-1;right:-7%;top:-18%;border-radius:50%;background:repeating-radial-gradient(circle,#303139 0 2px,#41424a 3px,#26272e 4px 6px);border:1px solid #55555d;box-shadow:-6px 10px 18px #1114}.vinyl::after{content:"";position:absolute;inset:32%;border-radius:50%;background:radial-gradient(circle,#202128 0 5%,#e6e2db 6% 100%)}.track-artist{font-size:.66rem;color:#dfdfe3}.track-label{font-weight:800;font-size:1.2rem;letter-spacing:-.035em;max-width:80%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.egg-video::after{content:"";position:absolute;left:16px;right:16px;bottom:10px;height:2px;background:linear-gradient(to right,#eee 0 19%,#ffffff45 19% 100%)}
.egg-bar{display:flex;align-items:center;gap:8px;width:100%;margin-top:10px;padding:9px 12px;border:0;border-radius:18px;background:var(--surface2);color:var(--ink);font-size:.84rem;font-weight:600}.egg-bar span:first-child{flex:1;text-align:left}.song-count,.egg-bar .icon{color:var(--muted)}.egg-bar .icon{transform:rotate(90deg)}.egg-bar[aria-expanded=true] .icon{transform:rotate(-90deg)}.egg-list{padding-block:5px}.egg-list button{display:block;padding:5px;font-size:.8rem;text-align:left}
.reopen{position:absolute;inset:50% auto auto 50%;transform:translate(-50%,-50%)}

.sheet{--dots:var(--ink)}[data-theme=dark] .sheet .features{filter:drop-shadow(0 0 ${m.표면.어두운번짐반경}px rgb(209 217 233 / ${m.표면.어두운번짐불투명도}))}
.mount{transform-origin:50% 100%}.sheet{--ui:1;--eyes:0;--grid:0;--huff-dir:1;--huff-p:780px;isolation:isolate;transform-origin:50% 100%;overflow:hidden}
.egg-video{opacity:var(--video,1)}.sheet-head h2,.sheet-head .next,.egg-bar,.egg-list{opacity:var(--ui)}.sheet-head [data-close]{opacity:calc(.44 + .56 * var(--ui))}.sheet-head::before{z-index:1}.huff{z-index:1;position:absolute;inset:0;display:grid;align-content:center;justify-items:center;pointer-events:none;background:linear-gradient(calc(180deg - var(--huff-dir,1)*90deg),transparent 24%,color-mix(in srgb,var(--ink) var(--edge,0%),transparent));border-radius:inherit}.huff::before{content:"";position:absolute;inset:0;background-image:radial-gradient(circle,var(--dots) .55px,transparent .85px);background-size:${m.표면.점간격}px ${m.표면.점간격}px;opacity:var(--grid);pointer-events:none}.huff::after{content:"";position:absolute;inset:0;background:radial-gradient(circle,var(--surface) .46px,transparent .8px) 0 0 / ${m.표면.점간격}px ${m.표면.점간격}px;opacity:calc(var(--eyes)*${m.표면.눈격자농도})}.face-set{position:relative;display:grid;justify-items:center;align-content:center;width:100%;opacity:var(--eyes)}.face-set svg{display:block;width:min(90%,322px);height:auto;overflow:visible}.is-huffing .sheet-body{pointer-events:none}.readout{margin:10px 0 0;font-size:.84rem;color:var(--muted)}.readout strong{color:var(--ink);margin-right:8px}
.notes{margin-top:16px;border-top:1px solid var(--ink)}.notes dl{margin:0}.notes dl>div{display:grid;grid-template-columns:6.4rem 1fr;gap:12px;border-bottom:1px solid var(--rule);padding:8px 0;font-size:.89rem}.notes dt{font-weight:720}.notes dd{margin:0}.notes details{padding:10px 0;border-bottom:1px solid var(--rule);font-size:.87rem}.notes summary{font-weight:690}.notes details p{margin:8px 0;color:var(--muted)}
@media(max-width:720px){main{padding-top:14px}.intro{grid-template-columns:1fr;gap:7px;padding:12px 0}.pair{grid-template-columns:1fr;gap:12px}.device,figure{width:100%;max-width:420px;margin:auto}.device{height:382px}.choice{display:grid;justify-items:center;gap:0;padding:6px 2px;font-size:.78rem}.choice svg{width:60px;height:34px}.choice span{text-align:center}.choice small{display:inline;margin-right:3px}.notes dl>div{grid-template-columns:5rem 1fr;gap:5px}}
@media(max-width:390px){.device{height:352px}.sheet-head{padding-left:16px}.sheet-body{padding-inline:16px}.face-set svg{width:min(94%,302px)}.choice small{display:none}}

@media(prefers-contrast:more){.sheet,.choice{outline:1px solid currentColor}}
.features{fill:var(--face-ink)}svg[data-mouth]{--face-ink:var(--day-ink)}
[data-theme=dark] svg[data-mouth]{--face-ink:var(--night-ink)}
.cheeks{fill:#d88688}[data-theme=dark] .cheeks{fill:#efaaa9}
.cheek-plane{fill:var(--cheek-light)}svg[data-mouth]{--cheek-tone:#d58d8c;--cheek-edge:#b47880}[data-theme=dark] svg[data-mouth]{--cheek-tone:#e9a7ad;--cheek-edge:#d69ba8}svg[data-mouth] stop{stop-color:var(--cheek-tone)}.cheek-volume{fill:var(--cheek-edge)}.lash{fill:var(--face-ink)}.spark{fill:color-mix(in srgb,#fff 78%,var(--face-ink))}
svg[data-mouth=off] .mouth{display:none}
.mouth{fill:var(--face-ink)}.mouth[data-line=on]{fill:none;stroke:var(--face-ink);stroke-width:1.8;stroke-linecap:round}
.view-tools{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0}.view-tools select{font:inherit;font-weight:650;font-size:.84rem;border:1px solid var(--rule);background:white;color:var(--ink);padding:6px 9px;border-radius:9px;min-height:40px}.view-tools label{display:flex;gap:6px;align-items:center;color:var(--muted);font-size:.84rem}
.pair[data-view=on],.pair[data-view=off]{grid-template-columns:minmax(0,1fr)}.pair figure{min-width:0}.pair figcaption{color:var(--ink)}.pair figcaption::before{display:none}
@media(max-width:720px){.pair[data-view=both]{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.pair[data-view=both] .device{height:clamp(210px,55vw,350px);border-radius:15px}.pair[data-view=both] .sheet{width:calc(100% - 6px);border-radius:17px 17px 0 0}.pair[data-view=both] .sheet-head{padding:12px 4px 2px 7px;gap:1px}.pair[data-view=both] .sheet-head h2{font-size:.69rem}.pair[data-view=both] .sheet-head::before{width:22px;height:3px;top:4px;margin-left:-11px}.pair[data-view=both] .next{padding:0;font-size:0;gap:0;width:44px;height:44px;border-color:transparent;background:transparent}.pair[data-view=both] .close{width:44px;height:44px}.pair[data-view=both] .sheet-body{padding:0 6px 5px}.pair[data-view=both] .wall small,.pair[data-view=both] .wall-nav{display:none}.pair[data-view=both] .egg-video{border-radius:8px;padding:4px 7px 7px}.pair[data-view=both] .egg-bar{margin-top:4px;padding:3px 6px;font-size:.66rem}.pair[data-view=both] .face-set svg{width:106%;max-width:none}.pair[data-view=both] .wall{padding:6px}.pair[data-view=both] .wall b{font-size:.75rem}.pair[data-view=both] .track-label{font-size:.78rem}}
.library{overflow:hidden;border-radius:15px;background:var(--surface);border:1px solid var(--line);text-align:left}.library>strong{display:block;position:relative;z-index:1;background:var(--surface);padding:9px 14px;border-bottom:1px solid var(--line);font-size:.81rem}.records{list-style:none;padding:0;margin:0}.records li{display:flex;gap:10px;align-items:center;padding:5px 12px;border-bottom:1px solid var(--line);min-height:48px}.records li>span{min-width:0}.wall .records b,.wall .records small{display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}.wall .records b{font-size:.79rem}.wall .records small{font-size:.66rem;font-weight:500}.cover{width:40px;height:36px;flex:none;border-radius:6px;background:radial-gradient(circle at 73% 26%,#ffe0af 0 10%,transparent 11%),linear-gradient(150deg,#513e68,#de9085 57%,#563e62 58%)}.cover-1{background:linear-gradient(39deg,#2c5964 35%,#b6dbbd 36% 49%,#71939c 50%)}.cover-2{background:repeating-linear-gradient(136deg,#966443 0 8px,#efc37e 9px 14px)}.cover-3{background:radial-gradient(ellipse at 15% 80%,#838cce 0 37%,transparent 38%),linear-gradient(45deg,#617591,#cfacca)}
.outside{background:var(--scrim);-webkit-backdrop-filter:blur(${m.유리.바깥흐림}px);backdrop-filter:blur(${m.유리.바깥흐림}px)}
.device{--scrim:rgb(24 28 42/.18);--glass:rgb(255 255 255/${m.유리.밝은면});--veil:255 255 255;--rim-color:255 255 255}.device.dark{--scrim:rgb(5 8 15/.29);--glass:rgb(25 29 39/${m.유리.어두운면});--veil:25 29 39;--rim-color:220 230 250}
.sheet,.sheet.is-huffing,.device[data-phase=closing] .sheet{background:linear-gradient(90deg,transparent,rgb(var(--veil)/.20) 32% 68%,transparent),var(--glass);-webkit-backdrop-filter:blur(${m.유리.안쪽흐림}px) saturate(${m.유리.채도}%);backdrop-filter:blur(${m.유리.안쪽흐림}px) saturate(${m.유리.채도}%)}
.sheet::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:2;border-radius:inherit;box-shadow:inset 0 1px 0 rgb(var(--rim-color)/.24),inset 1px 0 0 rgb(var(--rim-color)/var(--rim-left,.20)),inset -1px 0 0 rgb(var(--rim-color)/var(--rim-right,.20))}
.device[data-phase=closed] .outside{visibility:hidden}
:root:not([data-still=on]) .device:is([data-phase=shake],[data-phase=huff]) .sheet{will-change:transform}
:root[data-solid=on] .sheet,:root[data-solid=on] .outside{backdrop-filter:none;-webkit-backdrop-filter:none}:root[data-solid=on] .sheet{background:var(--surface)}:root[data-solid=on] .outside{background:color-mix(in srgb,var(--bg) 96%,var(--ink))}:root[data-solid=on] .sheet::after{display:none}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.sheet,.sheet.is-huffing,.device[data-phase=closing] .sheet{background:var(--surface)}.outside{background:color-mix(in srgb,var(--bg) 96%,var(--ink))}}
.compare{margin:12px 0;border:1px solid var(--rule);border-radius:14px;background:#fffcf7}.compare summary{padding:11px 14px;font-weight:720}.compare-body{padding:0 14px 12px}.presets{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px}.presets button[aria-pressed=true]{border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)}.presets button{border:1px solid var(--rule);border-radius:8px;min-height:40px;padding:6px 11px;background:white;font-size:.83rem}.experiment-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px 12px}.experiment-grid label{display:flex;align-items:center;gap:7px;min-height:44px;font-size:.83rem}.experiment-grid input{accent-color:var(--ink)}.experiment-grid label:has(:disabled){color:var(--muted);opacity:.65}.compare p{font-size:.77rem;color:var(--muted);margin-top:4px}@media(max-width:720px){.experiment-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style></head><body><main>
<header class="intro"><div><small>음악 퀴즈 · 이스터에그</small><h1>모른 척, <em>곁눈질.</em></h1></div><p>창 바깥을 세 번 연달아 누르세요. 손잡이를 끌어내려도 한 번으로 셉니다. 첫 두 번은 고개를 젓고, 세 번째엔 돌아선 채 버팁니다.</p></header>
<div class="choices" role="group" aria-label="재생할 표정">${data.시안.map(f=>'<button class="choice" type="button" value="'+f.번호+'">'+svg+'<span><small>'+String(f.번호).padStart(2,'0')+'</small>'+escape(f.이름)+'</span></button>').join('')}</div>
<section aria-labelledby="selected"><div class="player-head"><h2 id="selected"></h2><div class="controls"><button type="button" id="replay">같은 쪽 다시 보기</button><label class="switch"><input type="checkbox" id="loop" checked>자동 반복</label><label class="switch"><input type="checkbox" id="slow">0.25배</label><label class="switch"><input type="checkbox" id="reduce">동작 줄이기</label><label class="switch"><input type="checkbox" id="solid">투명도 줄이기</label></div></div>
<div class="view-tools"><label>비교 방식 <select id="view"><option value="both">입 있음 · 없음 나란히</option><option value="on">입 있음만</option><option value="off">입 없음만</option></select></label><label>화면 밝기 <select id="theme"><option value="light">라이트</option><option value="dark">다크</option></select></label></div><div class="pair" data-view="both">${phone(true)}${phone(false)}</div>
<p class="readout"><strong>재생 상태</strong><span id="status" role="status"></span></p></section>
<details class="compare" open><summary>표정 세부 비교</summary><div class="compare-body"><div class="presets"><button type="button" data-preset="추천">추천 조합</button><button type="button" data-preset="이전">이전판 조합</button><label class="switch"><input type="checkbox" id="inspect">비교 순간 고정</label></div><div class="experiment-grid">${data.비교.map(opt=>'<label title="'+escape(opt.설명)+'"><input type="checkbox" data-effect="'+opt.키+'" '+(opt.추천?'checked':'')+'>'+escape(opt.이름)+'</label>').join('')}</div><p id="effect-tip" role="status"></p><p>순간을 고정하면 방금 바꾼 항목의 같은 장면을 비교합니다. 살구눈에서는 공통 동작을 비교합니다.</p></div></details>
<section class="notes" aria-label="표정의 두 박자와 디자인 원칙"><dl><div><dt>첫 박자</dt><dd id="beat1"></dd></div><div><dt>둘째 박자</dt><dd id="beat2"></dd></div><div><dt>디자인 원칙</dt><dd id="principle"></dd></div><div><dt>추천 · 입 ${data.추천.입}</dt><dd><b>${escape(pick.이름)}</b> · ${escape(data.추천.이유)}</dd></div></dl>
<details><summary>창의 움직임과 발광면</summary><p>창 아래를 축으로 삼아 세로축으로만 돌립니다. 첫째와 둘째는 눈길이 먼저 움직이고 창이 작게 왼쪽과 오른쪽을 거쳐 정면에 멎습니다. 빠른 둘째 누름은 첫 동작이 끝나면 이어지며 얼굴은 두 누름 사이에도 켜집니다. 셋째에는 누른 쪽을 외면하고 버틴 뒤 곡 화면으로 돌아옵니다.</p><p>${escape(data.이식.재질)}</p></details></section></main>
<script type="application/json" id="proposals-data">${JSON.stringify(data).replaceAll('<','\\u003c')}</script>
<script>const clamp=${clamp};\nconst ease=${ease};\n${[spring,makeTrack,mountEyes,paintEyes,poseAt,heldPose,makeHuffMotion,paintHuffSurface].join('\n')}\n(${runDemo.toString()})();</script></body></html>`;
writeFileSync(new URL('./proposals.html',import.meta.url),html+'\n','utf8');
console.log('눈 시연 파일을 만들었습니다.');


// 장면표는 재생기의 입력을 실제로 누른 뒤 화면에 그려진 창을 촬영한다.
async function captureSheet() {
  const fs=await import('node:fs/promises');
  const path=await import('node:path');
  const {fileURLToPath,pathToFileURL}=await import('node:url');
  const folder=await fs.realpath(fileURLToPath(new URL('.',import.meta.url)));
  const temp=await fs.mkdtemp(path.join(folder,'검증-'));
  const originalTemp=process.env.TEMP,originalTmp=process.env.TMP,originalTmpdir=process.env.TMPDIR;
  process.env.TEMP=process.env.TMP=process.env.TMPDIR=temp;
  let browser;
  try {
    let pw;
    try { pw=await import('playwright-core'); }
    catch {
      // 설치된 브라우저가 기록해 둔 도구 위치도 사용할 수 있다.
      const cache=process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
      const links=path.join(cache,'.links');
      const choices=process.env.PLAYWRIGHT_CORE ? [process.env.PLAYWRIGHT_CORE] :
        await Promise.all((await fs.readdir(links)).map(name=>fs.readFile(path.join(links,name),'utf8')));
      for(const where of choices){
        try { pw=await import(pathToFileURL(path.join(where.trim(),'index.mjs')).href);break; }
        catch { /* 다른 등록 위치를 확인한다. */ }
      }
      assert(pw?.chromium,'장면표에는 설치된 플레이라이트 도구가 필요합니다. PLAYWRIGHT_CORE에 도구 폴더를 지정해 주세요.');
    }
    browser=await pw.chromium.launchPersistentContext(path.join(temp,'프로필'),{
      headless:true, viewport:{width:1120,height:960},deviceScaleFactor:1,
      locale:'ko-KR', reducedMotion:'no-preference',acceptDownloads:false,
      args:['--disable-crash-reporter','--disable-breakpad','--log-file='+path.join(temp,'브라우저.log'),'--disk-cache-dir='+path.join(temp,'캐시')],
      artifactsDir:temp,downloadsPath:temp
    });
    await browser.setOffline(true);
    const page=browser.pages()[0];
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.clock.install({time:new Date(2026,0,1)});
    await page.clock.pauseAt(new Date(2026,0,1,0,1));
    await page.goto(new URL('./proposals.html',import.meta.url).href);
    // 장면표의 사각 사진에는 기기 바깥 테두리를 넣지 않는다. 창의 모서리와 하단 접점은 그대로 촬영한다.
    await page.addStyleTag({content:'.device{border-radius:0}'});
    await page.clock.runFor(32);
    const cards=[];
    for(const f of data.시안){
      await page.locator('.choice[value="'+f.번호+'"]').dispatchEvent('click');
      const dark=f.번호===2;
      await page.selectOption('#theme',dark?'dark':'light');
      const devices=page.locator('.device'), device=devices.first();
      const box=await device.boundingBox();
      const press=async(right=false)=>{await page.mouse.click(box.x+(right?box.width-35:35),box.y+16);};
      const versions=await Promise.all([0,1].map(async index=>({box:await devices.nth(index).boundingBox(),shake:[],second:[],frames:[]})));
      async function shoot(t,caption,key){
        for(const v of versions){
          const box=v.box, clip={x:Math.round(box.x+2),y:Math.round(box.y+2),width:Math.floor(box.width-4),height:Math.floor(box.height-4)};
          const image=(await page.screenshot({clip,animations:'allow'})).toString('base64');
          v[key].push({image,caption,time:t});
        }
      }
      for(const [index,state] of ['첫 번째','두 번째','세 번째'].entries()){
        await press(index===1);
        assert((await page.locator('#status').innerText()).includes(state),'실제 누름 순서가 어긋났습니다.');
        if(index===2)break;
        let last=0;
        for(const [i,t] of m.도리대표.entries()){
          await page.clock.runFor(t-last);last=t;
          const angle=await device.locator('.sheet').evaluate(s=>Number(s.style.transform.match(/rotateY\(([-.\d]+)/)?.[1]??0));
          const expected=[-1,-1,1,1,0][i];
          assert(expected?angle*expected>1:Math.abs(angle)<.45,'좌·우·중앙의 도리도리 시각을 확인해 주세요.');
          await shoot(t,['눈길 먼저','왼쪽에서 감속','오른쪽으로','오른쪽에서 감속','정면으로'][i],index?'second':'shake');
        }
        await page.clock.runFor(m.도리시간-last+48);
      }
      // 실제 화면 갱신마다 눈의 동일성, 바닥 접점, 영상과 눈의 동시 점등을 본다.
      const audit=page.evaluate(()=>new Promise(resolve=>{
        const devices=[...document.querySelectorAll('.device')];
        const refs=devices.map(d=>[...d.querySelectorAll('.sheet .aperture,.sheet .mouth')]);
        const mouths=new Set();
        let frames=0, bottom=0, overlap=0, same=refs.every(pair=>pair.length===3);
        function sample(){
          if(devices[0].dataset.phase!=='huff'){resolve({frames,bottom,overlap,same,shapes:mouths.size});return;}
          frames++;
          const [left,right]=devices.map(d=>d.querySelector('.features').innerHTML);
          same=same&&left===right;
          for(const [i,d] of devices.entries()){
            const sheet=d.querySelector('.sheet'), live=sheet.querySelectorAll('.aperture,.mouth');
            same=same&&live.length===3&&refs[i].every((eye,j)=>eye===live[j]);
            const mouth=sheet.querySelector('.mouth'); mouths.add(mouth.getAttribute('d'));
            same=same&&(getComputedStyle(mouth).display!=='none')===(d.dataset.mouth==='on');
            const eyeAlpha=Number(getComputedStyle(d.querySelector('.face-set')).opacity);
            const videoAlpha=Number(getComputedStyle(d.querySelector('.egg-video')).opacity);
            overlap=Math.max(overlap,Math.min(eyeAlpha,videoAlpha));
            bottom=Math.max(bottom,Math.abs(d.querySelector('.mount').getBoundingClientRect().bottom-sheet.getBoundingClientRect().bottom));
          }
          requestAnimationFrame(sample);
        }
        sample();
      }));
      let last=0;
      for(const [i,t] of f.대표시각.entries()){
        await page.clock.runFor(t-last);last=t;
        assert.equal(await device.getAttribute('data-phase'),'huff','촬영 중 돌아서기가 끝났습니다.');
        await shoot(t,f.장면이름[i],'frames');
      }
      for(const [i,v] of versions.entries())for(const [action,frames] of [['첫 누름 · 왼쪽 입력',v.shake],['둘째 누름 · 오른쪽 입력',v.second],['셋째 · 돌아서기',v.frames]]){
        cards.push({id:f.번호,name:f.이름,mouth:i===0?'입 있음':'입 없음',action,dark,frames});
      }
      await page.clock.runFor(m.HUFF_MS-last+48);
      assert.equal(await device.getAttribute('data-phase'),'idle','흥이 끝난 뒤 창이 돌아와야 합니다.');
      const check=await audit;
      assert(check.frames>70&&check.same&&check.shapes>8&&check.bottom<.5&&check.overlap===0,'눈 교체, 바닥 들림 또는 영상과 눈의 겹침을 확인해 주세요.');
      console.log(f.이름+' · '+check.frames+'장 검사 · 하단 오차 '+check.bottom.toFixed(2)+'화소 · 영상과 눈 겹침 '+check.overlap);
    }
    // 느린 속도에서도 앞의 왕복을 다 본 뒤 다음 입력을 누를 수 있어야 한다.
    await page.locator('#slow').setChecked(true);
    for(const [i,label] of ['첫 번째','두 번째','세 번째'].entries()){
      await page.locator('.outside').first().dispatchEvent('click',{detail:0});
      assert((await page.locator('#status').innerText()).includes(label),'느린 직접 입력 간격이 재생 속도와 다릅니다.');
      if(i<2)await page.clock.runFor((m.도리시간+32)*4);
    }
    await page.locator('#slow').setChecked(false);
    // 이전 묶음의 마지막 젓기가 남았어도 새 묶음의 두 입력을 순서대로 보존한다.
    const keyPress=()=>page.locator('.outside').first().dispatchEvent('click',{detail:0});
    for(const interrupt of [false,true]){
      await page.locator('.choice[value="1"]').dispatchEvent('click');
      await keyPress();await page.clock.runFor(64);await keyPress();
      await page.clock.runFor(1536);await keyPress();
      assert.match(await page.locator('#status').innerText(),/첫 번째.*대기/);
      await page.clock.runFor(64);await keyPress();
      assert.match(await page.locator('#status').innerText(),/두 번째.*대기/);
      if(interrupt){
        await keyPress();assert.equal(await page.locator('.device').first().getAttribute('data-phase'),'huff');
        await page.clock.runFor(m.HUFF_MS+32);assert.equal(await page.locator('.device').first().getAttribute('data-phase'),'idle');
      }else{
        await page.clock.runFor(160);assert.match(await page.locator('#status').innerText(),/첫 번째 · 도리도리/);
        await page.clock.runFor(m.도리시간);assert.match(await page.locator('#status').innerText(),/두 번째 · 도리도리/);
      }
    }
    await page.locator('.choice[value="1"]').dispatchEvent('click');
    await page.selectOption('#theme','light');await page.selectOption('#view','on');
    await page.locator('#inspect').setChecked(true);
    const examples=[];
    for(const opt of data.비교){
      await page.locator('[data-preset="추천"]').dispatchEvent('click');
      const shots=[],input=page.locator('[data-effect="'+opt.키+'"]'),device=page.locator('.device').first();
      for(let i=0;i<2;i++){
        await input.evaluate(e=>e.click());
        const enabled=await input.isChecked();
        assert.equal(await device.getAttribute('data-phase'),opt.동작,'고정한 동작이 다릅니다.');
        await device.scrollIntoViewIfNeeded();
        const box=await device.boundingBox(),face=await device.locator('.face-set').boundingBox();
        const clip=['등장','고정','차분'].includes(opt.키)
          ? {x:Math.ceil(box.x+2),y:Math.ceil(box.y+2),width:Math.floor(box.width-4),height:Math.floor(box.height-4)}
          : {x:Math.round(box.x+box.width/2-135),y:Math.round(face.y+face.height*.61-93),width:270,height:186};
        if(!['등장','고정','차분'].includes(opt.키)){
          const visible=await device.locator('.features').boundingBox();
          assert(visible.x>=clip.x+3&&visible.y>=clip.y+3&&visible.x+visible.width<=clip.x+clip.width-3&&visible.y+visible.height<=clip.y+clip.height-3,'비교 사진에서 얼굴이 잘렸습니다. '+opt.이름);
        }
        shots[Number(enabled)]=(await page.screenshot({clip})).toString('base64');
      }
      assert(shots[0]&&shots[1]&&shots[0]!==shots[1],'대표 순간의 켬·끔 화면이 같습니다. '+opt.이름);
      examples.push('<article><h3>'+escape(opt.이름)+' <small>'+(opt.시각/1000).toFixed(2)+'초</small></h3><div>'+shots.map((pic,i)=>'<figure><img src="data:image/png;base64,'+pic+'"><figcaption>'+(i?'켬':'끔')+(Boolean(i)===opt.추천?' · 추천':'')+'</figcaption></figure>').join('')+'</div></article>');
    }
    assert.deepEqual(errors,[],'재생 중 오류가 발생했습니다.');
    const board=await browser.newPage();
    await board.setViewportSize({width:1536,height:1200});
    const rows=cards.map((c,i)=>'<section><header><h2>'+String(c.id).padStart(2,'0')+'　'+escape(c.name)+' · '+c.mouth+'　'+c.action+'</h2><span>'+(c.dark?'어두운 화면':'밝은 화면')+'</span></header><div>'+c.frames.map(frame=>'<figure><img src="data:image/png;base64,'+frame.image+'"><figcaption><b>'+escape(frame.caption)+'</b><small>'+(frame.time/1000).toFixed(3)+'초</small></figcaption></figure>').join('')+'</div></section>').join('');
    await board.setContent('<html lang="ko"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#f7f6f2;color:#242635;font:16px/1.45 system-ui,"맑은 고딕",sans-serif}main{padding:28px 32px 24px}h1,h2,p,figure{margin:0}h1{font-size:36px;letter-spacing:-1.8px}p,small,span{color:#5d6070}p{margin:2px 0 22px}section+section{margin-top:17px}header,figcaption{display:flex;align-items:baseline;justify-content:space-between;gap:4px}header{padding:0 0 7px;border-bottom:1px solid #c4c4cb;margin-bottom:7px}h2{font-size:21px;letter-spacing:-.9px}section>div{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:9px}img{width:100%;display:block;border-radius:5px}figcaption{margin-top:5px}small{font-variant-numeric:tabular-nums}b{font-size:15px}.examples{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 24px;margin-bottom:28px}article{border-top:1px solid #c4c4cb;padding-top:6px}h3{margin:0 0 4px;font-size:18px}h3 small{font-size:14px;font-weight:400}article>div{display:flex;gap:8px}article figure{width:50%}article img{height:150px;object-fit:contain;background:#eeece8}article figcaption{display:block;text-align:center;font-size:14px}</style><main><h1>살금 앵두눈 · 같은 순간 비교</h1><p>입 있음 · 각 쌍에서 표시한 항목 하나만 바꿈</p><div class="examples">'+examples.join('')+'</div><h2>두 시안의 움직임</h2><p>왼쪽 → 오른쪽 → 왼쪽 바깥 누름 · 각 누름부터의 시간</p>'+rows+'</main></html>');
    await board.locator('img').evaluateAll(images=>Promise.all(images.map(i=>i.decode())));
    await board.locator('main').screenshot({path:path.join(folder,'장면표.png')});
    console.log('두 안의 누름별 예순 장면과 앵두눈의 항목별 비교를 촬영했습니다.');
  } finally {
    try { await browser?.close(); }
    finally {
      for(const [name,value] of Object.entries({TEMP:originalTemp,TMP:originalTmp,TMPDIR:originalTmpdir})){
        if(value===undefined)delete process.env[name];else process.env[name]=value;
      }
      const resolved=await fs.realpath(temp);
      assert(path.dirname(resolved)===folder && /^검증-[\w-]+$/.test(path.basename(resolved)),'검증 폴더의 실제 경로를 확인해 주세요.');
      await fs.rm(resolved,{recursive:true,force:true,maxRetries:5,retryDelay:180});
      console.log('촬영 임시 폴더를 지웠습니다. '+path.basename(resolved));
    }
  }
}
if(process.argv.includes('--장면표'))await captureSheet();

