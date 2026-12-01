import { AREAS, BUILD, INTRO, PP, RES, count, first, jobName, next, rankUnlocks } from '../sim/index.js';
import { $, RM, state } from './state.js';
import { faceURL, openOrders, openReport } from './report.js';
import { saveGame } from './save.js';

// 画面の切りかえ：金の王冠の幕がさっと閉じて、開く
let veilBusy=false;
export function transit(fn){
  const v=$('veil'); if(RM||!v||veilBusy){fn(); return;}
  veilBusy=true; v.hidden=false; v.className='veil in';
  setTimeout(()=>{try{fn();}finally{v.className='veil out'; setTimeout(()=>{v.hidden=true; v.className='veil'; veilBusy=false;},420);}},300);
}
// 全画面カード：タップ・キー・時間経過のどれかで次へ
let cardTimer=null;
export function playCard(c,ms,next,say){
  c.querySelectorAll('.sky,.sun,.ln,.letter,.stars').forEach(el=>{el.style.animation='none'; void el.offsetWidth; el.style.animation='';});
  c.hidden=false;
  const el=say&&c.querySelector(say[0]); let pending=false;
  if(el){el.textContent=''; el._done=false; pending=true; clearTimeout(c._st); c._st=setTimeout(()=>{pending=false; typeInto(el,say[1]);},RM?0:700);}
  let done=false; const go=()=>{if(done)return;
    if(el&&pending){clearTimeout(c._st); pending=false; el.textContent=say[1]; el._full=say[1]; el._done=true; return;} // まだ話し始める前：全文を出すだけ
    if(el&&typeFinish(el))return; // 話している途中：全文を出すだけ
    done=true; clearTimeout(cardTimer); clearTimeout(c._st); c.removeEventListener('click',go); document.removeEventListener('keydown',key); transit(()=>{c.hidden=true; next();});};
  const key=e=>{if(e.key==='Enter'||e.key===' '||e.key==='Escape'){e.preventDefault(); go();}};
  c.addEventListener('click',go); document.addEventListener('keydown',key);
  if(ms)cardTimer=setTimeout(go,ms);
}
// 秘書のせりふを1文字ずつ
export function typeInto(el,text,speed=40){
  if(el._typ)clearInterval(el._typ); const ch=[...text]; el._full=text; el._done=false; el.textContent='';
  if(RM||!ch.length){el.textContent=text; el._done=true; return 0;}
  const t0=performance.now(); el._typ=setInterval(()=>{const i=Math.min(ch.length,1+Math.floor((performance.now()-t0)/speed)); el.textContent=ch.slice(0,i).join(''); if(i>=ch.length){clearInterval(el._typ); el._typ=null; el._done=true;}},20); // 経過時間で進める（重い場面でも遅れない）
  return ch.length*speed;
}
export function typeFinish(el){ if(el&&el._typ){clearInterval(el._typ); el._typ=null; el.textContent=el._full; el._done=true; return true;} return false; }
// 0. 一日の終わり「今日の活動終了。報告書を受け取った」
export function showDuskCard(){
  const rep=state.S.lastReport; $('ddSmall').textContent=`${rep?rep.day:state.S.day}日目 · 日が暮れた`;
  const say=rep&&rep.final?'王様……！ 影の王を、討ち果たしました！ 報告書をどうぞ':rep&&rep.cleared?`王様、${rep.cleared.name}の親玉を討ち取りました！ 報告書をどうぞ`:rep&&rep.hl&&rep.hl[0]&&rep.hl[0].big?`王様、きょうは良い知らせがございます。報告書をどうぞ`:(rep&&rep.day===1)?'王様、はじめての報告書です。冒険者ひとりずつの一日が書いてあります':'王様、本日の報告書をお持ちしました';
  const tl=$('ddTally'); if(rep&&rep.advs){const g=rep.advs.reduce((m,a)=>m+(a.elem||0),0), k=rep.advs.reduce((m,a)=>m+(a.wins||0),0), ex=Math.floor(rep.explore||0), ex0=Math.floor(rep.exploreFrom??ex);
    tl.innerHTML=`<span><i class="shard"></i>${RES}<b>+${g}</b></span><span>討伐<b>${k}</b></span><span>${AREAS[rep.area||0].short}の探索<b>${ex}%</b>${ex>ex0?`<small>（+${ex-ex0}）</small>`:''}</span>`;} else tl.innerHTML='';
  playCard($('duskCard'),null,()=>rep&&rep.cleared&&rep.cleared.stone?showStoneCard(rep):showJoins(()=>openReport()),['#ddSay',say]); // タップで進む（精霊石の日は、その演出をはさむ）
}
// 新しい冒険者を迎える：まだ紹介していない子を、ひとりずつ
export function showJoins(next){
  state.S.welcomed=state.S.welcomed||[]; const L=state.S.advs.filter(a=>!state.S.welcomed.includes(a.id)); if(!L.length)return next();
  const a=L[0], c=$('joinCard'), I=INTRO[a.pid]||['',a.k], first=state.S.advs.length<=2&&state.S.day===1;
  state.S.welcomed.push(a.id); c.style.setProperty('--tc',a.tunic);
  $('jnKick').textContent=first?(a===state.S.advs[0]?'最初の冒険者':'ふたり目の冒険者'):'新しい冒険者がやってきた';
  $('jnFace').src=faceURL(a); $('jnName').textContent=a.name; $('jnPers').textContent=PP(a).name; $('jnDesc').textContent=I[0];
  $('jnTap').textContent=L.length>1?'タップで次の冒険者へ':state.S.phase==='report'&&state.S.lastReport?'タップで報告書を読む':'タップで進む';
  let h=''; if(!RM)for(let i=0;i<20;i++){const t=i/20*Math.PI*2, d=110+Math.random()*180; h+=`<i style="--x:${Math.cos(t)*d|0}px;--y:${Math.sin(t)*d|0}px;animation-delay:${(.5+Math.random()*.3).toFixed(2)}s"></i>`;} $('jnSpark').innerHTML=h;
  c.querySelectorAll('.jn-rays,.jn-face,.st-spark i').forEach(el=>{el.style.animation='none'; void el.offsetWidth; el.style.animation='';});
  playCard(c,null,()=>showJoins(next),['#jnSay',`「${I[1]}」`]);
}
export const STONE_COL=[['#ffd2c8','#e0503c','#5a0f0a','#ff6a4d'],['#d2ecff','#3d86d6','#0c2a52','#5aa8ff'],['#d4ffdc','#3cb46a','#0d3d22','#5ae08a'],['#ffffff','#cfe2f5','#5a7090','#d6ecff']];
export function showStoneCard(rep){
  const c=$('stoneCard'), ar=rep.area||0, [g1,g2,g3,gl]=STONE_COL[ar]||STONE_COL[0], to=rep.cleared.rank||2;
  c.style.setProperty('--g1',g1); c.style.setProperty('--g2',g2); c.style.setProperty('--g3',g3); c.style.setProperty('--glow',gl);
  $('stName').textContent=rep.cleared.stone; $('stFrom').textContent=to-1; $('stTo').textContent=to;
  $('stUnl').innerHTML=rankUnlocks(to).map((t,i)=>`<li style="--i:${i}"><i>開放</i>${t}</li>`).join('');
  let h=''; if(!RM)for(let i=0;i<26;i++){const a=i/26*Math.PI*2, d=120+Math.random()*220; h+=`<i style="--x:${Math.cos(a)*d|0}px;--y:${Math.sin(a)*d|0}px;animation-delay:${(.9+Math.random()*.3).toFixed(2)}s"></i>`;} $('stSpark').innerHTML=h;
  c.querySelectorAll('.st-rays,.st-gem,.st-unl li,.st-spark i').forEach(el=>{el.style.animation='none'; void el.offsetWidth; el.style.animation='';});
  playCard(c,null,()=>showJoins(()=>openReport()),['#stSay',rep.cleared.door?'王様、4つの精霊石がそろいました！ 石が共鳴して……城の地下で、ずっと閉じていた扉が開きました。奥に、影の王がいます。':`王様、おめでとうございます！ 精霊石の力で位が上がり、町でできることが増えました。お城もひと回り立派になりますよ。${Object.keys(BUILD).some(t=>(BUILD[t].ch||1)===to)?'新しく建てられる施設もございます':'立て札にも、もう1枚貼れます'}`]);
}
export function showDayCard(){
  const c=$('dayCard');
  $('dcSmall').textContent=state.S.day===1?'はじまりの朝':'夜が明けた';
  $('dcBig').textContent=`${state.S.day}日目`;
  $('dcSub').textContent=state.S.day===1?'小さな王国の最初の一日':`冒険者 ${state.S.advs.length}人 · ${RES} ${state.S.elem+state.S.refund}`;
  playCard(c,null,()=>openOrders(true),['#dcSay',state.S.day===1?'王様、おはようございます。時報係の鳩、秘書でございます。百年ぶりの朝ですよ':`夜が明けました。${state.S.day}日目です`]);
}
// 朝の指示の途中で、町を見ながら大工へのおふれを出す（時間は止まったまま）
export function showEnding(){
  $('reportModal').hidden=true; const c=$('endCard'), roll=$('ecRoll'), d=state.S.ending?state.S.ending.day:state.S.day-1;
  const homes=count(state.S,'house'), shops=state.S.b.filter(b=>b.type!=='house'&&b.type!=='board').length, kinds=Object.keys(state.S.know).filter(k=>state.S.know[k].seen||state.S.know[k].scouted).length, top=state.S.advs.slice().sort((x,y)=>y.lv-x.lv)[0];
  const story=['影の王は、光の粒になって消えていった。','城の上で、4つの精霊石がいっせいに輝く。','百年つづいた長い夜が、ほんとうに明けた。',`荒れ地だった城下には、いま${homes}軒の家と${shops}つの施設が並んでいる。`,'冒険者たちは今夜も酒場で、きょうの武勇伝を語りあうだろう。','王様は戦わない。','けれど、この町を建て、冒険者を送り出したのは、王様だ。'];
  roll.innerHTML=`<div class="ec-gap"></div>${story.map(t=>`<p>${t}</p>`).join('')}<div class="ec-gap"></div>
    <h3>冒険者たち</h3><div class="ec-cast">${state.S.advs.map(a=>`<figure><img src="${faceURL(a)}" alt=""><b>${a.name}</b><small>Lv${a.lv} · ${jobName(a)}</small></figure>`).join('')}</div>
    <h3>この王国の記録</h3><dl class="ec-stats"><dt>かかった日数</dt><dd>${d}日</dd><dt>冒険者</dt><dd>${state.S.advs.length}人</dd><dt>民家</dt><dd>${homes}軒</dd><dt>施設</dt><dd>${shops}つ</dd><dt>記録した魔物</dt><dd>${kinds}種</dd>${top?`<dt>いちばんの腕きき</dt><dd>${top.name}（Lv${top.lv}）</dd>`:''}</dl>
    <div class="ec-gap"></div><div class="ec-end"><div class="ec-big">Tiny Crown Town</div><p>おしまい</p><p style="font-size:12px;opacity:.75">遊んでくれて、ありがとう。<br>© Fuch.io</p><button class="primary" id="ecTitle">タイトルへ</button></div>`;
  c.hidden=false; c.querySelectorAll('.ec-sky,.ec-sun,.ec-stars,.ec-gems i').forEach(el=>{el.style.animation='none'; void el.offsetWidth; el.style.animation='';});
  let y=0, last=performance.now(), fast=false, done=false; const end=()=>roll.scrollHeight-innerHeight*.15;
  const stepF=now=>{ if(done||c.hidden)return; const dt=Math.min(.1,(now-last)/1000); last=now; y=Math.min(end(),y+dt*(fast?260:RM?1e5:42)); roll.style.transform=`translateY(${-y}px)`; if(y<end())requestAnimationFrame(stepF); else {done=true; $('ecSkip').hidden=true; $('ecTitle').focus();} };
  roll.style.transform='translateY(0)'; $('ecSkip').hidden=false; requestAnimationFrame(t=>{last=t; setTimeout(()=>requestAnimationFrame(stepF),RM?0:2600);});
  $('ecSkip').onclick=()=>{fast=true;};
  $('ecTitle').onclick=()=>{ saveGame(); transit(()=>{ try{location.reload();}catch(e){} }); };
}
