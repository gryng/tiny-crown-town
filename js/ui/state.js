import { newState, stepTicks } from '../sim/index.js';

/* ---------------- 状態 ---------------- */
export const $=id=>document.getElementById(id);
export const RATE=6; // ×1で実時間1秒=ゲーム内6分
// 開発中だけ見せる情報（やる気などの隠しステータス）。公開時は false にする
export const DEV=true;
export const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;

const initialS=newState();
let initLite=false;
try{initLite=localStorage.getItem('tct-lite')==='1';}catch(e){}

export const state={
  S: initialS,
  speed: 1,
  showTrails: false,
  sel: null,
  acc: 0,
  lastT: performance.now(),
  baseDirty: true,
  lite: initLite,
  advWin: false,
  planning: false,
  GFX: null,
  wasPhase: initialS.phase,
  ordersDawn: -1,
};

export function hash(x,y,i){let h=(x*374761393+y*668265263+i*2147483647)>>>0; h=(h^(h>>>13))*1274126177>>>0; return ((h^(h>>>16))>>>0)/4294967295;}
// 歩いている冒険者の位置（タイル座標、補間つき）
export function walkerTile(a){
  if(a.walk&&a.walk.i<a.walk.path.length){const n=a.walk.path[a.walk.i], f=Math.min(1,a.walk.prog+(state.acc/stepTicks(a))); return {x:a.pos.x+(n.x-a.pos.x)*f, y:a.pos.y+(n.y-a.pos.y)*f, dx:n.x-a.pos.x, dy:n.y-a.pos.y, moving:true};}
  const k=(a.id%3)-1; return {x:a.pos.x+k*.25, y:a.pos.y+(a.id%2)*.125, dx:0, dy:0, moving:false};
}
