import { SEGS, build, invest, investCost, investLock, newState, orderBuild, orderClear, orderRepair, shopOffers, siteAt } from './town.js';
import { boardMax, qArea, questsAvail } from './quests.js';
import { AREAS, BUILD, LINE_IDS, NODES, focusArea } from './data.js';
import { startDay, tick } from './day.js';

export function autoBoard(S){
  const backlog=S.sites.some(x=>x.kind==='build')&&S.sites.reduce((t,x)=>t+x.need-x.done,0)>900*S.carps.length, order=['final','boss','master','scout','study','cut','room','road','field','help','train','dojo'], top=Math.max(1,...S.advs.map(a=>a.lv));
  const av=questsAvail(S).filter(q=>(q.k!=='final'||S.advs.every(a=>!a.injured&&a.morale>=25))&&(q.k!=='help'||backlog)&&(q.k==='field'||q.k==='final'||qArea(S,{lv:top},q)==null||AREAS[qArea(S,{lv:top},q)].min<=top)); // まだ力の届かないエリアの依頼は貼らない
  const qa=q=>q.ar??(q.n?NODES[q.n].ar:0), rk=q=>(q.k==='study'&&S.down[qa(q)]?order.indexOf('road')+.5:order.indexOf(q.k))+(S.down[qa(q)]?.3:0)+qa(q)*.01; // 親玉を倒したエリアの品は後回し
  let pt=0; S.board=av.slice().sort((x,y)=>rk(x)-rk(y)).filter(q=>!q.party||!pt++).slice(0,boardMax(S)).map(q=>({...q})); // 組む依頼は1枚ずつ
}
// 依頼を果たしたか
// ================= 2章から始める（平均的な1章のプレイを自動で再現） =================
export function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;}}
// よくある投資の仕方（自動プレイ用）：入荷の少ない系統から順に。剣とよろいを少し先に
export function autoInvest(S,reserve){
  // 冒険者が「入っていれば買いたい」と思っている系統から（報告書の「欲しい」を見て投資する王様）
  for(let n=0;n<10;n++){
    const D={}; for(const a of S.advs)for(const t of ['weapon','armor']){const o=shopOffers(S,a,t,true)[0]; if(o&&o.fresh)D[o.l]=(D[o.l]||0)+1;}
    const L=LINE_IDS.filter(l=>!investLock(S,l)).sort((x,y)=>(D[y]||0)-(D[x]||0)||S.stock[x]-S.stock[y]); const l=L[0];
    if(!l||S.elem<investCost(S,l)+reserve)break; invest(S,l);
  }
}
export const CH2_SEED=51; // 1章を平均的な日数・レベルで終える種（テストで選ぶ）
// よくある建て方：武器屋と防具屋を城門への道ぞいに、家と診療所と公園をその近くに。店へは余裕があるときに投資
export function autoCh1(seed){
  const S=newState(mulberry(seed));
  const plan=[['weapon',13,9],['armor',15,9],['house',11,9],['clinic',13,11],['park',10,7],['house',15,11]];
  for(let d=0;d<40&&S.chapter<2;d++){
    for(const q of plan)if(!q.d&&S.elem>=BUILD[q[0]].cost){if(!orderBuild(S,q[0],q[1],q[2]))q.d=1;}
    autoInvest(S,plan.some(q=>!q.d)?160:0);
    autoBoard(S);
    // 大工の手が空きそうなら、城に近い荒れ地を片づけ、町の中ほどの荒れた道を直す
    const free=()=>S.sites.reduce((t,x)=>t+(x.need-x.done),0)<660*S.carps.length, dist=(x,y)=>Math.abs(x-12)+Math.abs(y-8);
    const seg=SEGS.filter(g=>S.rough[g.id]&&!S.sites.some(x=>x.seg===g.id)&&Math.abs(g.mid.x-12)<=6).sort((a,b)=>dist(a.mid.x,a.mid.y)-dist(b.mid.x,b.mid.y))[0];
    if(free()&&seg)orderRepair(S,seg);
    for(let n=0;n<6&&free();n++){const L=Object.keys(S.waste).map(k=>k.split(',').map(Number)).filter(([x,y])=>!siteAt(S,x,y)&&!plan.some(q=>q[1]===x&&q[2]===y)).sort((a,b)=>dist(a[0],a[1])-dist(b[0],b[1])); if(!L.length)break; orderClear(S,L[0][0],L[0][1]);}
    startDay(S); tick(S,2000);
  }
  S.found[1]=true; S.area=focusArea(S); S.rng=Math.random; return S; // ここから先は毎回ちがう展開に
}
