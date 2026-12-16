// 다시 만든 시연 영상을 브라우저로 열어 해상도 · 길이를 읽고 다섯 순간을 꺼내 한 장으로 저장한다.
import fs from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const S='C:/Users/USER/AppData/Local/Temp/claude/s/558214619586/scratchpad';
process.env.TEMP=process.env.TMP=S+'/검수작업-임시';
const pw=await import(pathToFileURL('C:/projects/ence/node_modules/playwright-core/index.mjs').href);
const b=await pw.chromium.launch({headless:true});
try{
  const page=await b.newPage({viewport:{width:1400,height:900}});
  const bytes=(await fs.readFile(S+'/codex-face/v11/흥-11차-시연-두배.webm')).toString('base64');
  const info=await page.evaluate(async b64=>{
    const v=document.createElement('video');v.muted=true;v.src='data:video/webm;base64,'+b64;
    await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(Error('영상 열기 실패'));});
    const frames=[];
    for(const t of [.67,1.69,2.63,2.96,3.55]){await new Promise(ok=>{v.onseeked=ok;v.currentTime=t;});const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);frames.push([t,c.toDataURL('image/png')]);}
    // 끝까지 재생하며 실제로 그려진 프레임 수를 센다
    v.currentTime=0;await new Promise(ok=>v.onseeked=ok);let n=0;
    await new Promise(ok=>{const cb=()=>{n++;if(!v.ended)v.requestVideoFrameCallback(cb);};v.requestVideoFrameCallback(cb);v.onended=ok;v.playbackRate=.5;v.play();});
    return {w:v.videoWidth,h:v.videoHeight,duration:v.duration,painted:n,frames};
  },bytes);
  console.log(JSON.stringify({해상도:info.w+'×'+info.h,길이초:info.duration,재생중그려진프레임:info.painted}));
  await page.setContent('<html lang="ko"><meta charset="utf-8"><style>body{margin:0;font:14px system-ui,"맑은 고딕";background:#eee}main{padding:10px;display:inline-block}div{display:flex;gap:8px}img{width:440px;display:block}</style><main><h3 style="margin:0 0 6px">다시 만든 흥-11차-시연-두배.webm 을 다시 열어 꺼낸 순간 · '+info.w+'×'+info.h+' · '+info.duration.toFixed(3)+'초</h3><div>'+info.frames.map(([t,s])=>'<figure style="margin:0"><img src="'+s+'"><figcaption>'+t+'초</figcaption></figure>').join('')+'</div></main></html>');
  await page.locator('img').evaluateAll(a=>Promise.all(a.map(i=>i.decode())));
  await page.locator('main').screenshot({path:S+'/codex-face/v11-클로드검수/시연영상-다시열어-꺼낸-순간.png'});
}finally{await b.close();}
