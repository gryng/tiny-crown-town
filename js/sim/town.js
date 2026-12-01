import { AREAS, BUILD, CASTLE_DOOR, DAY_START, DIRS, EDGES, GATE, H, LIKE, LINES, LOOKS, MON, NAMES, NODES, PERSONAS, PIDS, PLAZA, PP, RES, SHOP_LINES, TOWN, W, WALK, ZONE, areaAcc, caster, firstUnfound, gearStat, itemName, react } from './data.js';
import { newWorld } from './outside.js';
import { qArea, syncBoard } from './quests.js';
import { wake } from './day.js';

export function makeMap(){return TOWN.map(r=>[...r].map(c=>c==='.'?'G':c));}
export function walkable(g,x,y){return x>=0&&y>=0&&x<W&&y<H&&(g[y][x]==='R'||g[y][x]==='D');}
export function isLot(g,x,y){if(!g[y]||g[y][x]!=='G')return false;return DIRS.some(([dx,dy])=>g[y+dy]&&g[y+dy][x+dx]==='R');}
export function doorOf(g,x,y){for(const [dx,dy] of DIRS)if(g[y+dy]&&g[y+dy][x+dx]==='R')return {x:x+dx,y:y+dy};return null;}
export function bfs(g,a,b){
  if(a.x===b.x&&a.y===b.y)return [];
  const key=(x,y)=>y*W+x, start=key(a.x,a.y), goal=key(b.x,b.y);
  const prev=new Map([[start,-1]]); const q=[start];
  while(q.length){const k=q.shift(); if(k===goal)break; const x=k%W,y=(k-x)/W;
    for(const [dx,dy] of DIRS){const nx=x+dx,ny=y+dy; if(!walkable(g,nx,ny))continue; const nk=key(nx,ny); if(prev.has(nk))continue; prev.set(nk,k); q.push(nk);}}
  if(!prev.has(goal))return null;
  const path=[]; let k=goal; while(k!==start){path.push({x:k%W,y:Math.floor(k/W)}); k=prev.get(k);}
  return path.reverse();
}

export function newState(rng){
  const S={g:makeMap(),day:1,t:DAY_START,elem:START_ELEM,justWon:false,area:0,ex:[0,0,0,0,0],down:[false,false,false,false,false],go:[false,false,false,false,false],found:[false,false,false,false,false],stones:0,nom:{},board:null,parkUse:{},chapter:1,b:[],advs:[],sites:[],carps:[newCarp(0)],docs:[],builtToday:[],stock:{sword:1,axe:0,dagger:0,staff:0,mail:1,cloth:0},keys:{sword:0,axe:0,dagger:0,staff:0,mail:0,cloth:0},items:{},know:{},used:{weapon:[],armor:[]},refund:0,phase:'report',parkUsed:0,demolished:0,rng:rng||Math.random,nextId:1,lastReport:null,fx:[],world:newWorld(),fights:[],welcomed:[]}; areaAcc(S);
  // 性格の出てくる順番はプレイごとに変わる
  S.pOrder=PIDS.slice(); for(let i=S.pOrder.length-1;i>0;i--){const j=Math.floor(S.rng()*(i+1)); [S.pOrder[i],S.pOrder[j]]=[S.pOrder[j],S.pOrder[i]];}
  build(S,'house',2,4,true); build(S,'house',20,11,true); build(S,'board',PLAZA.x,PLAZA.y,true); // 立て札は広場のまん中
  ruin(S); syncBoard(S);
  return S;
}
// 王様の位ごとの冒険者の上限（民家1軒につき冒険者1人）。位が上がると増える
export const ADV_CAP=[3,3,5,6,7,8];
export const advCap=S=>ADV_CAP[Math.min(S.chapter||1,ADV_CAP.length-1)];
export function count(S,type){return S.b.filter(b=>b.type===type).length;}
export function at(S,x,y){return S.b.find(b=>b.x===x&&b.y===y)||null;}
export function first(S,type){return S.b.find(b=>b.type===type)||null;}
// ================= 荒れた城下町：荒れ地と荒れた道 =================
// 空き地のほとんどは荒れ地。大工が片づけると建てられるようになり、時のかけらが出る。配置はプレイごとに変わる
export const MASTER_ELEM=[30,45,60,75]; // 主を倒したときに王様が受け取る時のかけら（エリアごと）
export const START_ELEM=150, ELEM_K=.6;   // 最初の手持ちと、冒険で持ち帰る時のかけらの倍率（整地で出るぶん、冒険のぶんを減らした）
export const WASTE={grass:{n:'草むら',work:50,elem:[4,7]},rubble:{n:'がれき',work:120,elem:[14,20]},rock:{n:'大岩',work:240,elem:[32,44]}};
export const OPEN_LOTS=[[11,4],[13,4],[10,7],[14,7]];   // 城の前と広場のわきの、最初から使える空き地
export const ROUGH=1.5, REPAIR_WORK=30;          // 荒れた道は歩くのに1.5倍かかる。直すのは1マス30
// 道を、交差点から交差点までの区間に分ける（長い道は5マスまでで区切る）。城から広場をへて門までの大通りは荒れない
export const SEGS=(()=>{const g=makeMap(), road=(x,y)=>g[y]&&(g[y][x]==='R'||g[y][x]==='D'), deg=(x,y)=>DIRS.filter(([dx,dy])=>road(x+dx,y+dy)).length;
  const seen={}, L=[], k=(x,y)=>x+','+y;
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){ if(g[y][x]!=='R'||deg(x,y)!==2||seen[k(x,y)])continue;
    const chain=[{x,y}]; seen[k(x,y)]=1; // 両方向へたどって、ひと続きの道を並べる
    for(const fwd of [true,false]){let cur={x,y}; for(;;){const nx=DIRS.map(([dx,dy])=>({x:cur.x+dx,y:cur.y+dy})).find(t=>g[t.y][t.x]==='R'&&deg(t.x,t.y)===2&&!seen[k(t.x,t.y)]); if(!nx)break; seen[k(nx.x,nx.y)]=1; if(fwd)chain.push(nx); else chain.unshift(nx); cur=nx;}}
    for(let i=0;i<chain.length;i+=5){const n=chain.length-i, t=chain.slice(i,i+(n<=7?n:5)); L.push({id:`s${L.length}`,tiles:t,mid:t[t.length>>1]}); if(n<=7)break;}
  }
  return L;})();
export const KEEP_ROADS=(()=>{const g=makeMap(), keep=new Set(), mark=p=>{for(const t of p||[])keep.add(t.x+','+t.y);};
  const bd=doorOf(g,PLAZA.x,PLAZA.y); mark(bfs(g,CASTLE_DOOR,bd)); mark(bfs(g,bd,GATE)); for(const [dx,dy] of [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]])keep.add((PLAZA.x+dx)+','+(PLAZA.y+dy));
  return new Set(SEGS.filter(s=>s.tiles.some(t=>keep.has(t.x+','+t.y))).map(s=>s.id));})();
export const wk=(x,y)=>x+','+y;
export function ruin(S){
  S.waste={}; S.rough={}; S.cleared=0; S.repaired=0; S.finds=0; S.clearLog=[];
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    if(!isLot(S.g,x,y)||at(S,x,y)||OPEN_LOTS.some(o=>o[0]===x&&o[1]===y))continue;
    const far=Math.min(1,(Math.abs(x-W/2)+Math.abs(y-PLAZA.y)*.6)/(W/2)), r=S.rng(); // 町はずれほど、がれきや大岩が多い
    S.waste[wk(x,y)]=r<.5-far*.2?'grass':r<.86-far*.1?'rubble':'rock';
  }
  for(const g of SEGS)if(!KEEP_ROADS.has(g.id)&&S.rng()<.55)S.rough[g.id]=true;
  syncRough(S);
}
export function syncRough(S){S.roughT={}; for(const g of SEGS)if(S.rough[g.id])for(const t of g.tiles)S.roughT[wk(t.x,t.y)]=g.id;}
export const wasteAt=(S,x,y)=>S.waste?S.waste[wk(x,y)]||null:null;
export const segAt=(S,x,y)=>S.roughT?SEGS.find(g=>g.id===S.roughT[wk(x,y)])||null:null;
export function orderClear(S,x,y){
  const k=wasteAt(S,x,y); if(!k)return 'ここは片づいている'; if(siteAt(S,x,y))return 'すでにおふれが出ている';
  S.sites.push({id:S.nextId++,kind:'clear',type:k,x,y,door:doorOf(S.g,x,y),need:WASTE[k].work,done:0,paid:0}); return null;
}
export function orderRepair(S,seg){
  if(!S.rough[seg.id])return 'この道は荒れていない'; if(S.sites.some(s=>s.kind==='repair'&&s.seg===seg.id))return 'すでにおふれが出ている';
  S.sites.push({id:S.nextId++,kind:'repair',type:'road',seg:seg.id,x:seg.mid.x,y:seg.mid.y,door:{...seg.mid},need:seg.tiles.length*REPAIR_WORK,done:0,paid:0}); return null;
}
// 荒れ地を片づけた：時のかけらが出る。がれきと大岩からは、たまに掘り出し物
export function clearLot(S,x,y){
  const k=wasteAt(S,x,y); if(!k)return; const Wk=WASTE[k]; delete S.waste[wk(x,y)]; S.cleared++; if(k==='rock')S.rockDone=true;
  let got=Wk.elem[0]+Math.floor(S.rng()*(Wk.elem[1]-Wk.elem[0]+1)), find=0;
  if(k!=='grass'&&S.rng()<.18){find=20+Math.floor(S.rng()*16); S.finds++;}
  S.elem+=got+find; S.clearLog.push({k,got,find}); S.dirty=true;
}
export function canBuild(S,type,x,y){
  if((BUILD[type].ch||1)>(S.chapter||1))return `精霊石${BUILD[type].ch-1}つで目覚める`;
  if(!isLot(S.g,x,y))return 'ここには建てられない';
  if(at(S,x,y))return 'すでに建物がある';
  if(siteAt(S,x,y))return 'すでにおふれが出ている';
  const n=count(S,type)+S.sites.filter(s=>s.kind==='build'&&s.type===type).length;
  if(type==='house'&&n>=advCap(S))return `いまの王様の位では、冒険者は${advCap(S)}人まで`;
  if(n>=BUILD[type].max)return 'もう建てられない';
  if(S.elem<BUILD[type].cost)return `${RES}が足りない`;
  return null;
}
export function build(S,type,x,y,free){
  if(!free){const e=canBuild(S,type,x,y); if(e)return e; S.elem-=BUILD[type].cost;}
  const b={id:S.nextId++,type,x,y,door:doorOf(S.g,x,y)}; S.b.push(b);
  if(type==='house'){const homeless=S.advs.find(a=>a.home===null); if(homeless)homeless.home=b.id; else S.advs.push(newAdv(S,b));}
  S.fx.push({x,y,age:0});
  return null;
}
export function newAdv(S,b){
  const i=S.advs.length, look=LOOKS[i%LOOKS.length], pid=S.pOrder[i%S.pOrder.length], ks=PERSONAS[pid].k;
  return {id:i,name:NAMES[i%NAMES.length],hair:look[0],tunic:look[1],pid,k:ks[Math.floor(S.rng()*ks.length)],rival:null,home:b.id,lv:1,exp:0,hp:24,hpMax:24,atk:3,def:1,wlv:0,alv:0,own:{sword:0,axe:0,dagger:0,staff:0,mail:0,cloth:0},wl:'sword',al:'mail',tags:{},gold:30,morale:70,
    joinDay:S.phase==='report'?S.day:S.day+1,last:null,state:'idle',pos:{...b.door},hidden:true,ko:false,slow:false,rep:null,trail:[],lastTrail:[],walk:null,goal:null,bubble:null,react:null};
}
export function demolish(S,b){
  S.b=S.b.filter(x=>x!==b); S.refund+=BUILD[b.type].cost; S.demolished++;
  if(b.type==='house'){const a=S.advs.find(a=>a.home===b.id); if(a)a.home=null;}
  return null;
}
// ================= 大工と建設のおふれ =================
// 建物は王様が直接建てない。おふれを城の掲示板に貼ると、大工が昼のあいだに歩いて現場へ行き、作業する
export const WORK={house:225,board:55,park:260,weapon:300,armor:300,clinic:280,academy:320,tavern:300,dojo:300}; // 建てるのに必要な作業量（大工1人で1分に1進む）
export const CARP_START=420, CARP_END=1080, CARP_MAX=3;
export function newCarp(i){return {id:1000+i,carp:true,name:'大工',hair:'#e8b828',tunic:'#8a5a2a',wlv:0,alv:0,slow:false,hidden:true,pos:{...CASTLE_DOOR},walk:null,state:'idle',site:null};}
export function siteAt(S,x,y){return S.sites.find(s=>(s.x===x&&s.y===y)||(s.to&&s.to.x===x&&s.to.y===y))||null;}
export function orderBuild(S,type,x,y){
  const e=canBuild(S,type,x,y); if(e)return e; S.elem-=BUILD[type].cost;
  const wst=wasteAt(S,x,y); // 荒れ地に建てるときは、片づけもまとめてやる（そのぶん時間がかかる）
  S.sites.push({id:S.nextId++,kind:'build',type,x,y,door:doorOf(S.g,x,y),need:WORK[type]+(wst?WASTE[wst].work:0),done:0,paid:BUILD[type].cost,clear:wst}); return null;
}
export function orderDemolish(S,b){
  if(siteAt(S,b.x,b.y))return 'すでにおふれが出ている';
  S.sites.push({id:S.nextId++,kind:'demolish',type:b.type,bid:b.id,x:b.x,y:b.y,door:b.door,need:Math.round(WORK[b.type]/3),done:0,paid:0}); return null;
}
export const moveCost=type=>Math.round(BUILD[type].cost*.2);
export function orderMove(S,b,x,y){
  if(siteAt(S,b.x,b.y))return 'すでにおふれが出ている';
  if(!isLot(S.g,x,y)||at(S,x,y)||siteAt(S,x,y))return 'そこには移せない';
  if(wasteAt(S,x,y))return '先に片づけが要る';
  const c=moveCost(b.type); if(S.elem<c)return `${RES}が足りない`; S.elem-=c;
  S.sites.push({id:S.nextId++,kind:'move',type:b.type,bid:b.id,x:b.x,y:b.y,door:b.door,to:{x,y,door:doorOf(S.g,x,y)},stage:0,need:Math.round(WORK[b.type]/3),done:0,paid:c}); return null;
}
// まだ誰も手をつけていないおふれは取り下げられる（払った分は戻る）
export function cancelOrder(S,site){
  if(site.done>0||site.stage)return 'もう工事が始まっている';
  S.sites=S.sites.filter(x=>x!==site); S.elem+=site.paid; for(const c of S.carps)if(c.site===site.id)c.site=null; return null;
}
// 大工を増やせるのは王様の位2から。それまでは1人でやりくりする
export const hireLock=S=>(S.chapter||1)<2?'精霊石をひとつ手に入れると雇えるようになる':S.carps.length>=CARP_MAX?'これ以上は雇えない':null;
export function hireCarp(S){
  if(hireLock(S))return hireLock(S);
  const c=hireCost(S); if(S.elem<c)return `${RES}が足りない`; S.elem-=c; S.carps.push(newCarp(S.carps.length)); return null;
}
export const hireCost=S=>200*S.carps.length;
export const siteDoor=s=>s.kind==='move'&&s.stage===1?s.to.door:s.door;
export function finishSite(S,s){
  if(s.kind==='clear'){clearLot(S,s.x,s.y);}
  else if(s.kind==='repair'){const g=SEGS.find(g=>g.id===s.seg); delete S.rough[s.seg]; syncRough(S); S.repaired++; S.elem+=g.tiles.length; S.builtToday.push(`荒れた道を直した（${RES}+${g.tiles.length}）`);}
  else if(s.kind==='build'){clearLot(S,s.x,s.y); build(S,s.type,s.x,s.y,true); S.builtToday.push(`${BUILD[s.type].name}が完成`); syncDocs(S);}
  else if(s.kind==='demolish'){const b=S.b.find(b=>b.id===s.bid); if(b){demolish(S,b); S.builtToday.push(`${BUILD[s.type].name}を撤去`);}}
  else if(s.kind==='move'){
    if(s.stage===0){const b=S.b.find(b=>b.id===s.bid); s.b=b; S.b=S.b.filter(x=>x!==b); s.stage=1; s.done=0; s.need=Math.round(WORK[s.type]/2); S.dirty=true; return;} // 解体おわり→新しい場所で建て直す
    const b=s.b; b.x=s.to.x; b.y=s.to.y; b.door=s.to.door; S.b.push(b); S.fx.push({x:b.x,y:b.y,age:0}); S.builtToday.push(`${BUILD[s.type].name}の移設が完了`);
  }
  S.sites=S.sites.filter(x=>x!==s); S.dirty=true;
}
export function carpGo(S,c,dest){c.walk={path:bfs(S.g,c.pos,dest)||[],i:0,prog:0}; c.state='walk'; c.hidden=false;}
export function carpStep(S,c){
  const t=S.t, site=()=>S.sites.find(s=>s.id===c.site)||null;
  if(c.state==='idle'){
    if(t<CARP_START||t>=CARP_END)return;
    // 手の空いた大工は、まだ人のいない現場→近い現場の順に選ぶ
    let best=null,bs=1e9; for(const s of S.sites){const n=S.carps.filter(x=>x!==c&&x.site===s.id).length, d=(bfs(S.g,c.pos,siteDoor(s))||[]).length; const sc=n*1000+d; if(sc<bs){bs=sc; best=s;}}
    if(best){c.site=best.id; c.wander=false; carpGo(S,c,siteDoor(best)); return;}
    // 手が空いたら、広場に近い荒れ地から自分で片づけはじめる（おふれに自動で載る）
    if(t<CARP_END-60){const L=Object.keys(S.waste||{}).map(k=>k.split(',').map(Number)).filter(([x,y])=>!siteAt(S,x,y)).sort((p,q)=>Math.abs(p[0]-PLAZA.x)+Math.abs(p[1]-PLAZA.y)-Math.abs(q[0]-PLAZA.x)-Math.abs(q[1]-PLAZA.y));
      if(L.length&&!orderClear(S,L[0][0],L[0][1])){const s=S.sites[S.sites.length-1]; s.auto=true; S.dirty=true; c.site=s.id; c.wander=false; carpGo(S,c,siteDoor(s)); return;}}
    // 仕事がないときは街をぶらぶら見回る。ひと回りごとに、落ちている時のかけらを1つ拾う
    if(c.pause>0){c.pause--; return;}
    if(t>=CARP_END-40){ if(c.pos.x!==CASTLE_DOOR.x||c.pos.y!==CASTLE_DOOR.y){c.wander=false; carpGo(S,c,CASTLE_DOOR);} return; }
    const spots=[]; for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){ if(S.g[y][x]!=='R')continue; const d=Math.abs(x-c.pos.x)+Math.abs(y-c.pos.y); if(d>=3&&d<=7)spots.push({x,y}); }
    if(spots.length){c.site=null; c.wander=true; carpGo(S,c,spots[Math.floor(S.rng()*spots.length)]);}
    return;
  }
  if(c.state==='walk'){
    const w=c.walk; w.prog+=1/WALK;
    while(w.prog>=1&&w.i<w.path.length){c.pos={...w.path[w.i]}; w.i++; w.prog-=1;}
    if(w.i>=w.path.length){c.walk=null; if(c.wander){c.wander=false; c.pause=8; S.elem+=1; S.carpFound=(S.carpFound||0)+1;} const s=site(); if(s&&t<CARP_END){const d=siteDoor(s); if(c.pos.x===d.x&&c.pos.y===d.y){c.state='work'; return;}} c.state='idle'; if(c.pos.x===CASTLE_DOOR.x&&c.pos.y===CASTLE_DOOR.y)c.hidden=true;}
    return;
  }
  if(c.state==='work'){
    const s=site(); if(!s){c.state='idle'; return;}
    if(t>=CARP_END){c.site=null; carpGo(S,c,CASTLE_DOOR); return;}
    const d=siteDoor(s); if(c.pos.x!==d.x||c.pos.y!==d.y){carpGo(S,c,d); return;} // 移設で現場が変わった
    s.done++; if(s.done>=s.need){finishSite(S,s); if(!S.sites.includes(s))c.site=null; c.state='idle';}
  }
}
// ================= 診療所の医者 =================
// 診療所1軒に医者が1人。休んでいる冒険者の家まで歩いて往診する（家が遠いほど回れる軒数が減る）
export function syncDocs(S){
  const cs=S.b.filter(b=>b.type==='clinic');
  S.docs=S.docs.filter(d=>cs.some(b=>b.id===d.clinic));
  for(const b of cs)if(!S.docs.some(d=>d.clinic===b.id))S.docs.push({id:2000+b.id,doc:true,name:'医者',hair:'#6a6a78',tunic:'#f4f1e8',wlv:0,alv:0,slow:false,hidden:true,pos:{...b.door},walk:null,state:'idle',patient:null,clinic:b.id});
}
export function docStep(S,d){
  const t=S.t, home=(S.b.find(b=>b.id===d.clinic)||{door:CASTLE_DOOR}).door, go=dest=>{d.walk={path:bfs(S.g,d.pos,dest)||[],i:0,prog:0}; d.state='walk'; d.hidden=false;};
  if(d.state==='idle'){
    if(t<480||t>=1020)return;
    const a=S.advs.find(a=>a.injured&&a.state==='rest'&&a.treated!==S.day&&!S.docs.some(x=>x!==d&&x.patient===a.id));
    if(a){d.patient=a.id; go(homeDoor(S,a));}
    else if(d.pos.x!==home.x||d.pos.y!==home.y){d.patient=null; go(home);}
    return;
  }
  if(d.state==='walk'){
    const w=d.walk; w.prog+=1/WALK; while(w.prog>=1&&w.i<w.path.length){d.pos={...w.path[w.i]}; w.i++; w.prog-=1;}
    if(w.i>=w.path.length){d.walk=null; if(d.patient!==null){d.state='treat'; d.until=t+30;} else {d.state='idle'; d.hidden=true;}}
    return;
  }
  if(d.state==='treat'&&t>=d.until){
    const a=S.advs.find(a=>a.id===d.patient); d.patient=null; d.state='idle';
    if(a&&a.injured){ a.treated=S.day; S.builtToday.push(`医者が${a.name}を往診した`);
      if(a.injured.grade==='mid'){ // ふつうのけがは、往診があれば昼から動ける
        a.injured=null; a.rep.rested=false; a.rep.healed=true; a.rep.note=''; wake(S,a,Math.max(t+10,720)); } }
  }
}
export function homeDoor(S,a){const b=S.b.find(b=>b.id===a.home); return b?b.door:CASTLE_DOOR;}

// ================= 店の品ぞろえ・投資・おさがり =================
// 店は入荷している段階までしか売らない。王様が時のかけらを投資すると、次の段階が入荷する
export const price=lv=>60+lv*30;                 // 段階 lv の装備から、次の段階に買い替える値段
export const MAX_TIER=6;
export const investCost=(S,l)=>{const n=S.stock[l]; return n<4?40+n*40:100+n*60;}; // 系統ごとに 40・80・120・160、5段階めから340・400
// 3段階めから先に入荷するのに要る品（脇道の部屋で見つかる）。2段階までは時のかけらだけで入荷できる
export const REQ={
  sword:{3:'古い金床',4:'古い剣の柄',5:'古い砥石',6:'錆びない鋼'},
  axe:{3:'古い斧の刃',4:'黒の鉄鉱石',5:'沼鉄の塊',6:'大ヒルの顎'},
  dagger:{3:'鋭いコウモリの牙',4:'渡し守の小刀',5:'女王の針',6:'ヘビの毒牙'},
  mail:{3:'鉄の鋲',4:'岩トカゲの硬い鱗',5:'祠の鎖',6:'銀の留め金'},
  cloth:{3:'丈夫な麻布',4:'葦の編み布',5:'水をはじく油',6:'カワウソの毛皮'},
  staff:{3:'古い魔導書の切れ端',4:'沼光りの苔',5:'宿場の銀の燭台',6:'祠の水晶'},
};
export const needItem=(S,l)=>REQ[l][S.stock[l]+1]||null;
export const hasItem=(S,nm)=>!!(S.items&&S.items[nm]);
export function investLock(S,l){
  if(!first(S,LINES[l].shop))return '店が建ってから'; if((S.stockNext||{})[l])return 'あすの朝に入荷する（1日に1段階まで）'; if(S.stock[l]>=MAX_TIER)return 'これより上の品はない';
  const nd=needItem(S,l); if(nd&&!hasItem(S,nd))return `必要アイテム：${nd}`;
  return null;
}
export function invest(S,l){
  const k=investLock(S,l); if(k)return k; const c=investCost(S,l); if(S.elem<c)return `${RES}が足りない`;
  S.elem-=c; S.stockNext=S.stockNext||{}; S.stockNext[l]=true; return null; // 品物が届くのは翌朝
}
export const usedPrice=tier=>Math.round(price(tier-1)*.6);
// ---- 持ち物と装備 ----
export function applyGear(a,l,t,sg){const g=gearStat(l,t); a.atk+=sg*g.atk; if(g.mag)a.mag=(a.mag||0)+sg*g.mag; a.def+=sg*g.def; a.hpMax+=sg*g.hp; a.hp=Math.max(1,Math.min(a.hpMax,a.hp+sg*g.hp));}
export function equipLine(a,slot,l){
  const old=slot==='weapon'?a.wl:a.al; if(old===l)return;
  applyGear(a,old,a.own[old],-1); applyGear(a,l,a.own[l],1);
  if(slot==='weapon'){a.wl=l; a.wlv=a.own[l];} else {a.al=l; a.alv=a.own[l];}
  a.wTag=a.tags[a.wl]||null; a.aTag=a.tags[a.al]||null;
}
export function setOwn(a,l,t){
  const slot=LINES[l].shop, on=(slot==='weapon'?a.wl:a.al)===l;
  if(on)applyGear(a,l,a.own[l],-1); a.own[l]=t; if(on){applyGear(a,l,t,1); if(slot==='weapon')a.wlv=t; else a.alv=t;}
}
// ---- 行き先で会いそうな相手（魔物 → 重み）。主や親玉の依頼なら、その相手を重く見る ----
export const destArea=(S,a)=>{const q=a.quest||{k:'self'}, ar=qArea(S,a,q); return ar??firstUnfound(S)??0;}; // まだどこも見つけていなければ、見つけていない方角の野原へ
export function foesFor(S,a){
  const q=a.quest||{k:'self'}, ar=destArea(S,a), L={}, add=(m,w)=>{L[m]=(L[m]||0)+w;};
  for(const e of EDGES)if(e.ar===ar&&!e.bossWay){for(const [m,w] of ZONE[e.zone])add(m,w*e.len*e.risk);}
  const tot=Object.values(L).reduce((x,y)=>x+y,0)||1; for(const k in L)L[k]/=tot;
  if(q.k==='master'&&q.n&&NODES[q.n].master)add(NODES[q.n].master,2);
  if(q.k==='boss')add(NODES[AREAS[ar].bossNode].mon,2.5);
  return L;
}
export const knows=(S,mid,t)=>!!(S.know[mid]&&S.know[mid][t]);
export const seenMon=(S,mid)=>!!(S.know[mid]&&(S.know[mid].seen||S.know[mid].scouted));
// 知っていることだけで見積もる、1回の攻撃の手ごたえ
export function hitEst(S,a,l,t,mid){
  const m=MON[mid], base=a.atk-gearStat(a.wl,a.wlv).atk+(PP(a).atk||0)+gearStat(l,t).atk, def=seenMon(S,mid)?m.def:2;
  let d=Math.max(1,base-def);
  if(l==='axe'&&knows(S,mid,'hard'))d+=m.def;
  if(l==='axe'&&knows(S,mid,'swift'))d*=.75;
  if(l==='dagger'&&knows(S,mid,'hard'))d=Math.max(1,d-1);
  if(l==='dagger'&&knows(S,mid,'swift'))d=(Math.ceil(d*1.3)+1)*1.15;
  return d;
}
export const mudKnown=(S,ar)=>EDGES.some(e=>e.ar===ar&&e.mud&&S.world.trips[e.id]); // 一度歩けば、ぬかるみだとわかる
export function lineScore(S,a,l,t,F){
  const like=((LIKE[a.pid]||{})[l]||1);
  if(LINES[l].shop==='weapon'){ if(l==='staff'&&!caster(a))return 0; let v=0; for(const m in F)v+=F[m]*hitEst(S,a,l,t,m); if(caster(a))v*=.5; if(l==='staff')v+=5*t+(t>=3?2:0)+(t>=5?2:0); return v*like;} // 魔法を使う子は、殴る力を半分に見る // 杖は魔法を使う子だけ。魔力と魔法の回数ぶんを足して見る
  const g=gearStat(l,t), q=a.quest||{k:'self'}, ar=destArea(S,a); let v=g.def+g.hp/6; if(!t)return v;
  let sw=0; for(const m in F)if(knows(S,m,'swift'))sw+=F[m];
  if(l==='cloth'){ if(mudKnown(S,ar))v+=3; v+=sw*1.2; if(['road','room','cut'].includes(q.k))v+=.4; }
  if(l==='mail'){ if(mudKnown(S,ar)&&t>=2)v-=2.5; if(q.k==='master'||q.k==='boss')v+=.6; }
  return v*like;
}
// 朝、門を出る前に、その日の相手に合わせて持ち替える
export function chooseGear(S,a,note){
  const F=foesFor(S,a), pick=slot=>{let best=slot==='weapon'?a.wl:a.al, bv=-1; for(const l of SHOP_LINES[slot]){ if(!a.own[l]&&l!==best)continue; const v=lineScore(S,a,l,a.own[l],F); if(v>bv+.01){bv=v; best=l;} } return best;};
  const w0=a.wl, a0=a.al, w=pick('weapon'), ar=pick('armor'); equipLine(a,'weapon',w); equipLine(a,'armor',ar);
  if(!note||!a.rep)return;
  // 持ち替えたわけ（知っている特徴から）
  const top=t=>{let b=null,bw=0; for(const m in F)if(knows(S,m,t)&&F[m]>bw){bw=F[m]; b=m;} return b;};
  let why=null;
  if(w==='axe'&&top('hard'))why=`${MON[top('hard')].n}が硬いと聞いて、${itemName('axe',a.wlv)}を持った`;
  else if(w==='dagger'&&top('swift'))why=`${MON[top('swift')].n}がすばやいと聞いて、${itemName('dagger',a.wlv)}を持った`;
  else if(w==='staff'&&w0!=='staff')why=`魔法を強くするため、${itemName('staff',a.wlv)}を持った`;
  else if(ar==='cloth'&&mudKnown(S,destArea(S,a)))why=`ぬかるみが多いので、${itemName('cloth',a.alv)}で出かけた`;
  const n=SHOP_LINES.weapon.filter(l=>a.own[l]).length+SHOP_LINES.armor.filter(l=>a.own[l]).length;
  a.rep.gear={w:itemName(w,a.wlv),a:itemName(ar,a.alv),why,switched:n>2&&(w!==w0||ar!==a0)};
}
// いま買える中で、いちばん役に立つ品。新品は1つ上の段階だけ、おさがりは自分より上ならどれでも（値引きつき）
// 「役に立つ」は、きょう行く先での手ごたえの伸び＋その系統そのものの伸び
export function shopOffers(S,a,type,ignoreStock){
  const F=foesFor(S,a), L=SHOP_LINES[type], now=Math.max(...L.map(l=>a.own[l]||l===(type==='weapon'?a.wl:a.al)?lineScore(S,a,l,a.own[l],F):0)), out=[];
  const gain=(l,t)=>{const v=lineScore(S,a,l,t,F); return Math.max(0,v-now)+(a.own[l]?.3*(v-lineScore(S,a,l,a.own[l],F)):0);}; // 持っていない系統は、きょう役に立つときだけ買う
  for(const l of L){
    const cur=a.own[l];
    for(const u of S.used[type]){ if(u.l!==l||u.tier<=cur||u.from===a.name)continue; out.push({l,tier:u.tier,p:usedPrice(u.tier),used:u,g:gain(l,u.tier)}); }
    if(cur<(ignoreStock?6:S.stock[l]))out.push({l,tier:cur+1,p:price(cur),g:gain(l,cur+1),fresh:cur>=S.stock[l]});
  }
  return out.filter(o=>o.g>0).sort((x,y)=>y.g/y.p-x.g/x.p);
}
export function shopOffer(S,a,type){return shopOffers(S,a,type).find(o=>a.gold>=o.p)||null;}
export function canBuy(S,a,type){return !!shopOffer(S,a,type);}
export function buy(S,a,type){
  const o=shopOffer(S,a,type); if(!o)return;
  const l=o.l, cur=a.own[l]; a.gold-=o.p;
  if(cur>=1){S.used[type].push({l,tier:cur,from:a.name}); if(S.used[type].length>6)S.used[type].shift();} // 手放した装備は、おさがりとして店に並ぶ（同じ系統の上の段階を買ったときだけ手放す）
  if(o.used)S.used[type]=S.used[type].filter(x=>x!==o.used);
  setOwn(a,l,o.tier); a.tags[l]=o.used?o.used.from:null; chooseGear(S,a,false);
  const nm=(o.used?`${o.used.from}のおさがりの`:'')+itemName(l,o.tier);
  a.rep.bought.push({slot:type,l,name:nm,used:!!o.used}); react(a,'sparkle'); a.last={k:'buy',i:nm};
}
