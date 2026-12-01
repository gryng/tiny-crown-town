import { AREAS, CA, CASTLE_DOOR, DEPTH, EDGES, GATE, GATE_BY, JOBS, MON, NODES, PP, STUDY_NEED, TRAITS, TURN, W, ZONE, bossMon, caster, castsOf, healer, inA, inArea, mage, react, spellDmg } from './data.js';
import { follow, goTo, joinFight, leads, mates, quitParty, winnableP } from './day.js';
import { ELEM_K, MASTER_ELEM, at, chooseGear, destArea, first, seenMon } from './town.js';
import { anteNode, bossId, bossUnknown, keysLeft, scoutBoss, want } from './quests.js';
import { missOf, moodOf, names } from './report.js';

export const units=S=>EDGES.filter(e=>inA(S,e)&&!e.bossWay&&!e.side).length+Object.values(NODES).filter(n=>inA(S,n)&&n.room&&!n.side).length+Object.values(NODES).filter(n=>inA(S,n)&&n.master).length;
export function newWorld(){return {trips:{},searched:{},searchDay:{},master:{},chest:{},clue:false,cut:false,vein:{},veinG:{},study:{},keysTaken:{},fieldLeft:{}};}
export const safety=(S,e)=>{const n=S.world.trips[e.id]||0; return n>=60?2:n>=1?1:0;};
export const elen=(S,e)=>Math.max(1,Math.ceil(e.len*[e.mud?1.3:1,.9,.75][safety(S,e)]));
export const erisk=(S,e)=>e.risk*[1,.8,.5][safety(S,e)];
export const other=(e,id)=>e.a===id?e.b:e.a;
export const masterAlive=(S,id)=>NODES[id].master&&!S.world.master[id];
export function unit(S,a){const d=100/units(S); S.explore=Math.min(100,S.explore+d); if(a){const M=mates(S,a); for(const x of M)x.rep.explore+=d/M.length;} if(S.explore>99.99)S.explore=100;}
// 使える道だけで最短の道のりを調べる。block(nodeId)が真の地点は通り抜けない（目的地にはできる）
export function route(S,from,to,opt={}){
  const dist={[from]:0}, prev={}, done={};
  for(;;){
    let u=null; for(const k in dist)if(!done[k]&&(u===null||dist[k]<dist[u]))u=k;
    if(u===null)return null; if(u===to)break; done[u]=true;
    if(u!==from&&opt.block&&opt.block(u))continue;
    for(const e of EDGES){
      if(e.a!==u&&e.b!==u)continue; if(!inArea(S,e))continue; if(e.cut&&!S.world.cut)continue; if(e.bossWay&&!opt.boss&&!NODES[from].boss)continue;
      const v=other(e,u), c=dist[u]+elen(S,e)+(opt.safe?erisk(S,e)*25:0);
      if(dist[v]===undefined||c<dist[v]){dist[v]=c; prev[v]=e;}
    }
  }
  const path=[]; let n=to, cost=0; while(n!==from){const e=prev[n]; path.unshift(e); cost+=elen(S,e); n=other(e,n);}
  return {path,cost};
}
export function gainExp(S,a,n){a.exp+=n; a.rep.exp+=n; while(a.exp>=a.lv*25){a.exp-=a.lv*25; a.lv++;
    const up={lv:a.lv,...(a.job&&JOBS[a.job]?JOBS[a.job].up(a.lv):{hp:3,atk:1})};
    a.hpMax+=up.hp; a.atk+=up.atk; if(up.mag)a.mag=(a.mag||0)+up.mag; if(up.def)a.def+=up.def;
    a.rep.ups.push(up); a.rep.ev.push({t:S.t,k:'u'});}}
export const atkOf=a=>a.atk+(PP(a).atk||0);
// 戦いの疲れでやる気が下がるのは、1日に18まで（たくさん戦える強い子ほど休みがちになるのを防ぐ）
export function tire(a,n){const o=a.out||{}, left=Math.max(0,18-(o.tired||0)), d=Math.min(n,left); o.tired=(o.tired||0)+d; a.morale=Math.max(0,a.morale-d);}
// 合間にやることは、その日の気分で決まる。性格の得意（style）が7割、ほかの2つが1割5分ずつ
export const STYLES=['mine','treasure','train'], STYLE_MAIN=.7;
export function rollStyle(S,a){const main=PP(a).style, x=S.rng(); if(x<STYLE_MAIN)return main; const rest=STYLES.filter(k=>k!==main); return rest[x<STYLE_MAIN+(1-STYLE_MAIN)/2?0:1];}
export const styleOf=a=>(a.rep&&a.rep.style)||PP(a).style;
export const digStyle=a=>styleOf(a)==='mine'||styleOf(a)==='treasure';
// 勝てそうかの見立て（部屋の主や親玉に挑むかどうか）
export const coldOf=(a,m)=>Math.max(0,(m.cold||0)-(a.al==='mail'?Math.floor(a.alv/2):Math.floor(a.alv/4)));
// 1ラウンドの手ごたえ（霊体には物理が半分、再生ぶんは差し引く）
export const physOf=(a,m)=>Math.max(1,atkOf(a)-m.def)*(m.ghost?.5:1);
export function winnable(a,m,slack){
  const rounds=Math.ceil(m.hp/Math.max(1,(mage(a)?Math.max(spellDmg(a)*.8*(m.ghost?1.3:1),physOf(a,m)):physOf(a,m)*(a.job==='knight'?1.5:1))-(m.regen||0))), heal=healer(a)?castsOf(a)*a.mag*3*.7:0;
  const hurt=rounds*(Math.max(1,m.atk-a.def)*(m.hits||1)+(m.aura||0)+coldOf(a,m))*(PP(a).dmg||1)-heal;
  return a.hp-hurt>a.hpMax*slack;
}
export function depart(S,a){
  a.rep.dep=S.t; a.state='away'; a.hidden=true; a.rep.reach='gate'; a.rep.style=a.quest&&a.quest.k==='gather'?'mine':a.quest&&a.quest.k==='train'?'train':rollStyle(S,a); a.rep.styleOdd=!(a.quest&&(a.quest.k==='gather'||a.quest.k==='train'))&&a.rep.style!==PP(a).style;
  const q=a.quest||{k:'self'}, ar=destArea(S,a), field=q.k==='field'||!S.found[ar]?ar:null; // 依頼のエリアへ。集め・腕・自主練は、腕前に合ったエリア
  a.out={at:'gate',edge:null,act:null,fight:null,mode:'go',poison:0,detours:0,rests:0,want:null,casts:castsOf(a),ar,field}; a.rep.ar=ar; chooseGear(S,a,true);
}
export const turnsLeft=S=>Math.floor((GATE_BY-S.t)/TURN);
export const locKey=o=>o.edge?'e:'+o.edge.e.id:'n:'+o.at;
export function ev(S,a,k,d){a.rep.ev.push({t:S.t,k,...d});}
export function goHome(S,a,why,flag){const o=a.out; if(o.mode==='go'){o.mode='home'; a.rep.note=why; if(flag)a.rep[flag]=true;} o.want=null;}
export function comeBack(S,a){
  const o=a.out; if(o.poison>0)a.rep.hurt=true;
  a.out=null; a.pos={...GATE}; a.hidden=false; S.elem+=a.rep.elem; a.rep.back=S.t; a.slow=a.ko;
  a.rep.mood=moodOf(a); react(a,'m_'+a.rep.mood); a.last={k:'back'};
  const cl=first(S,'clinic'); if(cl&&a.rep.hurt&&!a.ko)goTo(S,a,cl.door,'clinic'); else goTo(S,a,CASTLE_DOOR,'castle'); // 傷ついていたら、城の前に診療所へ寄る
}
export function meet(S,mid,a){const K=S.know[mid]||(S.know[mid]={seen:0}); if(!K.seen){(S.foundToday=S.foundToday||[]).push({mid,first:true,by:a&&a.name});} K.seen++;}
export function learn(S,mid,a){
  const m=MON[mid], K=S.know[mid]||(S.know[mid]={seen:1}), left=TRAITS.filter(([t])=>m[t]&&!K[t]); if(!left.length)return null;
  if(!(m.boss||m.master)&&K.seen>1&&S.rng()>.5)return null;
  const [t,lb]=left[0]; K[t]=true; (S.foundToday=S.foundToday||[]).push({mid,t,lb,by:a&&a.name}); if(a&&a.rep)a.rep.learned=(a.rep.learned||[]).concat([`${m.n}は${lb}`]); return t;
}
export function startFight(S,a,mid,key,atNode){
  const m=MON[mid], F={mid,m,hp:m.hp,key,members:[a],round:0,crit:{},hit:{},atNode}; meet(S,mid,a);
  a.out.fight=F; S.fights.push(F); joinFight(S,F,a);
  if(PP(a).solo)return;
  for(const b of S.advs){ if(b===a||b.state!=='away'||!b.out||b.out.fight||b.out.act||b.out.mode!=='go'||PP(b).solo||b.out.party)continue; if(locKey(b.out)!==key)continue; const ea=a.out.edge, eb=b.out.edge; if(ea&&(!eb||ea.to!==eb.to||Math.abs(ea.left-eb.left)>1))continue; b.out.fight=F; F.members.push(b); F.co=true; }
}
export function leaveFight(F,a){F.members=F.members.filter(x=>x!==a); a.out.fight=null;}
export function fightRound(S,F){
  const r=S.rng, m=F.m; F.round++;
  const strike=only=>{ for(const a of F.members){ if(F.hp<=0)break; if(only&&!only(a))continue;
      // 白魔道士：体力が半分を切った仲間（自分も）がいたら、攻撃のかわりに「いやしの光」
      if(healer(a)&&a.out.casts>0){const t=F.members.filter(x=>x.hp<x.hpMax*.5).sort((x,y)=>x.hp/x.hpMax-y.hp/y.hpMax)[0];
        if(t){a.out.casts--; t.hp=Math.min(t.hpMax,t.hp+a.mag*3); F.heal=F.heal||{}; F.heal[a.id]=(F.heal[a.id]||0)+1; F.healed=F.healed||{}; if(t!==a)F.healed[t.id]=a.name; continue;}}
      if(mage(a)&&a.out.casts>0&&(m.master||m.boss||F.hp>Math.max(1,atkOf(a)-m.def)*2)){a.out.casts--; F.hp-=Math.round(spellDmg(a)*(m.ghost?1.3:1)); F.spell=F.spell||{}; F.spell[a.id]=(F.spell[a.id]||0)+1; continue;} // 黒魔法：守りを無視。弱い相手には使わない
      if(a.job==='knight'&&a.out.casts>0&&(m.master||m.boss||F.hp>Math.max(1,atkOf(a)-m.def)*2)){a.out.casts--; F.skill=F.skill||{}; F.skill[a.id]=(F.skill[a.id]||0)+1; // 技「二連斬り」：1ラウンドに2回斬る（空振りしない）
        for(let k=0;k<2&&F.hp>0;k++){const c2=r()<(a.morale/1000+.06), b=atkOf(a); let d=c2?b*2:Math.max(1,b-m.def+Math.floor(r()*3)-1); if(m.ghost)d=Math.ceil(d/2); if(c2)F.crit[a.id]=(F.crit[a.id]||0)+1; F.hp-=d;} continue;}
      if(r()<missOf(a)){F.miss=F.miss||{}; F.miss[a.id]=(F.miss[a.id]||0)+1; continue;} // 気が乗らず、空振り
      if(a.wl==='axe'&&a.wlv&&m.swift&&r()<.25){F.miss=F.miss||{}; F.miss[a.id]=(F.miss[a.id]||0)+1; continue;} // 斧はすばやい相手に空振りしやすい
      const crit=r()<(a.morale/1000+(PP(a).roll?.03:0)+(a.job==='knight'?.06:0)), base=atkOf(a);
      let d=crit?base*2:Math.max(1,base-m.def+Math.floor(r()*3)-1);
      if(!crit&&a.wlv&&a.wl==='axe'&&m.hard)d+=m.def;   // 斧は硬い守りを割る
      if(!crit&&a.wlv&&a.wl==='dagger'){ if(m.hard)d=Math.max(1,d-1); if(m.swift)d=Math.ceil(d*1.3)+1; } // 短剣は硬い相手が苦手、すばやい相手に強い
      if(m.ghost)d=Math.ceil(d/2); // 霊体には、剣や斧が効きにくい
      if(crit)F.crit[a.id]=(F.crit[a.id]||0)+1; F.hp-=d; } };
  const bite=()=>{ for(let h=0;h<(m.hits||1);h++)bite1(); };
  const bite1=()=>{ if(F.hp<=0||!F.members.length)return; const wt=x=>caster(x)&&F.members.length>1?.43:1; let pick=r()*F.members.reduce((t,x)=>t+wt(x),0), a=F.members[0]; for(const x of F.members){pick-=wt(x); if(pick<0){a=x;break;}} // 魔物は前の子を狙いやすい（白魔道士は後ろ）
      const d=Math.max(1,Math.round(Math.max(1,m.atk-a.def+Math.floor(r()*3)-1)*(PP(a).dmg||1)*(a.job==='knight'?.85:1))); a.hp-=d; F.hit[a.id]=(F.hit[a.id]||0)+1; if(m.leech)F.hp=Math.min(m.hp,F.hp+Math.ceil(d/2));
      if(m.steal&&a.job!=='thief'&&a.gold>0&&r()<.25){const g=Math.min(a.gold,5+Math.floor(r()*11)); a.gold-=g; a.rep.gold-=g; a.rep.stolen=(a.rep.stolen||0)+g; if(!F.stole)F.stole={}; F.stole[a.id]=(F.stole[a.id]||0)+g;} };
  const quick=a=>(a.wl==='dagger'&&a.wlv>0)||a.job==='thief'; // 短剣の子と盗賊は、すばやい魔物より先に斬りこむ
  if(m.swift){strike(quick); bite(); strike(a=>!quick(a));} else {strike(); bite();}
  // 親玉の毒の沼など：戦っている全員が毎ラウンド受ける。毒消しを覚えた白魔道士（Lv8〜）がいれば防げる
  if(m.aura&&F.hp>0&&!F.members.some(x=>healer(x)&&x.lv>=8))for(const a of F.members)a.hp-=m.aura;
  if(m.cold&&F.hp>0)for(const a of F.members)a.hp-=coldOf(a,m); // 冷気：よろいを着ていると冷えにくい
  if(m.regen&&F.hp>0)F.hp=Math.min(m.hp,F.hp+m.regen); // 傷がふさがる
  const names=a=>F.members.filter(x=>x!==a).map(x=>x.name);
  if((F.hp<=0||F.members.some(x=>x.hp<=x.hpMax*.5))&&!F.learned){F.learned=true; learn(S,F.mid,F.members[0]);} // 戦ってみて、特徴がひとつわかる
  if(F.hp<=0){
    const pot=Math.round((m.elem[0]+Math.floor(r()*(m.elem[1]-m.elem[0]+1)))*(m.boss?1:ELEM_K));
    for(const a of F.members.slice()){
      const share=a.out.party?F.members.filter(x=>x.out.party===a.out.party).length:1, got=Math.ceil(pot/share), gg=Math.ceil(m.gold/share); // 経験値は全員が満額、時のかけらとゴールドは山分け
      a.rep.elem+=got; a.gold+=gg; a.rep.gold+=gg; a.rep.wins++; tire(a,3);
      ev(S,a,m.boss?'B':'w',{m:F.mid,r:F.round,c:F.crit[a.id]||0,mi:(F.miss||{})[a.id]||0,co:names(a),e:got,h:(F.heal||{})[a.id]||0,hb:(F.healed||{})[a.id]||null,sp:(F.spell||{})[a.id]||0,sk:(F.skill||{})[a.id]||0,st:(F.stole||{})[a.id]||0});
      if(m.poison&&F.hit[a.id]){ if(F.members.some(x=>healer(x)&&x.lv>=8))ev(S,a,'pc',{}); else {a.out.poison=6; ev(S,a,'p',{});} }
      gainExp(S,a,styleOf(a)==='train'?Math.round(m.xp*1.25):m.xp);
      if(m.master)a.rep.masterAt=F.atNode;
      if(m.boss){a.rep.boss=true;} if(m.master)a.rep.master=m.n;
      for(const nm of names(a)){a.rep.coN=a.rep.coN||{}; a.rep.coN[nm]=(a.rep.coN[nm]||0)+1;}
      a.out.fight=null;
    }
    if(m.boss){S.bossDown=true; S.justWon=true; S.wonAr=CA(S); for(const a of F.members)goHome(S,a,'親玉を倒して凱旋');}
    if(m.master&&F.atNode){S.world.master[F.atNode]=true; unit(S,F.members[0]); const g=MASTER_ELEM[CA(S)]||25; S.elem+=g; S.masterElem=(S.masterElem||0)+g; for(const a of F.members)a.rep.masterElem=g;} // 主を倒すと、王様に時のかけら
    F.members=[]; return;
  }
  for(const a of F.members.slice()){
    const P=PP(a), line=(P.retreat||.3)*(m.boss?.6:1);
    if(a.hp<=0){a.hp=0; a.ko=true; a.rep.ko=true; a.rep.losses++; a.morale=Math.max(0,a.morale-20); ev(S,a,m.boss?'b':'l',{m:F.mid,r:F.round,co:names(a)}); ev(S,a,'x',{}); leaveFight(F,a); quitParty(S,a); a.out.mode='ko'; a.out.want=null; a.rep.bigKo=!!(m.boss||m.master); a.rep.note='やられて逃げ帰った'; continue;}
    const late=turnsLeft(S)<=((route(S,a.out.at,'gate')||{cost:0}).cost+2);
    if(a.hp<=a.hpMax*line||late){
      if(m.swift&&r()<(a.job==='thief'?.05:(a.al==='cloth'&&a.alv)||(a.wl==='dagger'&&a.wlv)?.15:.45)){ev(S,a,'f',{m:F.mid}); continue;} // すばやい魔物からは逃げそこなうことがある（旅装束や短剣なら逃げやすい）
      a.rep.losses++; tire(a,m.boss?8:3); ev(S,a,m.boss?'b':'l',{m:F.mid,r:F.round,co:names(a),late:late&&a.hp>a.hpMax*line});
      if(m.poison&&F.hit[a.id])a.out.poison=6;
      leaveFight(F,a); quitParty(S,a);
      if(a.out.edge&&a.out.mode==='go'){const e=a.out.edge; a.out.edge={e:e.e,to:other(e.e,e.to),left:Math.max(1,elen(S,e.e)-e.left)};} // 来た道を戻る
      if(late)goHome(S,a,'日が暮れて引き返した'); else if(a.hp<=a.hpMax*(P.retreat||.3))goHome(S,a,'傷ついて引き返した','hurt');
      a.out.fled=F.atNode||null;
    }
  }
}
// 外にいる全員の1ターン
export function outTurnAll(S){
  for(const F of S.fights.slice()){S._ar=F.members[0]&&F.members[0].out?F.members[0].out.ar:undefined; fightRound(S,F);}
  S.fights=S.fights.filter(F=>F.members.length);
  for(const a of S.advs){ if(a.state!=='away'||!a.out)continue; if(a.out.fight||!leads(S,a)){continue;} S._ar=a.out.ar; const M=mates(S,a); outTurn(S,a); for(const f of M)if(f!==a)follow(S,a,f); }
  S._ar=undefined;
}
export function outTurn(S,a){
  const o=a.out, r=S.rng, P=PP(a);
  if(o.justFought){o.justFought=false;}
  if(o.poison>0&&o.mode!=='ko'){o.poison--; a.hp-=1; if(a.hp<=0){a.hp=1; o.poison=0;}}
  if(o.act){ o.act.left--; if(o.act.left<=0){const k=o.act.k; o.act=null; actDone(S,a,k);} return; }
  if(o.edge){
    const E=o.edge;
    if(E.find){ // 入口を探しながら野原を歩く。手間は日をまたいで残る
      const W=S.world, M=mates(S,a); W.fieldLeft[E.e.id]=(W.fieldLeft[E.e.id]??E.e.find)-M.length; for(const x of M)x.rep.fieldWork=(x.rep.fieldWork||0)+1; E.left=Math.max(0,W.fieldLeft[E.e.id]);
      if(E.left>0){const from=other(E.e,E.to), back=route(S,from,'gate'); if(turnsLeft(S)<=(back?back.cost:0)+3+(P.margin===undefined?2:P.margin)||a.hp<=a.hpMax*(P.retreat||.3)){o.edge={e:E.e,to:from,left:2,back:true}; goHome(S,a,'日が暮れる前に、入口探しを切り上げて戻った'); return;}}
    } else E.left--;
    if(E.left<=0&&E.back){o.at=E.to; o.edge=null; arriveNode(S,a); return;}
    if(E.left<=0){ const was=S.world.trips[E.e.id]||0; S.world.trips[E.e.id]=was+mates(S,a).length; if(!was&&!E.e.bossWay){if(!E.e.side)unit(S,a); for(const x of mates(S,a))x.rep.newRoad=true; ev(S,a,'n',{e:E.e.id});} o.at=E.to; o.edge=null; arriveNode(S,a); return; }
    if(o.mode!=='ko'&&!(o.mode==='home'&&a.hp<=a.hpMax*(P.retreat||.3))&&r()<erisk(S,E.e)){
      const key='e:'+E.e.id;
      const tbl=ZONE[E.e.zone]; let x=r(), mid=tbl[tbl.length-1][0]; for(const [id,w] of tbl){if(x<w){mid=id;break;} x-=w;}
      startFight(S,a,mid,key,null);
    }
    return;
  }
  decide(S,a);
}
export function arriveNode(S,a){
  const o=a.out;
  if(o.mode==='go'&&DEPTH[o.at]>DEPTH[a.rep.reach||'gate'])a.rep.reach=o.at;
  if(o.at==='gate'&&o.mode!=='go'){comeBack(S,a); return;}
  if(o.mode!=='ko'&&o.field!=null&&!S.found[o.field]&&a.rep.found==null&&o.at===AREAS[o.field].door){for(const x of mates(S,a)){x.rep.found=o.field; ev(S,x,'dk',{ar:o.field});} goHome(S,a,`${AREAS[o.field].name}の入口を見つけたので、知らせに戻った`); return;} // 入口を見つけたら、まず知らせに帰る
  if(o.mode==='go'&&NODES[o.at].boss&&!S.bossDown){const F=S.fights.find(f=>f.key==='n:'+o.at); if(F&&!PP(a).solo){joinFight(S,F,a); return;} startFight(S,a,NODES[o.at].mon,'n:'+o.at,o.at); return;}
  if(o.mode==='go'&&masterAlive(S,o.at)){
    const F=S.fights.find(f=>f.key==='n:'+o.at); if(F&&!PP(a).solo){joinFight(S,F,a); return;}
    startFight(S,a,NODES[o.at].master,'n:'+o.at,o.at); return;
  }
}
export function actDone(S,a,k){
  const o=a.out, r=S.rng, W=S.world, id=o.at, N=NODES[id], M=mates(S,a), n=M.length, cut=v=>Math.ceil(v/n); // 組んでいるときは山分け
  if(k==='rest'){for(const x of M){const g=Math.ceil(x.hpMax*(N.rest?.3:.1)); x.hp=Math.min(x.hpMax,x.hp+g); ev(S,x,'r',{n:id,g});}}
  if(k==='search'){
    const got=cut(Math.round((10+Math.floor(r()*7))*(N.rich||1)*ELEM_K)); W.searchDay[id]=S.day;
    const first=!W.searched[id]; if(first){W.searched[id]=true; if(!N.side)unit(S,a);}
    let chest=0; if(N.chest&&!W.chest[id]){W.chest[id]=true; chest=cut(N.chest);}
    let clue=false; if(N.clue&&!W.clue){W.clue=true; clue=true;}
    for(const x of M){x.rep.elem+=got; x.gold+=chest; x.rep.gold+=chest; ev(S,x,'s',{n:id,e:got,first,chest,clue});}
  }
  if(k==='mine'){const v=W.vein[id]===undefined?1:W.vein[id], got=cut(Math.max(2,Math.round((9+r()*5)*v*(N.rich||1)*ELEM_K))); W.vein[id]=Math.max(0,v-.06); for(const x of M){x.rep.elem+=got; ev(S,x,'s',{n:id,e:got,mine:true});}}
  if(k==='treasure'){const v=W.veinG[id]===undefined?1:W.veinG[id], got=cut(Math.max(2,Math.round((9+r()*5)*v*(N.rich||1)*(a.job==='thief'?1.5:1)))); W.veinG[id]=Math.max(0,v-.06); for(const x of M){x.gold+=got; x.rep.gold+=got; ev(S,x,'s',{n:id,g:got,treasure:true});}}
  if(k==='scout'&&S.world.scoutDay!==S.day&&bossUnknown(S))scoutBoss(S,a);
  if(k==='study'){
    W.study[id]=(W.study[id]||0)+2*Math.max(1,M.filter(x=>(x.quest||{}).k==='study'&&x.quest.n===id).length);
    while(W.study[id]>=STUDY_NEED&&keysLeft(S,id)){W.study[id]-=STUDY_NEED; findKey(S,id,a,M);}
  }
  if(k==='open'&&!W.cut){W.cut=true; a.rep.opened=true; ev(S,a,'o',{});}
  if(k==='detour'){for(const x of M){x.morale=Math.min(100,x.morale+6); x.hp=Math.min(x.hpMax,x.hp+2);}}
}
// 鍵の品を見つけた：店のその系統が、次の段階を入荷できるようになる。最初のひとつで、その部屋の手がかり（魔物の特徴）もわかる
export function findKey(S,id,a,M){
  const W=S.world, N=NODES[id], i=W.keysTaken[id]||0, [l,name]=N.keys[i]; W.keysTaken[id]=i+1; S.keys[l]=(S.keys[l]||0)+1; (S.items=S.items||{})[name]=true;
  const by=M.filter(x=>(x.quest||{}).k==='study'&&x.quest.n===id); for(const x of (by.length?by:[a])){x.rep.keyGot=(x.rep.keyGot||[]).concat([{n:id,name,l}]); ev(S,x,'k',{n:id,name});}
  (S.foundToday=S.foundToday||[]).push({key:true,n:id,name,l,by:(by.length?by:[a]).map(x=>x.name)});
  if(i===0)for(const [mid,t] of N.info||[]){const m=MON[mid], K=S.know[mid]||(S.know[mid]={seen:0}), tt=t==='?'?(TRAITS.find(([k])=>m[k]&&!K[k])||[])[0]:t; if(!tt||K[tt]||!m[tt])continue; K[tt]=true; K.heard=true; const lb=TRAITS.find(([k])=>k===tt)[1]; S.foundToday.push({mid,t:tt,lb,by:a.name,note:true,n:id});}
}
export function moveAlong(S,a,rt){const e=rt.path[0], M=mates(S,a), f=(M.every(x=>x.job==='thief')?.85:1)*(!e.mud?1:M.some(x=>x.al==='mail'&&x.alv>=2)?1.15:M.every(x=>x.al==='cloth'&&x.alv)?.8:1); a.out.edge={e,to:other(e,a.out.at),left:Math.max(1,Math.round(elen(S,e)*f))}; if(e.find&&!S.world.trips[e.id]&&a.out.mode==='go'){a.out.edge.find=true; a.out.edge.left=Math.max(1,S.world.fieldLeft[e.id]??e.find);}} // よろい（2段階〜）はぬかるみで重く、全員が旅装束なら軽い
export function decide(S,a){
  const o=a.out, r=S.rng, P=PP(a), W=S.world, id=o.at, N=NODES[id];
  if(o.at==='gate'&&o.mode!=='go'){comeBack(S,a); return;}
  const home=route(S,id,'gate',{safe:P.safe}), left=turnsLeft(S), margin=P.margin===undefined?2:P.margin;
  if(o.mode==='ko'||o.mode==='home'){ if(home.path.length)moveAlong(S,a,home); else comeBack(S,a); return; }
  // 帰る判断：時間、体力
  if(left<=home.cost+margin){goHome(S,a,'日が暮れて引き返した'); return decide(S,a);}
  if(a.hp<=a.hpMax*(P.retreat||.3)){goHome(S,a,'傷ついて引き返した','hurt'); return decide(S,a);}
  const slack=left-home.cost-margin;
  // 休憩
  const restLine=P.rest===undefined?.5:P.rest;
  const M=mates(S,a);
  if(M.length>1){ // 組んでいるとき：白魔道士が弱った仲間を回復し、だれかが限界なら全員で引き返す
    for(const w of M){ if(!healer(w)||w.out.casts<=0)continue; const t=M.filter(x=>x.hp<x.hpMax*.5).sort((x,y)=>x.hp/x.hpMax-y.hp/y.hpMax)[0]; if(!t)break;
      w.out.casts--; t.hp=Math.min(t.hpMax,t.hp+w.mag*3); ev(S,w,t===w?'hs':'ho',{to:t.name}); if(t!==w)ev(S,t,'hg',{by:w.name}); return; }
    const weak=M.find(x=>x!==a&&x.hp<=x.hpMax*(PP(x).retreat||.3)); if(weak){goHome(S,a,`${weak.name}が傷ついたので、そろって引き返した`); return decide(S,a);}
  }
  if(healer(a)&&o.casts>0&&a.hp<a.hpMax*restLine){o.casts--; a.hp=Math.min(a.hpMax,a.hp+a.mag*3); ev(S,a,'hs',{}); return;}
  if(M.some(x=>x.hp<x.hpMax*(N.rest?Math.max(restLine,.8):restLine))&&slack>4&&o.rests<(N.rest?6:3)){o.rests++; o.act={k:'rest',left:2}; return;}
  o.rests=0;
  // 入口探し：見つけていない方角の入口をめざす
  if(o.field!=null&&!S.found[o.field]&&a.rep.found==null){const rt=route(S,id,AREAS[o.field].door,{}); if(rt&&rt.path.length){moveAlong(S,a,rt); return;}}
  // 部屋：調べる、近道を開く
  const strike=M.length>1&&((a.behest==='boss'&&S.explore>=100&&!S.bossDown)||Object.keys(NODES).some(nid=>inArea(S,NODES[nid])&&masterAlive(S,nid))); // 組んでいて、主か親玉が残っている：掘ったりせず、まっすぐ壁へ向かう
  const Qs=a.quest||{};
  if(Qs.k==='study'&&Qs.n===id&&keysLeft(S,id)&&slack>3&&!masterAlive(S,id)){o.act={k:'study',left:2}; return;} // 詳しく調べる（2ターンずつ）
  if(Qs.k==='scout'&&id===anteNode(S)&&W.scoutDay!==S.day&&bossUnknown(S)&&slack>4&&!S.bossDown){o.act={k:'scout',left:4}; return;} // 物かげから親玉をのぞく（1日にひとつ）
  if(N.room&&!masterAlive(S,id)){
    if(W.searchDay[id]!==S.day&&slack>3&&!(strike&&W.searched[id])){o.act={k:'search',left:3}; return;}
    if(digStyle(a)&&!strike){o.digs=o.digs||{}; const vk=styleOf(a)==='mine'?'vein':'veinG', v=W[vk][id]===undefined?1:W[vk][id]; if((o.digs[id]||0)<2&&v>.25&&slack>6){o.digs[id]=(o.digs[id]||0)+1; o.act={k:styleOf(a),left:3}; return;}}
    if(N.clue&&W.clue&&!W.cut&&W.opening!==S.day&&slack>8){W.opening=S.day; o.act={k:'open',left:6}; return;}
  }
  // 行き先を決める
  const brave=P.brave?-1:P.safe?.45:.15;
  const Qm=a.quest||{k:'self'}, mine=nid=>Qm.k==='master'&&Qm.n===nid; // 主に挑むのは、その討伐の依頼を受けた子だけ
  const can=nid=>!masterAlive(S,nid)||(mine(nid)&&winnableP(S,a,MON[NODES[nid].master],brave));
  const block=nid=>masterAlive(S,nid);
  let best=null; const offer=(to,bonus,what,opt)=>{ if(to===id)return; const rt=route(S,id,to,{block,safe:P.safe,...opt}); if(!rt)return; const back=route(S,to,'gate'); if(rt.cost+(back?back.cost:99)+margin+3>left)return; const sc=rt.cost-bonus; if(!best||sc<best.sc)best={sc,rt,what,to}; };
  if(a.behest==='boss'&&S.explore>=100&&!S.bossDown){
    if((a.quest||{}).k==='final'||winnableP(S,a,bossMon(S),(P.brave?-1:P.safe?.3:0)+(seenMon(S,bossId(S))?0:.15)))offer(AREAS[CA(S)].bossNode,50,'boss',{boss:true});
    else if(!a.rep.shy){for(const x of M){x.rep.shy=true; x.rep.shyNote=M.length>1?'組んでも親玉にはまだ勝てそうにないと見て、腕をみがいた':'親玉にはまだ勝てそうにないと見て、腕をみがいた';}}
  }
  const Q=a.quest||{k:'self'}, qBoost=nid=>(Q.n===nid&&(Q.k==='room'||Q.k==='master'||Q.k==='study'))?60:0;
  if(Q.k==='study'&&Q.n&&Q.n!==id&&keysLeft(S,Q.n)&&!masterAlive(S,Q.n))offer(Q.n,70,'study');
  {const an=anteNode(S); if(Q.k==='scout'&&an&&an!==id&&W.scoutDay!==S.day&&!masterAlive(S,an))offer(an,70,'scout');}
  if(Q.k==='cut'&&W.clue&&!W.cut){const cn=Object.keys(NODES).find(i=>NODES[i].clue&&inArea(S,NODES[i])); if(cn&&cn!==id)offer(cn,40,'cut');}
  const dig=digStyle(a)&&!strike, vk=styleOf(a)==='mine'?'vein':'veinG';
  for(const nid in NODES){ const n=NODES[nid]; if(!n.room||!inArea(S,n))continue;
    if(dig&&!masterAlive(S,nid)&&W.searchDay[nid]===S.day){ const v=W[vk][nid]===undefined?1:W[vk][nid]; if(((o.digs||{})[nid]||0)<2&&v>.25)offer(nid,-2,'dig'); }
    if(masterAlive(S,nid)){ if(can(nid))offer(nid,(strike?40:P.roll?6:3)+qBoost(nid),'master'); else if(mine(nid)&&!a.rep.shy){for(const x of M){x.rep.shy=true; x.rep.shyNote=`${M.length>1?'組んでも':''}${n.n}の主にはまだ勝てそうにないと見て、手前で腕をみがいた`;}} continue; }
    if(W.searchDay[nid]!==S.day&&!(strike&&W.searched[nid]))offer(nid,(W.searched[nid]?0:(P.roll?6:3))+qBoost(nid),'room');
  }
  for(const e of EDGES){ if(!inArea(S,e)||e.bossWay||(e.cut&&!W.cut)||W.trips[e.id])continue;
    for(const end of [e.a,e.b]){ const far=other(e,end); if(block(end)&&end!==id)continue; if(masterAlive(S,far)&&!can(far))continue;
      const rt0=end===id?{path:[],cost:0}:route(S,id,end,{block,safe:P.safe}); if(!rt0)continue;
      const rt={path:[...rt0.path,e],cost:rt0.cost+elen(S,e)}, back=route(S,far,'gate'); if(rt.cost+(back?back.cost:99)+margin+3>left)continue;
      const sc=rt.cost-(P.roll?8:2)-(Q.k==='road'?30:0); if(!best||sc<best.sc)best={sc,rt,what:'new',to:far}; } }
  if(!best){ // 見回り：行ける範囲でいちばん手ごたえのある道を歩いて腕をみがく
    let pick=null; for(const e of EDGES){ if(!inArea(S,e)||e.bossWay||(e.cut&&!W.cut))continue; if(e.a!==id&&e.b!==id)continue; const far=other(e,id); if(masterAlive(S,far))continue; if(far==='gate')continue;
      const back=route(S,far,'gate'); if(elen(S,e)+(back?back.cost:99)+margin+2>left)continue; const sc=erisk(S,e)*(P.safe?-1:1)+r()*.05; if(!pick||sc>pick.sc)pick={sc,e}; }
    if(!pick){goHome(S,a,left<home.cost+margin+10?'日が暮れて引き返した':'やることがなくなって早めに帰った'); return decide(S,a);}
    best={rt:{path:[pick.e],cost:elen(S,pick.e)},what:'patrol'};
  }
  // 寄り道
  const dz=P.detour===undefined?.08:P.detour;
  const dzm=dz*.5*(a.morale<60?1+(60-a.morale)/30:1);
  if(o.detours<(a.morale<40?4:2)&&slack>10&&r()<dzm){o.detours++; const n=1+Math.floor(r()*3); o.act={k:'detour',left:n}; ev(S,a,'d',{n:id,v:Math.floor(r()*6),z:(EDGES.find(e=>inArea(S,e)&&(e.a===id||e.b===id))||{}).zone}); return;}
  moveAlong(S,a,best.rt);
}
