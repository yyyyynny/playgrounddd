// 「흥」 11차 클로드 검수 측정 — 시안 코드는 읽기만 하고, 검사용 스타일은 촬영 순간에만 잠깐 덧붙였다 뗀다.
// 사용: node 검수-측정.mjs 오류 | 고해상도 | 눈 | 떨림 | 조작
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const S='C:/Users/USER/AppData/Local/Temp/claude/s/558214619586/scratchpad';
const FACE=S+'/codex-face', OUT=FACE+'/v11-클로드검수', WORK=S+'/검수작업-임시';
const PW=process.env.PLAYWRIGHT_CORE||'C:/projects/ence/node_modules/playwright-core';
const pw=await import(pathToFileURL(PW+'/index.mjs').href);
const {PNG}=(await import(pathToFileURL(PW+'/lib/utilsBundle.js').href)).default;
const url=v=>pathToFileURL(FACE+'/'+v+'/proposals.html').href;
process.env.TEMP=process.env.TMP=WORK; // 브라우저 임시 프로필을 작업 폴더 안에 둔다
const browser=await pw.chromium.launch({headless:true,ignoreDefaultArgs:['--hide-scrollbars']});
const lines=[];const say=(...a)=>{const s=a.join(' ');console.log(s);lines.push(s);};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const what=process.argv[2];

function watch(page,bucket){
  page.on('pageerror',e=>bucket.push('페이지 오류: '+e.message));
  page.on('console',m=>{if(m.type()==='error')bucket.push('콘솔 오류: '+m.text());});
}
async function fakeClock(page){await page.clock.install({time:new Date(2026,0,1)});await page.clock.pauseAt(new Date(2026,0,1,0,1));}

// ── 2. 콘솔 오류 ─────────────────────────────────────────────
async function errors(){
  let combos=0;const all=[];
  for(const dpr of [1,2,3]){
    const ctx=await browser.newContext({viewport:{width:900,height:900},deviceScaleFactor:dpr,locale:'ko-KR'});
    const page=await ctx.newPage(),bad=[];watch(page,bad);await fakeClock(page);
    for(const theme of ['light','dark'])for(const view of ['on','off'])for(const slow of [false,true])for(const reduce of [false,true])for(const solid of [false,true]){
      await page.goto(url('v11'));
      await page.selectOption('#view',view);await page.selectOption('#theme',theme);
      await page.locator('#slow').setChecked(slow);await page.locator('#reduce').setChecked(reduce);await page.locator('#solid').setChecked(solid);
      await page.locator('#loop').uncheck();await page.locator('#replay').dispatchEvent('click');
      const seen=new Set();
      for(let t=0;t<4000/(slow?.25:1);t+=100){await page.clock.runFor(100);seen.add(await page.locator('.device').first().getAttribute('data-phase'));}
      await page.locator('#inspect').check();await page.clock.runFor(48);await page.locator('#inspect').uncheck();await page.clock.runFor(200);
      combos++;
      if(!(seen.has('shake')&&seen.has('huff')))bad.push('재생 단계 누락 '+JSON.stringify({dpr,theme,view,slow,reduce,solid,seen:[...seen]}));
    }
    // 가짜 시계 없이 실제 시간으로도 한 바퀴씩 (보통 · 0.25배)
    for(const slow of [false,true]){
      const real=await ctx.newPage();watch(real,bad);
      await real.goto(url('v11'));await real.locator('#slow').setChecked(slow);await real.locator('#loop').uncheck();
      await real.locator('#replay').click();await sleep(slow?16000:4400);await real.close();combos++;
    }
    say('배율 '+dpr+' · 조합 '+(32+2)+'개 · 오류 '+bad.length+'건');all.push(...bad);
    await ctx.close();
  }
  say('합계 조합 '+combos+'개 · 오류 '+all.length+'건');for(const b of all)say('  '+b);
}

// ── 3. 고해상도 옆선 · 눈 · 볼 ─────────────────────────────────
const DPR=2.5;
const UNI_BASE='.wall,.huff,.tap,.reopen{visibility:hidden!important}.device,.outside{background:#fff!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important;border-color:#fff!important}.turning-panel>*:not(.glass-rim){visibility:hidden!important}.sheet,.turning-panel{box-shadow:none!important}';
const UNI={v10:UNI_BASE+'.turning-panel{background:#000!important}.glass-rim{display:none!important}',v11:UNI_BASE+'.glass-rim path{fill:#000!important;stroke:none!important}'};
const SB=w=>'.sheet-body::-webkit-scrollbar{width:'+w+'px;height:'+w+'px}.sheet-body::-webkit-scrollbar-track{background:#f00}.sheet-body::-webkit-scrollbar-thumb{background:#0f0}';
const FACE_ONLY='.wall,.tap,.reopen,.glass-rim,.turning-panel{visibility:hidden!important}.device,.outside{background:#fff!important;backdrop-filter:none!important;-webkit-backdrop-filter:none!important}';

const geometry=dev=>dev.evaluate(d=>{
  const r=e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height};};
  const panel=d.querySelector('.turning-panel'),body=d.querySelector('.sheet-body');
  const sh=d.querySelector('.sheet');
  return {sheet:r(sh),W:sh.offsetWidth,H:sh.offsetHeight,dev:r(d),rim:r(d.querySelector('.glass-rim path')),ang:Number(panel.style.transform.match(/rotateY\(([-.\d]+)/)?.[1]||0),phase:d.dataset.phase,
    eyes:[...d.querySelectorAll('.huff .aperture')].map(r),
    cheeks:[...d.querySelectorAll('.huff .cheek-plane circle')].map(c=>({...r(c),반지름:c.r.baseVal.value,cx:c.cx.baseVal.value,cy:c.cy.baseVal.value,불투명:Number(c.getAttribute('opacity'))})),
    본문:{overflowY:getComputedStyle(body).overflowY,막대폭:body.offsetWidth-body.clientWidth,inert:body.inert}};
});
async function grab(page,css){
  const tag=css?await page.addStyleTag({content:css}):null;
  const img=PNG.sync.read(await page.screenshot({scale:'device'}));
  if(tag)await tag.evaluate(e=>e.remove());
  return img;
}
async function capture(page,ver,dev,sbw,full=true){
  const g=await geometry(dev),real=await grab(page);
  if(!full)return {g,real};
  return {g,real,uni:await grab(page,UNI[ver]),sb:await grab(page,SB(sbw))};
}
function crop(img,x,y,w,h){
  x=Math.round(x*DPR);y=Math.round(y*DPR);w=Math.round(w*DPR);h=Math.round(h*DPR);
  x=Math.max(0,Math.min(img.width-w,x));y=Math.max(0,Math.min(img.height-h,y));
  const out=new PNG({width:w,height:h});PNG.bitblt(img,out,x,y,w,h,0,0);return out;
}
const b64=p=>'data:image/png;base64,'+PNG.sync.write(p).toString('base64');
const lum=(img,x,y)=>{const o=4*(y*img.width+x);return (img.data[o]+img.data[o+1]+img.data[o+2])/3;};

// 창의 원래 좌표(x,y)를 화면 좌표로 옮긴다 — 시안의 원근 회전과 같은 식(회전축은 아래 가운데).
function project(g,x,y){
  const a=g.ang*Math.PI/180,p=Math.round(g.W*2),u=x-g.W/2,q=1+u*Math.sin(a)/p;
  return {x:g.sheet.x+g.W/2+u*Math.cos(a)/q,y:g.sheet.y+g.H+(y-g.H)/q,q};
}
const sideX=(g,side)=>side<0?Math.min(10.5,g.W*.035):g.W-Math.min(10.5,g.W*.035);
// 균일 명암(흰 바탕 · 검은 유리)에서 행마다 옆선 위치를 덮임 비율로 구한다(기기 화소).
// 먼 쪽 옆선은 원근으로 짧아지므로 그 옆선의 실제 위 · 아래 끝을 투영해 행 범위를 잡는다.
function edges(img,g,side){
  const X=sideX(g,side),rows=[],top=Math.round(project(g,X,30).y*DPR),bot=Math.round(project(g,X,g.H-5).y*DPR);
  const x0=Math.round((side<0?g.rim.x-6:g.rim.x+g.rim.w-34)*DPR),x1=Math.round((side<0?g.rim.x+34:g.rim.x+g.rim.w+6)*DPR);
  for(let y=top;y<=bot;y++){
    const c=[];for(let x=x0;x<x1;x++)c.push(1-lum(img,x,y)/255);
    let i;
    if(side<0){i=c.findIndex(v=>v>.5);if(i<4)continue;let s=0;for(let k=i-4;k<i+4;k++)s+=c[k];rows.push({y,x:x0+i+4-s});}
    else{i=c.length-1-[...c].reverse().findIndex(v=>v>.5);if(i<4||i>c.length-6)continue;let s=0;for(let k=i-3;k<i+5;k++)s+=c[k];rows.push({y,x:x0+i-3+s});}
  }
  return rows;
}
function edgeStats(rows,g,side){
  if(rows.length<50)return {행:rows.length};
  const d2=[];for(let i=1;i<rows.length-1;i++)if(rows[i+1].y-rows[i-1].y===2)d2.push(Math.abs(rows[i+1].x-2*rows[i].x+rows[i-1].x));
  const res=[];for(let i=4;i<rows.length-4;i++){let s=0;for(let k=-4;k<=4;k++)s+=rows[i+k].x;res.push(rows[i].x-s/9);}
  // 볼 구간 밖(위 · 아래 직선 구간)으로 직선을 맞추고, 그 직선에서 가장 멀리 나간 거리를 부풂으로 본다.
  const {q}=project(g,sideX(g,side),0),bottom=(g.sheet.y+g.H)*DPR,local=r=>(g.H*DPR+(r.y-bottom)*q)/(g.H*DPR);
  const straight=rows.filter(r=>{const u=local(r);return (u>.11&&u<.28)||(u>.89&&u<.98);});
  const n=straight.length,my=straight.reduce((a,r)=>a+r.y,0)/n,mx=straight.reduce((a,r)=>a+r.x,0)/n;
  const k=straight.reduce((a,r)=>a+(r.y-my)*(r.x-mx),0)/straight.reduce((a,r)=>a+(r.y-my)**2,0);
  const dev=rows.map(r=>Math.abs(r.x-(mx+k*(r.y-my))));
  const lineFit=Math.sqrt(straight.reduce((a,r)=>a+(r.x-(mx+k*(r.y-my)))**2,0)/n);
  return {행:rows.length,이차차분평균:+(d2.reduce((a,b)=>a+b,0)/d2.length).toFixed(4),이차차분최대:+Math.max(...d2).toFixed(3),
    매끈곡선잔차RMS:+Math.sqrt(res.reduce((a,b)=>a+b*b,0)/res.length).toFixed(4),매끈곡선잔차최대:+Math.max(...res.map(Math.abs)).toFixed(3),
    직선구간잔차RMS:+lineFit.toFixed(4),부풂_CSS화소:+(Math.max(...dev)/DPR).toFixed(2),부풂_원래좌표:+(Math.max(...dev)/DPR*q*q/Math.cos(g.ang*Math.PI/180)).toFixed(2)};
}
function colorCount(img,g){
  let red=0,green=0;
  const x0=Math.round(g.dev.x*DPR),y0=Math.round(g.dev.y*DPR),x1=Math.round((g.dev.x+g.dev.w)*DPR),y1=Math.round((g.dev.y+g.dev.h)*DPR);
  for(let y=Math.max(0,y0);y<Math.min(img.height,y1);y++)for(let x=Math.max(0,x0);x<Math.min(img.width,x1);x++){
    const o=4*(y*img.width+x),[r,gg,b]=[img.data[o],img.data[o+1],img.data[o+2]];
    if(r>200&&gg<60&&b<60)red++;if(gg>200&&r<60&&b<60)green++;
  }
  return {빨강:red,초록:green};
}
function faceDiff(a,b,g){
  const box=[...g.eyes,...g.cheeks].reduce((u,e)=>({x0:Math.min(u.x0,e.x),y0:Math.min(u.y0,e.y),x1:Math.max(u.x1,e.x+e.w),y1:Math.max(u.y1,e.y+e.h)}),{x0:1e9,y0:1e9,x1:-1e9,y1:-1e9});
  let n=0,diff=0,max=0,bx0=1e9,by0=1e9,bx1=-1,by1=-1;
  for(let y=Math.round((box.y0-6)*DPR);y<Math.round((box.y1+6)*DPR);y++)for(let x=Math.round((box.x0-6)*DPR);x<Math.round((box.x1+6)*DPR);x++){
    const o=4*(y*a.width+x),d=Math.max(...[0,1,2].map(c=>Math.abs(a.data[o+c]-b.data[o+c])));n++;max=Math.max(max,d);if(d>4){diff++;bx0=Math.min(bx0,x);by0=Math.min(by0,y);bx1=Math.max(bx1,x);by1=Math.max(by1,y);}
  }
  return {비교화소:n,차이4초과:diff,최대채널차:max,차이범위_CSS:diff?[bx0,by0,bx1,by1].map(v=>Math.round(v/DPR)):null,눈범위_CSS:g.eyes.map(e=>[e.x,e.y,e.x+e.w,e.y+e.h].map(Math.round)),볼범위_CSS:g.cheeks.map(e=>[e.x,e.y,e.x+e.w,e.y+e.h].map(Math.round))};
}
function pieces(c){
  const {g,real}=c,R=g.rim,eye=g.eyes.reduce((u,e)=>({x0:Math.min(u.x0,e.x),y0:Math.min(u.y0,e.y),x1:Math.max(u.x1,e.x+e.w),y1:Math.max(u.y1,e.y+e.h)}),{x0:1e9,y0:1e9,x1:-1e9,y1:-1e9});
  const ch=g.cheeks.reduce((u,e)=>({x0:Math.min(u.x0,e.x),y0:Math.min(u.y0,e.y),x1:Math.max(u.x1,e.x+e.w),y1:Math.max(u.y1,e.y+e.h)}),{x0:1e9,y0:1e9,x1:-1e9,y1:-1e9});
  return {
    왼옆선:crop(real,R.x-10,R.y+18,42,R.h-20),오른옆선:crop(real,R.x+R.w-46,R.y+18,56,R.h-20),
    왼위모서리:(c=>crop(real,c.x-16,c.y-16,46,46))(project(g,sideX(g,-1)+8,8)),오른위모서리:(c=>crop(real,c.x-30,c.y-16,46,46))(project(g,sideX(g,1)-8,8)),
    눈:crop(real,eye.x0-10,eye.y0-10,eye.x1-eye.x0+20,eye.y1-eye.y0+20),
    볼:crop(real,Math.min(ch.x0,eye.x0)-12,ch.y0-14,Math.max(ch.x1,eye.x1)-Math.min(ch.x0,eye.x0)+24,ch.y1-ch.y0+28)
  };
}
async function board(file,title,rows){
  const page=await browser.newPage({viewport:{width:1500,height:900}});
  const fig=(src,cap,z=1)=>'<figure><img src="'+src+'" style="zoom:'+z+'"><figcaption>'+cap+'</figcaption></figure>';
  const html='<html lang="ko"><meta charset="utf-8"><style>body{margin:0;background:#e9e8e4;font:14px system-ui,"맑은 고딕";color:#222}main{padding:14px;display:inline-block}h1{font-size:19px;margin:0 0 4px}p{margin:0 0 10px;color:#555}section{display:flex;gap:10px;align-items:flex-start;margin-bottom:12px;background:#fff;padding:8px;border-radius:6px}h2{writing-mode:vertical-rl;font-size:15px;margin:0}figure{margin:0}figcaption{font-size:12px;color:#555}img{display:block;image-rendering:pixelated}.col{display:flex;flex-direction:column;gap:6px}</style><main><h1>'+title+'</h1><p>배율 2.5 · 화면 전체 촬영 뒤 잘라 냄 · 모서리와 볼록 꼭짓점은 3배 확대(화소 그대로)</p>'+
    rows.map(r=>'<section><h2>'+r.name+'</h2>'+fig(b64(r.p.왼옆선),'왼쪽 옆선')+fig(b64(r.p.오른옆선),'오른쪽 옆선')+
      '<div class="col">'+fig(b64(r.p.왼위모서리),'왼쪽 위',3)+fig(b64(r.p.오른위모서리),'오른쪽 위',3)+'</div>'+
      '<div class="col">'+fig(b64(r.p.눈),'눈',2)+fig(b64(r.p.볼),'볼',1.5)+'</div><div class="col" style="max-width:220px;font-size:12px">'+r.note+'</div></section>').join('')+'</main></html>';
  await page.setContent(html);await page.locator('img').evaluateAll(a=>Promise.all(a.map(i=>i.decode())));
  await page.locator('main').screenshot({path:OUT+'/'+file});await page.close();
}
async function uniBoard(file,title,items){
  const page=await browser.newPage({viewport:{width:1500,height:900}});
  const html='<html lang="ko"><meta charset="utf-8"><style>body{margin:0;background:#e9e8e4;font:13px system-ui,"맑은 고딕"}main{padding:14px;display:inline-block}h1{font-size:18px;margin:0 0 8px}.grid{display:flex;flex-wrap:wrap;gap:14px;max-width:1500px}article{background:#fff;padding:6px;border-radius:6px}h2{font-size:13px;margin:0 0 4px}div.p{display:flex;gap:4px}img{display:block;image-rendering:pixelated}p{margin:4px 0 0;max-width:260px}</style><main><h1>'+title+'</h1><div class="grid">'+
    items.map(i=>'<article><h2>'+i.name+'</h2><div class="p"><img src="'+b64(i.l)+'"><img src="'+b64(i.r)+'"></div><p>'+i.note+'</p></article>').join('')+'</div></main></html>';
  await page.setContent(html);await page.locator('img').evaluateAll(a=>Promise.all(a.map(i=>i.decode())));
  await page.locator('main').screenshot({path:OUT+'/'+file});await page.close();
}
async function openAt(ver,clock){
  const ctx=await browser.newContext({viewport:{width:900,height:900},deviceScaleFactor:DPR,locale:'ko-KR'});
  const page=await ctx.newPage(),bad=[];watch(page,bad);if(clock)await fakeClock(page);
  await page.goto(url(ver));await page.locator('#loop').uncheck();await page.selectOption('#view','on');await page.selectOption('#theme','light');
  const dev=page.locator('.device[data-mouth="on"]');await dev.scrollIntoViewIfNeeded();if(clock)await page.clock.runFor(32);else await sleep(100);
  const sbw=await dev.evaluate(d=>{const b=d.querySelector('.sheet-body');return b.offsetWidth-b.clientWidth;});
  return {ctx,page,dev,sbw,bad};
}
async function highres(){
  const result={};
  const modes={
    고정:{poses:[['도리도리','차분'],['돌아서는중','탄력'],['버팀','옆선'],['복귀','복귀']]},
    재생:{poses:[['첫째도리도리',668,'shake'],['둘째도리도리',1692,'shake'],['돌아서는중',2630,'huff'],['버팀',2957,'huff'],['복귀',3552,'huff']]},
    실시간:{poses:[['첫째도리도리',668,'shake'],['둘째도리도리',1692,'shake'],['돌아서는중',2630,'huff'],['버팀',2957,'huff'],['복귀',3552,'huff']]}
  };
  for(const [mode,{poses}] of Object.entries(modes)){
    const shots={};
    for(const ver of ['v10','v11']){
      const {ctx,page,dev,sbw,bad}=await openAt(ver,mode!=='실시간');shots[ver]=[];
      say(mode+' '+ver+' · 평상시 본문 스크롤 막대 폭 '+sbw+'화소');
      if(mode==='고정'){
        await page.locator('#inspect').check();
        for(const [name,key] of poses){
          await page.locator('[data-effect="'+key+'"]').evaluate(el=>{for(let i=0;i<2;i++){el.checked=!el.checked;el.dispatchEvent(new Event('change'));}});
          await page.clock.runFor(32);shots[ver].push({name,...await capture(page,ver,dev,sbw)});
        }
        // 옆선 끔과 대조(같은 버팀 순간)
        await page.locator('[data-effect="옆선"]').evaluate(el=>{el.checked=false;el.dispatchEvent(new Event('change'));});await page.clock.runFor(32);
        shots[ver].push({name:'버팀-옆선끔',...await capture(page,ver,dev,sbw)});
      }else if(mode==='재생'){
        await page.locator('#replay').dispatchEvent('click');let prev=0;
        for(const [name,t,phase] of poses){await page.clock.runFor(t-prev);prev=t;const c=await capture(page,ver,dev,sbw);if(c.g.phase!==phase)throw Error('단계 어긋남 '+name);shots[ver].push({name,...c});}
      }else{
        await page.locator('#slow').check();
        const t0=await page.evaluate(()=>{document.querySelector('#replay').click();return performance.now();});
        for(const [name,t] of poses){
          const late=await page.evaluate(([t0,due])=>new Promise(ok=>{const tick=()=>performance.now()>=t0+due?ok(performance.now()-t0-due):requestAnimationFrame(tick);tick();}),[t0,t/.25]);
          const c=await capture(page,ver,dev,sbw,false);shots[ver].push({name,late:+(late*.25).toFixed(1),...c});
        }
      }
      if(bad.length)say('  오류: '+bad.join(' / '));
      await ctx.close();
    }
    result[mode]=[];
    for(let i=0;i<shots.v11.length;i++){
      const pair=['v10','v11'].map(v=>shots[v][i]),name=pair[1].name,rec={자세:name};
      for(const [v,c] of [['v10',pair[0]],['v11',pair[1]]]){
        const r={각도:+c.g.ang.toFixed(2),단계:c.g.phase,본문:c.g.본문};
        if(c.late!==undefined)r.촬영지연_동작시간밀리초=c.late;
        if(c.uni){r.왼쪽옆선=edgeStats(edges(c.uni,c.g,-1),c.g,-1);r.오른쪽옆선=edgeStats(edges(c.uni,c.g,1),c.g,1);r.스크롤막대색칠=colorCount(c.sb,c.g);r.원본의순색=colorCount(c.real,c.g);}
        r.볼=c.g.cheeks.map(k=>({반지름:+k.반지름.toFixed(2),cx:+k.cx.toFixed(2),cy:+k.cy.toFixed(2),불투명:+k.불투명.toFixed(3)}));
        rec[v]=r;
      }
      result[mode].push(rec);say(mode+' · '+name+' · '+JSON.stringify(rec));
      const note=v=>{const r=rec[v];return v+' · 각도 '+r.각도+'°'+(r.왼쪽옆선?'<br>왼 이차차분 '+r.왼쪽옆선.이차차분평균+' · 잔차 '+r.왼쪽옆선.매끈곡선잔차RMS+'<br>오른 이차차분 '+r.오른쪽옆선.이차차분평균+' · 잔차 '+r.오른쪽옆선.매끈곡선잔차RMS+'<br>부풂 왼 '+r.왼쪽옆선.부풂_CSS화소+' · 오른 '+r.오른쪽옆선.부풂_CSS화소+'px<br>막대 색칠 빨강 '+r.스크롤막대색칠.빨강+' · 초록 '+r.스크롤막대색칠.초록:'')+(r.촬영지연_동작시간밀리초!==undefined?'<br>촬영 지연 '+r.촬영지연_동작시간밀리초+'ms':'');};
      await board('고해상도-'+mode+'-'+(i+1)+'-'+name+'-10차대11차.png',mode+' · '+name+' · 위 10차 / 아래 11차',pair.map((c,j)=>({name:j?'11차':'10차',p:pieces(c),note:note(j?'v11':'v10')})));
    }
    if(mode!=='실시간'){
      const items=[];
      for(let i=0;i<shots.v11.length;i++)for(const v of ['v10','v11']){
        const c=shots[v][i],R=c.g.rim,r=result[mode][i][v];
        items.push({name:v+' · '+c.name,l:crop(c.uni,R.x-8,R.y+20,30,R.h-24),r:crop(c.uni,R.x+R.w-22,R.y+20,30,R.h-24),note:'왼 잔차 '+r.왼쪽옆선.매끈곡선잔차RMS+' / 오른 잔차 '+r.오른쪽옆선.매끈곡선잔차RMS+'<br>부풂 '+r.왼쪽옆선.부풂_CSS화소+' / '+r.오른쪽옆선.부풂_CSS화소+'px'});
      }
      await uniBoard('옆선-균일명암-'+mode+'.png','균일 명암 검사('+mode+') · 흰 바탕 · 검은 유리 · 배율 2.5 기기 화소 그대로',items);
      const sbItems=[];
      for(let i=0;i<shots.v11.length;i++)for(const v of ['v10','v11']){const c=shots[v][i],R=c.g.rim,r=result[mode][i][v];sbItems.push({name:v+' · '+c.name,l:crop(c.sb,R.x+R.w-46,R.y+18,56,R.h-20),r:crop(c.real,R.x+R.w-46,R.y+18,56,R.h-20),note:'왼: 막대를 빨강·초록으로 칠함 / 오른: 원본<br>빨강 '+r.스크롤막대색칠.빨강+' · 초록 '+r.스크롤막대색칠.초록});}
      await uniBoard('스크롤막대-색칠검사-'+mode+'.png','본문 스크롤 막대 색칠 검사('+mode+') · 오른쪽 옆선 부근',sbItems);
    }
  }
  await fs.writeFile(OUT+'/측정-고해상도.json',JSON.stringify(result,null,1));
}

// 눈 · 볼: 10차의 반사점 기본값(끔)만 11차(켬)와 맞추고, 얼굴만 남긴 같은 자세를 화소 단위로 비교한다.
async function faces(){
  const poses=[['첫째도리도리',668],['둘째도리도리',1692],['돌아서는중',2630],['버팀',2957],['복귀',3552]],shots={},out=[];
  for(const ver of ['v10','v11']){
    const {ctx,page,dev,bad}=await openAt(ver,true);shots[ver]=[];
    await page.locator('[data-effect="반사"]').evaluate(el=>{el.checked=true;el.dispatchEvent(new Event('change'));});
    await page.locator('#loop').uncheck();await page.locator('#replay').dispatchEvent('click');let prev=0;
    for(const [name,t] of poses){await page.clock.runFor(t-prev);prev=t;shots[ver].push({name,g:await geometry(dev),face:await grab(page,FACE_ONLY),real:await grab(page)});}
    if(bad.length)say('  오류: '+bad.join(' / '));await ctx.close();
  }
  const items=[];
  for(let i=0;i<poses.length;i++){
    const [a,b]=[shots.v10[i],shots.v11[i]],d=faceDiff(a.face,b.face,b.g);out.push({자세:a.name,...d});say('얼굴만 10차(반사 켬) 대 11차 · '+a.name+' · '+JSON.stringify(d));
    const eye=b.g.eyes.reduce((u,e)=>({x0:Math.min(u.x0,e.x),y0:Math.min(u.y0,e.y),x1:Math.max(u.x1,e.x+e.w),y1:Math.max(u.y1,e.y+e.h)}),{x0:1e9,y0:1e9,x1:-1e9,y1:-1e9});
    const half=(img,left)=>crop(img,left?eye.x0-8:(eye.x0+eye.x1)/2+4,eye.y0-8,(eye.x1-eye.x0)/2+4,eye.y1-eye.y0+16);
    items.push({name:'10차(반사 켬) · '+a.name,l:half(a.real,true),r:half(a.real,false),note:''},{name:'11차 · '+b.name,l:half(b.real,true),r:half(b.real,false),note:'얼굴만 비교 차이 4 초과 '+d.차이4초과+' / '+d.비교화소+'화소'});
  }
  await uniBoard('눈가장자리-10차대11차-반사맞춤.png','눈 가장자리 · 배율 2.5 기기 화소 그대로 · 10차는 반사점만 켜서 맞춤',items);
  await fs.writeFile(OUT+'/측정-눈.json',JSON.stringify(out,null,1));
}

// ── 4. 같은 반응 · 떨림 ───────────────────────────────────────
const SAMPLER=()=>{window.__rec=[];const d=document.querySelector('.device[data-mouth="on"]'),p=d.querySelector('.turning-panel'),gz=d.querySelector('.huff .gaze'),st=document.querySelector('#status');
  (function f(t){const a=Number(p.style.transform.match(/rotateY\(([-.\d]+)/)?.[1]||0),m=(gz.getAttribute('transform')||'').match(/translate\(([-.\de]+)/);
    window.__rec.push([performance.now(),d.dataset.phase,a,m?Number(m[1]):0,st.textContent]);requestAnimationFrame(f);})();};
// 상태 문구가 「도리도리」로 바뀐 프레임부터 다음 반응 직전(최대 동작 시간 1초)까지를 한 반응으로 자른다. scale 은 재생 배속.
function split(rec,scale=1){
  const starts=[];for(let i=0;i<rec.length;i++)if(/도리도리$/.test(rec[i][4])&&(i===0||rec[i-1][4]!==rec[i][4]))starts.push(i);
  return starts.slice(0,2).map((s,j)=>{const t0=rec[s][0],end=starts[j+1]??rec.length,out=[];for(let i=s;i<end&&(rec[i][0]-t0)*scale<=1000;i++)out.push({t:(rec[i][0]-t0)*scale,a:rec[i][2],g:rec[i][3]});return out;});
}
function interp(seq,t,k){for(let i=1;i<seq.length;i++)if(seq[i].t>=t){const a=seq[i-1],b=seq[i],u=(t-a.t)/((b.t-a.t)||1);return a[k]+u*(b[k]-a[k]);}return seq.at(-1)[k];}
function turns(seq,k,dead){let n=0,dir=0;const at=[];for(let i=1;i<seq.length;i++){const d=seq[i][k]-seq[i-1][k];if(Math.abs(d)<dead)continue;const s=Math.sign(d);if(dir&&s!==dir){n++;at.push(Math.round(seq[i-1].t));}dir=s;}return {횟수:n,시각:at};}
// 두 반응을 같은 시각끼리 비교한다. 직접 누름은 프레임 사이에 들어오므로 ±20밀리초 안에서 가장 잘 맞는 어긋남도 함께 찾는다.
function compare(a,b){
  const at=s=>{let da=0,dg=0;const end=Math.min(a.at(-1).t,b.at(-1).t-s);for(let t=Math.max(0,-s);t<=end;t+=1){da=Math.max(da,Math.abs(interp(a,t,'a')-interp(b,t+s,'a')));dg=Math.max(dg,Math.abs(interp(a,t,'g')-interp(b,t+s,'g')));}return {각:+da.toFixed(3),시선:+dg.toFixed(3)};};
  let best={s:0,...at(0)};for(let s=-20;s<=20;s+=.5){const r=at(s);if(r.각<best.각)best={s,...r};}
  return {어긋남없이_최대차:at(0),최적어긋남밀리초:best.s,최적어긋남_최대차:{각:best.각,시선:best.시선}};
}
function shakeStats(seq){
  const a=seq.map(s=>s.a),min=Math.min(...a),max=Math.max(...a);
  const peak=seq[a.indexOf(max)].t,over=Math.min(0,...seq.filter(s=>s.t>peak).map(s=>s.a));
  return {프레임:seq.length,최소각:+min.toFixed(2),최소시각:Math.round(seq[a.indexOf(min)].t),최대각:+max.toFixed(2),최대시각:Math.round(seq[a.indexOf(max)].t),끝각:+a.at(-1).toFixed(3),
    각도방향전환:turns(seq,'a',.003),시선방향전환:turns(seq,'g',.003),정면복귀때반대로넘친각:+over.toFixed(3)};
}
async function jitter(){
  const out={};
  for(const [name,clock,slow] of [['가짜시계',true,false],['실시간 보통',false,false],['실시간 0.25배',false,true]]){
    const {ctx,page,bad}=await openAt('v11',clock);
    if(slow)await page.locator('#slow').check();
    await page.evaluate(SAMPLER);await page.locator('#replay').dispatchEvent('click');
    if(clock)await page.clock.runFor(2600);else await sleep(slow?10500:2700);
    const [a,b]=split(await page.evaluate(()=>window.__rec),slow?.25:1);
    out[name]={첫째:shakeStats(a),둘째:shakeStats(b),두반응:compare(a,b),오류:bad};
    out[name].첫째기록=a.map(s=>[Math.round(s.t*10)/10,+s.a.toFixed(3),+s.g.toFixed(3)]);out[name].둘째기록=b.map(s=>[Math.round(s.t*10)/10,+s.a.toFixed(3),+s.g.toFixed(3)]);
    say(name+' · '+JSON.stringify({첫째:out[name].첫째,둘째:out[name].둘째,두반응:out[name].두반응,오류:bad.length}));
    await ctx.close();
  }
  // 빠른 둘째: 첫 누름 0.2초 뒤 둘째 → 첫 젓기가 끝난 뒤 같은 반응으로 재생되는지
  {
    const {ctx,page,dev,bad}=await openAt('v11',true);
    await page.evaluate(SAMPLER);const box=await dev.boundingBox();
    await page.mouse.click(box.x+35,box.y+16);await page.clock.runFor(200);await page.mouse.click(box.x+35,box.y+16);
    const queued=await page.locator('#status').innerText();await page.clock.runFor(2000);
    const [a,b]=split(await page.evaluate(()=>window.__rec)),k='빠른 둘째(0.2초)';
    out[k]={둘째직후상태:queued,첫째:shakeStats(a),둘째:shakeStats(b),두반응:compare(a,b),오류:bad};
    out[k].첫째기록=a.map(s=>[Math.round(s.t*10)/10,+s.a.toFixed(3),+s.g.toFixed(3)]);out[k].둘째기록=b.map(s=>[Math.round(s.t*10)/10,+s.a.toFixed(3),+s.g.toFixed(3)]);
    say(k+' · '+JSON.stringify({queued,첫째:out[k].첫째,둘째:out[k].둘째,두반응:out[k].두반응,오류:bad.length}));
    await ctx.close();
  }
  await fs.writeFile(OUT+'/측정-같은반응-떨림.json',JSON.stringify(out,null,1));
  // 그래프 한 장
  const page=await browser.newPage({viewport:{width:1100,height:700}});
  await page.setContent('<html lang="ko"><meta charset="utf-8"><body style="margin:0;font:13px system-ui,\'맑은 고딕\'"><canvas id=c width=1080 height=680></canvas></body></html>');
  await page.evaluate(out=>{
    const c=document.querySelector('#c').getContext('2d'),keys=Object.keys(out),cols=['#1b6ef3','#e8590c'];c.fillStyle='#fff';c.fillRect(0,0,1080,680);
    keys.forEach((k,row)=>{const y0=20+row*165,h=140;c.fillStyle='#222';c.fillText(k+' · 파랑 첫째 / 주황 둘째 · 회전각(굵게) · 시선(가늘게 ×0.5)',60,y0+10);
      c.strokeStyle='#ccc';c.beginPath();c.moveTo(60,y0+h/2+5);c.lineTo(1060,y0+h/2+5);c.stroke();
      for(const v of [-5,5]){c.fillStyle='#888';c.fillText(v+'°',30,y0+h/2+5-v*12);}
      [out[k].첫째기록,out[k].둘째기록].forEach((s,i)=>{for(const [key,w,sc] of [[1,2.2,12],[2,1,6]]){c.strokeStyle=cols[i];c.lineWidth=w;c.globalAlpha=key===1?.85:.55;c.beginPath();s.forEach((p,j)=>{const x=60+p[0],y=y0+h/2+5-p[key]*sc;j?c.lineTo(x,y):c.moveTo(x,y);});c.stroke();}c.globalAlpha=1;});
      c.fillStyle='#888';for(let t=0;t<=1000;t+=100)c.fillText(t+'',56+t,y0+h+12);});
  },out);
  await page.locator('#c').screenshot({path:OUT+'/같은반응-회전각-시선-그래프.png'});await page.close();
}

// ── 5. 평상시 조작 ───────────────────────────────────────────
async function operate(){
  const ctx=await browser.newContext({viewport:{width:900,height:900},deviceScaleFactor:2,locale:'ko-KR'});
  const page=await ctx.newPage(),bad=[];watch(page,bad);
  await page.goto(url('v11'));await page.locator('#loop').uncheck();await page.selectOption('#view','on');
  const dev=page.locator('.device[data-mouth="on"]');await dev.scrollIntoViewIfNeeded();await sleep(300);
  const box=await dev.boundingBox(),outside=()=>page.mouse.click(box.x+35,box.y+16);
  const state=()=>dev.evaluate(d=>{const b=d.querySelector('.sheet-body');return {단계:d.dataset.phase,상태:document.querySelector('#status').textContent,overflowY:getComputedStyle(b).overflowY,막대폭:b.offsetWidth-b.clientWidth,inert:b.inert,scrollTop:Math.round(b.scrollTop),내용높이:b.scrollHeight,보이는높이:b.clientHeight,열림:d.querySelector('.sheet').open,다시열기보임:!d.querySelector('.reopen').hidden,받침변형:d.querySelector('.mount').style.transform};});
  const rows=[],log=(k,v)=>{rows.push([k,v]);say(k+' · '+JSON.stringify(v));};
  const shot=async name=>{const b=await dev.boundingBox();await page.screenshot({path:OUT+'/'+name,clip:{x:b.x,y:b.y,width:b.width,height:b.height},scale:'device'});};
  const waitIdle=async(ms=8000)=>{const t=Date.now();while(Date.now()-t<ms){if((await state()).단계==='idle')return true;await sleep(50);}return false;};
  log('처음 평상시',await state());await shot('조작-1-처음-스크롤막대.png');
  // 표정 한 바퀴(실제 바깥 누름 세 번)
  await outside();await sleep(300);await outside();await sleep(300);await outside();await sleep(120);
  log('셋째 직후(표정 중)',await state());
  log('표정 끝 복귀',{복귀:await waitIdle(),...await state()});await shot('조작-2-흥끝난뒤-스크롤막대.png');
  // 곡 목록 열고 휠 스크롤
  await dev.locator('.egg-bar').click();await sleep(200);
  const body=await dev.locator('.sheet-body').boundingBox();await page.mouse.move(body.x+body.width/2,body.y+body.height/2);
  await page.mouse.wheel(0,120);await sleep(400);log('목록 열고 휠 120',await state());await shot('조작-3-목록스크롤.png');
  await page.mouse.wheel(0,-400);await sleep(300);await dev.locator('.egg-bar').click();await sleep(200);
  // 손잡이 끌기
  const head=await dev.locator('.sheet-head').boundingBox(),hx=head.x+head.width*.35,hy=head.y+12;
  await page.mouse.move(hx,hy);await page.mouse.down();for(let i=1;i<=10;i++){await page.mouse.move(hx,hy+i*7);await sleep(16);}
  log('손잡이 70px 끌기 중',await state());await page.mouse.up();await sleep(60);log('손잡이 놓은 직후',await state());
  log('끌기 반응 끝',{복귀:await waitIdle(),'받침변형_0.6초뒤':(await sleep(600),(await state()).받침변형),...await state()});
  // 닫기 · 다시 열기
  await sleep(1600);await dev.locator('[data-close]').click();await sleep(700);log('닫기 버튼',await state());
  await dev.locator('.reopen').click();await sleep(200);log('다시 열기',await state());
  // 표정 중 닫기
  await outside();await sleep(250);await outside();await sleep(250);await outside();await sleep(250);
  const mid=await state();await dev.locator('[data-close]').click();await sleep(700);log('표정 중 닫기',{닫기전단계:mid.단계,...await state()});
  await dev.locator('.reopen').click();await sleep(200);await outside();await sleep(80);log('다시 연 뒤 첫 누름',await state());await waitIdle();
  // 1.5초 안 · 밖
  await sleep(1700);const seqIn=[];for(let i=0;i<3;i++){await outside();await sleep(60);seqIn.push((await state()).상태);await sleep(i<2?1300:0);}
  log('1.3~1.4초 간격 세 번(안)',seqIn);await waitIdle();
  await sleep(1700);const seqOut=[];for(let i=0;i<3;i++){await outside();await sleep(60);seqOut.push((await state()).상태+' / '+(await state()).단계);await sleep(1700);}
  log('1.76초 간격 세 번(밖)',seqOut);
  await sleep(500);const seqFast=[];for(let i=0;i<3;i++){await outside();await sleep(40);seqFast.push((await state()).상태);await sleep(110);}
  log('0.15초 간격 세 번',seqFast);await waitIdle();
  await sleep(1700);await outside();await sleep(200);await outside();await sleep(1700);await outside();await sleep(60);log('둘 누르고 1.7초 쉰 뒤 셋째',(await state()).상태);
  log('콘솔 오류',bad);
  await fs.writeFile(OUT+'/측정-평상시조작.json',JSON.stringify(rows,null,1));await ctx.close();
}

try{
  if(what==='오류')await errors();else if(what==='고해상도')await highres();else if(what==='떨림')await jitter();else if(what==='눈')await faces();else if(what==='조작')await operate();
  else throw Error('알 수 없는 항목 '+what);
}finally{await browser.close();await fs.writeFile(OUT+'/측정-'+what+'.txt',lines.join('\n')+'\n');}
