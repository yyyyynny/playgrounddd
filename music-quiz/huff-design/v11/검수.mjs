import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {pathToFileURL} from 'node:url';

function crop(PNG,screen,x,y,width,height,dpr){
  const w=Math.round(width*dpr),h=Math.round(height*dpr);
  const left=Math.max(0,Math.min(screen.width-w,Math.round(x*dpr))),top=Math.max(0,Math.min(screen.height-h,Math.round(y*dpr)));
  const image=new PNG({width:w,height:h});PNG.bitblt(screen,image,left,top,w,h,0,0);
  return PNG.sync.write(image).toString('base64');
}
function shape(device){
  return device.evaluate(d=>{
    const box=d.getBoundingClientRect(),s=d.querySelector('.sheet').getBoundingClientRect(),panel=d.querySelector('.turning-panel'),rim=d.querySelector('.glass-rim path'),svg=d.querySelector('.face-set svg');
    const angle=Number(panel.style.transform.match(/rotateY\(([-.\d]+)/)?.[1]||0)*Math.PI/180,p=parseFloat(d.querySelector('.sheet').style.getPropertyValue('--huff-p'));
    const w=s.width,h=s.height,pad=Math.min(10.5,w*.035),r=Math.min(26,w*.09);
    const project=(x,y)=>{const u=x-w/2,q=1+u*Math.sin(angle)/p;return [s.x+w/2+u*Math.cos(angle)/q,s.bottom+(y-h)/q];};
    const crest=h/2+(62.84-50)*svg.clientWidth/160;
    const tips=[project(pad+r*.31,r*.22),project(w-pad-r*.31,r*.22),project(pad,crest),project(w-pad,crest)];
    const poly=[],len=rim.getTotalLength(),mat=rim.getScreenCTM();
    for(let i=0,n=Math.ceil(len/1.4);i<=n;i++){const pt=rim.getPointAtLength(i*len/n).matrixTransform(mat);poly.push([pt.x,pt.y]);}
    return {x:box.x,y:box.y,w:box.width,h:box.height,tips,poly,angle,phase:d.dataset.phase};
  });
}
function sampleOutside(screen,empty,geometry,dpr){
  const {poly}=geometry,seen=new Set();let mismatch=0,total=0,maximum=0;
  for(let i=1;i<poly.length;i++){
    const [x0,y0]=poly[i-1].map(n=>n*dpr),[x1,y1]=poly[i].map(n=>n*dpr);
    const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy);if(len<.01)continue;
    for(let j=0;j<Math.ceil(len);j++)for(let dist=3;dist<=8;dist++){
      const t=(j+.5)/Math.ceil(len),x=Math.floor(x0+t*dx+(dist+.8*dpr)*dy/len),y=Math.floor(y0+t*dy-(dist+.8*dpr)*dx/len);
      if(x<0||x>=screen.width||y<0||y>=screen.height||y>(geometry.y+geometry.h-3)*dpr)continue;
      const idx=y*screen.width+x;if(seen.has(idx))continue;seen.add(idx);
      const off=4*idx,difference=Math.max(...[0,1,2].map(c=>Math.abs(screen.data[off+c]-empty.data[off+c])));
      total++;maximum=Math.max(maximum,difference);if(difference>4)mismatch++;
    }
  }
  return {mismatch,total,maximum};
}
async function switchValue(page,key,value){
  await page.locator('[data-effect="'+key+'"]').evaluate((el,v)=>{el.checked=v;el.dispatchEvent(new Event('change'));},value);
}
const asImage=(pic,alt)=>'<img alt="'+alt+'" src="data:image/png;base64,'+pic+'">';
const sheetFile=(folder,v)=>pathToFileURL(path.join(folder,'..',v,'proposals.html')).href;

export async function rimAudit(context,folder,bundle){
 const {PNG}=bundle,rows=[],photos=[];let tested=0,errors=0,sampled=0,maxDiff=0;
 for(const dpr of [1,2,3,2.5]){
   const c=await context.browser().newContext({viewport:{width:810,height:680},deviceScaleFactor:dpr,offline:true,locale:'ko-KR'});
   try{const page=await c.newPage(),faults=[];page.on('pageerror',e=>faults.push(e.message));
    await page.clock.install({time:new Date(2026,0,1)});await page.clock.pauseAt(new Date(2026,0,1,0,1));
    if(dpr===2.5){
      for(const ver of ['v10','v11'])for(const key of ['차분','옆선']){
        await page.goto(sheetFile(folder,ver));await page.locator('#loop').uncheck();await page.selectOption('#view','on');await page.locator('#inspect').check();await switchValue(page,key,true);
        const dev=page.locator('.device').first();await dev.scrollIntoViewIfNeeded();await page.clock.runFor(32);
        const g=await shape(dev),screen=PNG.sync.read(await page.screenshot({scale:'device'}));
        const squares=g.tips.map(([x,y],i)=>crop(PNG,screen,x-18,y-(i<2?18:43),36,i<2?38:86,dpr));
        const [cx,cy]=g.tips[3],rect={x:2*Math.floor((cx-18)/2),y:2*Math.floor((cy-43)/2),width:36,height:86};
        const part=PNG.sync.read(await page.screenshot({clip:rect,scale:'device'})),full=PNG.sync.read(Buffer.from(crop(PNG,screen,rect.x,rect.y,rect.width,rect.height,dpr),'base64'));
        assert.equal(full.width,part.width);assert.equal(full.height,part.height);let crossed=0;
        for(let k=0;k<part.data.length;k+=4)if([0,1,2].some(c=>Math.abs(part.data[k+c]-full.data[k+c])>4))crossed++;
        console.log(ver+' '+key+' · 부분 촬영과 전체 촬영의 오른쪽 옆선 차이 '+crossed+'/'+(full.width*full.height)+'화소');
        photos.push('<article><h3>'+ver+' · '+(key==='차분'?'첫 거절':'돌아서 버팀')+'</h3><div>'+squares.map((s,i)=>'<figure>'+asImage(s,'경계 확대')+'<figcaption>'+['왼쪽 위','오른쪽 위','왼쪽 볼','오른쪽 볼'][i]+'</figcaption></figure>').join('')+'</div></article>');
      }
    }else{
      for(const theme of ['light','dark'])for(const mouth of ['on','off'])for(const speed of [1,.25])for(const hull of [true,false]){
        await page.goto(sheetFile(folder,'v11'));await page.selectOption('#view',mouth);await page.selectOption('#theme',theme);await page.locator('#slow').setChecked(speed===.25);
        await switchValue(page,'옆선',hull);await page.locator('#loop').uncheck();
        const dev=page.locator('.device[data-mouth="'+mouth+'"]');await dev.scrollIntoViewIfNeeded();
        await page.locator('#replay').dispatchEvent('click');
        const pictures=[];let previous=0;
        for(const [index,t] of [668,1692,2630,2957,3536].entries()){
          await page.clock.runFor((t-previous)/speed);previous=t;
          const g=await shape(dev);assert.equal(g.phase,index<2?'shake':'huff');
          const screen=PNG.sync.read(await page.screenshot({scale:'device'}));
          const hidden=await page.addStyleTag({content:'.sheet{visibility:hidden!important}'});
          const empty=PNG.sync.read(await page.screenshot({scale:'device'}));await hidden.evaluate(e=>e.remove());
          const stat=sampleOutside(screen,empty,g,dpr);errors+=stat.mismatch;sampled+=stat.total;maxDiff=Math.max(maxDiff,stat.maximum);
          assert(stat.total>1200&&stat.mismatch/stat.total<.0015,'판 밖에 칠이 남았습니다. '+JSON.stringify({theme,mouth,speed,hull,dpr,t,stat}));
          tested++;
          pictures.push('<td>'+g.tips.map(([x,y],i)=>asImage(crop(PNG,screen,x-14,y-(i<2?15:23),28,i<2?32:48,dpr),'옆선과 모서리')).join('')+'</td>');
        }
        const label=[dpr+'배율',theme==='dark'?'다크':'라이트',mouth==='on'?'입 있음':'입 없음',speed+'배',hull?'옆선 켬':'옆선 끔'].join(' · ');
        rows.push('<tr><th>'+label+'</th>'+pictures.join('')+'</tr>');
      }
      console.log('전체 화면 검수 배율 '+dpr+' 완료');
    }
    assert.deepEqual(faults,[]);
   }finally{await c.close();}
 }
 assert.equal(tested,240);console.log('전체 화면 '+tested+'장 · 판 밖 차이 '+errors+'/'+sampled+'화소 · 최대 채널 차이 '+maxDiff);
 return '<h2>이전판과 이번 판 · 배율 2.5</h2><p>전체 화면 촬영 뒤 같은 위치를 잘랐다.</p><div class="before-after">'+photos.join('')+'</div><h2>양옆과 위 모서리 · 240장 검수</h2><p>각 칸의 왼쪽부터 왼쪽 위, 오른쪽 위, 왼쪽 볼, 오른쪽 볼. 판 밖 3~8 기기 화소 띠에서 색 차이 4 초과 '+errors+' / '+sampled+'화소.</p><table class="rim-table"><thead><tr><th>촬영 조건</th>'+['첫 거절','둘째 거절','돌아서기','버팀','복귀'].map(v=>'<th>'+v+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table>';
}
async function encode(frames,w,h,folder,temp,name){
 const cache=process.env.PLAYWRIGHT_BROWSERS_PATH||path.join(process.env.LOCALAPPDATA||'','ms-playwright');
 const dirs=(await fs.readdir(cache)).filter(n=>/^ffmpeg-\d+$/.test(n)).sort((a,b)=>Number(b.slice(7))-Number(a.slice(7)));
 const exe=process.env.FFMPEG_PATH||path.join(cache,dirs[0],process.platform==='win32'?'ffmpeg-win64.exe':process.platform==='darwin'?'ffmpeg-mac':'ffmpeg-linux');
 const out=path.join(temp,name),proc=spawn(exe,['-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','pipe:0','-an','-c:v','libvpx-vp9','-crf','14','-b:v','0','-deadline','realtime','-cpu-used','6','-pix_fmt','yuv420p',out],{windowsHide:true,stdio:['pipe','ignore','pipe']});
 let err='';proc.stderr.on('data',b=>err+=b);proc.stdin.on('error',()=>{});const done=new Promise((yes,no)=>{proc.once('error',no);proc.once('exit',v=>v===0?yes():no(Error('비교 영상 저장 실패 '+err)));});
 for(const frame of frames)proc.stdin.write(frame);proc.stdin.end();await done;await fs.copyFile(out,path.join(folder,name));return [w,h];
}
export async function effectFilm(context,folder,temp,bundle){
 const {PNG}=bundle,opts=[['반사','광원을 따르는 반사점'],['탄력','눈의 탄력'],['입선','한쪽 물결 입선']];
 const c=await context.browser().newContext({viewport:{width:580,height:638},deviceScaleFactor:2,offline:true,locale:'ko-KR'});
 try{
  const p=await c.newPage();await p.clock.install({time:new Date(2026,0,1)});await p.clock.pauseAt(new Date(2026,0,1,0,1));
  const html=await fs.readFile(path.join(folder,'proposals.html'),'utf8'),faults=[];p.on('pageerror',e=>faults.push(e.message));
  await p.setContent('<html lang="ko"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#f8f7f5;font:600 13px system-ui;color:#373640}h1{font-size:17px;margin:5px 8px}main{display:grid;grid-template-columns:1fr 1fr;gap:2px 4px;padding:0 4px}figure{margin:0}figcaption{padding:2px 5px}iframe{width:100%;height:175px;display:block;border:0}</style><h1>같은 순간 · 왼쪽 끔 / 오른쪽 켬</h1><main></main></html>');
  await p.evaluate(async({html,opts})=>{
   const slots=[];for(const [key,title] of opts)for(const on of [0,1]){
    const fig=document.createElement('figure'),cap=document.createElement('figcaption'),f=document.createElement('iframe');
    f.name=key+on;cap.textContent=title+' · '+(on?'켬':'끔');fig.append(cap,f);document.querySelector('main').append(fig);
    slots.push(new Promise(ok=>f.onload=ok));
    f.srcdoc=html.replace('</head>','<style>html,body,main{padding:0!important;margin:0!important;overflow:hidden}.intro,.choices,.player-head,.view-tools,.compare,.notes,.readout,figcaption{display:none!important}.pair,figure,.device{width:100%!important;max-width:none!important;margin:0!important}.device{height:175px!important;border-radius:6px!important}.pair{display:block!important}.face-set svg{width:82%!important}</style></head>');
   }await Promise.all(slots);
  },{html,opts});
  const frames=p.frames().filter(f=>f!==p.mainFrame());assert.equal(frames.length,6);
  for(const f of frames)await f.evaluate(()=>{
    const key=window.name.slice(0,-1),sel=document.querySelector('[data-effect="'+key+'"]');sel.checked=window.name.endsWith('1');sel.dispatchEvent(new Event('change'));document.querySelector('#replay').click();
  });
  const movie=[],stills=[],trace=[];let prev=0;
  for(let i=0;i<123;i++){
    const t=Math.round(i*1000/30);await p.clock.runFor(t-prev);prev=t;
    movie.push(await p.screenshot({scale:'device',type:'jpeg',quality:96}));
    if([79,83,89,95,105].includes(i))stills.push({t,image:(await p.screenshot({scale:'device'})).toString('base64')});
    if(t>=2448&&t<3848){
      const row=await p.evaluate(()=>[...document.querySelectorAll('iframe')].map(f=>{
        const d=f.contentDocument.querySelector('.device'),spark=d.querySelector('.spark'),g=d.querySelector('.eye'),mouth=d.querySelector('.mouth'),ctm=spark.getScreenCTM(),center=new DOMPoint(spark.cx.baseVal.value,spark.cy.baseVal.value).matrixTransform(ctm);
        const eye=g.getBoundingClientRect(),lip=mouth.getBoundingClientRect();return [center.x,center.y,eye.width,eye.height,lip.width,lip.height];
      }));trace.push(row);
    }
  }
  assert(trace.length>=40);const delta=trace.map(a=>a[1][0]-a[0][0]);
  const max=a=>Math.max(...a.map(Math.abs));console.log('표정 대조 · 반사점 보정 최대 '+max(delta).toFixed(3)+'화소, 프레임 사이 최대 변화 '+max(delta.slice(1).map((v,i)=>v-delta[i])).toFixed(3)+'화소, 눈 탄력 높이 차이 '+max(trace.map(a=>a[3][3]-a[2][3])).toFixed(3)+'화소, 입선 높이 차이 '+max(trace.map(a=>a[5][5]-a[4][5])).toFixed(3)+'화소');
  const name='표정-켬끔-두배.webm';await encode(movie,1160,1276,folder,temp,name);const bytes=await fs.readFile(path.join(folder,name));
  const board=await c.newPage();await board.setViewportSize({width:1712,height:860});
  const decoded=await board.evaluate(async b64=>{
   const vid=document.createElement('video');vid.src='data:video/webm;base64,'+b64;vid.muted=true;await new Promise((ok,no)=>{vid.onloadeddata=ok;vid.onerror=no;});const out=[];
   for(const t of [2.63,2.97,3.17]){await new Promise(ok=>{vid.onseeked=ok;vid.currentTime=t;});const ca=document.createElement('canvas');ca.width=vid.videoWidth;ca.height=vid.videoHeight;ca.getContext('2d').drawImage(vid,0,0);out.push(ca.toDataURL('image/png'));}return {w:vid.videoWidth,h:vid.videoHeight,out};
  },bytes.toString('base64'));assert.deepEqual([decoded.w,decoded.h],[1160,1276]);
  await board.setContent('<html lang="ko"><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;color:#222332;font:16px system-ui;background:#f8f7f5}main{padding:16px}h1,h2,p{margin:0 0 9px}section{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}figure{margin:0}img{width:100%;display:block}figcaption{margin-bottom:3px}</style><main><h1>표정 세 가지 · 배율 2</h1><p>각 순간에서 해당 항목만 다릅니다. 위는 저장 영상의 복호화 결과, 아래는 브라우저 전체 화면의 무손실 프레임입니다.</p><section>'+decoded.out.map((s,i)=>'<figure><figcaption>영상 '+[2.63,2.97,3.17][i]+'초</figcaption><img src="'+s+'"></figure>').join('')+'</section><h2>무손실 프레임</h2><section>'+stills.map(s=>'<figure><figcaption>'+s.t+'밀리초</figcaption>'+asImage(s.image,'켬·끔')+'</figure>').join('')+'</section></main>');
  await board.locator('img').evaluateAll(a=>Promise.all(a.map(i=>i.decode())));await board.locator('main').screenshot({path:path.join(folder,'표정-켬끔-비교.png'),scale:'css'});
  assert.deepEqual(faults,[]);console.log('배율 2 비교 영상과 정지 프레임을 저장했습니다.');
 }finally{await c.close();}
}
