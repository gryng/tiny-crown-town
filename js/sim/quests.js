import { AREAS, BUILD, CA, CASTLE_DOOR, EDGES, JOBS, MON, NODES, PP, RES, TRAITS, W, areaOpen, fitArea, openAreas, react } from './data.js';
import { ev, masterAlive, other, route, winnable } from './outside.js';
import { CARP_END, CARP_START, bfs, build, finishSite, first, siteDoor } from './town.js';
import { MEET_AT, goTo, mates } from './day.js';

// ================= 依頼の掲示 =================
// 王様は毎朝、出せる依頼の中から立て札に貼るものを選ぶ（位1で3枚、位が上がるごとに1枚ふえる）。冒険者は立て札に着いた順に、自分に合う依頼を1つ取る
export const boardMax=S=>2+(S.chapter||1);
export const BONUS_COST=20;   // 特別手当：時のかけらを払うと報酬が1.5倍になり、受けてもらいやすくなる
export const QK={
  road:  {name:q=>'奥へ進め'+tagA(q), noun:q=>'探索', desc:'まだだれも歩いていない道や部屋へ向かう', done:'探索を少しでも進める', reward:40, cap:2},
  scout: {name:q=>'親玉のようすを探れ'+tagA(q), noun:q=>'親玉の偵察', desc:'親玉の間の手前まで行き、物かげからようすを探る。強さや特徴がひとつわかる', done:'親玉のことをひとつ知る', reward:50, cap:2},
  study: {name:q=>`${NODES[q.n].n}を詳しく調べる`+tagA(q), noun:q=>`${NODES[q.n].n}のくわしい調査`, desc:'時間をかけて部屋を調べ、鍵の品や手がかりを持ち帰る。人数が多いほど早い', done:'品をひとつ見つける', reward:60, cap:3},
  room:  {name:q=>`${NODES[q.n].n}を調べよ`+tagA(q), noun:q=>`${NODES[q.n].n}の調査`, desc:'その部屋まで行って、中を調べる', done:'部屋を調べる', reward:50, cap:2},
  master:{name:q=>`${NODES[q.n].n}の主を倒せ`+(q.party?'（3人で組んで）':'')+tagA(q), noun:q=>`${NODES[q.n].n}の主の討伐`, desc:'部屋の主に挑む', done:'主を倒す', reward:120, cap:1},
  gather:{name:q=>'時のかけらを集めよ', noun:q=>'時のかけら集め', desc:'腕前に合った場所の、調べた部屋で時のかけらを掘る', done:`${RES}を25以上持ち帰る`, reward:30, cap:2},
  train: {name:q=>'腕をみがけ', noun:q=>'腕みがき', desc:'腕前に合った場所で、手ごたえのある道を見回って戦う。経験値が1.25倍', done:'5勝する', reward:20, cap:2},
  cut:   {name:q=>'近道を切り開け'+tagA(q), noun:q=>'近道の切り開き', desc:'手がかりの場所で、近道を開く', done:'近道を開通させる', reward:80, cap:1},
  boss:  {name:q=>'親玉に挑め'+(q.party?'（3人で組んで）':'')+tagA(q), noun:q=>'親玉退治', desc:'いちばん奥の、親玉の間をめざす', done:'親玉を倒す', reward:200, cap:1},
  final: {name:q=>'影の王を討て（総力戦）', noun:q=>'総力戦', desc:'冒険者が全員そろって城の地下へ降り、いちばん奥の約束の間で影の王に挑む。この依頼を貼った日は、ほかの依頼は受けない', done:'影の王を倒す', reward:200, cap:99},
  field: {name:q=>`${AREAS[q.ar].dir}のほうを探索する`, noun:q=>`${AREAS[q.ar].dir}の探索`, desc:'町の外の野原を歩いて、ダンジョンの入口を探す。見つけたら、まず知らせに戻る', done:'入口を探す（見つかるまで何日かかかることも）', reward:40, cap:3},
  dojo:  {name:q=>'訓練場で鍛えよ', noun:q=>'訓練場での鍛錬', desc:'外に出ずに、訓練場で夕方まで鍛える。けがの心配がなく、経験値をたっぷり得られる。時のかけらやゴールドは手に入らない', done:'夕方まで鍛える', reward:20, cap:3},
  help:  {name:q=>'大工を手伝え', noun:q=>'大工の手伝い', desc:'町に残って、片づけや建設を手伝う。けがの心配はない', done:'夕方まで働く', reward:30, cap:3},
  self:  {name:q=>'自主練', noun:q=>'自主練', desc:'合う依頼がなかったので、自分の判断で攻略する', done:'', reward:10, cap:99},
};
export const qid=q=>q.k+(q.n?':'+q.n:'')+(q.ar!=null&&!q.n?'@'+q.ar:'');
export const qArea=(S,a,q)=>q.ar!=null?q.ar:q.n?NODES[q.n].ar:fitArea(S,a);
export const tagA=q=>{const ar=q.ar??(q.n?NODES[q.n].ar:null); return ar==null?'':`【${AREAS[ar].name}】`;};
export const reached=(S,id)=>id==='gate'||EDGES.some(e=>(e.a===id||e.b===id)&&S.world.trips[e.id]);
// 見えている場所：たどり着いたところと、その先にあると分かっているところ（地図の「？」）
export const known=(S,id)=>reached(S,id)||EDGES.some(e=>!e.bossWay&&!(e.cut&&!S.world.cut)&&(e.a===id||e.b===id)&&reached(S,other(e,id)));
// いま出せる依頼
export function questsAvail(S){
  const W=S.world, L=[], party=!!first(S,'tavern');
  for(let ar=0;ar<AREAS.length;ar++){
    const add=(k,o={})=>{const q={k,ar,...o}; if(q.n)delete q.ar; q.id=qid(q); L.push(q);};
    if(!S.found[ar]){if(areaOpen(S,ar)&&EDGES.some(e=>e.ar===ar&&e.app))add('field'); continue;} // まだ見つけていない方角：野原の探索
    if(AREAS[ar].stub)continue;
    if(AREAS[ar].final){if(!S.down[ar])add('final'); continue;} // 城の地下：総力戦のおふれだけ
    S._ar=ar;
    if(S.explore>=100&&!S.bossDown)add('boss',{party});
    {const an=anteNode(S); if(an&&!S.bossDown&&reached(S,an)&&!masterAlive(S,an)&&bossUnknown(S))add('scout');}
    const blk=t=>x=>x!==t&&masterAlive(S,x), way=t=>!!route(S,'gate',t,{block:blk(t)}); // ほかの主にふさがれずに行けるか
    for(const id in NODES){const n=NODES[id]; if(n.ar!==ar||!known(S,id)||!way(id))continue;
      if(n.master&&masterAlive(S,id))add('master',{n:id,party});
      else if(n.room&&!W.searched[id])add('room',{n:id});
      if(keysLeft(S,id)&&reached(S,id)&&!masterAlive(S,id))add('study',{n:id});}
    if(ar===0&&W.clue&&!W.cut)add('cut');
    if(EDGES.some(e=>e.ar===ar&&!e.bossWay&&!(e.cut&&!W.cut)&&!W.trips[e.id]&&!masterAlive(S,e.a)&&!masterAlive(S,e.b)&&[e.a,e.b].some(x=>reached(S,x)&&way(x))))add('road');
    S._ar=undefined;
  }
  const add=(k,o={})=>{const q={k,...o}; q.id=qid(q); L.push(q);};
  if(S.sites.length)add('help');
  if(openAreas(S).length)add('train');
  if(first(S,'dojo'))add('dojo');
  return L;
}
// 親玉の間の手前の地点と、親玉についてまだわかっていないこと
export const anteNode=S=>{const e=EDGES.find(e=>e.bossWay&&e.ar===CA(S)); return e?e.a:null;};
export const bossId=S=>AREAS[CA(S)].bossNode?NODES[AREAS[CA(S)].bossNode].mon:'boss';
export function bossUnknown(S){const mid=bossId(S), m=MON[mid], K=S.know[mid]||{}; return !(K.seen||K.scouted)||TRAITS.some(([t])=>m[t]&&!K[t]);}
// 偵察：まだ姿を知らなければ強さ、知っていれば特徴をひとつ
export function scoutBoss(S,a){
  const mid=bossId(S), m=MON[mid], K=S.know[mid]||(S.know[mid]={seen:0}); let got=null;
  if(!(K.seen||K.scouted)){K.scouted=true; got=`体力${m.hp}・攻撃${m.atk}・守り${m.def}ほど`; (S.foundToday=S.foundToday||[]).push({mid,scout:got,by:a.name});}
  else {const t=TRAITS.find(([k])=>m[k]&&!K[k]); if(t){K[t[0]]=true; got=t[1]; (S.foundToday=S.foundToday||[]).push({mid,t:t[0],lb:t[1],by:a.name});}}
  for(const x of mates(S,a)){x.rep.scouted=(x.rep.scouted||[]).concat(got?[got]:[]); ev(S,x,'sc',{m:mid,got});}
  S.world.scoutDay=S.day;
}
export const keysLeft=(S,id)=>{const n=NODES[id]; return n&&n.keys?n.keys.length-(S.world.keysTaken[id]||0):0;};
export const rewardOf=q=>Math.round(QK[q.k].reward*(q.bonus?1.5:1));
// 立て札の中身を、いま出せる依頼に合わせる（出せなくなったものは外れる）
export function syncBoard(S){
  const av=questsAvail(S), byId=Object.fromEntries(av.map(q=>[q.id,q]));
  if(!S.board)S.board=[];
  S.board=S.board.filter(q=>byId[q.id]).map(q=>({...byId[q.id],bonus:q.bonus})).slice(0,boardMax(S));
}
// 依頼ごとの「やりたさ」。報酬 × 性格の好み × できそうか × 貼ってある順
export const PREF={
  makezu:{master:1.7,boss:1.7,train:1.4,help:.4},
  sekkachi:{help:.6,top:1.8},
  nonbiri:{help:1.4,train:1.1,master:.8},
  okubyo:{help:1.6,train:1.2,master:.6,boss:.6,study:1.2},
  kuishinbo:{money:1.6},
  yumemi:{road:1.7,room:1.6,cut:1.3,study:1.6},
  sewazuki:{help:1.7,team:1.6},
  ippiki:{team:0,master:1.3,train:1.2},
};
export function canTake(S,a,q){
  const P=PP(a), brave=P.brave?-1:P.safe?.45:.15;
  if(q.k==='final')return true;
  if(q.party&&P.solo)return false;
  const qa=qArea(S,a,q); if(['road','room','cut','master','boss','scout','study'].includes(q.k)&&qa!=null&&a.lv<AREAS[qa].min)return false; // そのエリアに力が届かない子は、探索・調査・討伐を受けない
  const m=q.k==='master'?MON[NODES[q.n].master]:q.k==='boss'?MON[NODES[AREAS[q.ar].bossNode].mon]:null; if(!m)return true;
  if(!q.party)return winnable(a,m,brave);
  return winnable(a,{...m,hp:m.hp/3,atk:m.atk*.62,aura:(m.aura||0)*.5},brave-.1); // 3人で組む前提の見立て（ひとりで挑むより、だいぶ気が楽）
}
export function want(S,a,q,i){
  const pf=PREF[a.pid]||{}, K=QK[q.k];
  let v=rewardOf(q)*(pf[q.k]??1);
  if(pf.money)v=Math.pow(rewardOf(q),1.25)*(q.bonus?pf.money:1)/2;
  if(q.bonus)v*=1.3;
  const n=(S.taken[q.id]||[]).length;
  if(q.party){ v*=n?(pf.team??1.5)*(1+.3*n):(pf.team??1)*.8; } // 組む依頼は、もう受けた子がいると加わりたくなる
  else if(n)v*=(pf.team===0?.6:pf.team??1)/(1+.3*n); // 人数の上限はないが、ほかの子がもう受けた依頼は少しやりたくなくなる（一匹狼は人と組まないだけで、同じ依頼を受けるのは平気）
  v*=1+.25*(S.board.length-i)/S.board.length; if(pf.top&&i===0)v*=pf.top;  // 上に貼ってあるほど目に入る
  if(a.morale<40&&q.k!=='help')v*=.8;
  return v*(.9+S.rng()*.2);
}
export function takeQuest(S,a){
  const fq=S.board.find(q=>q.k==='final'); // 総力戦の日は、全員がそれを受ける
  if(fq){const q={...fq}; a.quest=q; (S.taken[q.id]=S.taken[q.id]||[]).push(a.id); a.behest=a.rep.behest='boss'; a.rep.quest={k:q.k,n:null,name:QK[q.k].name(q),reward:rewardOf(q),bonus:false,party:false}; return;}
  let best=null, bv=0;
  S.board.forEach((q,i)=>{ if(!canTake(S,a,q))return; const v=want(S,a,q,i); if(v>bv){bv=v; best=q;} });
  const q=best?{...best}:{k:'self',id:'self'}; a.quest=q; (S.taken[q.id]=S.taken[q.id]||[]).push(a.id);
  if(q.bonus){const b=S.board.find(x=>x.id===q.id); if(b&&!b.paid){b.paid=true; S.elem=Math.max(0,S.elem-BONUS_COST);}}
  a.behest=a.rep.behest=q.k==='boss'?'boss':'explore'; a.rep.quest={k:q.k,n:q.n||null,name:QK[q.k].name(q),reward:rewardOf(q),bonus:!!q.bonus,party:!!q.party};
  if(q.party){ let id=S.qparty[q.id]; if(!id||!S.parties[id]||S.parties[id].gone||S.parties[id].ids.length>=3){ /* 3人そろった組は締め切り、次の子から新しい組 */id=++S.partyN; S.parties[id]={ids:[],leader:a.id,atGate:0,met:[],deadline:null,q}; S.qparty[q.id]=id;}
    const P=S.parties[id]; P.ids.push(a.id); a.pt=id; a.rep.ptWhy=q.k;
    // 先に酒場で待っている仲間がいたら、この子が来るまで待ってくれる（遅くとも12時半まで）
    if(P.deadline!==null){P.deadline=Math.max(P.deadline,Math.min(S.t+100,MEET_AT+150)); for(const i of P.met){const x=S.advs.find(v=>v.id===i); if(x&&x.state==='stop'&&x.stopWhat==='tavern')x.until=P.deadline;}} }
}
// よくある貼り方（自動プレイ用）：親玉 → 主 → 近道 → 部屋 → 道 → 手伝い → 腕。主と親玉は、酒場があれば組んで
export function questDone(S,a){
  const q=a.quest, r=a.rep; if(!q)return false;
  switch(q.k){
    case 'road': return r.explore>0||!!r.newRoad;
    case 'field': return r.found!=null||(r.fieldWork||0)>=10;
    case 'dojo': return !!r.dojoXp;
    case 'room': return r.ev.some(e=>e.k==='s'&&e.n===q.n&&!e.mine&&!e.treasure);
    case 'study': return (r.keyGot||[]).some(k=>k.n===q.n);
    case 'scout': return (r.scouted||[]).length>0;
    case 'master': return r.masterAt===q.n;
    case 'gather': return r.elem>=25;
    case 'train': return r.wins>=5;
    case 'cut': return !!r.opened;
    case 'boss': case 'final': return !!r.boss;
    case 'help': return (r.helped||0)>=180||((r.helped||0)>0&&r.helpAll);
    default: return false;
  }
}
// 城で報酬を受け取る（果たせなかった日は10ゴールドだけ）。組んで倒した主と親玉の報酬は山分け
export function payQuest(S,a){
  const q=a.quest; if(!q)return; const ok=q.k!=='self'&&questDone(S,a); a.rep.questDone=ok;
  let g=ok?rewardOf(q):10; if(ok&&q.party){const n=Object.values(S.advs).filter(x=>x.quest&&x.quest.id===q.id&&questDone(S,x)).length||1; g=Math.ceil(g/n);}
  a.gold+=g; a.rep.gold+=g; a.rep.pay=g;
}
// 大工の手伝い：町に残って、大工と同じ現場で働く（大工の0.45人ぶん。世話好きは0.7人ぶん、せっかちは0.55人ぶん）
export const HELP_RATE={sewazuki:.7,sekkachi:.55};
export function goHelp(S,a){
  const s=S.sites.slice().sort((x,y)=>(bfs(S.g,a.pos,siteDoor(x))||[]).length-(bfs(S.g,a.pos,siteDoor(y))||[]).length)[0];
  if(!s){a.rep.helpAll=true; a.rep.note='手伝う現場がなかった'; goTo(S,a,CASTLE_DOOR,'castle'); return;}
  a.helpSite=s.id; a.rep.note='大工を手伝った'; goTo(S,a,siteDoor(s),'help');
}
export function helpStep(S,a){
  const s=S.sites.find(x=>x.id===a.helpSite);
  if(S.t>=CARP_END){helpEnd(S,a); return;}
  if(!s){ if(!S.sites.length){a.rep.helpAll=true; helpEnd(S,a); return;} goHelp(S,a); return; }
  if(S.t<CARP_START)return;
  s.done+=HELP_RATE[a.pid]||.45; a.rep.helped=(a.rep.helped||0)+1;
  if(s.done>=s.need){ const k=s.kind; finishSite(S,s); a.rep.helpBuilt=(a.rep.helpBuilt||[]); if(k==='build')a.rep.helpBuilt.push(BUILD[s.type].name); }
}
export function helpEnd(S,a){
  const cozy={okubyo:8,sewazuki:8,nonbiri:6}, itchy={makezu:-6,sekkachi:-6};
  a.morale=Math.max(0,Math.min(100,a.morale+(cozy[a.pid]||itchy[a.pid]||2)));
  a.helpSite=null; a.rep.back=S.t; a.rep.mood=questDone(S,a)?'calm':'ok'; react(a,'m_'+a.rep.mood); goTo(S,a,CASTLE_DOOR,'castle');
}
// ================= おふれ =================
// 全体へのおふれ：立て札に貼る依頼（S.board）。冒険者は立て札に着いた順に、自分に合うものを1つ取る
// 冒険者個別のおふれ：その日だけの指示（S.nom[id]。「休ませる」か「〜に転職」）
// 掘る・宝を探す・修行は指示しない。攻略の一環として、性格（style）に合わせて自分でやる
// 転職できるか（学び舎があり、レベルが足り、まだそのジョブでない）
export function jobLock(S,a,job){const J=JOBS[job]; return (S.chapter||1)<J.rank?`王様の位${J.rank}から`:!first(S,J.school)?`${BUILD[J.school].name}が要る`:a.job===job?'もうなっている':!J.from.includes(a.job||null)?`${J.from.map(f=>f?JOBS[f].name:'見習い').join('か')}から`:a.lv<J.minLv?`Lv${J.minLv}から`:null;}
