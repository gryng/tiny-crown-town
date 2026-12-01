import { AREAS, CH2_SEED, areaAcc, at, autoCh1, migrateGoals, newState, newWorld } from '../sim/index.js';
import { $, RM, state } from './state.js';
import { showJoins, transit } from './cards.js';
import { renderPanel, updateHud } from './hud.js';
import { openReport } from './report.js';

// ---------- セーブ：1日が終わるたび（報告書の時間）にこのブラウザへ保存する ----------
export const SAVE_KEY='tct-save-v1';
export function saveGame(){
  if(!state.S||state.S.phase!=='report')return;
  try{ const o=JSON.parse(JSON.stringify(state.S,(k,v)=>typeof v==='function'?undefined:v)); o.fx=[]; o.fights=[];
    localStorage.setItem(SAVE_KEY,JSON.stringify({v:1,at:Date.now(),day:state.S.day,ch:state.S.chapter||1,S:o})); }catch(e){}
}
export function readSave(){try{const t=localStorage.getItem(SAVE_KEY); if(!t)return null; const d=JSON.parse(t); return d&&d.v===1&&d.S?d:null;}catch(e){return null;}}
export function loadGame(d){
  const base=newState(Math.random), L=d.S;
  if(!L.welcomed)L.welcomed=L.advs.map(a=>a.id); // 前からいる冒険者は紹介ずみ
  if(!L.ex){const ch=L.chapter||1; // 章で進んでいたころの保存：南を攻略済みなら東の湿地は見つけたことにする
    L.found=[true,ch>=2,false]; L.ex=ch>=2?[100,L.explore||0,0]:[L.explore||0,0,0]; L.down=ch>=2?[true,!!L.bossDown,false]:[!!L.bossDown,false,false]; L.go=[false,false,false]; L.stones=ch-1; L.area=ch>=2?1:0; delete L.explore; delete L.bossDown; delete L.bossGo;}
  for(const k of ['ex','down','go','found'])if(L[k])while(L[k].length<AREAS.length)L[k].push(k==='ex'?0:false); // エリアがふえたぶん
  if((L.stones||0)>=4&&!L.found[4]){L.found[4]=true; L.ex[4]=100;} // 城の地下ができる前に4つそろえていた保存：扉を開けておく
  for(const k in base)if(L[k]===undefined)L[k]=base[k]; // 古い保存にない項目は、はじめの値で埋める
  L.world=Object.assign(newWorld(),L.world||{}); L.rng=Math.random; L.fx=[]; L.fights=[];
  L.stock.staff=L.stock.staff||0; L.keys.staff=L.keys.staff||0;
  for(const a of L.advs){ if(a.own&&a.own.staff===undefined)a.own.staff=0; if(!a.own){a.own={sword:a.wlv||0,axe:0,dagger:0,staff:0,mail:a.alv||0,cloth:0}; a.wl='sword'; a.al='mail'; a.tags={};} }
  areaAcc(L); migrateGoals(L); return L;
}
{const d0=readSave(), done=d0&&d0.S&&d0.S.ending, d=done?null:d0; $('startBtn').classList.toggle('main',!d); if(done){$('startBtn').textContent='はじめから'; $('saveNote').hidden=false; $('saveNote').textContent=`前の王国は、${d0.S.ending.day}日目に影の王を討ちました。「はじめから」で、新しい王国をはじめられます。`;} if(d){$('contBtn').hidden=false; $('contBtn').classList.add('main'); $('contBtn').innerHTML=`続きから<small>${d.day}日目・精霊石${Math.max(0,(d.ch||1)-1)}つ</small>`; $('startBtn').textContent='はじめから';
  $('saveNote').hidden=false; $('saveNote').textContent='「はじめから」や「南の洞窟を攻略したところから」を選ぶと、いまの保存は上書きされます。';}}
$('contBtn').addEventListener('click',()=>{transit(()=>{const d=readSave(); if(!d)return; state.S=loadGame(d); state.sel=null; state.planning=false; state.baseDirty=true; state.wasPhase=state.S.phase; $('titleModal').hidden=true; updateHud(); renderPanel(); openReport();});});
addEventListener('pagehide',saveGame); document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')saveGame();});
// タイトル画面：金の粉・あそびかた・矢印キーで選ぶ
{const box=$('ttDust'); if(!RM){let h=''; for(let i=0;i<18;i++){h+=`<i style="left:${(Math.random()*100).toFixed(1)}%;animation-duration:${(7+Math.random()*7).toFixed(1)}s;animation-delay:${(-Math.random()*12).toFixed(1)}s;--dx:${(Math.random()*60-30)|0}px;transform:scale(${(.5+Math.random()*.8).toFixed(2)})"></i>`;} box.innerHTML=h;}
 $('howBtn').addEventListener('click',()=>{$('howWin').hidden=false; $('howClose').focus();});
 $('howClose').addEventListener('click',()=>{$('howWin').hidden=true; $('howBtn').focus();});
 $('howWin').addEventListener('click',e=>{if(e.target.id==='howWin'){$('howWin').hidden=true;}});
 document.addEventListener('keydown',e=>{if($('titleModal').hidden)return;
   if(!$('howWin').hidden){if(e.key==='Escape'){$('howWin').hidden=true; $('howBtn').focus();} return;}
   if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return; e.preventDefault();
   const L=[...document.querySelectorAll('#titleModal .tt-menu .tm-btn')].filter(b=>!b.hidden), i=L.indexOf(document.activeElement);
   L[(i<0?0:i+(e.key==='ArrowDown'?1:L.length-1))%L.length].focus();});}
$('startBtn').addEventListener('click',()=>{transit(()=>{$('titleModal').hidden=true; showJoins(()=>openReport());});});
$('ch2Btn').addEventListener('click',()=>{transit(()=>{state.S=autoCh1(CH2_SEED); state.S.welcomed=state.S.advs.map(a=>a.id); saveGame(); state.sel=null; state.planning=false; state.baseDirty=true; state.wasPhase=state.S.phase; $('titleModal').hidden=true; updateHud(); renderPanel(); openReport();});});
