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
        <svg class="glass-rim" aria-hidden="true"><defs><linearGradient id="rim-${id}"><stop stop-color="currentColor" stop-opacity="var(--rim-left,.34)"/><stop offset=".5" stop-color="currentColor" stop-opacity=".46"/><stop offset="1" stop-color="currentColor" stop-opacity="var(--rim-right,.34)"/></linearGradient></defs><path stroke="url(#rim-${id})"/></svg><div class="turning-panel"><div class="sheet-head"><h2 id="title-${id}"></h2><button class="next" type="button" aria-label="다음 곡">다음 곡${icon()}</button><button class="close" type="button" data-close aria-label="닫기">${icon(true)}</button></div>
        <div class="sheet-body"><div class="egg-video" aria-label="영상 자리"><div class="vinyl" aria-hidden="true"></div><span class="track-artist"></span><span class="track-label"></span></div>
          <button class="egg-bar" aria-expanded="false" aria-controls="list-${id}"><span>목록</span><span class="song-count"></span>${icon()}</button><div id="list-${id}" class="egg-list" hidden></div>
        </div>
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
  svg.innerHTML='<defs><radialGradient id="'+light+'" cx=".44" cy=".34" r=".68"><stop offset="0" class="cheek-lit" stop-opacity=".66"/><stop offset=".46" stop-opacity=".74"/><stop offset=".72" stop-opacity=".60"/><stop offset="1" stop-opacity="0"/></radialGradient></defs><g class="features"><g class="cheek-plane"><circle/><circle/></g><g class="cheeks"><ellipse/><ellipse/></g><g class="gaze">'+eye+eye+'</g><path class="mouth" data-line="on"/></g>';
  return {svg, planes:[...svg.querySelectorAll('.cheek-plane circle')], features:svg.querySelector('.features'),gaze:svg.querySelector('.gaze'), cheeks:svg.querySelector('.cheeks'), mouth:svg.querySelector('.mouth'),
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
  const radians=tilt*Math.PI/180, sx=Math.cos(radians), shear=Math.sin(radians)*(parts.perspectiveSlope||0);
  parts.features.setAttribute('transform','matrix('+[sx,shear,0,1,80*(1-sx)+turn*2.6,-80*shear].join(' ')+')');
  parts.cheeks.setAttribute('opacity',(g.볼빛+.045*puff)*(1-ease(volume*2.4)));
  const radius=3.5+spec.눈.볼팽창*volume;

  for(const [i,cheek] of [...parts.cheeks.children].entries()){
    const outer=i*2-1, cx=80+outer*(g.간격*.5+g.너비*.48+1.1*volume), cy=g.중심높이+g.높이*.37;
    const ball=parts.planes[i];
    ball.setAttribute('cx',cx);ball.setAttribute('cy',cy);ball.setAttribute('r',radius);ball.setAttribute('opacity',.56*volume);
    cheek.setAttribute('cx',cx);cheek.setAttribute('cy',cy);cheek.setAttribute('rx',g.볼너비*.5);cheek.setAttribute('ry',g.볼높이*.5);
  }
  parts.gaze.setAttribute('transform','translate('+gaze*g.이동폭+' '+(-3.5*chin)+')');
  parts.pair.forEach(({el,lash,aperture,spark},i)=>{
    const outer=i*2-1, near=outer*side;
    const open=clamp(pose.열림+near*pose.눈차-.044*settle);
    const halfW=g.너비*.5*(1-.17*blink-near*pose.시선*.023)*stretch;
    const lift=(1.25*puff+2.4*volume)*(1-blink);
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
    spark.setAttribute('cx',-.24+.04*gaze-(fx.반사||0)*(.082*tilt/29+.040*gaze));

    spark.setAttribute('opacity',(1-blink)**2);
    const tip=g.속눈썹/halfW;
    lash.setAttribute('d',['M',outer*.76,-.63,'Q',outer*(.96+tip*.22),-.58,outer*(.96+tip),-.79,
      'Q',outer*(1.02+tip*.70),-.55,outer*.95,-.43,'Q',outer*.85,-.44,outer*.76,-.63,'Z'].join(' '));
    lash.setAttribute('opacity',g.속눈썹?1-blink:0);
  });
  const p=clamp(pose.입모음*(1-.55*release)), closedLine=mouth.모양==='다문 선';
  const press=clamp(pose.다물기||0)*p*(fx.거절입||0);
  const w=mouth.너비*(1-(closedLine ? .52 : .29)*p-.13*press-.27*volume), h=mouth.두께*(1-.55*press)*(1-.16*volume);
  const mx=80+mouth.쏠림*side*pose.입위치*(1-.52*release)*(1-.95*volume), my=mouth.높이-1.8*chin+1.6*p;
  parts.mouth.setAttribute('transform','translate('+mx+' '+my+')');
  const wave=.69*p*(fx.입선||0);
  let points=closedLine
    ? [[-w*.5,h*(.08+.15*p)],[-w*.20,-h*(.13+.65*p)],[w*.5,h*(.09-.15*p)]]
    : [[-w*.50,-h*(.23*p+.08*wave)],[-w*(.06+.13*wave),-h*(.36*p+.29*wave)],[w*.26-w*.22*wave,-h*.18*p+h*.38*wave],
       [w*.53,h*.04*p+h*.30*wave],[w*.43,h*.27*p-h*.14*wave],[w*.40,h*.37*p-h*.32*wave],[w*(.43-.28*p+.24*wave),h*(.52*p-.50*wave)]];
  if(!closedLine&&volume){
    const fold=[[-.34,0],[-.20,-.29],[0,-.16],[.20,-.29],[.34,0],[.07,.20],[-.22,.12]];
    points=points.map(([x,y],i)=>[x+(fold[i][0]*w-x)*volume,y+(fold[i][1]*h-y)*volume]);
  }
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


  const tilt=Math.max(-1,Math.min(1,angle/m.흥목표[1].각도));
  sheet.style.setProperty('--rim-left',(.20+.16*tilt).toFixed(2));
  sheet.style.setProperty('--rim-right',(.20-.16*tilt).toFixed(2));
  paintEyes(parts,spec,pose,dir,fx,angle);
}

function setOutline(stage,pressure,angle=stage.angle||0) {
  const w=stage.width,h=stage.height;
  if(!w||!h)return;
  stage.angle=angle;
  const pad=Math.min(stage.edgeRoom,w*.035),left=pad,right=w-pad,r=Math.min(26,w*.09);
  const eye=stage.parts?.spec?.눈,scale=(stage.faceWidth||w*.9)/160;
  const middle=h/2+(eye?eye.중심높이+eye.높이*.37-50:12.8)*scale;
  const span=Math.min(h*.30,Math.max(h*.20,scale*40.5)),bulge=pad*pressure;
  if(stage.lastAngle===angle&&stage.lastBulge===bulge&&stage.lastMid===middle&&stage.lastWidth===w&&stage.lastHeight===h&&stage.lastSpan===span)return;
  Object.assign(stage,{lastAngle:angle,lastBulge:bulge,lastMid:middle,lastWidth:w,lastHeight:h,lastSpan:span});
  const p=Math.round(w*stage.depth),radians=angle*Math.PI/180,cos=Math.cos(radians),sin=Math.sin(radians);
  // 볼 높이에서 최대가 되고 직선과 만나는 양끝에서 기울기와 굽음이 함께 0이 된다.
  function trace(projected){
    const parts=[];
    function point(x,y,dx=0,dy=0){
      if(!projected)return [x,y,dx,dy];
      const offset=x-w/2,q=1+offset*sin/p;
      return [w/2+offset*cos/q,h+(y-h)/q,dx*cos/(q*q),dy/q-(y-h)*dx*sin/(p*q*q)];
    }
    const xy=(x,y)=>point(x,y).slice(0,2);
    function flank(x,direction,start,step){
      function sample(u){
        const t=Math.abs(u),tail=1-t;
        const amount=t<=.5?1-6*t*t+6*t*t*t:2*tail*tail*tail;
        const slope=Math.sign(u)*(t<=.5?-12*t+18*t*t:-6*tail*tail);
        return point(x+direction*bulge*amount,middle+span*u,direction*bulge*slope,span);
      }
      let a=sample(start);
      parts.push('L',a[0],a[1]);
      for(let i=1;i<=4;i++){
        const b=sample(start+i*step);
        parts.push('C',a[0]+a[2]*step/3,a[1]+a[3]*step/3,b[0]-b[2]*step/3,b[1]-b[3]*step/3,b[0],b[1]);a=b;
      }
    }
    const k=.55228475;
    parts.push('M',...xy(left,h));flank(left,-1,1,-.5);parts.push('L',...xy(left,r),'C',...xy(left,r*(1-k)),...xy(left+r*(1-k),0),...xy(left+r,0),'L',...xy(right-r,0),
      'C',...xy(right-r*(1-k),0),...xy(right,r*(1-k)),...xy(right,r));
    flank(right,1,-1,.5);parts.push('L',...xy(right,h),'Z');
    return parts.join(' ');
  }
  const local=trace(false);
  if(stage.outline!==local){stage.panel.style.clipPath='path("'+local+'")';stage.outline=local;}
  stage.rim.setAttribute('d',angle?trace(true):local);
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
    el, sheet:el.querySelector('.sheet'), panel:el.querySelector('.turning-panel'), depth:m.원근너비배수,edgeRoom:m.시각재질.옆선폭, rim:el.querySelector('.glass-rim path'), mount:el.querySelector('.mount'), head:el.querySelector('.sheet-head'),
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
      s.pressure=0;s.sheet.style.removeProperty('--rim-left');s.sheet.style.removeProperty('--rim-right');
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
    for(const btn of document.querySelectorAll('[data-preset]'))btn.setAttribute('aria-pressed',switches.every(el=>el.checked===data.비교.find(o=>o.키===el.dataset.effect)[btn.dataset.preset]));
    for(const input of switches){
      const opt=data.비교.find(o=>o.키===input.dataset.effect);
      input.disabled=(!opt.공통&&selected.번호!==1)||
        (opt.키==='거절입'&&!option('등장'))||(opt.키==='빵빵'&&!option('볼'))||(opt.키==='옆선'&&(!option('볼')||!option('빵빵')))||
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
    for(const s of stages)if(!s.el.parentElement.hidden)s.panel.style.transform=reduce.checked?'none':'perspective(var(--huff-p)) rotateY('+a+'deg)';
    const fx=effects(), energy=clamp(power(t)[0])*(shaking?fx.등장:1);
    const pose=reduce.checked
      ? (shaking?{...selected.시작,...(mode.차분?m:m.이전거절).도리표정[1],다물기:1}:heldPose(selected,m))
      : eyes?poseAt(eyes,t):{...selected.시작};
    if(shaking){pose.입모음*=fx.거절입;pose.입위치*=fx.거절입;}
    for(const s of stages){
      if(s.el.parentElement.hidden)continue;
      s.pressure=reduce.checked?0:clamp((pose.볼압력||0)*fx.볼*fx.빵빵*fx.옆선*energy);
      setOutline(s,s.pressure,reduce.checked?0:a);
      paintHuffSurface(s.sheet,s.parts,selected,pose,dir,energy,reduce.checked?0:a,m,fx);
    }
  }
  function springFor(name){return m.스프링[name];}
  function resetMotion() {
    yaw=()=>[0,0];power=()=>[0,0];eyes=null;
    pending.length=0;shaking=false;phaseTo('idle');resetFace();
    for(const s of stages){s.panel.style.transform='';s.sheet.style.opacity='';setOutline(s,0,0);}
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
    s.panel.style.transformOrigin=m.회전축;
    const resize=()=>{s.sheet.style.setProperty('--panel-height',Math.min(354,Math.round(s.el.clientHeight*.82))+'px');s.height=s.sheet.offsetHeight || s.height || 260;s.width=s.sheet.offsetWidth || s.width;s.faceWidth=s.face.querySelector('svg').clientWidth||s.faceWidth;if(s.parts&&s.width)s.parts.perspectiveSlope=s.height/(2*s.width*m.원근너비배수);setOutline(s,s.pressure||0);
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
.sheet-head{position:relative;display:flex;align-items:center;gap:6px;flex:none;padding:22px 12px 8px 22px;touch-action:none;cursor:grab}.sheet-head::before{content:"";position:absolute;left:50%;top:8px;margin-left:-18px;width:36px;height:5px;background:var(--muted);opacity:.44;border-radius:4px}.sheet-head h2{font-size:1.12rem;line-height:1.2;font-weight:800;letter-spacing:-.025em;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.next,.close{display:inline-flex;align-items:center;justify-content:center;color:var(--ink);flex:none}.next{border:1px solid var(--line);background:var(--surface2);padding:4px 8px;border-radius:20px;font-size:.74rem;gap:3px}.close{width:44px;height:44px;border-radius:50%}.icon{width:16px;height:16px}.close .icon{width:21px;height:21px}.sheet-body[inert]{overflow:hidden;scrollbar-gutter:stable}.sheet-body{overflow:auto;overscroll-behavior:contain;padding:0 22px 18px}
.egg-video{aspect-ratio:16/9;position:relative;isolation:isolate;display:flex;flex-direction:column;justify-content:flex-end;overflow:hidden;padding:0 16px 18px;color:#fff;border-radius:18px;background:linear-gradient(120deg,#191a20,#30323a 76%,#262830)}.vinyl{width:65%;aspect-ratio:1;position:absolute;z-index:-1;right:-7%;top:-18%;border-radius:50%;background:repeating-radial-gradient(circle,#303139 0 2px,#41424a 3px,#26272e 4px 6px);border:1px solid #55555d;box-shadow:-6px 10px 18px #1114}.vinyl::after{content:"";position:absolute;inset:32%;border-radius:50%;background:radial-gradient(circle,#202128 0 5%,#e6e2db 6% 100%)}.track-artist{font-size:.66rem;color:#dfdfe3}.track-label{font-weight:800;font-size:1.2rem;letter-spacing:-.035em;max-width:80%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.egg-video::after{content:"";position:absolute;left:16px;right:16px;bottom:10px;height:2px;background:linear-gradient(to right,#eee 0 19%,#ffffff45 19% 100%)}
.egg-bar{display:flex;align-items:center;gap:8px;width:100%;margin-top:10px;padding:9px 12px;border:0;border-radius:18px;background:var(--surface2);color:var(--ink);font-size:.84rem;font-weight:600}.egg-bar span:first-child{flex:1;text-align:left}.song-count,.egg-bar .icon{color:var(--muted)}.egg-bar .icon{transform:rotate(90deg)}.egg-bar[aria-expanded=true] .icon{transform:rotate(-90deg)}.egg-list{padding-block:5px}.egg-list button{display:block;padding:5px;font-size:.8rem;text-align:left}
.reopen{position:absolute;inset:50% auto auto 50%;transform:translate(-50%,-50%)}

.mount{transform-origin:50% 100%}.sheet{--ui:1;--eyes:0;--huff-dir:1;--huff-p:780px;isolation:isolate;transform-origin:50% 100%;overflow:hidden}
.egg-video{opacity:var(--video,1)}.sheet-head h2,.sheet-head .next,.egg-bar,.egg-list{opacity:var(--ui)}.sheet-head [data-close]{opacity:calc(.44 + .56 * var(--ui))}.sheet-head::before{z-index:1}.huff{z-index:1;position:absolute;inset:0;display:grid;align-content:center;justify-items:center;pointer-events:none;border-radius:inherit}.face-set{position:relative;display:grid;justify-items:center;align-content:center;width:100%;opacity:var(--eyes)}.face-set svg{display:block;width:min(90%,322px);height:auto;overflow:visible}.is-huffing .sheet-body{pointer-events:none}.readout{margin:10px 0 0;font-size:.84rem;color:var(--muted)}.readout strong{color:var(--ink);margin-right:8px}
.notes{margin-top:16px;border-top:1px solid var(--ink)}.notes dl{margin:0}.notes dl>div{display:grid;grid-template-columns:6.4rem 1fr;gap:12px;border-bottom:1px solid var(--rule);padding:8px 0;font-size:.89rem}.notes dt{font-weight:720}.notes dd{margin:0}.notes details{padding:10px 0;border-bottom:1px solid var(--rule);font-size:.87rem}.notes summary{font-weight:690}.notes details p{margin:8px 0;color:var(--muted)}
@media(max-width:720px){main{padding-top:14px}.intro{grid-template-columns:1fr;gap:7px;padding:12px 0}.pair{grid-template-columns:1fr;gap:12px}.device,figure{width:100%;max-width:420px;margin:auto}.device{height:382px}.choice{display:grid;justify-items:center;gap:0;padding:6px 2px;font-size:.78rem}.choice svg{width:60px;height:34px}.choice span{text-align:center}.choice small{display:inline;margin-right:3px}.notes dl>div{grid-template-columns:5rem 1fr;gap:5px}}
@media(max-width:390px){.device{height:352px}.sheet-head{padding-left:16px}.sheet-body{padding-inline:16px}.face-set svg{width:min(94%,302px)}.choice small{display:none}}

@media(prefers-contrast:more){.sheet,.choice{outline:1px solid currentColor}}
.features{fill:var(--face-ink)}svg[data-mouth]{--face-ink:var(--day-ink)}
[data-theme=dark] svg[data-mouth]{--face-ink:var(--night-ink)}
.cheeks{fill:#d88688}[data-theme=dark] .cheeks{fill:#efaaa9}
.cheek-plane{fill:var(--cheek-light)}svg[data-mouth]{--cheek-tone:#d58d8c;--cheek-edge:#b47880}[data-theme=dark] svg[data-mouth]{--cheek-tone:#e9a7ad;--cheek-edge:#d69ba8}svg[data-mouth] stop{stop-color:var(--cheek-tone)}.cheek-lit{stop-color:color-mix(in srgb,var(--cheek-tone) 65%,white)!important}.lash{fill:var(--face-ink)}.spark{fill:color-mix(in srgb,#fff 78%,var(--face-ink))}
svg[data-mouth=off] .mouth{display:none}
.mouth{fill:var(--face-ink)}.mouth[data-line=on]{fill:none;stroke:var(--face-ink);stroke-width:1.8;stroke-linecap:round}
.view-tools{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin:8px 0}.view-tools select{font:inherit;font-weight:650;font-size:.84rem;border:1px solid var(--rule);background:white;color:var(--ink);padding:6px 9px;border-radius:9px;min-height:40px}.contour .only-cheeks,.contour input:not(:checked)~.with-edge{display:none}.contour input:not(:checked)~.only-cheeks{display:inline}.contour:has(input:disabled) span{display:none}.contour:has(input:disabled)::after{content:"볼 비교 · 앵두눈에서 사용"}.view-tools label{display:flex;gap:6px;align-items:center;color:var(--muted);font-size:.84rem}
.pair[data-view=on],.pair[data-view=off]{grid-template-columns:minmax(0,1fr)}.pair figure{min-width:0}.pair figcaption{color:var(--ink)}.pair figcaption::before{display:none}
@media(max-width:720px){.pair[data-view=both]{grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}.pair[data-view=both] .device{height:clamp(210px,55vw,350px);border-radius:15px}.pair[data-view=both] .sheet{width:calc(100% - 6px);border-radius:17px 17px 0 0}.pair[data-view=both] .sheet-head{padding:12px 4px 2px 7px;gap:1px}.pair[data-view=both] .sheet-head h2{font-size:.69rem}.pair[data-view=both] .sheet-head::before{width:22px;height:3px;top:4px;margin-left:-11px}.pair[data-view=both] .next{padding:0;font-size:0;gap:0;width:44px;height:44px;border-color:transparent;background:transparent}.pair[data-view=both] .close{width:44px;height:44px}.pair[data-view=both] .sheet-body{padding:0 6px 5px}.pair[data-view=both] .wall small,.pair[data-view=both] .wall-nav{display:none}.pair[data-view=both] .egg-video{border-radius:8px;padding:4px 7px 7px}.pair[data-view=both] .egg-bar{margin-top:4px;padding:3px 6px;font-size:.66rem}.pair[data-view=both] .face-set svg{width:106%;max-width:none}.pair[data-view=both] .wall{padding:6px}.pair[data-view=both] .wall b{font-size:.75rem}.pair[data-view=both] .track-label{font-size:.78rem}}
.library{overflow:hidden;border-radius:15px;background:var(--surface);border:1px solid var(--line);text-align:left}.library>strong{display:block;position:relative;z-index:1;background:var(--surface);padding:9px 14px;border-bottom:1px solid var(--line);font-size:.81rem}.records{list-style:none;padding:0;margin:0}.records li{display:flex;gap:10px;align-items:center;padding:5px 12px;border-bottom:1px solid var(--line);min-height:48px}.records li>span{min-width:0}.wall .records b,.wall .records small{display:block;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}.wall .records b{font-size:.79rem}.wall .records small{font-size:.66rem;font-weight:500}.cover{width:40px;height:36px;flex:none;border-radius:6px;background:radial-gradient(circle at 73% 26%,#ffe0af 0 10%,transparent 11%),linear-gradient(150deg,#513e68,#de9085 57%,#563e62 58%)}.cover-1{background:linear-gradient(39deg,#2c5964 35%,#b6dbbd 36% 49%,#71939c 50%)}.cover-2{background:repeating-linear-gradient(136deg,#966443 0 8px,#efc37e 9px 14px)}.cover-3{background:radial-gradient(ellipse at 15% 80%,#838cce 0 37%,transparent 38%),linear-gradient(45deg,#617591,#cfacca)}
.outside{background:var(--scrim);-webkit-backdrop-filter:blur(${m.유리.공유흐림}px) saturate(${m.유리.채도}%);backdrop-filter:blur(${m.유리.공유흐림}px) saturate(${m.유리.채도}%)}
.device{--scrim:rgb(24 28 42/.18);--glass:rgb(255 255 255/${m.유리.밝은면});--veil:255 255 255;--rim-color:255 255 255}.device.dark{--scrim:rgb(5 8 15/.29);--glass:rgb(25 29 39/${m.유리.어두운면});--veil:25 29 39;--rim-color:220 230 250}
.glass-rim path{fill:var(--glass);stroke-linejoin:round}
.device[data-phase=closed] .outside{visibility:hidden}
:root:not([data-still=on]) .device:is([data-phase=shake],[data-phase=huff]) .turning-panel{will-change:transform}
:root[data-solid=on] .turning-panel,:root[data-solid=on] .outside{backdrop-filter:none;-webkit-backdrop-filter:none}:root[data-solid=on] .glass-rim path{fill:var(--surface);stroke:none}:root[data-solid=on] .outside{background:color-mix(in srgb,var(--bg) 96%,var(--ink))}
@supports not ((backdrop-filter:blur(1px)) or (-webkit-backdrop-filter:blur(1px))){.glass-rim path{fill:var(--surface)}.outside{background:color-mix(in srgb,var(--bg) 96%,var(--ink))}}
.sheet{background:transparent;box-shadow:none;overflow:visible;pointer-events:none}.turning-panel{position:relative;display:flex;flex-direction:column;max-height:var(--panel-height,354px);pointer-events:auto;transform-origin:50% 100%}.glass-rim{overflow:visible;position:absolute;inset:0;width:100%;height:100%;fill:none;color:rgb(var(--rim-color));stroke-width:1.6;pointer-events:none}.compare{margin:12px 0;border:1px solid var(--rule);border-radius:14px;background:#fffcf7}.compare summary{padding:11px 14px;font-weight:720}.compare-body{padding:0 14px 12px}.presets{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:6px}.presets button[aria-pressed=true]{border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink)}.presets button{border:1px solid var(--rule);border-radius:8px;min-height:40px;padding:6px 11px;background:white;font-size:.83rem}.experiment-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:3px 12px}.experiment-grid label{display:flex;align-items:center;gap:7px;min-height:44px;font-size:.83rem}.experiment-grid input{accent-color:var(--ink)}.experiment-grid label:has(:disabled){color:var(--muted);opacity:.65}.compare p{font-size:.77rem;color:var(--muted);margin-top:4px}@media(max-width:720px){.experiment-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style></head><body><main>
<header class="intro"><div><small>음악 퀴즈 · 이스터에그</small><h1>모른 척, <em>곁눈질.</em></h1></div><p>창 바깥을 세 번 연달아 누르세요. 손잡이를 끌어내려도 한 번으로 셉니다. 첫 두 번은 고개를 젓고, 세 번째엔 돌아선 채 버팁니다.</p></header>
<div class="choices" role="group" aria-label="재생할 표정">${data.시안.map(f=>'<button class="choice" type="button" value="'+f.번호+'">'+svg+'<span><small>'+String(f.번호).padStart(2,'0')+'</small>'+escape(f.이름)+'</span></button>').join('')}</div>
<section aria-labelledby="selected"><div class="player-head"><h2 id="selected"></h2><div class="controls"><button type="button" id="replay">같은 쪽 다시 보기</button><label class="switch"><input type="checkbox" id="loop" checked>자동 반복</label><label class="switch"><input type="checkbox" id="slow">0.25배</label><label class="switch"><input type="checkbox" id="reduce">동작 줄이기</label><label class="switch"><input type="checkbox" id="solid">투명도 줄이기</label></div></div>
<div class="view-tools"><label>비교 방식 <select id="view"><option value="both">입 있음 · 없음 나란히</option><option value="on" selected>입 있음만</option><option value="off">입 없음만</option></select></label><label>화면 밝기 <select id="theme"><option value="light">라이트</option><option value="dark">다크</option></select></label><label class="switch contour"><input type="checkbox" data-effect="옆선" aria-label="볼이 찰 때 창 옆선도 부풀기" checked><span class="with-edge">양 볼과 창 옆선</span><span class="only-cheeks">양 볼만</span></label></div><div class="pair" data-view="both">${phone(true)}${phone(false)}</div>
<p class="readout"><strong>재생 상태</strong><span id="status" role="status"></span></p></section>
<details class="compare" open><summary>표정 세부 비교</summary><div class="compare-body"><div class="presets"><button type="button" data-preset="추천">추천 조합</button><button type="button" data-preset="이전">간소한 조합</button><label class="switch"><input type="checkbox" id="inspect">비교 순간 고정</label></div><div class="experiment-grid">${data.비교.filter(opt=>opt.키!=='옆선').map(opt=>'<label title="'+escape(opt.설명)+'"><input type="checkbox" data-effect="'+opt.키+'" '+(opt.추천?'checked':'')+'>'+escape(opt.이름)+'</label>').join('')}</div><p id="effect-tip" role="status"></p><p>순간을 고정하면 방금 바꾼 항목의 같은 장면을 비교합니다. 살구눈에서는 공통 동작을 비교합니다.</p></div></details>
<section class="notes" aria-label="표정의 두 박자와 디자인 원칙"><dl><div><dt>첫 박자</dt><dd id="beat1"></dd></div><div><dt>둘째 박자</dt><dd id="beat2"></dd></div><div><dt>디자인 원칙</dt><dd id="principle"></dd></div><div><dt>추천 · 입 ${data.추천.입}</dt><dd><b>${escape(pick.이름)}</b> · ${escape(data.추천.이유)}</dd></div></dl>
<details><summary>창의 움직임과 발광면</summary><p>창 아래를 축으로 삼아 세로축으로만 돌립니다. 첫째와 둘째는 눈길이 먼저 움직이고 창이 작게 왼쪽과 오른쪽을 거쳐 정면에 멎습니다. 빠른 둘째 누름은 첫 동작이 끝나면 이어지며 얼굴은 두 누름 사이에도 켜집니다. 셋째에는 누른 쪽을 외면하고 버틴 뒤 곡 화면으로 돌아옵니다.</p><p>${escape(data.이식.재질)}</p></details></section></main>
<script type="application/json" id="proposals-data">${JSON.stringify(data).replaceAll('<','\\u003c')}</script>
<script>const clamp=${clamp};\nconst ease=${ease};\n${[spring,makeTrack,mountEyes,paintEyes,poseAt,heldPose,makeHuffMotion,paintHuffSurface,setOutline].join('\n')}\n(${runDemo.toString()})();</script></body></html>`;
writeFileSync(new URL('./proposals.html',import.meta.url),html+'\n','utf8');
console.log('눈 시연 파일을 만들었습니다.');


// 장면표는 재생기의 입력을 실제로 누른 뒤 화면에 그려진 창을 촬영한다.
async function inspectDensity(context,rootPage) {
  const cases=[],intro=[];
  const url=new URL('./proposals.html',import.meta.url).href, before=new URL('../v9/proposals.html',import.meta.url);
  const {existsSync}=await import('node:fs');
  const faults=[];
  for(const dpr of [1,2,3]){
    const cohort=await context.browser().newContext({viewport:{width:900,height:900},deviceScaleFactor:dpr,offline:true});
    try {
      const page=await cohort.newPage();page.on('pageerror',e=>faults.push(e.message));
      const gallery=[];
      for(const legacy of (existsSync(before)?[true,false]:[false])){
        await page.goto(legacy?before.href:url);await page.locator('#loop').uncheck();
        await page.selectOption('#view','on');await page.locator('#inspect').check();
        const opt=page.locator('[data-effect="볼"]');await opt.uncheck();await opt.check();
        const device=page.locator('.device').first(), panel=device.locator(legacy?'.sheet':'.turning-panel'), eye=device.locator('.eye .aperture').first();
        await device.scrollIntoViewIfNeeded();const original=await panel.evaluate(el=>el.style.transform);
        assert(original.includes('rotateY'),'돌아선 순간 촬영에 실패했습니다.');
        const pics=[];
        for(const flat of [false,true]){
          if(flat)await panel.evaluate(el=>el.style.transform='none');
          const b=await eye.boundingBox();
          const clip={x:Math.floor(b.x-6),y:Math.floor(b.y-5),width:Math.ceil(b.width+13),height:Math.ceil(b.height+10)};
          const pic=await page.screenshot({clip,scale:'device'});assert.equal(pic.readUInt32BE(16),clip.width*dpr);
          pics.push(pic.toString('base64'));
        }
        await panel.evaluate((el,ori)=>el.style.transform=ori,original);
        for(const i of [1,0])gallery.push({title:(legacy?'이전':'이번')+(i?' · 평면':' · 회전'),pic:pics[i]});
        if(!legacy){
          const difference=await rootPage.evaluate(async images=>{
            const pixels=async src=>{const i=new Image();i.src='data:image/png;base64,'+src;await i.decode();const c=document.createElement('canvas');c.width=i.width;c.height=i.height;const g=c.getContext('2d');g.drawImage(i,0,0);return g.getImageData(0,0,c.width,c.height).data;};
            const a=await pixels(images[0]),b=await pixels(images[1]);let count=0,ink=0;
            if(a.length!==b.length)throw Error('평면과 회전의 사진 크기가 다릅니다.');
            for(let i=0;i<a.length;i+=4){const x=a[i]<177,y=b[i]<177;if(x||y)ink++;if(x!==y)count++;}
            return {count,ink};
          },pics);
          assert(difference.count/difference.ink<.007,'눈 경계가 흔들립니다. '+JSON.stringify(difference));
          console.log('화면 배율 '+dpr+' · 눈 윤곽 차이 '+difference.count+'/'+difference.ink+'화소');
          cases.push({dpr,gallery,difference});
        }
      }
      for(const speed of [1,.25]){
        await page.goto(url);await page.selectOption('#view','on');await page.selectOption('#theme',speed===1?'light':'dark');
        await page.locator('#slow').setChecked(speed===.25);const device=page.locator('.device').first();await device.scrollIntoViewIfNeeded();
        await page.locator('#replay').dispatchEvent('click');
        const begin=Date.now(), frames=[];
        for(const [which,moment] of [[1,400+265],[2,1424+265],[3,2448+509]]){
          const due=begin+moment/speed;await new Promise(r=>setTimeout(r,Math.max(0,due-Date.now())));
          assert.equal(await device.getAttribute('data-phase'),which<3?'shake':'huff','실시간 촬영 입력 순서 오류');
          frames.push((await device.screenshot({scale:'device'})).toString('base64'));
        }
        intro.push({dpr,speed,frames});
      }
    } finally {await cohort.close();}
  }
  assert.deepEqual(faults,[]);
  const img=(pic,caption)=>'<figure><img src="data:image/png;base64,'+pic+'"><figcaption>'+caption+'</figcaption></figure>';
  const edges=cases.map(c=>'<article><h3>화면 배율 '+c.dpr+' · 윤곽 차이 '+c.difference.count+' / '+c.difference.ink+'화소</h3><div>'+c.gallery.map(a=>img(a.pic,a.title)).join('')+'</div></article>').join('');
  const poses=intro.map(c=>'<article><h3>화면 배율 '+c.dpr+' · '+c.speed+'배</h3><div>'+c.frames.map((pic,i)=>img(pic,['첫 거절','둘째 거절','돌아서 버팀'][i])).join('')+'</div></article>').join('');
  return '<h2>눈 가장자리 · 같은 자세를 확대</h2><p>0.509초. 이번 판은 얼굴의 투영을 유지한 채 유리의 회전만 풀어 비교했다. 눈색과 바탕의 중간값으로 센 윤곽 차이다.</p><div class="density">'+edges+'</div><h2>실제 속도에서의 세 누름</h2><div class="live">'+poses+'</div>';
}
async function measureCadence(context) {
  const link=await context.browser().newBrowserCDPSession(), budget=1000/120;
  const {existsSync}=await import('node:fs');
  const variants=[['현재','proposals.html'],['두 창','proposals.html'],['흐림 해제','proposals.html'],['목록 정지','proposals.html']];
  if(existsSync(new URL('../v9/proposals.html',import.meta.url)))variants.unshift(['이전','../v9/proposals.html']);
  for(const [name,file] of variants){
    const waiting=context.waitForEvent('page');
    await link.send('Target.createTarget',{url:'about:blank',enableBeginFrameControl:true});
    const p=await waiting,cdp=await context.newCDPSession(p);
    try{
      await cdp.send('Emulation.setDeviceMetricsOverride',{width:900,height:900,deviceScaleFactor:2,mobile:false});
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
      await p.goto(new URL(file,import.meta.url).href,{waitUntil:'domcontentloaded'});
      await p.evaluate(name=>{
        const view=document.querySelector('#view');view.value=name==='두 창'?'both':'on';view.dispatchEvent(new Event('change'));
        if(name==='흐림 해제'||name==='목록 정지'){
          const style=document.createElement('style');style.textContent=name==='흐림 해제'?'.outside,.turning-panel{backdrop-filter:none!important}':'.records{transform:none!important}';document.head.append(style);
        }
        document.querySelector('.pair').scrollIntoView({block:'center'});
      },name);
      const draw=()=>cdp.send('HeadlessExperimental.beginFrame',{interval:budget});
      for(let i=0;i<8;i++)await draw();
      await p.evaluate(()=>{
        document.querySelector('#replay').click();window.intervals=[];let prev=0;
        requestAnimationFrame(function sample(t){const phase=document.querySelector('.device').dataset.phase;if(prev&&['shake','huff'].includes(phase))window.intervals.push(t-prev);prev=t;requestAnimationFrame(sample);});
      });
      const start=performance.now(),done=[];let target=start;
      while(performance.now()-start<4150){
        const delay=target-performance.now();if(delay>0)await new Promise(r=>setTimeout(r,delay));
        await draw();const end=performance.now();done.push(end);target+=budget;
        if(end>target)target+=Math.floor((end-target)/budget)*budget;
      }
      const intervals=await p.evaluate(()=>window.intervals), stats=values=>{
        const v=values.slice().sort((a,b)=>a-b),at=n=>Number(v[Math.floor((v.length-1)*n)].toFixed(2));
        return {표본:v.length,중앙:at(.5),상위95:at(.95),상위99:at(.99),최대:at(1),구간:[v.filter(n=>n<=9).length,v.filter(n=>n>9&&n<=17).length,v.filter(n=>n>17&&n<=25).length,v.filter(n=>n>25).length]};
      };
      assert(intervals.length>25,'실제 표정 프레임 표본이 부족합니다.');
      console.log('성능 '+name+' '+JSON.stringify({표정간격:stats(intervals),완료간격:stats(done.slice(1).map((t,i)=>t-done[i]))}));
    }finally{await p.close();}
  }
  await link.detach();
}
async function recordDemo(context,folder,temp) {
  const fs=await import('node:fs/promises'),path=await import('node:path'),{spawn}=await import('node:child_process');
  const frameRate=30,count=122,speed=.25;
  const scene=await context.browser().newContext({viewport:{width:900,height:900},deviceScaleFactor:2,offline:true});
  try{
    const page=await scene.newPage();await page.goto(new URL('./proposals.html',import.meta.url).href);
    await page.selectOption('#view','on');await page.locator('#loop').uncheck();
    const device=page.locator('.device').first();await device.scrollIntoViewIfNeeded();
    const clip=await device.evaluate(el=>{const b=el.getBoundingClientRect();return {x:Math.ceil(b.x),y:Math.ceil(b.y),width:Math.floor(b.width),height:Math.floor(b.height)};});
    const samples=[];let maxLate=0;
    await page.locator('#slow').check();await page.locator('#replay').dispatchEvent('click');const start=performance.now();
    for(let i=0;i<count;i++){
      const due=start+i*1000/(frameRate*speed);
      await new Promise(r=>setTimeout(r,Math.max(0,due-performance.now())));
      maxLate=Math.max(maxLate,(performance.now()-due)*speed);
      samples.push(await page.screenshot({type:'jpeg',quality:96,scale:'device'}));
    }
    assert(maxLate<1000/frameRate,'촬영이 한 장 이상 밀렸습니다. 부하를 줄이고 다시 녹화해 주세요.');
    const registered=process.env.PLAYWRIGHT_BROWSERS_PATH||path.join(process.env.LOCALAPPDATA||'','ms-playwright');
    const bins=(await fs.readdir(registered)).filter(n=>/^ffmpeg-\d+$/.test(n)).sort((a,b)=>Number(b.slice(7))-Number(a.slice(7)));
    if(!process.env.FFMPEG_PATH&&!bins.length)throw Error('영상 도구 위치를 FFMPEG_PATH로 지정해 주세요.');
    const tool=process.env.FFMPEG_PATH||path.join(registered,bins[0],process.platform==='win32'?'ffmpeg-win64.exe':process.platform==='darwin'?'ffmpeg-mac':'ffmpeg-linux');
    const file='흥-11차-시연-두배.webm',tmp=path.join(temp,file);
    const proc=spawn(tool,['-loglevel','error','-f','image2pipe','-framerate',String(frameRate),'-c:v','mjpeg','-i','pipe:0','-an','-vf','crop='+[clip.width*2,clip.height*2,clip.x*2,clip.y*2].join(':'),'-c:v','libvpx-vp9','-crf','13','-b:v','0','-deadline','realtime','-cpu-used','6','-pix_fmt','yuv420p',tmp],{windowsHide:true,stdio:['pipe','ignore','pipe']});
    let diagnostic='';proc.stderr.on('data',b=>diagnostic+=b);proc.stdin.on('error',()=>{});
    const ended=new Promise((ok,fail)=>{proc.once('error',fail);proc.once('exit',code=>code===0?ok():fail(Error('영상 부호화 실패 '+diagnostic)));});
    for(const frame of samples)proc.stdin.write(frame);
    proc.stdin.end();await ended;
    const bytes=await fs.readFile(tmp);
    const dimensions=await page.evaluate(async data=>{const v=document.createElement('video');v.src='data:video/webm;base64,'+data;await new Promise((yes,no)=>{v.onloadedmetadata=yes;v.onerror=no;});return [v.videoWidth,v.videoHeight];},bytes.toString('base64'));
    assert.deepEqual(dimensions,[clip.width*2,clip.height*2],'녹화 해상도가 기기 화소 두 배와 다릅니다.');
    await fs.copyFile(tmp,path.join(folder,file));console.log('두 배 녹화 '+dimensions.join('×')+' · 실제 원본 '+samples.length+'장 · 초당 '+frameRate+'장 · 최대 촬영 시작 지연 '+maxLate.toFixed(1)+'밀리초');
  }finally{await scene.close();}
}
async function videoStrip(context,folder) {
  const fs=await import('node:fs/promises'),path=await import('node:path');
  let bytes;try{bytes=await fs.readFile(path.join(folder,'흥-11차-시연-두배.webm'));}catch(e){if(e.code==='ENOENT')return '';throw e;}
  const page=await context.newPage();
  try{
    const pics=await page.evaluate(async b64=>{
      const v=document.createElement('video');v.muted=true;v.src='data:video/webm;base64,'+b64;
      await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=no;});const output=[];
      for(const t of [.67,1.69,2.96]){
        await new Promise(ok=>{v.onseeked=ok;v.currentTime=t;});
        const w=v.videoWidth,h=v.videoHeight,c=document.createElement('canvas');
        c.width=Math.round(w*.45);c.height=Math.round(h*.36);
        c.getContext('2d').drawImage(v,Math.round(w*.27),Math.round(h*.42),c.width,c.height,0,0,c.width,c.height);
        output.push(c.toDataURL('image/png'));
      }return output;
    },bytes.toString('base64'));
    return '<h2>두 배 녹화본에서 꺼낸 얼굴</h2><p>0.25배 실제 재생을 기기 화소 두 배로 촬영해 정상 속도로 저장한 뒤 확대한 세 순간</p><div class="film">'+pics.map((v,i)=>'<figure><img src="'+v+'"><figcaption>'+['첫 거절 · 0.67초','둘째 거절 · 1.69초','돌아서 버팀 · 2.96초'][i]+'</figcaption></figure>').join('')+'</div>';
  }finally{await page.close();}
}
async function captureSheet() {
  const fs=await import('node:fs/promises');
  const path=await import('node:path');
  const {fileURLToPath,pathToFileURL}=await import('node:url');
  const folder=await fs.realpath(fileURLToPath(new URL('.',import.meta.url)));
  const temp=await fs.mkdtemp(path.join(folder,'검증-'));
  const originalCwd=process.cwd(),originalTemp=process.env.TEMP,originalTmp=process.env.TMP,originalTmpdir=process.env.TMPDIR;
  process.chdir(temp);
  process.env.TEMP=process.env.TMP=process.env.TMPDIR=temp;
  let browser;
  try {
    let pw,packageUrl;
    try { packageUrl=import.meta.resolve('playwright-core');pw=await import(packageUrl); }
    catch {
      // 설치된 브라우저가 기록해 둔 도구 위치도 사용할 수 있다.
      const cache=process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
      const links=path.join(cache,'.links');
      const choices=process.env.PLAYWRIGHT_CORE ? [process.env.PLAYWRIGHT_CORE] :
        await Promise.all((await fs.readdir(links)).map(name=>fs.readFile(path.join(links,name),'utf8')));
      for(const where of choices){
        try { packageUrl=pathToFileURL(path.join(where.trim(),'index.mjs')).href;pw=await import(packageUrl);break; }
        catch { /* 다른 등록 위치를 확인한다. */ }
      }
      assert(pw?.chromium,'장면표에는 설치된 플레이라이트 도구가 필요합니다. PLAYWRIGHT_CORE에 도구 폴더를 지정해 주세요.');
    }
    browser=await pw.chromium.launchPersistentContext(path.join(temp,'프로필'),{
      headless:true, ignoreDefaultArgs:['--hide-scrollbars'], viewport:{width:1120,height:960},deviceScaleFactor:1,
      locale:'ko-KR', reducedMotion:'no-preference',acceptDownloads:false,
      args:['--run-all-compositor-stages-before-draw','--disable-crash-reporter','--disable-breakpad','--log-file='+path.join(temp,'브라우저.log'),'--disk-cache-dir='+path.join(temp,'캐시')],
      artifactsDir:temp,downloadsPath:temp
    });
    await browser.setOffline(true);
    const {default:bitmap}=await import(new URL('./lib/utilsBundle.js',packageUrl));
    const audit=await import('./검수.mjs');
    if(process.argv.includes('--표정비교'))await audit.effectFilm(browser,folder,temp,bitmap);
    if(process.argv.includes('--성능'))await measureCadence(browser);
    if(process.argv.includes('--영상'))await recordDemo(browser,folder,temp);
    if(!process.argv.includes('--장면표'))return;
    const page=browser.pages()[0];
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.clock.install({time:new Date(2026,0,1)});
    await page.clock.pauseAt(new Date(2026,0,1,0,1));
    await page.goto(new URL('./proposals.html',import.meta.url).href);
    await page.selectOption('#view','both');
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
          const angle=await device.locator('.turning-panel').evaluate(s=>Number(s.style.transform.match(/rotateY\(([-.\d]+)/)?.[1]??0));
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
            bottom=Math.max(bottom,Math.abs(d.querySelector('.mount').getBoundingClientRect().bottom-d.querySelector('.turning-panel').getBoundingClientRect().bottom));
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
      const shots=[],hulls=[],input=page.locator('[data-effect="'+opt.키+'"]'),device=page.locator('.device').first();
      for(let i=0;i<2;i++){
        await input.evaluate(e=>e.click());
        const enabled=await input.isChecked();
        assert.equal(await device.getAttribute('data-phase'),opt.동작,'고정한 동작이 다릅니다.');
        await device.scrollIntoViewIfNeeded();
        const box=await device.boundingBox(),face=await device.locator('.face-set').boundingBox();
        const clip=['등장','고정','차분','옆선'].includes(opt.키)
          ? {x:Math.ceil(box.x+2),y:Math.ceil(box.y+2),width:Math.floor(box.width-4),height:Math.floor(box.height-4)}
          : {x:Math.round(box.x+box.width/2-135),y:Math.round(face.y+face.height*.61-93),width:270,height:186};
        if(!['등장','고정','차분','옆선'].includes(opt.키)){
          const visible=await device.locator('.features').boundingBox();
          assert(visible.x>=clip.x+3&&visible.y>=clip.y+3&&visible.x+visible.width<=clip.x+clip.width-3&&visible.y+visible.height<=clip.y+clip.height-3,'비교 사진에서 얼굴이 잘렸습니다. '+opt.이름);
        }
        if(opt.키==='옆선')hulls[Number(enabled)]=await device.evaluate(d=>{
          const b=d.querySelector('.glass-rim path').getBBox(),balls=[...d.querySelectorAll('.cheek-plane circle')].map(e=>[e.r.baseVal.value,e.cy.baseVal.value]);
          return {width:b.width,bottom:b.y+b.height,balls};
        });
        shots[Number(enabled)]=(await page.screenshot({clip})).toString('base64');
      }
      assert(shots[0]&&shots[1]&&shots[0]!==shots[1],'대표 순간의 켬·끔 화면이 같습니다. '+opt.이름);
      if(hulls.length){
        assert(hulls[1].width>hulls[0].width+8&&Math.abs(hulls[1].bottom-hulls[0].bottom)<.5,'볼이 차오를 때 창 밑변과 양 옆선을 확인해 주세요.');
        assert.deepEqual(hulls[1].balls,hulls[0].balls);assert.deepEqual(hulls[1].balls[0],hulls[1].balls[1]);
      }
      examples.push('<article><h3>'+escape(opt.이름)+' <small>'+(opt.시각/1000).toFixed(2)+'초</small></h3><div>'+shots.map((pic,i)=>'<figure><img src="data:image/png;base64,'+pic+'"><figcaption>'+(i?'켬':'끔')+(Boolean(i)===opt.추천?' · 추천':'')+'</figcaption></figure>').join('')+'</div></article>');
    }
    assert.deepEqual(errors,[],'재생 중 오류가 발생했습니다.');
    const density=await audit.rimAudit(browser,folder,bitmap)+await inspectDensity(browser,page)+await videoStrip(browser,folder);
    const board=await browser.newPage();
    await board.setViewportSize({width:1536,height:1200});
    const rows=cards.map((c,i)=>'<section><header><h2>'+String(c.id).padStart(2,'0')+'　'+escape(c.name)+' · '+c.mouth+'　'+c.action+'</h2><span>'+(c.dark?'어두운 화면':'밝은 화면')+'</span></header><div>'+c.frames.map(frame=>'<figure><img src="data:image/png;base64,'+frame.image+'"><figcaption><b>'+escape(frame.caption)+'</b><small>'+(frame.time/1000).toFixed(3)+'초</small></figcaption></figure>').join('')+'</div></section>').join('');
    await board.setContent('<html lang="ko"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#f7f6f2;color:#242635;font:16px/1.45 system-ui,"맑은 고딕",sans-serif}main{padding:28px 32px 24px}h1,h2,p,figure{margin:0}h1{font-size:36px;letter-spacing:-1.8px}p,small,span{color:#5d6070}p{margin:2px 0 22px}section+section{margin-top:17px}header,figcaption{display:flex;align-items:baseline;justify-content:space-between;gap:4px}header{padding:0 0 7px;border-bottom:1px solid #c4c4cb;margin-bottom:7px}h2{font-size:21px;letter-spacing:-.9px}section>div{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:9px}img{width:100%;display:block;border-radius:5px}figcaption{margin-top:5px}small{font-variant-numeric:tabular-nums}b{font-size:15px}.examples{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px 24px;margin-bottom:28px}article{border-top:1px solid #c4c4cb;padding-top:6px}h3{margin:0 0 4px;font-size:18px}h3 small{font-size:14px;font-weight:400}article>div{display:flex;gap:8px}article figure{width:50%}article img{height:150px;object-fit:contain;background:#eeece8}article figcaption{display:block;text-align:center;font-size:14px} .film{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:24px}.film img{image-rendering:pixelated}.density,.live{display:grid;gap:12px;margin-bottom:22px}.density{grid-template-columns:1fr}.density figure{width:25%}.density img{height:156px;image-rendering:pixelated}.live{grid-template-columns:1fr 1fr}.live figure{width:33.333%}.live img{height:128px} .before-after{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:28px}.before-after article>div{align-items:start}.before-after img{height:170px;image-rendering:pixelated}.rim-table{border-collapse:collapse;table-layout:fixed;width:100%;margin-bottom:28px}.rim-table th:first-child{width:142px}.rim-table td,.rim-table th{border:1px solid #d8d5d0;text-align:center;font-size:14px;padding:4px}.rim-table td img{display:inline-block;width:24%;vertical-align:middle;border-radius:0;image-rendering:pixelated}</style><main><h1>살금 앵두눈 · 유리 옆선 검수</h1>'+density+'<h2>항목별 같은 순간</h2><p>입 있음 · 각 쌍에서 표시한 항목 하나만 바꿈</p><div class="examples">'+examples.join('')+'</div><h2>두 시안의 움직임</h2><p>왼쪽 → 오른쪽 → 왼쪽 바깥 누름 · 각 누름부터의 시간</p>'+rows+'</main></html>');
    await board.locator('img').evaluateAll(images=>Promise.all(images.map(i=>i.decode())));
    await board.locator('main').screenshot({path:path.join(folder,'장면표.png')});
    console.log('두 안의 누름별 예순 장면과 앵두눈의 항목별 비교를 촬영했습니다.');
  } finally {
    try { await browser?.close(); }
    finally {
      process.chdir(originalCwd);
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
if(process.argv.some(a=>['--장면표','--성능','--영상','--표정비교'].includes(a)))await captureSheet();

