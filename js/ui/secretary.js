import { AREAS, BUILD, DEPTH, EDGES, LINES, MON, NODES, QK, TRAITS, areaOpen, bossId, elen, first, goalsOf, keysLeft, known, mates, names, openAreas, other, questsAvail, reached } from '../sim/index.js';
import { $, DEV, state } from './state.js';
import { typeFinish, typeInto } from './cards.js';
import { renderPanel, setDrawer, siteName } from './hud.js';
import { GATEXY, MAPXY, castleIcon } from './report.js';

// （時のかけらの名前は上の帯ではアイコンで示す）
// ================= 秘書（鳩時計の鳩） =================
// 1) 指示の画面で、朝のあいさつ・はじめての仕組みの案内・気づきをひとこと
// 2) 昼は町の隅から、大事なできごとだけを吹き出しで知らせる（時間は止めない）
export const BIRD_HTML=document.querySelector('#secBtn').innerHTML;
export const TIPS=[ // [id, 出す条件, せりふ]。一度出したら二度は出さない
  ['field', ()=>!openAreas(state.S).length, 'まだダンジョンはひとつも見つかっていません。「南のほうを探索する」などを貼ると、冒険者が野原を歩いて入口を探します。見つけたら、まず知らせに戻ってきますよ。'],
  ['found', ()=>openAreas(state.S).length>0, 'ダンジョンの入口がわかりました。きょうから「〇〇を調べよ【南の洞窟】」のように、中の依頼を出せます。親玉を倒すと精霊石が手に入り、王様の位が上がります。'],
  ['all3', ()=>(state.S.stones||0)>=3, '3つの精霊石の力で、北の山道をふさいでいた岩が崩れました！ 「北のほうを探索する」を出せます。雪の山は寒さがこたえますから、よろいを用意してあげてください。'],
  ['north', ()=>(state.S.stones||0)>0&&(state.S.stones||0)<3, '北の山道は、まだ岩でふさがっているそうです。精霊石がもっと集まれば、道が開けるかもしれません。'],
  ['carp', ()=>state.S.day>=2, '大工へのおふれは「町を見て、おふれを出す」から。荒れ地を片づけると時のかけらが出てきますし、空き地には建物を建てられます。'],
  ['shop', ()=>first(state.S,'weapon')||first(state.S,'armor'), '店が建ちました。町で店を押すと、系統ごとに投資できます。どれを伸ばすかは王様しだい。冒険者は自分のお金で、相手に合う物を買って持ち替えます。'],
  ['master', ()=>questsAvail(state.S).some(q=>q.k==='master'), '部屋の主が先をふさいでいます。主に挑むのは「〜の主を倒せ」を受けた者だけです。'],
  ['side', ()=>questsAvail(state.S).some(q=>q.k==='study'), '脇道の部屋が見つかりました。「詳しく調べる」を貼ると、店を上げるのに要る品が見つかるかもしれません。人数が多いほど早く調べ終わります。'],
  ['item', ()=>Object.keys(state.S.items||{}).length>0, '品が手に入りました。店の「必要アイテム」に☑️が付いた系統は、次の段階を入荷できます。'],
  ['book', ()=>Object.values(state.S.know).some(K=>TRAITS.some(([t])=>K[t])), '魔物の特徴がわかると、冒険者はそれに合わせて武器や防具を持ち替えます。わかったことは、メニューの「魔物の記録帳」に書きとめてあります。'],
  ['scout', ()=>questsAvail(state.S).some(q=>q.k==='scout'), '親玉の間の手前まで来ました。「親玉のようすを探れ」で、挑む前に強さや特徴を探っておけます。'],
  ['final', ()=>questsAvail(state.S).some(q=>q.k==='final'), '4つの精霊石が共鳴して、城の地下の扉が開きました。いちばん奥に「影の王」がいます。「影の王を討て（総力戦）」を貼ると、出かけられる冒険者が全員そろって挑みます。負けても、あすまた挑めますよ。'],
  ['boss', ()=>questsAvail(state.S).some(q=>q.k==='boss'), '探索が終わり、親玉の間が開きました。「親玉に挑め」を貼れます。'],
  ['tavern', ()=>first(state.S,'tavern'), '酒場ができました。主や親玉の討伐を「3人で組んで」出せます。受けた者は10時に酒場で待ち合わせます。'],
  ['dojo', ()=>first(state.S,'dojo'), '訓練場ができました。「訓練場で鍛えよ」を貼ると、外に出ずに経験値を稼げます。冒険者の欄で「戦士に転職」を選ぶこともできますよ。'],
  ['academy', ()=>first(state.S,'academy'), '魔法の学院ができました。冒険者の欄で「白魔道士に転職」「黒魔道士に転職」を選ぶと、学院に寄ってから出かけます。'],
  ['marsh', ()=>!!state.S.found[1], '東の湿地です。ぬかるみでは、よろいが重くなります。旅装束なら足が軽いですよ。'],
];
export function secSayHTML(hints){
  state.S.tips=state.S.tips||{}; const L=[];
  if(state.ordersDawn===state.S.day&&state.S.day>1)L.push(`夜が明けました。${state.S.day}日目です。`);
  if(state.S.day===1)L.push(...(state.S.board.length?['貼れましたね。準備ができたら、下の「1日目をはじめる」を押してください。冒険者が支度を始めます。']:['王様はお城を離れられませんので、まずは冒険者たちに、城のまわりを調べてもらいましょう。','「南のほうを探索する」などを立て札に貼ると、冒険者が野原を歩いて、ダンジョンの入口を探してきます。下の「出せる依頼」で「貼る」を押してください。'])); if(state.S.day===1){state.S.tips=state.S.tips||{}; state.S.tips.field=-1;} // 1日目の案内と重ならないように
  else if(state.S.tips._shown===state.S.day){ const tt=TIPS.find(([id])=>state.S.tips[id]===state.S.day); if(tt)L.push(tt[2]); } // 同じ夜に開き直したときは、同じ案内
  else { const t=TIPS.find(([id,c])=>!state.S.tips[id]&&c()); if(t){state.S.tips[t[0]]=state.S.day; L.push(t[2]);} }
  if(!(state.S.day===1)&&hints.length&&L.length<3)L.push(hints[0]);
  state.S.tips._shown=state.S.day;
  return L.length?`<div class="sec-say"><span class="sec-face">${BIRD_HTML}</span><div class="lines">${L.map(t=>`<p>${t}</p>`).join('')}</div></div>`:'';
}
let secLastSay='';
export function secTypeOrders(){
  const box=document.querySelector('#reportSheet .sec-say'); if(!box)return; const ps=[...box.querySelectorAll('p')], key=ps.map(p=>p.textContent).join('|');
  if(key===secLastSay)return; const was=secLastSay.split('|'); secLastSay=key;
  const timers=[]; let delay=0;
  for(const p of ps){ const t=p.textContent; if(was.includes(t))continue; p.textContent=''; p._full=t; p.style.minHeight='1.6em'; timers.push(setTimeout(()=>typeInto(p,t),delay)); delay+=[...t].length*40+250; }
  box.onclick=()=>{timers.forEach(clearTimeout); for(const p of ps){ if(!typeFinish(p)&&p._full!==undefined)p.textContent=p._full; }}; // 押すと全文
}
// 昼の知らせ
export const secQ=[]; let secShow=null, secNext=0, secSeen=null;
export function secSay(text,o={}){ if(DEV)(window.__secLog=window.__secLog||[]).push(`${state.S.t} ${text}`); if(secQ.length>=4){const i=secQ.findIndex(x=>(x.pri||0)<(o.pri||0)); if(i<0)return; secQ.splice(i,1);} secQ.push({text,...o}); }
export function secDayStart(){ showBanner(`${state.S.day}日目`,openAreas(state.S).length?`${AREAS[state.S.area].name}へ`:'城の外へ'); secQ.length=0; secSeen={day:state.S.day,found:0,fights:new Set(),ko:new Set(),masters:Object.keys(state.S.world.master).filter(k=>state.S.world.master[k]).length,noon:false,eve:false,boss:state.S.bossDown}; hideSecBub();
  if(state.S.day===1){state.S.tips=state.S.tips||{}; }
}
export function hideSecBub(){ $('dlg').hidden=true; $('dlgCh').innerHTML=''; $('towerMark').hidden=true; if(state.GFX&&state.GFX.secTalk)state.GFX.secTalk(false); secShow=null; }
// 会話の窓に出す（昼のお知らせ・塔を押したときの答え）
export function dlgShow(m,now,hold){
  const d=$('dlg'); d.hidden=false; d.classList.remove('pop'); void d.offsetWidth; d.classList.add('pop'); $('dlgCh').innerHTML='';
  const t=$('dlgText'); const ty=typeInto(t,m.text+(m.sub?`（${m.sub}）`:''));
  if(state.GFX&&state.GFX.secTalk)state.GFX.secTalk(true); $('towerMark').hidden=false;
  secShow={...m,until:hold?Infinity:now+ty+Math.max(3600,m.text.length*75)}; secNext=secShow.until+900;
}
// 塔を押すと、聞きたいことを選べる
export function secMenu(){
  const now=performance.now(); dlgShow({text:'王様、何をお聞きになりますか？'},now,true);
  const Q=[['now','いまのようす'],['board','おふれのようす'],['sites','工事のようす'],['boss','親玉について'],['left','やり残し'],['bye','なんでもない']];
  $('dlgCh').innerHTML=Q.map(([k,l])=>`<button data-ask="${k}">${l}</button>`).join('');
}
export function secAnswer(k){
  const now=performance.now();
  if(k==='bye'){hideSecBub(); return;}
  let t='';
  if(k==='now'){ if(state.S.phase!=='day')t='いまは夜です。報告書と、あすの立て札を決める時間です'; else {const out=state.S.advs.filter(a=>a.state==='away'), home=state.S.advs.filter(a=>a.rep&&a.rep.back!=null); t=`${Math.floor(state.S.t/60)}時${String(state.S.t%60).padStart(2,'0')}分です。${out.length?`外に${out.length}人（${out.map(a=>a.name).join('・')}）`:'いま外にいる者はいません'}${home.length?`、帰ってきたのは${home.length}人`:''}です`;}}
  if(k==='board'){ const B=state.S.board||[]; if(!B.length)t='きょうの立て札には、何も貼っておりません';
    else t=B.map(q=>{const who=state.S.advs.filter(a=>a.quest&&a.quest.id===q.id).map(a=>a.name); return `「${QK[q.k].name(q)}」は${who.length?who.join('・')+'が受けました':'まだだれも受けておりません'}`;}).join('。')+'。';
    const bd=first(state.S,'board'); if(bd){state.sel={kind:'building',x:bd.x,y:bd.y}; state.advWin=false; renderPanel(); setDrawer(true);} }
  if(k==='sites'){ const L=state.S.sites; if(!L.length)t='いま、大工の工事はございません';
    else t=`工事は${L.length}件です。`+L.slice(0,3).map(x=>`${siteName(x)}は${Math.floor(x.done/x.need*100)}%`).join('、')+(L.length>3?'、ほか':'')+'。';
    state.sel={kind:'castle'}; state.advWin=false; renderPanel(); setDrawer(true); }
  if(k==='boss'){ const mid=bossId(state.S), m=MON[mid], K=state.S.know[mid]||{}, tr=TRAITS.filter(([x])=>K[x]).map(x=>x[1]);
    t=!openAreas(state.S).length?'まだダンジョンをひとつも見つけておりません。南・東・西の野原を探らせてみましょう':state.S.bossDown?`${AREAS[state.S.area].name}の親玉は、もう倒しました`:!(K.seen||K.scouted||tr.length)?`${AREAS[state.S.area].name}の親玉は、まだだれも姿を見ておりません。親玉の間の手前で、ようすを探らせてはいかがでしょう`:`${m.n}${K.seen||K.scouted?`、体力${m.hp}・攻撃${m.atk}・守り${m.def}ほど`:''}。${tr.length?`${tr.join('・')}らしいです。`:''}${TRAITS.some(([x])=>m[x]&&!K[x])?'まだ何か隠していそうです':'知っていることは、これで全部です'}`; }
  if(k==='left'){ const G=goalsOf(state.S).filter(q=>openAreas(state.S).length?q.ar===state.S.area:q.g==='world'), left=G.filter(q=>!(state.S.goals&&state.S.goals[q.id])).length, rooms=Object.keys(NODES).filter(id=>keysLeft(state.S,id)&&reached(state.S,id)).map(id=>NODES[id].n);
    t=`${state.S.found[state.S.area]?AREAS[state.S.area].name:'いま'}の小目標は、あと${left}個です。${state.S.found.some((f,i)=>!f&&areaOpen(state.S,i))?`${AREAS.filter((A,i)=>!state.S.found[i]&&areaOpen(state.S,i)).map(A=>A.dir).join('・')}の方角は、まだだれも探っておりません。`:''}${rooms.length?`${rooms.join('・')}には、まだ品が眠っています`:'見つけてある部屋の品は、取り尽くしました'}`; }
  dlgShow({text:t},now,false);
}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-ask]'); if(b){e.stopPropagation(); secAnswer(b.dataset.ask);}});
// 冒険のようす：初めての道や部屋、苦戦、宝箱、そしてちょっとしたサボりまで
export const SABORI={snow:['{a}が雪だるまを作っています','{a}がつららを折って、しげしげと眺めています','{a}が雪の上に寝ころんで、人の形をつけています'],road:['{a}が道ばたの花をつんでいます','{a}が古い道しるべを読もうとしています。……読めないようです','{a}が木陰で、ひと休みしています'],forest:['{a}が森で木の実をつまんでいます。……お仕事中なのですが','{a}がリスを追いかけています','{a}が切り株に腰かけて、空を見上げています','{a}が小川で顔を洗っています。気持ちよさそうです'],
  cave:['{a}が洞窟の壁の模様に見とれています','{a}がこっそり昼寝をしているようです','{a}がきのこの数をかぞえています。何をしているのでしょう'],
  marsh:['{a}がカエルとにらめっこをしています','{a}が葦の笛を作って遊んでいます','{a}が泥だんごを作っています……']};
export const DIG={mine:['{a}が{n}で、夢中で時のかけらを掘っています'],treasure:['{a}が{n}で宝探しに夢中です','{a}が{n}の床をひっくり返して、お宝を探しています']};
export function secAdventure(){
  const Z=secSeen; Z.ev=Z.ev||{}; Z.said=Z.said||{}; Z.fl=Z.fl||{}; Z.hard=Z.hard||new Set();
  const once=k=>{if(Z.said[k])return false; Z.said[k]=1; return true;}, pick=L=>L[Math.floor(Math.random()*L.length)];
  const flav=a=>{if(secQ.length>=2||state.S.t-(Z.fl[a.id]??-999)<100)return false; Z.fl[a.id]=state.S.t; return true;}; // 小ネタは、ひとりにつき100分に1度まで
  const who=a=>a.out&&mates(state.S,a).length>1?names(mates(state.S,a).map(x=>x.name)):a.name;
  for(const a of state.S.advs){ const L=a.rep&&a.rep.ev; if(!L)continue; let i=Z.ev[a.id]||0;
    for(;i<L.length;i++){ const e=L[i];
      if(e.k==='n'){const E=EDGES.find(x=>x.id===e.e); if(!E||!once('n'+e.e))continue; const to=(DEPTH[E.a]??0)>(DEPTH[E.b]??0)?E.a:E.b, N=NODES[to];
        secSay(N.room||N.boss?`${who(a)}が新しい部屋「${N.n}」を見つけました！`:`${who(a)}が${E.n}を抜けて、${N.n}にたどり着きました`,{pri:2,adv:a.id});}
      else if(e.k==='dk'){if(once('dk'+e.ar))secSay(`${who(a)}が${AREAS[e.ar].name}の入口を見つけました！ まずは知らせに戻ってきます`,{pri:3,adv:a.id});}
      else if(e.k==='o'){if(once('o'))secSay(`${a.name}が近道を切り開きました！`,{pri:3,adv:a.id});}
      else if(e.k==='u'){secSay(`${a.name}のレベルが上がりました。たのもしくなってきましたね`,{pri:1,adv:a.id});}
      else if(e.k==='s'&&e.chest){if(once('c'+e.n))secSay(`${a.name}が${NODES[e.n].n}で宝箱を開けました。${e.chest}ゴールド！`,{pri:1,adv:a.id});}
      else if(e.k==='s'&&(e.mine||e.treasure)){if(flav(a))secSay(pick(DIG[e.mine?'mine':'treasure']).replace('{a}',a.name).replace('{n}',NODES[e.n].n),{pri:0,adv:a.id});}
      else if(e.k==='d'){if(flav(a)){const ar=(NODES[e.n]||{}).ar??0, z=ar===3?'snow':ar===2?'road':ar===1?'marsh':e.z==='forest'?'forest':'cave'; secSay(pick(SABORI[z]).replace('{a}',a.name),{pri:0,adv:a.id});}}
      else if(e.k==='w'&&e.sk){if(once('sk'+a.id))secSay(`${a.name}の二連斬りが決まりました！ ${(MON[e.m]||{}).n||'魔物'}を斬り伏せています`,{pri:1,adv:a.id});}
      else if(e.k==='w'&&e.sp){if(once('sp'+a.id))secSay(`${a.name}の攻撃の魔法が、${(MON[e.m]||{}).n||'魔物'}に炸裂しました！`,{pri:1,adv:a.id});}
      else if(e.k==='l'&&!e.late){if(flav(a))secSay(`${a.name}が${(MON[e.m]||{}).n||'魔物'}に押されて、逃げ出しました`,{pri:1,adv:a.id});}
    }
    Z.ev[a.id]=i; }
  for(const Fi of state.S.fights){ if(Z.hard.has(Fi)||Fi.round<4)continue; const low=Fi.members.find(m=>m.hp<m.hpMax*.45); if(!low)continue; Z.hard.add(Fi);
    secSay(`${names(Fi.members.map(x=>x.name))}が${Fi.m.n}との戦いに苦戦しています……`,{pri:2,adv:low.id}); }
}
export function secWatch(now){
  if(!secSeen||secSeen.day!==state.S.day||state.S.phase!=='day')return;
  const F=state.S.foundToday||[];
  for(;secSeen.found<F.length;secSeen.found++){const f=F[secSeen.found], m=MON[f.mid];
    if(f.key)secSay(`${names(f.by)}が${NODES[f.n].n}で「${f.name}」を見つけました！`,{pri:3,sub:`${BUILD[LINES[f.l].shop].name}の${LINES[f.l].n}に要る品`});
    else if(f.scout)secSay(`${f.by}が物かげから${m.n}をのぞいてきました。${f.scout}だそうです。`,{pri:3});
    else if(f.t)secSay(`${f.note?`${(NODES[f.n]||{}).n}の書き付けによると`:`${f.by}の話では`}、${m.n}は${f.lb}らしいです。`,{pri:m.boss||m.master?2:1});}
  for(const Fi of state.S.fights){ if(secSeen.fights.has(Fi)||!(Fi.m.boss||Fi.m.master))continue; secSeen.fights.add(Fi);
    const who=names(Fi.members.map(x=>x.name)); if(Fi.m.boss)showBanner(`${Fi.m.n}との戦い！`,who); secSay(Fi.m.boss?`${who}が${Fi.m.n}に挑みます！`:`${who}が${NODES[Fi.atNode].n}の主に挑みます`,{pri:Fi.m.boss?3:2,adv:Fi.members[0]&&Fi.members[0].id}); }
  const mk=Object.keys(state.S.world.master).filter(k=>state.S.world.master[k]); if(mk.length>secSeen.masters){secSeen.masters=mk.length; secSay(`${NODES[mk[mk.length-1]].n}の主を倒しました！`,{pri:3});}
  if(state.S.bossDown&&!secSeen.boss){secSeen.boss=true; secSay(`親玉を討ち取りました！ 王様、おめでとうございます`,{pri:4});}
  for(const a of state.S.advs){ if(a.rep&&a.rep.ko&&!secSeen.ko.has(a.id)){secSeen.ko.add(a.id); secSay(`${a.name}がやられました。城門へ逃げ帰っています`,{pri:2,adv:a.id});} }
  secAdventure();
  if(state.S.day===1){ const T=state.S.tips; // 1日目だけの案内
    if(!T.walk&&state.S.t>=450){T.walk=1; secSay('冒険者が家を出ました。公園、立て札、店と回ってから城門へ向かいます。建物の置き場所で、出発の時刻が変わります',{pri:5});}
    if(!T.lot&&state.S.t>=570){T.lot=1; secSay('空き地や荒れ地を押すと、大工におふれを出せます。',{pri:5});}
    if(!T.speed&&state.S.t>=660){T.speed=1; secSay('時の流れは、時計のボタンで速めたり止めたりできます。日が暮れたら、報告書をお持ちします',{pri:5});}
    if(!T.tower&&state.S.t>=760){T.tower=1; secSay('わたしは、お城の横の鳩時計塔におります。塔を押していただければ、いつでもお答えします',{pri:5});}
  }
  if(secShow&&now>secShow.until)hideSecBub();
  if(!secShow&&secQ.length&&now>secNext){ secQ.sort((x,y)=>(y.pri||0)-(x.pri||0)); dlgShow(secQ.shift(),now,false); }
}
// 遠征図：外にいる冒険者が、いまどこを歩いているか
let miniClock=0;
export function renderMini(now){
  if(now-miniClock<400)return; miniClock=now; const svg=$('miniSvg'); if(!svg||getComputedStyle($('minimap')).display==='none')return;
  const W_=state.S.world, cur=state.S.area, else_=state.S.advs.filter(a=>a.state==='away'&&a.out&&(a.out.ar??cur)!==cur).length; $('miniArea').textContent=AREAS[cur].name+(else_?`（ほかのエリアに${else_}人）`:'');
  const P=(id,ar)=>id==='gate'?GATEXY[ar]:MAPXY[id];
  const known={gate:true}; for(const e of EDGES)if(e.ar===cur&&W_.trips[e.id]){known[e.a]=1; known[e.b]=1;}
  let h='';
  for(const e of EDGES){ if(e.ar!==cur||(e.cut&&!W_.cut))continue; if(!known[e.a]&&!known[e.b])continue; const a=P(e.a,cur), b=P(e.b,cur); h+=`<path d="M${a[0]} ${a[1]} L${b[0]} ${b[1]}" class="mr ${W_.trips[e.id]?'on':''}"/>`; }
  for(const id in NODES){ const n=NODES[id]; if((n.ar??0)!==cur||!known[id])continue; const [x,y]=P(id,cur);
    h+=n.boss?`<rect x="${x-7}" y="${y-7}" width="14" height="14" class="mn boss"/>`:n.room?`<rect x="${x-5}" y="${y-5}" width="10" height="10" class="mn ${n.master&&!W_.master[id]?'foe':''}"/>`:`<circle cx="${x}" cy="${y}" r="${id==='gate'?6:4}" class="mn"/>`; }
  { const [x,y]=GATEXY[cur]; h+=castleIcon(Math.max(x,26),y,1.7); }
  for(const a of state.S.advs){ if(a.state!=='away'||!a.out||(a.out.ar??cur)!==cur)continue; const o=a.out; let x,y;
    if(o.edge){ const e=o.edge.e, to=P(o.edge.to,cur), fr=P(other(e,o.edge.to),cur), L=Math.max(1,elen(state.S,e)), k=Math.max(0,Math.min(1,1-o.edge.left/L)); x=fr[0]+(to[0]-fr[0])*k; y=fr[1]+(to[1]-fr[1])*k; }
    else { const q=P(o.at,cur); if(!q)continue; [x,y]=q; }
    const i=state.S.advs.indexOf(a); x+=(i%3-1)*4; y+=(Math.floor(i/3)%2)*4;
    h+=`<g class="md${o.fight?' fight':''}"><circle cx="${x}" cy="${y}" r="9" fill="${a.tunic}"/><title>${a.name}</title></g>`; }
  svg.innerHTML=h;
}
// 大事なときの帯（地名表示ふう）
export function showBanner(main,sub){ const b=$('banner'); $('bannerMain').textContent=main; $('bannerSub').textContent=sub||''; b.hidden=false; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); clearTimeout(b._t); b._t=setTimeout(()=>{b.hidden=true;},3400); }
export function secMarkPos(){ const m=$('towerMark'); if(m.hidden||!state.GFX||!state.GFX.towerScreen)return; const p=state.GFX.towerScreen(); m.style.left=`${p.x}px`; m.style.top=`${p.y}px`; }
$('dlg').addEventListener('click',e=>{ if(e.target.closest('[data-ask]'))return; const t=$('dlgText'); if(typeFinish(t)){if(secShow&&secShow.until!==Infinity)secShow.until=performance.now()+3500; return;} if(secShow&&secShow.until===Infinity)return; hideSecBub(); }); // せりふを閉じるだけ（冒険者の窓は開かない）
$('secBtn').addEventListener('click',()=>{ // 押すと、いまのようすをひとこと
  if(state.S.phase!=='day'){secQ.length=0; return;}
  const out=state.S.advs.filter(a=>a.state==='away'), home=state.S.advs.filter(a=>a.rep&&a.rep.back!=null);
  const t=`${Math.floor(state.S.t/60)}時${String(state.S.t%60).padStart(2,'0')}分です。${out.length?`外に${out.length}人（${out.map(a=>a.name).join('・')}）`:'いま外にいる者はいません'}${home.length?`、帰ってきたのは${home.length}人`:''}です`;
  secQ.unshift({text:t,pri:9}); secNext=0; if(secShow)hideSecBub();
});
