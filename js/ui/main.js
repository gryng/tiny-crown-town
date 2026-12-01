import { startDay, tick } from '../sim/index.js';
import { $, DEV, RATE, state } from './state.js';
import { saveGame } from './save.js';
import { showDayCard, showDuskCard, showEnding, showJoins, showStoneCard, transit } from './cards.js';
import { renderMini, secAnswer, secDayStart, secMarkPos, secMenu, secSay, secWatch } from './secretary.js';
import { carpLine, updVoice } from './voice.js';
import { renderPanel, updLive, updateHud } from './hud.js';
import { mapHTML, openOrders, openReport } from './report.js';
import { initGfx } from './gfx.js';

let panelClock=0;
/* ---------- ループ ---------- */
export const _cover=['reportModal','dayCard','duskCard','stoneCard','joinCard','endCard','lineModal','bookModal'].map(id=>document.getElementById(id));
export function townHidden(){for(const e of _cover)if(e&&!e.hidden)return true;return false;}
export function loop(now){
  const dt=Math.min(.1,(now-state.lastT)/1000); state.lastT=now;
  if(state.S.phase==='day'&&state.speed>0){state.acc+=dt*state.speed*RATE; const whole=Math.floor(state.acc); if(whole>0){state.acc-=whole; tick(state.S,whole);}}
  if(state.S.phase==='report'&&state.wasPhase==='day'){state.acc=0; saveGame(); transit(()=>showDuskCard());}
  state.wasPhase=state.S.phase;
  if(state.GFX&&!townHidden())state.GFX.draw(now,dt);
  if(!townHidden()){secWatch(now); secMarkPos(); if(state.S.phase==='day')renderMini(now);}
  updVoice(now);
  if(now-panelClock>300&&!townHidden()){panelClock=now; updateHud(); if(state.S.dirty){state.S.dirty=false; state.baseDirty=true; if(state.sel&&state.sel.kind!=='castle')renderPanel();} if(!state.sel)renderPanel(); else updLive();}
  requestAnimationFrame(loop);
}
// 開発用：コンソールやテストから日を早送りする  __tct.skip(3) で3日進めて報告書を開く
if(DEV)window.__sel=v=>{state.sel=v; renderPanel();};
if(DEV)window.__orders=()=>openOrders();
if(DEV)window.__tct={end:()=>showEnding(),joins:n=>showJoins(n||(()=>{})),carp:i=>{carpLine(state.S.carps[i||0],performance.now()); return $("voice").textContent;},sds:()=>secDayStart(),rep:()=>openReport(),stone:r=>showStoneCard(r||state.S.lastReport),dusk:()=>showDuskCard(),dawn:()=>showDayCard(),map:r=>mapHTML(r),say:(t,o)=>secSay(t,o||{pri:3}),menu:()=>secMenu(),ask:k=>secAnswer(k),get S(){return state.S;},skip(n=1){for(let i=0;i<n;i++){if(state.S.phase!=='day')startDay(state.S); tick(state.S,2000);} state.wasPhase=state.S.phase; $('titleModal').hidden=true; $('dayCard').hidden=true; $('duskCard').hidden=true; openReport({instant:true});}};
updateHud(); renderPanel(); requestAnimationFrame(loop);
initGfx().then(g=>{state.GFX=g; if(DEV)window.__gfx=g;}).catch(e=>{console.error(e); $('glfail').hidden=false;});
