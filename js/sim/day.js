import { ROUGH, WASTE, bfs, buy, canBuy, carpStep, destArea, docStep, first, homeDoor, shopOffers, syncDocs, wk } from './town.js';
import { QK, canTake, goHelp, helpEnd, helpStep, jobLock, payQuest, questDone, syncBoard, takeQuest, want } from './quests.js';
import { AREAS, BUILD, CASTLE_DOOR, DAY_END, DAY_START, DEPTH, GATE, JOBS, LEAVE, LINES, PARK_CAP, PP, RES, TURN, becomeJob, dangerOf, focusArea, healer, itemName, mage, react, spellDmg, stepTicks } from './data.js';
import { atkOf, coldOf, comeBack, depart, ev, gainExp, goHome, newWorld, outTurnAll, physOf, tire, winnable } from './outside.js';
import { checkGoals, goalsOf, highlights, wantOf } from './report.js';

export function startDay(S){
  S.exStart=S.ex.slice(); S.worldStart=JSON.parse(JSON.stringify(S.world));
  syncDocs(S); for(const d of S.docs){const b=S.b.find(b=>b.id===d.clinic); d.pos={...b.door}; d.walk=null; d.state='idle'; d.patient=null; d.hidden=true;}
  S.fights=[]; S.parties={}; S.partyN=0; S.carpFound=0; S.taken={}; S.qparty={};
  syncBoard(S); for(const q of S.board)q.paid=false; for(const c of S.carps){c.wander=false; c.pause=0; c.pos={...CASTLE_DOOR}; c.walk=null; c.state='idle'; c.site=null; c.hidden=true;}
  for(const k of ['vein','veinG'])for(const id in S.world[k])S.world[k][id]=Math.min(1,S.world[k][id]+.3);
  for(const l in (S.stockNext||{}))if(S.stockNext[l]){S.stock[l]++; S.builtToday.push(`${BUILD[LINES[l].shop].name}に${itemName(l,S.stock[l])}が入荷`);} S.stockNext={};
  S.t=DAY_START; S.parkUsed=0; S.parkUse={}; S.demolished=0; S.elem+=S.refund; S.refund=0; S.phase='day'; S.justWon=false;
  S.advs.forEach((a,i)=>{
    a.rep={moraleFrom:a.morale,leftHome:null,dep:null,back:null,wins:0,losses:0,elem:0,explore:0,wage:false,bought:[],note:'',ko:false,boss:false,rested:false,missedWage:false,
      ev:[],exp:0,gold:0,lvFrom:a.lv,expFrom:a.exp,ups:[],hurt:false,late:false};
    a.pt=null; a.quest=null; a.helpSite=null; a.trail=[]; a.walk=null; a.last=null; a.slow=false; a.hidden=true; a.bubble=null; a.pos={...homeDoor(S,a)};
    if(a.joinDay>S.day){a.state='idle'; a.rep.note='明日から冒険に出る'; a.rep.rested=true; return;}
    a.ko=false; a.hp=a.hpMax;
    if(a.injured){a.state='rest'; a.rep.rested=true; a.rep.injured=a.injured.grade; a.rep.note=a.injured.grade==='big'?`大けがで療養中（あと${a.injured.left}日）`:'きのうのけがで療養中'; return;}
    if(a.morale<25){a.state='rest'; a.rep.rested=true; a.rep.note='やる気が出ず休んだ'; return;}
    wake(S,a,LEAVE+i*5+(PP(a).leave||0)+(a.oversleep||0)); if(a.oversleep){a.rep.overslept=a.oversleep; a.oversleep=0;}
  });
  // 総力戦：出かけられる全員でひとつの組。門でそろってから城の地下へ
  if(S.board.some(q=>q.k==='final')){const M=S.advs.filter(a=>a.state==='home'&&S.nom[a.id]!=='rest').sort((x,y)=>(x.job==='white')-(y.job==='white')||atkOf(y)-atkOf(x)); if(M.length){const id=++S.partyN; S.parties[id]={ids:M.map(a=>a.id),leader:M[0].id,atGate:0,met:[],deadline:null,q:null,final:true,gone:true}; for(const a of M){a.pt=id; a.rep.party=M.filter(x=>x!==a).map(x=>x.name); a.rep.ptWhy='final';}}}
}
// 朝の支度を始められる状態にする
export function wake(S,a,leaveAt){const P=PP(a); a.state='home'; a.leaveAt=leaveAt; a.todo={park:!P.skipPark,board:true,shops:P.armorFirst?['armor','weapon']:['weapon','armor'],shopsVisited:0};}
export function tick(S,mins){for(let m=0;m<mins;m++){if(S.phase!=='day')return; S.t++; for(const a of S.advs)step(S,a); for(const c of S.carps)carpStep(S,c); for(const d of S.docs)docStep(S,d); if(S.t%15===0)partyCheck(S); if(S.t%TURN===0)outTurnAll(S); if(S.t>=DAY_END)endDay(S);}}
export function step(S,a){
  const t=S.t;
  switch(a.state){
    case 'home': if(t>=a.leaveAt){a.rep.leftHome=t; a.hidden=false; a.trail.push({...a.pos}); if(a.morale<40)react(a,'sweat'); next(S,a);} break;
    case 'walk': advance(S,a); break;
    case 'help': helpStep(S,a); break;
    case 'stop': if(t>=a.until)finish(S,a); break;
  }
}
export function goTo(S,a,dest,goal){a.walk={path:bfs(S.g,a.pos,dest)||[],i:0,prog:0}; a.goal=goal; a.state='walk';}
export function advance(S,a){
  const w=a.walk, nt=w.path[w.i]; w.prog+=1/(stepTicks(a)*(nt&&S.roughT&&S.roughT[wk(nt.x,nt.y)]?ROUGH:1));
  while(w.prog>=1&&w.i<w.path.length){a.pos={...w.path[w.i]}; w.i++; w.prog-=1; if(a.rep.dep===null&&a.goal!=='home')a.trail.push({...a.pos});}
  if(w.i>=w.path.length){a.walk=null; arrive(S,a);}
}
export function stopAt(S,a,mins,what){a.state='stop'; a.until=S.t+mins; a.stopWhat=what;}
export function arrive(S,a){
  switch(a.goal){
    case 'park': if((S.parkUse[a.parkId]||0)<PARK_CAP){S.parkUse[a.parkId]=(S.parkUse[a.parkId]||0)+1; S.parkUsed++; react(a,'heart'); a.last={k:'park'}; stopAt(S,a,PP(a).park||20,'park');} else next(S,a); break;
    case 'board': stopAt(S,a,10,'board'); break;
    case 'weapon': case 'armor': a.hidden=true; stopAt(S,a,25,a.goal); break;
    case 'clinic': a.hidden=true; stopAt(S,a,15,'clinic'); break;
    case 'school': a.hidden=true; stopAt(S,a,90,'school'); break;
    case 'dojo': a.hidden=true; a.rep.dojo=true; a.rep.dep=S.t; a.rep.dojoFrom=S.t; stopAt(S,a,Math.max(30,DOJO_END-S.t),'dojo'); break;
    case 'tavern': tavernArrive(S,a); break;
    case 'help': a.state='help'; a.hidden=false; break;
    case 'gate': { const P=a.pt&&S.parties[a.pt]; if(!P||P.out){depart(S,a); break;}
      P.atGate++; if(P.atGate<P.ids.length){a.state='gatewait'; break;} // 組んだ仲間がそろうまで門で待つ
      gateGo(S,a.pt,a); break; }
    case 'castle': payQuest(S,a); a.rep.wage=true; a.last={k:'wage'}; a.hidden=true; stopAt(S,a,10,'castle'); break;
    case 'home': a.state='done'; a.hidden=true; break;
  }
}
// 門にそろった（総力戦で待ちきれなくなったときは、来ている顔ぶれで）出発する
export function gateGo(S,id,a){
  const P=S.parties[id]; P.out=true; for(const i of P.ids){const x=S.advs.find(v=>v.id===i); if(x&&x.state!=='gatewait'&&x!==a){x.pt=null; x.rep.leftBehind=true;}} P.ids=P.ids.filter(i=>{const x=S.advs.find(v=>v.id===i); return x&&(x.state==='gatewait'||x===a);});
  const M=P.ids.map(i=>S.advs.find(x=>x.id===i)); P.leader=P.ids[0];
  for(const m of M){depart(S,m); m.out.party=id; m.out.ar=m.rep.ar=destArea(S,M[0]);}
  for(const m of M)ev(S,m,'pt',{co:M.filter(x=>x!==m).map(x=>x.name)});
}
export function finish(S,a){
  const w=a.stopWhat; a.hidden=false;
  if(w==='park'){a.morale=Math.min(100,a.morale+25); a.todo.park=false;}
  if(w==='board'){a.todo.board=false; react(a,'excl');
    if(S.nom[a.id]==='rest'){a.behest=a.rep.behest='rest'; a.rep.named=true; a.last={k:'board',b:'rest'}; a.rep.rested=true; a.rep.note='おふれに従って、きょうは休んだ'; a.restDay=true; goTo(S,a,homeDoor(S,a),'home'); return;}
    takeQuest(S,a); a.last={k:'board',b:a.behest,qn:QK[a.quest.k].noun(a.quest)};
    if(a.quest.k==='help'){goHelp(S,a); return;}
    const nj=S.nom[a.id]; if(nj&&nj.startsWith('job:')&&!jobLock(S,a,nj.slice(4))){a.rep.named=true; a.jobTo=nj.slice(4); goTo(S,a,first(S,JOBS[a.jobTo].school).door,'school'); return;}}
  if(w==='school'){becomeJob(a,a.jobTo); a.rep.jobNew=JOBS[a.jobTo].name; a.last={k:'job',i:JOBS[a.jobTo].name}; react(a,'sparkle'); a.jobTo=null;}
  if(w==='weapon'||w==='armor'){buy(S,a,w); a.todo.shopsVisited++;}
  if(w==='tavern'){const P=S.parties[a.pt]; if(P)setOut(S,P); else next(S,a); return;}
  if(w==='clinic'){a.rep.clinic=true; a.last={k:'clinic'}; goTo(S,a,CASTLE_DOOR,'castle'); return;}
  if(w==='castle'){goTo(S,a,homeDoor(S,a),'home'); return;}
  if(w==='dojo'){const m=S.t-(a.rep.dojoFrom||S.t), xp=Math.max(4,Math.round(a.lv*25*DOJO_RATE*m/480)); gainExp(S,a,xp); a.rep.dojoXp=xp; tire(a,8); a.rep.back=S.t; a.rep.note='訓練場で一日鍛えた'; a.rep.mood='calm'; ev(S,a,'dj',{x:xp,m}); react(a,'sparkle'); goTo(S,a,CASTLE_DOOR,'castle'); return;}
  next(S,a);
}
// 訓練場：外に出ず、けがの心配なく経験値を稼ぐ。朝から夕方まで鍛えると、いまのレベルの次まで約7割ぶん
export const DOJO_END=1020, DOJO_RATE=.7;
export function next(S,a){
  const td=a.todo;
  if(td.park){td.park=false; // いちばん近い、まだ空いている公園へ
    const ps=S.b.filter(b=>b.type==='park'&&(S.parkUse[b.id]||0)<PARK_CAP).map(b=>({b,d:(bfs(S.g,a.pos,b.door)||[]).length})).sort((x,y)=>x.d-y.d), p=ps[0]&&ps[0].b;
    if(p&&(a.pt?a.morale<50:(a.morale<90||PP(a).lovePark))){a.parkId=p.id; goTo(S,a,p.door,'park'); return;}}
  if(td.board){const bd=first(S,'board'); if(!bd){a.rep.note='おふれが出ていなかった'; goTo(S,a,homeDoor(S,a),'home'); return;} goTo(S,a,bd.door,'board'); return;}
  if(a.quest&&a.quest.k==='dojo'&&!a.rep.dojo){const dj=first(S,'dojo'); if(dj){goTo(S,a,dj.door,'dojo'); return;}} // 訓練場で鍛える日は、まっすぐ訓練場へ
  if(S.t>=660&&!a.rep.late){a.rep.late=true; react(a,'clock');}
  // お金はあるのに、欲しい段階がまだ入荷していない → 報告書で王様に伝える
  for(const t of ['weapon','armor'])if(first(S,t)&&!a.pt){const w=shopOffers(S,a,t,true)[0]; if(w&&w.fresh&&!w.used&&a.gold>=w.p){a.rep.wish=a.rep.wish||{}; a.rep.wish[t]=itemName(w.l,w.tier);}}
  const opts=a.pt?[]:td.shops.filter(t=>first(S,t)&&canBuy(S,a,t)&&td.shopsVisited<(PP(a).maxShops||3)); // 仲間と約束した日は、買い物をせずに酒場へ急ぐ
  if(opts.length){
    let best=null,bl=1e9;
    for(const t of opts){const l=(bfs(S.g,a.pos,first(S,t).door)||[]).length; if(l<bl){bl=l; best=t;}}
    if(PP(a).armorFirst&&opts.includes('armor'))best='armor';
    td.shops=td.shops.filter(x=>x!==best); goTo(S,a,first(S,best).door,best); return;
  }
  if(a.pt&&!td.tavern&&first(S,'tavern')&&!(S.parties[a.pt]||{}).final){td.tavern=true; goTo(S,a,first(S,'tavern').door,'tavern'); return;}
  goTo(S,a,GATE,'gate');
}
// ================= 酒場：仲間と組む =================
export const MEET_AT=600; const MEET_WAIT=60; // 酒場で最初のひとりが待ちはじめてから、置いていくまでの分数
export function tavernArrive(S,a){
  const P=S.parties[a.pt]; if(!P){next(S,a); return;}
  if(P.gone){a.pt=null; a.rep.leftBehind=true; goTo(S,a,GATE,'gate'); return;} // 仲間はもう出てしまった
  P.met.push(a.id); if(P.deadline===null){P.first=S.t; P.deadline=Math.max(S.t+MEET_WAIT,MEET_AT+60);} // 早く着いたら集合の10時まで待ち、来そうな子がいれば11時ごろまで待つ
  a.hidden=true; a.state='stop'; a.until=P.deadline; a.stopWhat='tavern';
  if(partyReady(S,P))setOut(S,P);
}
// 出発してよいか：3人そろった／10時を過ぎて、受けた子が全員着き、これから立て札を見て加わりそうな子もいない
export function partyReady(S,P){
  if(P.met.length>=3)return true;
  if(S.t<MEET_AT)return false;
  if(P.ids.some(i=>!P.met.includes(i)))return false;
  return !S.advs.some(b=>!b.pt&&b.todo&&b.todo.board&&(b.state==='home'||b.state==='walk'||b.state==='stop')&&P.q&&canTake(S,b,P.q));
}
export function partyCheck(S){for(const P of Object.values(S.parties))if(!P.gone&&P.met.length&&partyReady(S,P))setOut(S,P);
  for(const id in S.parties){const P=S.parties[id]; if(P.final&&!P.out&&P.atGate>0&&S.t>=MEET_AT+60)gateGo(S,id);}} // 総力戦：11時になっても来ない子は待たない
// そろった（か、待ちきれなくなった）ので、いる顔ぶれで門へ向かう
export function setOut(S,P){
  const id=Object.keys(S.parties).find(k=>S.parties[k]===P);
  for(const i of P.ids)if(!P.met.includes(i)){const x=S.advs.find(v=>v.id===i); x.pt=null; x.rep.leftBehind=true;}
  P.gone=true; P.ids=P.ids.filter(i=>P.met.includes(i)).sort((i,j)=>{const x=S.advs.find(v=>v.id===i), y=S.advs.find(v=>v.id===j); return (x.job==='white')-(y.job==='white')||atkOf(y)-atkOf(x);}); P.leader=P.ids[0]; const M=P.ids.map(i=>S.advs.find(x=>x.id===i)); // 先頭はいちばん攻撃の高い子、白魔道士は後ろ
  if(M.length<2){for(const m of M){m.pt=null; m.rep.noMate=true;} delete S.parties[id];}
  for(const m of M){m.hidden=false; if(m.pt){m.rep.party=M.filter(x=>x!==m).map(x=>x.name); react(m,'heart');} goTo(S,m,GATE,'gate');}
}
// いっしょに歩いている顔ぶれ（自分をふくむ。組んでいなければ自分だけ）
export function mates(S,a){const id=a.out&&a.out.party; if(!id)return [a]; return S.parties[id].ids.map(i=>S.advs.find(x=>x.id===i)).filter(x=>x.out&&x.out.party===id);}
export const leads=(S,a)=>mates(S,a)[0]===a; // 先頭は、いま外にいる顔ぶれのうち並びがいちばん前の子
export function quitParty(S,a){const id=a.out&&a.out.party; if(!id)return; const P=S.parties[id]; a.out.party=null; P.ids=P.ids.filter(i=>i!==a.id); if(P.leader===a.id)P.leader=P.ids[0]||null;}
export function joinFight(S,F,a){for(const b of mates(S,a)){if(b.out.fight||(b!==a&&b.out.mode!=='go'))continue; b.out.fight=F; if(!F.members.includes(b))F.members.push(b);} if(F.members.length>1)F.co=true;}
// 先頭の子の動きに、うしろの子を合わせる
export function follow(S,L,f){
  const o=f.out; if(!o||o.fight)return;
  if(o.poison>0){o.poison--; f.hp-=1; if(f.hp<=0){f.hp=1; o.poison=0;}}
  if(!L.out){o.at='gate'; o.edge=null; if(o.mode==='go')o.mode='home'; if(!f.rep.note)f.rep.note=L.rep.note; quitParty(S,f); comeBack(S,f); return;}
  const lo=L.out; if(lo.mode!=='go'&&o.mode==='go'){const low=f.hp<=f.hpMax*(PP(f).retreat||.3); goHome(S,f,low?'傷ついて引き返した':L.rep.note,low?'hurt':null);}
  o.at=lo.at; o.edge=lo.edge?{e:lo.edge.e,to:lo.edge.to,left:lo.edge.left}:null;
  if(o.mode==='go'&&DEPTH[o.at]>DEPTH[f.rep.reach||'gate'])f.rep.reach=o.at;
}
export function winnableP(S,a,m,slack){
  const M=mates(S,a); if(M.length<2)return winnable(a,m,slack);
  const dps=M.reduce((t,x)=>t+(mage(x)?Math.max(spellDmg(x)*.8*(m.ghost?1.3:1),physOf(x,m)):(x.job==='white'?.5:x.job==='knight'?1.5:1)*physOf(x,m)),0)-(m.regen||0), rounds=Math.ceil(m.hp/Math.max(1,dps));
  const heal=M.reduce((t,x)=>t+(healer(x)?Math.min(x.out.casts,rounds)*x.mag*3*.7:0),0), aura=m.aura&&!M.some(w=>healer(w)&&w.lv>=8)?m.aura:0;
  return M.every(x=>{const hurt=rounds*(Math.max(1,m.atk-x.def)*(m.hits||1)/M.length*1.25+aura+coldOf(x,m))*(PP(x).dmg||1)-heal/M.length; return x.hp-hurt>x.hpMax*slack;});
}
export function endDay(S){
  for(const a of S.advs){
    if(!a.rep)continue;
    if(a.state==='home')a.rep.note='時間切れで家を出られなかった';
    if((a.state==='walk'||a.state==='stop'||a.state==='gatewait')&&a.rep.dep===null&&a.goal!=='home')a.rep.note='準備が終わらず出発できなかった';
    if(a.rep.dep!==null&&!a.rep.wage)a.rep.missedWage=true;
    if(a.state==='help')helpEnd(S,a);
    if(a.quest&&a.rep.questDone===undefined&&a.quest.k!=='self')a.rep.questDone=questDone(S,a);
    if(a.state==='away'){S.elem+=a.rep.elem; if(a.out&&a.out.poison>0)a.rep.hurt=true; a.out=null; if(!a.rep.note)a.rep.note='日が暮れても帰ってこなかった';}
    if(a.rep.shyNote&&!a.rep.ko&&!a.rep.boss)a.rep.note=a.rep.shyNote;
    if(a.rep.coN){const best=Object.entries(a.rep.coN).sort((x,y)=>y[1]-x[1])[0]; a.rep.pal=best[0]; a.rep.palN=best[1];}
    if(a.state==='rest'||a.restDay){a.morale=Math.min(100,Math.max(a.morale+25,a.injured?0:80)); a.restDay=false;} // 休んだ翌朝は絶好調（けがの療養は別）
    // けが：やられたら休み（主や親玉が相手なら大けが）、傷ついて帰っただけなら翌朝の寝坊
    if(a.rep.ko){a.injured={grade:a.rep.bigKo?'big':'mid',left:a.rep.bigKo?2:1}; a.rep.injuredNew=a.injured.grade;}
    else if(a.injured){a.injured.left-=(a.injured.grade==='big'&&a.treated===S.day)?2:1; if(a.injured.left<=0)a.injured=null;}
    else if(a.rep.hurt){a.oversleep=a.rep.clinic?20:40;}
    if(a.pid==='makezu'&&a.rep.losses>a.rep.wins)a.morale=Math.min(100,a.morale+10); // 負けた翌日はやる気が上がる
    a.morale=Math.min(100,a.morale+6);
    a.quest=null; a.lastTrail=a.trail; a.state='idle'; a.hidden=true; a.walk=null; a.pos={...homeDoor(S,a)};
  }
  for(const c of S.carps){c.hidden=true; c.walk=null; c.state='idle'; c.site=null; c.pos={...CASTLE_DOOR};}
  for(const d of S.docs){d.hidden=true; d.walk=null; d.state='idle'; d.patient=null;}
  if(S.clearLog&&S.clearLog.length){const L=S.clearLog, sum=L.reduce((t,c)=>t+c.got,0), fd=L.reduce((t,c)=>t+c.find,0), kinds=Object.keys(WASTE).filter(k=>L.some(c=>c.k===k)).map(k=>`${WASTE[k].n}${L.filter(c=>c.k===k).length}`).join('・');
    S.builtToday.push(`荒れ地を片づけた：${kinds}（${RES}+${sum}）`); if(fd)S.builtToday.push(`がれきの下から古い宝箱が出てきた（${RES}+${fd}）`); S.clearLog=[];}
  if(S.carpFound)S.builtToday.push(`大工が街で${RES}を${S.carpFound}拾った`);
  const newFound=[]; for(const a of S.advs)if(a.rep&&a.rep.found!=null&&!S.found[a.rep.found]&&!newFound.some(f=>f.ar===a.rep.found)){newFound.push({ar:a.rep.found,danger:dangerOf(S,a.rep.found),by:S.advs.filter(x=>x.rep&&x.rep.found===a.rep.found).map(x=>x.name)});} // 入口の知らせ
  const won=S.justWon?S.wonAr:null, fin=won!=null&&!!AREAS[won].final; if(won!=null&&!fin){S.stones=(S.stones||0)+1; S.chapter=1+S.stones;} // 親玉を倒すと精霊石。石の数で王様の位が上がる
  if(fin)S.ending={day:S.day}; // 影の王を倒した：エンディング
  const door=won!=null&&!fin&&S.stones>=4&&!S.found[4]; if(door){S.found[4]=true; S.ex[4]=100;} // 4つそろうと、城の地下の扉が開く
  const areaNow=won??S.area;
  const HL=highlights(S); for(const f of newFound)S.found[f.ar]=true; const GN=checkGoals(S), GT=goalsOf(S);
  S._ar=areaNow; S.lastReport={found:newFound,rank:S.chapter||1,stones:S.stones||0,chapterNow:S.chapter||1,hl:HL,goalsNew:GN,goalsDone:GT.filter(q=>S.goals[q.id]).length,goalsAll:GT.length,day:S.day,area:areaNow,cleared:won!=null&&!fin?{name:AREAS[won].name,stone:AREAS[won].stone,rank:S.chapter,door}:null,final:fin,won:S.justWon,built:S.builtToday.slice(),bossDown:S.bossDown,world:JSON.parse(JSON.stringify(S.world)),worldFrom:S.worldStart||newWorld(),explore:S.ex[areaNow],exploreFrom:(S.exStart||[])[areaNow]||0,elemAfter:S.elem,
    advs:S.advs.filter(a=>a.rep).map(a=>({id:a.id,name:a.name,tunic:a.tunic,hair:a.hair,pid:a.pid,k:a.k,lv:a.lv,hp:a.hp,hpMax:a.hpMax,atk:a.atk,def:a.def,morale:a.morale,gold:a.gold,wlv:a.wlv,alv:a.alv,wl:a.wl,al:a.al,own:{...a.own},job:a.job||null,mag:a.mag||0,want:wantOf(S,a),quest:a.rep.quest||null,questDone:!!a.rep.questDone,wTag:a.wTag||null,aTag:a.aTag||null,...a.rep,held:a.gold,expNow:a.exp,ev:a.rep.ev.slice(),ups:a.rep.ups.slice(),bought:a.rep.bought.slice()}))};
  S._ar=undefined; S.area=focusArea(S); S.wonAr=null;
  S.nom={}; // 個別のおふれはその日かぎり
  S.board=[]; // 立て札は毎晩はがす。王様は毎朝、貼る依頼を選び直す
  S.builtToday=[]; S.foundToday=[]; // 夜のあいだに決めたこと（投資など）は、次の報告書に載る
  S.day++; S.phase='report';
}

