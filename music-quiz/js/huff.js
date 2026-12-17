// 「흥」 — 잠긴 이스터에그 창을 연달아 닫으려 하면: 첫째 · 둘째는 똑같은 도리도리 한 번, 1.5초 안에 셋째면 상자가 세로축으로 홱 돌아서서
// 볼을 빵빵하게 부풀린 새침한 얼굴(살금 앵두눈)로 버티다 돌아온다. 코덱스 11차 시안(music-quiz/huff-design/v11)의 동작 코드를 옮겼다.
// - 모든 움직임은 스프링(감쇠비 · 응답 시간)으로, 목표가 바뀌어도 지금 위치와 속도에서 이어진다(apple-design)
// - 얼굴은 돌아가는 판(.turning-panel) 위가 아니라 돌지 않는 평면(.huff)에 원근을 계산해 그린다 — 3D 로 돌린 그림은 고해상도에서 가장자리가 계단으로 깨졌다
// - 창 윤곽(.glass-rim)도 돌아간 모양을 계산해 평면에 그린다. 볼이 차면 창 옆선도 함께 부푼다
import { HUFF_AFTER, HUFF_GAP, HUFF_MS, refusalStreak } from './egg.js';

// 시안 값(proposals.json 의 시트 · 추천 시안 · 추천 조합). 시각은 ms, 응답초는 초
export const M = {
  HUFF_AFTER, HUFF_GAP, HUFF_MS, 도리시간: 896,
  도리목표: [
    {시각: 0, 각도: 0, 발광: 1},
    {시각: 62, 각도: -4.6},
    {시각: 290, 각도: 4},
    {시각: 590, 각도: 0, 발광: 0}
  ],
  도리표정: [
    {시각: 0, 입모음: 0.13, 입위치: 0.05, 볼압력: 0.14},
    {시각: 92, 입모음: 0.82, 입위치: 0.55, 볼압력: 0.85},
    {시각: 428, 입모음: 0.72, 입위치: 0.52, 볼압력: 0.84},
    {시각: 604, 입모음: 0, 입위치: 0, 볼압력: 0}
  ],
  얼굴길: [
    {시각: 0, 시선: -0.83, 얼굴축: -0.78},
    {시각: 228, 시선: 0.75, 얼굴축: 0.8},
    {시각: 536, 시선: 0, 얼굴축: 0}
  ],
  흥목표: [
    {시각: 0, 각도: 0, 발광: 1},
    {시각: 106, 각도: 29},
    {시각: 285, 각도: 24},
    {시각: 940, 각도: 4},
    {시각: 1060, 각도: 0},
    {시각: 1176, 발광: 0}
  ],
  스프링: {
    도리: {응답초: 0.28, 감쇠비: 1},
    회전: {감쇠비: 0.86, 응답초: 0.3},
    눈꺼풀: {감쇠비: 1, 응답초: 0.17},
    턱: {감쇠비: 1, 응답초: 0.24},
    발광: {감쇠비: 1, 응답초: 0.13, 회복응답초: 0.42},
    시선: {감쇠비: 1, 응답초: 0.099},
    기울기: {감쇠비: 1, 응답초: 0.18},
    깜빡임: {감쇠비: 1, 응답초: 0.096, 회복응답초: 0.236},
    입: {감쇠비: 1, 응답초: 0.21},
    볼: {감쇠비: 1, 응답초: 0.31},
    잔힘: {감쇠비: 1, 응답초: 0.47}
  },
  표면: {영상꺼짐: 0.48, 눈켜짐: 0.5, 글자꺼짐: 0.72}, 원근너비배수: 2, 시각재질: {옆선폭: 10.5}, 정지시각: 480
};
export const SPEC = {
  이름: "살금 앵두눈", 눈: {너비: 25, 높이: 32, 간격: 48, 중심높이: 51, 어깨: 0.49, 윗둥글기: 0.6, 아랫둥글기: 0.62, 이동폭: 6.2, 속눈썹: 3.7, 반사점: 0.235, 볼빛: 0.21, 밝은색: "#765c72", 어두운색: "#a584a3", 비낌: 0, 볼너비: 6.6, 볼높이: 3.1, 볼팽창: 10},
  입: {모양: "삐죽", 너비: 12.8, 두께: 5.2, 높이: 72, 쏠림: 8.2},
  시작: {열림: 0.99, 시선: 0, 턱: 0, 눈차: 0.005, 기울기: 0, 감김: 0, 입모음: 0, 입위치: 0},
  눈목표: [
    {시각: 0, 열림: 0.97, 턱: 0.12, 기울기: 1, 입모음: 0.54, 입위치: 0.58},
    {시각: 40, 시선: 0.93},
    {시각: 270, 열림: 0.82, 턱: 0.43, 눈차: 0.035, 기울기: 3, 입모음: 0.95, 입위치: 0.92},
    {시각: 568, 시선: -0.57, 기울기: 1, 눈차: -0.012, 입모음: 0.21, 입위치: -0.19},
    {시각: 782, 시선: 0.89, 기울기: 3, 눈차: 0.035, 입모음: 0.8, 입위치: 0.83},
    {시각: 1010, 시선: 0.22, 기울기: 1, 눈차: 0.012, 턱: 0.16, 입위치: 0.38}
  ],
  보조목표: [
    {시각: 0, 볼압력: 0.26, 잔힘: 0, 탄성: 0, 풀림: 0},
    {시각: 112, 탄성: 0.045},
    {시각: 190, 탄성: 0},
    {시각: 282, 볼압력: 0.92},
    {시각: 360, 잔힘: 0.86},
    {시각: 570, 볼압력: 0.27, 잔힘: 0.52},
    {시각: 800, 볼압력: 0.7, 잔힘: 0.32},
    {시각: 1005, 잔힘: 0, 풀림: 0.38},
    {시각: 1060, 볼압력: 0.2}
  ],
  시선스프링: {감쇠비: 1, 응답초: 0.23}
};
// 표정 세부(시안의 비교 스위치) — 추천 조합. 1 켬 · 0 끔(한쪽 물결 입선 · 눈의 탄력은 떨림처럼 보여 끔)
const FX = { 빵빵: 1, 옆선: 1, 거절입: 1, 등장: 1, 버팀: 1, 볼: 1, 복귀: 1, 입선: 0, 탄력: 0, 반사: 1 };
// ponytail: 초당 30장 기준으로 한 장 먼저 정착 — 더 느린 화면까지 보장하려면 실제 표시 간격을 반영한다.
const REST_MS = 1000 / 30;
const CLOSE_MS = 420;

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

const clamp = n => Math.max(0, Math.min(1,n));
const ease = n => { const k=clamp(n); return k*k*(3-2*k); };

// 각 눈의 닫힌 윤곽 하나를 재생 내내 유지한다.
function mountEyes(svg,withMouth=true) {
  svg.dataset.mouth=withMouth?'on':'off';
  const eye='<g class="eye"><path class="lash"/><path class="aperture"/><ellipse class="spark"/></g>';
  const light='볼빛-'+(mountEyes.serial=(mountEyes.serial||0)+1);
  svg.style.setProperty('--cheek-light','url(#'+light+')');
  svg.style.setProperty('--cheek-night','url(#'+light+'-밤)');
  svg.innerHTML='<defs><radialGradient id="'+light+'" cx=".44" cy=".34" r=".68"><stop offset="0" class="cheek-lit" stop-opacity=".66"/><stop offset=".46" stop-opacity=".74"/><stop offset=".72" stop-opacity=".60"/><stop offset="1" stop-opacity="0"/></radialGradient>'+
    '<radialGradient id="'+light+'-밤"><stop offset=".56"/><stop offset=".76" stop-opacity=".76"/><stop offset="1" stop-opacity="0"/></radialGradient></defs>'+
    '<g class="features"><g class="cheek-plane"><ellipse/><ellipse/></g><g class="cheeks"><ellipse/><ellipse/></g><g class="gaze">'+eye+eye+'</g><path class="mouth" data-line="on"/></g>';
  return {svg, planes:svg.querySelector('.cheek-plane'), features:svg.querySelector('.features'),gaze:svg.querySelector('.gaze'), cheeks:svg.querySelector('.cheeks'), mouth:svg.querySelector('.mouth'),
    pair:[...svg.querySelectorAll('.eye')].map(el=>({el, lash:el.children[0], aperture:el.children[1], spark:el.children[2]}))};
}

// 눈동자보다 조금 덜 움직이며 볼이 찰수록 아래·바깥쪽으로 퍼진다.
function cheekPosition(g,outer,gaze,chin,volume) {
  return [80+outer*(g.간격*.5+g.너비*(.11+.07*volume))+.75*gaze*g.이동폭,
    g.중심높이+g.높이*.5+volume-.75*3.5*chin];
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
  parts.planes.style.setProperty('--puff',volume);
  const radius=3.5+g.볼팽창*volume;

  for(const [i,cheek] of [...parts.cheeks.children].entries()){
    const [cx,cy]=cheekPosition(g,i*2-1,gaze,chin,volume);
    const plane=parts.planes.children[i];
    plane.setAttribute('cx',cx);plane.setAttribute('cy',cy);plane.setAttribute('rx',radius*.83);plane.setAttribute('ry',radius*.45);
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

function makeHuffMotion(spec,m,dir,old=[0,0],energy=[0,0],from={},shake=false) {
  const end=shake?m.도리시간:m.HUFF_MS;
  const goals=shake?m.도리목표:m.흥목표;
  const yaw=makeTrack(goals,'각도',old,shake?m.스프링.도리:m.스프링.회전,dir,end-REST_MS);
  const power=makeTrack(goals,'발광',energy,m.스프링.발광,1,end-REST_MS);
  const keys=(shake?[{시각:0,...spec.시작},...m.도리표정,...m.얼굴길]:[{시각:0,얼굴축:0},...spec.눈목표,...(spec.보조목표??[])]).sort((a,b)=>a.시각-b.시각);
  const channels={열림:'눈꺼풀',눈차:'눈꺼풀',시선:'시선',턱:'턱',기울기:'기울기',감김:'깜빡임',입모음:'입',입위치:'입',볼압력:'볼',잔힘:'잔힘',탄성:'눈꺼풀',풀림:'입',얼굴축:'턱'};
  const eyes={};
  for(const [name,kind] of Object.entries(channels)){
    const settings=kind==='시선'?(spec.시선스프링??m.스프링.시선):m.스프링[kind];
    eyes[name]=makeTrack(keys,name,from[name]??[spec.시작[name]??0,0],settings,1,shake?end:0,spec.시작[name]??0);
  }
  eyes.다물기=makeTrack([{시각:0,힘:shake?1:0}],'힘',from.다물기??[0,0],m.스프링.입,1,shake?end:0);
  eyes.입방향=makeTrack([{시각:0,방향:dir}],'방향',from.입방향??[dir,0],m.스프링.입);
  return {yaw,power,eyes};
}

function paintHuffSurface(sheet,parts,spec,pose,dir,energy,angle,m,fx) {
  const material=m.표면;
  sheet.style.setProperty('--video',1-ease(energy/material.영상꺼짐));
  sheet.style.setProperty('--ui',1-ease(energy/material.글자꺼짐));
  sheet.style.setProperty('--eyes',ease((energy-material.눈켜짐)/(1-material.눈켜짐)));


  const tilt=Math.max(-1,Math.min(1,angle/m.흥목표[1].각도));
  // 소등할 때 평상시 유리의 양 끝 농도까지 돌려놓는다.
  const rim=.34-.14*energy;
  sheet.style.setProperty('--rim-left',(rim+.12*tilt).toFixed(3));
  sheet.style.setProperty('--rim-right',(rim-.12*tilt).toFixed(3));
  paintEyes(parts,spec,pose,dir,fx,angle);
}

function setOutline(stage,pressure,angle=stage.angle||0) {
  const w=stage.width,h=stage.height;
  if(!w||!h)return;
  stage.angle=angle;
  const pad=Math.min(stage.edgeRoom,w*.035),r=Math.min(stage.topRadius??26,26,w*.09);
  // 정면의 직선도 분할점이 달라지면 가장자리 계조가 달라진다. 압력이 없을 때는 이전 분할점을 유지한다.
  const faceWidth=pressure?stage.faceWidth:Math.min(322,Math.round(w*.9));
  const eye=stage.parts?.spec?.눈,scale=faceWidth/160;
  const middle=h/2+(eye?eye.중심높이+eye.높이*.37-50:12.8)*scale;
  // 390폭에서 얼굴 너비 322에 옆선 10.5였다. 쉬는 유리의 여백과 부푸는 폭은 별개다.
  const span=Math.min(h*.30,Math.max(h*.20,scale*40.5)),bulge=stage.edgeRoom*(faceWidth/322)*pressure;
  if(stage.lastAngle===angle&&stage.lastBulge===bulge&&stage.lastMid===middle&&stage.lastWidth===w&&stage.lastHeight===h&&stage.lastSpan===span&&stage.lastRb===stage.bottomRadius&&stage.lastRoom===stage.room)return;
  Object.assign(stage,{lastAngle:angle,lastBulge:bulge,lastMid:middle,lastWidth:w,lastHeight:h,lastSpan:span,lastRb:stage.bottomRadius,lastRoom:stage.room});
  const p=Math.round(w*stage.depth),radians=angle*Math.PI/180,cos=Math.cos(radians),sin=Math.sin(radians);
  // 화면 끝을 역투영해 테두리까지 들어오는 거리만큼만 해당 옆선을 안으로 옮긴다.
  const room=w/2+stage.room;
  function inset(side) {
    const divisor=cos-side*room*sin/p;
    return divisor>0 && pressure ? Math.max(pad,w/2+bulge-room/divisor) : pad;
  }
  const left=inset(-1),right=w-inset(1);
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
    // 넓은 화면에서는 창이 가운데 뜬 카드라 아래 모서리도 둥글다(휴대폰은 아래에 붙어 각진다)
    const rb=Math.min(stage.bottomRadius||0,w*.09);
    parts.push('M',...xy(left+rb,h));if(rb)parts.push('C',...xy(left+rb*(1-k),h),...xy(left,h-rb*(1-k)),...xy(left,h-rb));flank(left,-1,1,-.5);parts.push('L',...xy(left,r),'C',...xy(left,r*(1-k)),...xy(left+r*(1-k),0),...xy(left+r,0),'L',...xy(right-r,0),
      'C',...xy(right-r*(1-k),0),...xy(right,r*(1-k)),...xy(right,r));
    flank(right,1,-1,.5);parts.push('L',...xy(right,h-rb));if(rb)parts.push('C',...xy(right,h-rb*(1-k)),...xy(right-rb*(1-k),h),...xy(right-rb,h));parts.push('Z');
    return parts.join(' ');
  }
  const local=trace(false);
  if(stage.outline!==local){stage.panel.style.clipPath='path("'+local+'")';stage.outline=local;}
  stage.rim.setAttribute('d',angle?trace(true):local);
}

// dlg: 이스터에그 dialog. 안에 .glass-rim path · .turning-panel · .sheet-body · .huff .face-set svg 가 있어야 한다
export function initHuff(dlg) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const panel = dlg.querySelector('.turning-panel'), body = dlg.querySelector('.sheet-body'), face = dlg.querySelector('.face-set svg');
  const stage = { panel, rim: dlg.querySelector('.glass-rim path'), depth: M.원근너비배수, edgeRoom: M.시각재질.옆선폭, parts: mountEyes(face, true), pressure: 0 };
  let phase = 'idle', started = 0, frame = 0, dir = 1, shaking = false, count = 0, lastTap = -Infinity;
  let yaw = () => [0, 0], power = () => [0, 0], eyes = null, closingLight = null;
  const pending = [];
  const age = () => performance.now() - started;
  const freeze = (tracks, t) => Object.fromEntries(Object.entries(tracks).map(([k, track]) => [k, track(t)]));

  function measure() {
    if (!dlg.offsetWidth) return;
    const css = getComputedStyle(dlg);
    const box = dlg.getBoundingClientRect();
    const room = Math.min(box.left, innerWidth - box.right) - parseFloat(getComputedStyle(stage.rim).strokeWidth) / 2;
    Object.assign(stage, { width: dlg.offsetWidth, height: dlg.offsetHeight, faceWidth: face.getBoundingClientRect().width, room, topRadius: parseFloat(css.borderTopLeftRadius) || 0, bottomRadius: parseFloat(css.borderBottomLeftRadius) || 0 });
    stage.parts.perspectiveSlope = stage.height / (2 * stage.width * M.원근너비배수);
    dlg.style.setProperty('--huff-p', `${Math.round(stage.width * M.원근너비배수)}px`); // 좁은 휴대폰 · 넓은 화면이 같은 정도로 돌아서 보이게
    setOutline(stage, stage.pressure, stage.angle || 0);
  }
  const observer = new ResizeObserver(measure);
  observer.observe(dlg);
  observer.observe(document.documentElement); // 창이 최대 너비에 닿은 뒤에도 양옆 공간은 바뀐다.

  function phaseTo(name) {
    phase = name; started = performance.now();
    dlg.dataset.huff = name;
    body.inert = name !== 'idle';
  }
  function paint(t) {
    const still = reduce.matches, a = still ? 0 : yaw(t)[0];
    const energy = clamp(power(t)[0]) * (shaking ? FX.등장 : 1);
    // 유리는 끝까지 돈다. 글자와 영상은 보이기 전에 평면으로 돌아와야 글꼴과 모서리가 다시 맞춰지지 않는다.
    const light = closingLight ? closingLight(t) : energy;
    const angle = a * ease((light - M.표면.글자꺼짐) / (1 - M.표면.글자꺼짐));
    panel.style.transform = angle ? `perspective(var(--huff-p)) rotateY(${angle}deg)` : '';
    const pose = still
      ? (shaking ? { ...SPEC.시작, ...M.도리표정[1], 다물기: 1 } : heldPose(SPEC, M))
      : eyes ? poseAt(eyes, t) : { ...SPEC.시작 };
    if (shaking) { pose.입모음 *= FX.거절입; pose.입위치 *= FX.거절입; }
    stage.pressure = still ? 0 : clamp((pose.볼압력 || 0) * FX.볼 * FX.빵빵 * FX.옆선 * energy);
    setOutline(stage, stage.pressure, a);
    paintHuffSurface(dlg, stage.parts, SPEC, pose, dir, energy, a, M, FX);
  }
  function reset() {
    cancelAnimationFrame(frame); frame = 0;
    yaw = () => [0, 0]; power = () => [0, 0]; eyes = closingLight = null; pending.length = 0; shaking = false;
    phaseTo('idle');
    panel.style.transform = '';
    for (const k of ['--ui', '--video', '--eyes', '--rim-left', '--rim-right']) dlg.style.removeProperty(k);
    stage.pressure = 0; setOutline(stage, 0, 0);
  }
  function tick() {
    frame = 0;
    const t = age();
    if (phase === 'shake' || phase === 'huff') {
      const limit = phase === 'shake' ? M.도리시간 : M.HUFF_MS;
      if (phase === 'shake' && pending.length && t >= M.도리시간) { begin(pending.shift(), true); return; }
      if (t >= limit) { reset(); return; }
    } else if (phase === 'closing' && t >= CLOSE_MS) { reset(); return; }
    if (phase === 'idle') return;
    paint(t);
    frame = requestAnimationFrame(tick);
  }
  const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };

  function begin(side, shake) {
    const t = age(), old = yaw(t), energy = power(t), previous = dir;
    const from = eyes ? freeze(eyes, t) : {};
    shaking = shake;
    dir = shake ? 1 : (side ?? -dir); // 첫째 · 둘째는 늘 같은 반응. 셋째는 누른 쪽을 외면(쪽이 없는 끌기 · Esc 는 반대쪽)
    if (previous !== dir) for (const k of ['시선', '기울기', '눈차', '입위치', '얼굴축']) if (from[k]) from[k] = from[k].map((v) => -v);
    phaseTo(shake ? 'shake' : 'huff');
    dlg.style.setProperty('--huff-dir', dir);
    ({ yaw, power, eyes } = makeHuffMotion(SPEC, M, dir, old, energy, from, shake));
    paint(0); wake();
    if (!shake) count = 0;
  }
  // side: 1 이면 왼쪽을 눌렀다(오른쪽으로 돌아선다), -1 이면 오른쪽, undefined 면 쪽이 없다
  function refuse(side) {
    if (phase === 'huff' || phase === 'closing') return; // 삐져 있는 동안에는 못 들은 척
    const now = performance.now();
    count = refusalStreak(count, now - lastTap);
    lastTap = now;
    const shake = count < M.HUFF_AFTER;
    try { navigator.vibrate?.(shake ? 10 : 18); } catch { /* 진동 미지원 */ }
    // 도리도리가 끝나기 전에 또 누르면 끝난 뒤 같은 도리도리를 한 번 더(겹쳐 섞이면 두 종류처럼 보였다)
    const t = now - started;
    if (shake && phase === 'shake' && t < M.도리시간) {
      pending.push(side);
      // 이미 예약된 두 동작 사이로 영상이 번쩍이지 않게 한다. 꺼진 뒤라면 다음 동작과 함께 켠다.
      const energy = power(t);
      if (energy[1] >= 0 || energy[0] > M.표면.눈켜짐) {
        const hold = makeTrack([{ 시각: 0, 발광: 1 }], '발광', energy, M.스프링.발광);
        power = ms => hold(ms - t);
      }
      return;
    }
    if (!shake) pending.length = 0;
    begin(side, shake);
  }
  // 흔들리거나 삐진 중에 닫으면 그 자세에서 정면으로 돌아오며 얼굴이 꺼진다(창은 app.js 가 내려보낸다)
  function close() {
    if (phase === 'idle' || phase === 'closing') return;
    const t = age(), angle = yaw(t), energy = power(t), light = power;
    // 중간 닫기의 빠른 소등이 회전 중인 손잡이와 닫기 버튼을 먼저 정면으로 끌어오지 않게 한다.
    closingLight = dt => light(t + dt)[0];
    if (eyes) { const from = eyes; eyes = Object.fromEntries(Object.entries(from).map(([k, track]) => [k, (dt) => track(t + dt)])); }
    pending.length = 0;
    phaseTo('closing');
    yaw = makeTrack([{ 시각: 0, 각도: 0 }], '각도', angle, M.스프링.회전, 1, CLOSE_MS - REST_MS);
    power = makeTrack([{ 시각: 0, 발광: 0 }], '발광', energy, M.스프링.발광, 1, CLOSE_MS - REST_MS);
    wake();
  }
  dlg.addEventListener('close', reset);
  return { refuse, close };
}
export { makeHuffMotion, makeTrack, setOutline, cheekPosition }; // 테스트용
