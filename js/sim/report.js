import { ADV_CAP, REQ, at, build, first, knows, price } from './town.js';
import { AREAS, BUILD, EDGES, H, LINES, LINE_IDS, MON, NODES, PP, RES, SHOP_LINES, TRAITS, W, areaOpen, dangerOf } from './data.js';
import { keysLeft, questDone, reached } from './quests.js';

// ================= 帰ってきたときの顔・きょうのハイライト・小目標 =================
// 門をくぐるときの顔。star:主や親玉を倒した／近道を開いた happy:成果あり ok:無事 sad:負け越しか傷つき ko:やられた grr:負けず嫌いが負けた
// 冒険者がほしがる施設（その日の出来事から、いちばん切実なもの）
export function wantOf(S,a){
  const r=a.rep, has=t=>first(S,t)||S.sites.some(x=>x.kind==='build'&&x.type===t), ch=S.chapter||1;
  if(!has('weapon')&&a.gold>=price(a.wlv))return BUILD.weapon.name;
  if(!has('armor')&&(r.hurt||r.ko||r.losses>0))return BUILD.armor.name;
  if(!has('clinic')&&(r.hurt||r.ko))return BUILD.clinic.name;
  if(!has('park')&&a.morale<60)return BUILD.park.name;
  if(ch>=2&&!has('tavern')&&r.shy)return BUILD.tavern.name;
  if(ch>=2&&!has('academy')&&r.ev.some(e=>e.k==='p'))return BUILD.academy.name;
  if(ch>=2&&!has('dojo')&&(r.losses>0||r.shy))return BUILD.dojo.name;
  if(!has('weapon'))return BUILD.weapon.name;
  return null;
}
export function moodOf(a){
  const r=a.rep;
  if(r.boss||r.master||r.opened)return 'star';
  if(a.quest&&a.quest.k!=='self'&&!a.ko&&questDone({},a))return 'happy';
  if(a.ko)return 'ko';
  if(r.losses>r.wins)return a.pid==='makezu'?'grr':'sad';
  if(r.hurt)return 'sad';
  if(r.explore>0||r.ups.length||(r.wins>=4&&r.losses<=1))return 'happy';
  return 'ok';
}
// やる気は5段階で見せる。どんより（25未満）の朝は休む
export const TIERS=[[80,'絶好調'],[60,'いいかんじ'],[40,'ぼちぼち'],[25,'微妙'],[0,'どんより']];
export const moodLv=m=>TIERS.findIndex(([v])=>m>=v), tierName=m=>TIERS[moodLv(m)][1];
// やる気が下がると、攻撃の空振りと寄り道が増える
export const missOf=a=>a.morale<50?(50-a.morale)/120:0;
export const MOOD={star:'🤩',happy:'😄',ok:'🙂',sad:'😞',ko:'😵',grr:'😤',calm:'😌'};
export const names=L=>L.length>2?`${L.slice(0,-1).join('、')}と${L[L.length-1]}`:L.join('と');
// その日の出来事を重みの大きい順に並べる（報告書のいちばん上に3つまで出す）
// 王様の位（精霊石の数＋1）で開くもの
export function rankUnlocks(r){const L=r<=4?['お城の改築']:[]; L.push(...Object.keys(BUILD).filter(t=>(BUILD[t].ch||1)===r).map(t=>BUILD[t].name)); if(r===2)L.push('大工の雇い入れ','職業：戦士・白魔道士・黒魔道士'); if(r===3)L.push('職業：盗賊・上級戦士・大魔導士'); if(r===4)L.push('北の山道'); if(r===5)L.push('城の地下の扉（最後の戦い）'); if(ADV_CAP[Math.min(r,ADV_CAP.length-1)]>ADV_CAP[Math.min(r-1,ADV_CAP.length-1)])L.push(`冒険者${ADV_CAP[Math.min(r,ADV_CAP.length-1)]}人まで`); L.push(`立て札${2+r}枚`); return L;}
export const DANGER=['の入口を見つけた','を見つけた。危険そうで、いまの腕では厳しい','を見つけた。とても手に負えなさそうだ'];
export function highlights(S){
  const H=[], A=S.advs.filter(a=>a.rep), add=(w,txt,o)=>H.push({w,txt,...o});
  {const seen=new Set(); for(const a of A){const ar=a.rep.found; if(ar==null||seen.has(ar)||S.found[ar])continue; seen.add(ar); const by=A.filter(x=>x.rep.found===ar); const d=dangerOf(S,ar); add(d===0?95:85,`${names(by.map(x=>x.name))}が${AREAS[ar].name}${DANGER[d]}`,{id:by[0].id,big:d===0,bad:d===2});}}
  const boss=A.filter(a=>a.rep.boss); if(boss.length)add(100,AREAS[S.wonAr??S.area].final?`${names(boss.map(a=>a.name))}が影の王を討ち果たした！`:`${names(boss.map(a=>a.name))}が${AREAS[S.wonAr??S.area].name}の親玉を討伐！`,{id:boss[0].id,big:true});
  const byNode={}; for(const a of A)if(a.rep.masterAt)(byNode[a.rep.masterAt]=byNode[a.rep.masterAt]||[]).push(a);
  for(const id in byNode)add(80,`${names(byNode[id].map(a=>a.name))}が${NODES[id].n}の主を討伐！（${RES}+${byNode[id][0].rep.masterElem||0}）`,{id:byNode[id][0].id,big:true});
  for(const a of A){ const r=a.rep;
    if(r.opened)add(70,`${a.name}が近道を切り開いた`,{id:a.id});
    if(r.jobNew)add(55,`${a.name}が${r.jobNew}になった`,{id:a.id});
    if(r.injuredNew==='big')add(45,`${a.name}が大けが。2日は動けない`,{id:a.id,bad:true});
    else if(r.injuredNew)add(35,`${a.name}がやられた。あすは療養`,{id:a.id,bad:true});
    if(r.ups.length>=2)add(40,`${a.name}が一気にLv${r.lvFrom}からLv${a.lv}へ`,{id:a.id});
    for(const b of r.bought)add(20,`${a.name}が${b.name}を買った`,{id:a.id});
  }
  const seen={}; for(const a of A)for(const e of a.rep.ev){ if(e.k==='s'&&e.first&&!seen[e.n]){seen[e.n]=1; const who=A.filter(x=>x.rep.ev.some(v=>v.k==='s'&&v.first&&v.n===e.n)); add(50,`${names(who.map(x=>x.name))}が${NODES[e.n].n}を初めて調べた`,{id:a.id});} }
  for(const b of S.builtToday){ if(/が完成$/.test(b))add(60,b,{}); else if(/入荷$/.test(b))add(25,b,{}); else if(/古い宝箱/.test(b))add(40,b,{}); else if(/^荒れ地を片づけた|^荒れた道を直した/.test(b))add(30,b,{}); }
  for(const a of S.advs)if(a.joinDay===S.day+1)add(30,`新しい冒険者・${a.name}（${PP(a).name}）が町に来た`,{});
  for(const f of S.foundToday||[]){ if(f.key){add(66,`${names(f.by)}が${NODES[f.n].n}で「${f.name}」を見つけた。${BUILD[LINES[f.l].shop].name}の${LINES[f.l].n}を${Object.keys(REQ[f.l]).find(t=>REQ[f.l][t]===f.name)||''}段階めに上げるのに要る品`,{big:true}); continue;}
    if(f.scout){add(50,`${f.by}が物かげから${MON[f.mid].n}をのぞいた。${f.scout}`,{know:true}); continue;}
    const m=MON[f.mid], who=f.note?`${(NODES[f.n]||{}).n||'部屋'}の書き付けによると、`:f.by?`${f.by}の話では、`:''; if(f.t)add(m.boss?58:m.master?48:32,`${who}${m.n}は${f.lb}らしい`,{know:true}); else if(m.boss||m.master)add(36,`${f.by||'冒険者'}が${m.n}と初めて戦った`,{know:true});}
  for(const a of A)if(a.rep.gear&&a.rep.gear.why)add(18,`${a.name}は${a.rep.gear.why}`,{id:a.id});
  return H.sort((x,y)=>y.w-x.w);
}
// 小目標。グループごと：冒険（方角と精霊石）・ダンジョンごと（地図から自動で作る）・町づくり・冒険者・店
// 王様の位で開くものにかかわる小目標は、その位になってから出てくる
export const GOAL_GROUPS=[['world','冒険の目標'],['town','町づくり'],['adv','冒険者'],['shop','店と装備']];
export function goalsOf(S){
  const G=[], W=S.world, rk=S.chapter||1, A=()=>S.advs.filter(a=>a.rep&&a.rep.dep!==null), A2=()=>S.advs.filter(a=>a.rep&&a.rep.quest);
  const g=(grp,id,name,reward,test,o={})=>{if(o.rank&&rk<o.rank)return; G.push({id:`${grp}:${id}`,g:grp,ar:o.ar??null,name,reward:Math.max(3,Math.round(reward/2)),test,old:o.old||[]});};
  // 冒険の目標
  AREAS.forEach((Ar,ar)=>{if(areaOpen(S,ar)&&!Ar.final)g('world','found'+ar,`${Ar.dir}のほうでダンジョンを見つける`,ar===0?10:15,()=>S.found[ar]);});
  g('world','dirs','南・東・西の3つの方角をすべて探る',20,()=>S.found[0]&&S.found[1]&&S.found[2]);
  g('world','stone1','精霊石を手に入れる',30,()=>(S.stones||0)>=1);
  g('world','stone2','精霊石を2つ集める',40,()=>(S.stones||0)>=2,{rank:2});
  g('world','stone3','精霊石を3つ集める',50,()=>(S.stones||0)>=3,{rank:3});
  g('world','stone4','精霊石を4つ集める',60,()=>(S.stones||0)>=4,{rank:4});
  // ダンジョンごと（見つけたところだけ）
  AREAS.forEach((Ar,ar)=>{ if(!S.found[ar]||Ar.stub||Ar.final)return;
    const past=!!S.down[ar], d=(id,name,reward,test,o={})=>g('d'+ar,id,name,reward,test,{ar,old:[`${ar+1}:${id}`],...o});
    const E=EDGES.filter(e=>e.ar===ar), N=Object.keys(NODES).filter(id=>(NODES[id].ar??-1)===ar), trips=e=>W.trips[e.id]||0;
    for(const id of N){const n=NODES[id]; if(n.boss)continue;
      d('at:'+id,`${n.n}にたどり着く`,5,()=>E.some(e=>(e.a===id||e.b===id)&&trips(e)));
      if(n.room)d('room:'+id,`${n.n}を調べる`,10,()=>W.searched[id]);
      if(n.master)d('master:'+id,`${n.n}の主を倒す`,20,()=>W.master[id]);}
    d('roads','道をすべて歩く',15,()=>E.filter(e=>!e.bossWay&&!e.cut).every(trips));
    d('smooth','道を1本、ならされた道にする',15,()=>E.some(e=>trips(e)>=60));
    if(E.some(e=>e.cut)){d('clue','近道の手がかりを見つける',10,()=>W.clue); d('cut','近道を開通させる',20,()=>W.cut);}
    d('ex50','探索を50%まで進める',10,()=>past||S.ex[ar]>=50); d('ex100','探索を100%にする',20,()=>past||S.ex[ar]>=100);
    const ms=Object.keys(MON).filter(m=>MON[m].ar===ar), kn=ms.reduce((t,m)=>t+TRAITS.filter(([k])=>knows(S,m,k)).length,0), bm=NODES[Ar.bossNode].mon, bt=(TRAITS.find(([k])=>MON[bm][k])||[])[0];
    d(ar?'know4':'know3',`魔物の特徴を${ar?4:3}つ知る`,10,()=>kn>=(ar?4:3));
    if(bt)d(ar?'knowc':'knowb',`${MON[bm].n}の特徴を知る`,15,()=>knows(S,bm,bt));
    const side=Object.keys(NODES).filter(id=>NODES[id].side&&NODES[id].ar===ar), keyR=Object.keys(NODES).filter(id=>NODES[id].keys&&(NODES[id].ar??0)===ar);
    if(side.length){d('side1','脇道の部屋を見つける',10,()=>side.some(id=>reached(S,id))); d(ar?'side2':'sideall','脇道の部屋をすべて見つける',15,()=>side.every(id=>reached(S,id)));}
    if(keyR.length)d(ar?'keyall2':'keyall','鍵の品をすべて集める',20,()=>keyR.every(id=>!keysLeft(S,id)));
  });
  // 町づくり
  const T=(id,name,r,test,o={})=>g('town',id,name,r,test,{old:[`1:${id}`,`2:${id}`],...o});
  for(const n of [3,8,15,25])T('clear'+n,`荒れ地を${n}つ片づける`,10,()=>S.cleared>=n);
  T('rock','大岩を片づける',10,()=>S.rockDone); T('find','がれきの下から掘り出し物を見つける',10,()=>S.finds>0);
  T('road1','荒れた道を1本直す',10,()=>S.repaired>=1); T('roadall','荒れた道をすべて直す',20,()=>!Object.keys(S.rough).length);
  for(const [t,rank] of [['weapon'],['armor'],['park'],['clinic'],['academy',2],['tavern',2]])T('b:'+t,`${BUILD[t].name}を建てる`,10,()=>first(S,t),{rank});
  T('advs3','冒険者が3人そろう',15,()=>S.advs.length>=3); T('advs5','冒険者が5人そろう',15,()=>S.advs.length>=5,{rank:2});
  T('carp2','大工を2人にする',10,()=>S.carps.length>=2,{rank:2}); T('b:dojo',`${BUILD.dojo.name}を建てる`,10,()=>first(S,'dojo'),{rank:2});
  // 冒険者
  const V=(id,name,r,test,o={})=>g('adv',id,name,r,test,{old:[`1:${id}`,`2:${id}`],...o});
  V('lv5','だれかがLv5になる',15,()=>S.advs.some(a=>a.lv>=5)); V('lv10','だれかがLv10になる',15,()=>S.advs.some(a=>a.lv>=10));
  V('alllv3','冒険者全員がLv3以上になる（3人以上）',15,()=>S.advs.length>=3&&S.advs.every(a=>a.lv>=3));
  V('q3','1日に依頼を3つ達成する',10,()=>A2().filter(a=>a.rep.questDone).length>=3);
  V('qall','全員が自主練せず依頼を受ける（3人以上）',10,()=>{const L=A2(); return L.length>=3&&L.every(a=>a.rep.quest.k!=='self');});
  V('qhelp','手伝いの冒険者がいる日に、建物が完成する',10,()=>A2().some(a=>a.rep.helpBuilt&&a.rep.helpBuilt.length));
  V('wins15','1日に合わせて15勝する',15,()=>A().reduce((t,a)=>t+a.rep.wins,0)>=15); V('wins30','1日に合わせて30勝する',15,()=>A().reduce((t,a)=>t+a.rep.wins,0)>=30);
  V('safe','3人以上が出かけて、全員が無傷で帰る',20,()=>A().length>=3&&A().every(a=>!a.rep.ko&&!a.rep.hurt&&a.rep.back!==null));
  V('safe5','5人以上が出かけて、全員が無傷で帰る',20,()=>A().length>=5&&A().every(a=>!a.rep.ko&&!a.rep.hurt&&a.rep.back!==null),{old:['2:safe'],rank:2});
  V('early','3人以上が、9時30分までに門を出る',20,()=>A().filter(a=>a.rep.dep<=570).length>=3);
  V('early4','4人以上が、9時30分までに門を出る',20,()=>A().filter(a=>a.rep.dep<=570).length>=4,{old:['2:early'],rank:2});
  V('white','白魔道士が生まれる',15,()=>S.advs.some(a=>a.job==='white'),{rank:2}); V('white8','白魔道士がLv8になる',15,()=>S.advs.some(a=>a.job==='white'&&a.lv>=8),{rank:2});
  V('job1','見習いのだれかが職業に就く',10,()=>S.advs.some(a=>a.job),{rank:2}); V('black','黒魔道士が生まれる',10,()=>S.advs.some(a=>a.job==='black'),{rank:2}); V('job3','上級の職業（盗賊・上級戦士・大魔導士）が生まれる',15,()=>S.advs.some(a=>['thief','knight','sage'].includes(a.job)),{rank:3}); V('dojo','訓練場で一日鍛える',10,()=>S.advs.some(a=>a.rep&&a.rep.dojoXp),{rank:2});
  V('party','組んで出かける（3人で組む討伐の依頼）',10,()=>S.advs.some(a=>a.rep&&a.rep.party),{rank:2});
  V('pmaster','組んで主を倒す',20,()=>S.advs.some(a=>a.rep&&a.rep.party&&a.rep.masterAt),{rank:2});
  V('heal','いやしの光で仲間の傷をふさぐ',10,()=>S.advs.some(a=>a.rep&&a.rep.ev.some(e=>e.k==='ho'||(e.k==='w'&&e.h))),{rank:2});
  V('cure','毒消しで毒を防ぐ',10,()=>S.advs.some(a=>a.rep&&a.rep.ev.some(e=>e.k==='pc')),{rank:2});
  // 店と装備
  const P=(id,name,r,test,o={})=>g('shop',id,name,r,test,{old:[`1:${id}`,`2:${id}`],...o});
  const top=t=>Math.max(...SHOP_LINES[t].map(l=>S.stock[l]));
  for(const n of [4,6]){P('sw'+n,`武器屋のどれかの品を${n}段階まで入荷させる`,15,()=>top('weapon')>=n); P('sa'+n,`防具屋のどれかの品を${n}段階まで入荷させる`,15,()=>top('armor')>=n);}
  P('tier5','どれかの系統を5段階まで入荷させる',15,()=>LINE_IDS.some(l=>S.stock[l]>=5));
  P('axe1','武器屋に斧か短剣を入荷させる',10,()=>S.stock.axe>=1||S.stock.dagger>=1); P('lines3','武器屋に剣・斧・短剣がそろう',15,()=>['sword','axe','dagger'].every(l=>S.stock[l]>=1)); P('staff1','武器屋に杖を入荷させる',10,()=>S.stock.staff>=1,{rank:2}); P('staff3','魔道士が3段階めの杖を持つ',15,()=>S.advs.some(a=>(a.own.staff||0)>=3),{rank:2});
  P('cloth','防具屋に旅装束を入荷させる',10,()=>S.stock.cloth>=1);
  P('key1','鍵の品を見つける',10,()=>Object.values(S.keys).some(v=>v>0));
  P('used','だれかがおさがりを買う',10,()=>S.advs.some(a=>a.rep&&a.rep.bought.some(b=>b.used)));
  P('swap','冒険者が相手に合わせて持ち替える',10,()=>S.advs.some(a=>a.rep&&a.rep.gear&&a.rep.gear.switched));
  return G;
}
// 章で分けていたころの保存：同じ小目標を達成済みとして引き継ぐ
export function migrateGoals(S){S.goals=S.goals||{}; for(const q of goalsOf(S))if(!S.goals[q.id])for(const o of q.old)if(S.goals[o]){S.goals[q.id]=S.goals[o]; break;}}
// 小目標の見出し
export function checkGoals(S){
  S.goals=S.goals||{}; const got=[];
  for(const q of goalsOf(S)){ if(S.goals[q.id])continue; let ok=false; try{ok=!!q.test();}catch(e){} if(ok){S.goals[q.id]=S.day; S.elem+=q.reward; got.push({name:q.name,reward:q.reward,g:q.g,ar:q.ar});} }
  return got;
}
