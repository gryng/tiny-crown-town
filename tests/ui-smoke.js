// 画面の通しテスト（Playwright）。ブラウザで実際に開いて、主な画面を順にたどり、エラーが出ないかを見る。
//   node tests/ui-smoke.js           … PC（1280×800）とスマホ（390×844）の両方
// 必要なもの：npm install（playwright と three）と npx playwright install chromium
// three が入っていれば、CDN のかわりにそれを使うので、ネットがなくても町の3Dまで確かめられる
// 画面写真は tests/out/ に保存する（目で見て確かめる用。リポジトリには入れない）
// 使う開発用の入口（window.__tct）：S skip(n) end() rep() … ファイルを分けても残すこと
const {chromium}=require('playwright'), path=require('path'), fs=require('fs'), http=require('http');
const ROOT=path.join(__dirname,'..'), OUT=path.join(__dirname,'out'); fs.mkdirSync(OUT,{recursive:true});
const MIME={'.html':'text/html;charset=utf-8','.js':'application/javascript;charset=utf-8','.css':'text/css;charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.png':'image/png'};
function startServer(){
  return new Promise(res=>{
    const srv=http.createServer((req,r)=>{
      const u=decodeURIComponent((req.url||'/').split('?')[0]);
      const fp=path.join(ROOT,u==='/'?'index.html':u);
      if(!fp.startsWith(ROOT)||!fs.existsSync(fp)||fs.statSync(fp).isDirectory()){r.writeHead(404); r.end(); return;}
      r.writeHead(200,{'Content-Type':MIME[path.extname(fp)]||'application/octet-stream'});
      fs.createReadStream(fp).pipe(r);
    });
    srv.listen(0,'127.0.0.1',()=>res({srv,url:`http://127.0.0.1:${srv.address().port}/index.html`}));
  });
}
let URL_='';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function run(W,H){
  const b=await chromium.launch(), ctx=await b.newContext({viewport:{width:W,height:H}}), p=await ctx.newPage(), errs=[], steps=[];
  let threeDir=null; for(const d of [path.join(__dirname,'..','node_modules','three'),...(process.env.NODE_PATH||'').split(path.delimiter).filter(Boolean).map(x=>path.join(x,'three'))])if(!threeDir&&fs.existsSync(path.join(d,'build','three.module.js')))threeDir=d;
  if(threeDir)await p.route(/cdn\.jsdelivr\.net\/npm\/three@[^/]+\//,r=>{const u=r.request().url().replace(/^.*?three@[^/]+\//,''); r.fulfill({path:path.join(threeDir,u),contentType:'application/javascript'});});
  p.on('pageerror',e=>errs.push(e.message)); let no3d=false; p.on('console',m=>{const t=m.text(); if(m.type()!=='error'||/Failed to load resource|net::/.test(t))return; if(/three/.test(t)&&/fetch|import/i.test(t)){no3d=true; return;} errs.push('console: '+t);});
  const shot=n=>p.screenshot({path:path.join(OUT,`${W}-${n}.png`)});
  const step=async(name,fn)=>{try{await fn(); steps.push('✓ '+name);}catch(e){steps.push('✗ '+name+'：'+e.message.split('\n')[0]);}};
  const click=sel=>p.evaluate(s=>{const el=document.querySelector(s); if(!el)throw new Error(s+' がない'); el.click();},sel);
  const visible=sel=>p.evaluate(s=>{const el=document.querySelector(s); return !!el&&!el.hidden&&el.getClientRects().length>0;},sel);
  const tapCards=async()=>{for(let i=0;i<12;i++){const c=await p.evaluate(()=>[...document.querySelectorAll('.daycard')].find(x=>!x.hidden)?.id||null); if(!c)return; await p.evaluate(id=>{const el=document.getElementById(id); el.click(); el.click();},c); await wait(900);}};
  await step('タイトルが出る',async()=>{await p.goto(URL_); await wait(1200); if(!await visible('#titleModal'))throw new Error('タイトルが見えない'); await shot('title');});
  await step('あそびかたを開いて閉じる',async()=>{await click('#howBtn'); await wait(300); if(!await visible('#howWin'))throw new Error('開かない'); await shot('how'); await click('#howClose');});
  await step('はじめる → 冒険者の紹介 → 指示の画面',async()=>{await click('#startBtn'); await wait(1500); await tapCards(); await wait(800); if(!await visible('#reportModal'))throw new Error('指示の画面が出ない'); await shot('orders');});
  await step('依頼を貼って1日をはじめる',async()=>{await p.evaluate(()=>{const b=document.querySelector('[data-qadd]'); if(b)b.click();}); await wait(400); await click('#go'); await wait(1500); await shot('day');});
  await step('1日を終えて報告書を読む',async()=>{await p.evaluate(()=>window.__tct.skip(1)); await wait(1500); await click('#skipRep').catch(()=>{}); await wait(2500); await p.evaluate(()=>{const m=document.getElementById('reportModal'); m.scrollTop=m.scrollHeight;}); await wait(5000); await shot('report'); if(!await visible('#next1'))throw new Error('「あすの指示へ」が出ない');});
  await step('あすの指示へ',async()=>{await click('#next1'); await wait(1500); await tapCards(); if(!await visible('#go'))throw new Error('指示の画面が出ない');});
  await step('魔物の記録帳',async()=>{await p.evaluate(()=>{document.getElementById('reportModal').hidden=true;}); await click('#bookBtn'); await wait(500); if(!await visible('#bookModal'))throw new Error('開かない'); await shot('book'); await p.keyboard.press('Escape'); await wait(300); if(await visible('#bookModal'))throw new Error('Escで閉じない');});
  await step('続きから（保存と読み込み）',async()=>{await p.evaluate(()=>window.__tct.skip(1)); await wait(1500); await p.reload(); await wait(1200); if(!await visible('#contBtn'))throw new Error('「続きから」が出ない'); await click('#contBtn'); await wait(2000); if(!await visible('#reportModal'))throw new Error('報告書が出ない');});
  await step('南の洞窟を攻略したところから',async()=>{await p.reload(); await wait(1200); await click('#ch2Btn'); await wait(3000); if(!await visible('#reportModal'))throw new Error('報告書が出ない'); await shot('ch2');});
  await step('エンディング',async()=>{await p.evaluate(()=>{window.__tct.S.ending={day:99}; window.__tct.end();}); await wait(6000); await shot('ending1'); await click('#ecSkip'); await wait(15000); await shot('ending2'); if(!await visible('#ecTitle'))throw new Error('「タイトルへ」が出ない');});
  await b.close(); if(no3d)steps.push('△ 3D表示のライブラリ（three.js）を読み込めなかった。ネットにつながらない環境では、町の3Dなしで確かめたことになる'); return {steps,errs};
}
(async()=>{let bad=0; const {srv,url}=await startServer(); URL_=url;
  try{for(const [W,H] of [[1280,800],[390,844]]){const {steps,errs}=await run(W,H); console.log(`\n== ${W}×${H}\n`+steps.join('\n')+(errs.length?'\nエラー：\n'+errs.join('\n'):'\nエラーなし')); bad+=steps.filter(s=>s.startsWith('✗')).length+errs.length;}}
  finally{srv.close();}
  console.log(bad?`\n✗ 問題 ${bad} 件`:'\n✓ すべて通りました'); process.exit(bad?1:0);})();
