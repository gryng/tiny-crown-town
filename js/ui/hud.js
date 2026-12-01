import { AREAS, BUILD, DAY_END, DAY_START, LINES, MAX_TIER, MON, MOOD, PARK_CAP, PP, QK, REPAIR_WORK, RES, ROUGH, SEGS, SHOP_LINES, TRAITS, WASTE, advCap, at, boardMax, build, canBuild, cancelOrder, demolish, first, goalsOf, hasItem, hireCarp, hireCost, hireLock, invest, investCost, investLock, isLot, itemName, jobName, known, moodLv, moveCost, needItem, openAreas, orderBuild, orderClear, orderDemolish, orderMove, orderRepair, rewardOf, seenMon, segAt, siteAt, tierName, usedPrice, wasteAt } from '../sim/index.js';
import { $, DEV, state } from './state.js';
import { endPlanning, faceURL } from './report.js';
import { hideSecBub, secMenu, secSay } from './secretary.js';
import { carpLine, sayLine } from './voice.js';

export const hm=m=>`${String(Math.floor(m/60)).padStart(2,'0')}:${String(m%60).padStart(2,'0')}`;
export function updateHud(){
  $('day').textContent=state.S.day; $('clock').textContent=hm(state.S.t);
  const pc=Math.max(0,Math.min(100,(state.S.t-DAY_START)/(DAY_END-DAY_START)*100));
  $('sun').style.width=`${pc}%`; $('sun').style.setProperty('--sunw',`${10000/Math.max(pc,1)}%`);
  $('elem').textContent=state.S.elem+(state.S.refund?` (+${state.S.refund})`:'');
  $('explore').textContent=`${Math.floor(state.S.explore)}%`+(state.S.bossDown?' 制覇':''); $('exbar').style.width=`${state.S.explore}%`;
  // 日時計：太陽が弧をすすむ
  const k=pc/100, ang=Math.PI*(1-k); $('sunArc').setAttribute('stroke-dasharray',`${pc} 100`); $('sunDot').setAttribute('cx',(30+25*Math.cos(ang)).toFixed(1)); $('sunDot').setAttribute('cy',(27-25*Math.sin(ang)).toFixed(1));
  $('exRing').style.setProperty('--p',`${state.S.explore}%`); $('areaLbl').textContent=AREAS[state.S.area].short; $('advN').textContent=`${state.S.advs.length}/${advCap(state.S)}`;
  if(hudElem!==null&&state.S.elem>hudElem){const f=$('elemFx'); f.textContent=`+${state.S.elem-hudElem}`; f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');} hudElem=state.S.elem;
  const now=performance.now(); if(now-hudSlow>1200){hudSlow=now; renderGoalsBox(); renderParty();}
}
let hudElem=null, hudSlow=0;
// 左の目標：章の目標と、近い小目標を3つ
export function renderGoalsBox(){
  const box=$('goalsBox'); if(!box)return; const none=!openAreas(state.S).length, done=q=>state.S.goals&&state.S.goals[q.id], G=goalsOf(state.S).filter(q=>none?(q.g==='world'||q.g==='town'):q.ar===state.S.area), left=G.filter(q=>!done(q)).slice(0,3);
  const html=`<h3>目標</h3><p class="gx main${!none&&state.S.bossDown?' done':''}"><i>★</i>${none?'城の外を探索して、ダンジョンを見つける':`${AREAS[state.S.area].name}の親玉を倒す`}</p>${left.map(q=>`<p class="gx"><i>□</i>${q.name}</p>`).join('')}<p class="gx more">小目標 ${G.filter(done).length}/${G.length}</p>`;
  if(box.innerHTML!==html)box.innerHTML=html;
}
// 左下の顔ぶれ：押すと、その子の窓が開く
export function renderParty(){
  const box=$('party'); if(!box)return;
  const html=state.S.advs.map(a=>{const [txt,cls]=status(a), out=a.state==='away'||a.state==='back', v=shownStats(a), hp=Math.max(0,Math.min(1,v.hp/v.hpMax));
    return `<button class="pf ${cls}${pickAdv===a.id&&state.advWin?' on':''}" data-pf="${a.id}" title="${a.name}：${txt}"><img src="${faceURL(a)}" alt=""><span class="pf-n">${a.name}<small>Lv${v.lv}</small></span><span class="pf-hp"><i style="width:${out?100:hp*100}%" class="${out?'away':''}"></i></span><span class="pf-st">${out?'冒険中':txt.length>6?txt.slice(0,6):txt}</span><i class="pf-mood m${moodLv(a.morale)}"></i></button>`;}).join('');
  if(box.innerHTML!==html)box.innerHTML=html;
}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-pf]'); if(!b)return; pickAdv=+b.dataset.pf; state.sel=null; state.advWin=true; renderPanel(); renderParty(); setDrawer(true);});
export const PLACE={tavern:'酒場で仲間を待つ',school:'学び舎で転職の手ほどき',clinic:'診療所で手当て',park:'公園で休憩',board:'立て札でおふれを確認',weapon:'武器屋で買い物',armor:'防具屋で買い物',gate:'城門へ',castle:'城へ報告',home:'家へ帰る'};
export function status(a){
  switch(a.state){
    case 'idle': return state.S.phase==='day'?['明日から','off']:['待機','off'];
    case 'rest': return [a.rep&&a.rep.note.includes('療養')?'療養中':'休み','off'];
    case 'home': return ['家で支度','prep'];
    case 'gatewait': return ['城門で仲間を待つ','prep'];
    case 'help': return ['大工を手伝っている','prep'];
    case 'walk': return a.goal==='gate'?['城門へ向かう','prep']:a.goal==='help'?['手伝いの現場へ','prep']:a.goal==='school'?['学び舎へ向かう','prep']:a.goal==='castle'?[a.slow?'とぼとぼ帰還':'帰還中',a.slow?'hurt':'away']:a.goal==='home'?['帰宅中','off']:[`${BUILD[a.goal]?BUILD[a.goal].name:''}へ向かう`,'prep'];
    case 'stop': return a.stopWhat==='castle'?['日給を受け取り中','away']:[PLACE[a.stopWhat],'prep'];
    case 'away': return [`${a.out&&a.out.ar!==state.S.area?AREAS[a.out.ar].short+'で':''}冒険中（${hm(a.rep.dep)}出発）`,'away'];
    case 'back': return ['帰り道','away'];
    case 'done': return [a.rep.dep!==null?`帰宅（${hm(a.rep.dep)}出発）`:'帰宅','off'];
  }
  return ['',''];
}
export function renderPanel(){
  const p=$('panel'); document.body.classList.toggle('win',!!state.sel||state.advWin);
  if(state.sel&&state.sel.kind==='lot'&&siteAt(state.S,state.sel.x,state.sel.y)){const st=siteAt(state.S,state.sel.x,state.sel.y); state.sel={kind:'site',id:st.id,x:state.sel.x,y:state.sel.y};}
  if(state.sel&&state.sel.kind==='lot'){
    const opts=Object.keys(BUILD).map(k=>{const e=canBuild(state.S,k,state.sel.x,state.sel.y); return `<button class="opt" data-build="${k}" ${e?'disabled':''}><b>${BUILD[k].name}</b><span>${e&&e!==`${RES}が足りない`?e:BUILD[k].desc}</span><em>${BUILD[k].cost}</em></button>`;}).join('');
    p.dataset.mode='lot'; const wk_=wasteAt(state.S,state.sel.x,state.sel.y), Wk=wk_&&WASTE[wk_], hrs=m=>m>=60?`${Math.floor(m/60)}時間${m%60?`${m%60}分`:''}`:`${m}分`;
    p.innerHTML=wk_?`<h2>荒れ地：${Wk.n} <button class="x xicon" id="close" aria-label="閉じる" title="閉じる（Esc）">×</button></h2><p class="rc-note">大工が片づけると、${RES}が${Wk.elem[0]}〜${Wk.elem[1]}出て、建てられる空き地になる（大工1人で${hrs(Wk.work)}）。${wk_==='grass'?'':'たまに掘り出し物も出る。'}</p>
        <div class="opts"><button class="opt" data-clear="1"><b>片づけるだけ</b><span>空き地にして、${RES}を得る</span><em>+${Wk.elem[0]}〜</em></button></div>
        <h4 class="sec">片づけてから建てる（そのぶん時間がかかる）</h4><div class="opts">${opts}</div><p class="msg" id="msg"></p>`
      :`<h2>建設のおふれを出す <button class="x xicon" id="close" aria-label="閉じる" title="閉じる（Esc）">×</button></h2><p class="rc-note">選ぶと城の掲示板におふれが貼られ、大工が歩いて建てに来る。</p><div class="opts">${opts}</div><p class="msg" id="msg"></p>`;
  } else if(state.sel&&state.sel.kind==='road'){
    const g=SEGS.find(g=>g.id===state.sel.seg); if(!g||!state.S.rough[g.id]){state.sel=null; return renderPanel();}
    const st=state.S.sites.find(x=>x.kind==='repair'&&x.seg===g.id); if(st){state.sel={kind:'site',id:st.id,x:st.x,y:st.y}; return renderPanel();}
    p.dataset.mode='road';
    p.innerHTML=`<h2>荒れた道 <button class="x xicon" id="close" aria-label="閉じる" title="閉じる（Esc）">×</button></h2><p class="rc-note">ひび割れと穴だらけで、冒険者はここを歩くのに${ROUGH}倍の時間がかかる。交差点から交差点までの${g.tiles.length}マスをまとめて直す（大工1人で${g.tiles.length*REPAIR_WORK}分）。</p>
      <div class="opts"><button class="opt" data-repair="${g.id}"><b>道を直す</b><span>毎朝ここを通る冒険者が、早く門を出られる</span><em>+${g.tiles.length}</em></button></div><p class="msg" id="msg"></p>`;
  } else if(state.sel&&state.sel.kind==='castle'){
    p.dataset.mode='castle'; lastLive=castleHTML();
    p.innerHTML=`<h2>城 <button class="x xicon" id="close" aria-label="閉じる" title="閉じる（Esc）">×</button></h2><div id="liveBox" class="ad">${lastLive}</div><p class="msg" id="msg"></p>`;
  } else if(state.sel&&state.sel.kind==='site'){
    const st=state.S.sites.find(x=>x.id===state.sel.id); if(!st){state.sel=null; return renderPanel();}
    p.dataset.mode='site'; lastLive=siteRow(st);
    p.innerHTML=`<h2>工事の現場 <button class="x xicon" id="close" aria-label="閉じる" title="閉じる（Esc）">×</button></h2><div id="liveBox" class="ad">${lastLive}</div><p class="msg" id="msg"></p>`;
  } else if(state.sel&&state.sel.kind==='building'){
    const b=at(state.S,state.sel.x,state.sel.y); if(!b){state.sel=null; return renderPanel();}
    let body='';
    if(b.type==='house'){const a=state.S.advs.find(a=>a.home===b.id), v=a&&shownStats(a); body=a?`<dl class="kv"><dt>住んでいる冒険者</dt><dd>${a.name}（Lv${v.lv}）</dd><dt>性格</dt><dd>${PP(a).name}</dd><dt>装備</dt><dd>${itemName(v.wl,v.wlv)}・${itemName(v.al,v.alv)}</dd></dl>`:'<p class="lead">だれも住んでいない</p>';}
    else if(b.type==='park')body=`<p class="lead">きょう休んだ冒険者 ${(state.S.parkUse||{})[b.id]||0}/${PARK_CAP}人</p><p class="rc-note">${BUILD.park.desc}</p>`;
    else if(b.type==='weapon'||b.type==='armor'){
      const T=b.type;
      body=`<p class="lead">系統ごとに段階が上がる。どれが上ということはなく、冒険者が相手に合わせて選んで買い、持ち替える</p>`+SHOP_LINES[T].map(l=>{
        const L=LINES[l], st=state.S.stock[l], lock=investLock(state.S,l), nx=itemName(l,st+1), nxt=(state.S.stockNext||{})[l], users=state.S.advs.filter(a=>a.own[l]).length;
        return `<div class="blk linebk"><h4 class="sec">${L.n}<small class="lnum">${st?`${st}段階まで・${itemName(l,st)}`:'まだ入荷なし'}</small></h4><p class="rc-note">${L.desc}${users?`（持っている冒険者 ${users}人）`:''}</p>
        <button class="opt" data-invest="${l}" ${lock||state.S.elem<investCost(state.S,l)?'disabled':''}><b>${nxt?`あす入荷：${nx}`:st>=MAX_TIER?'これより上の品はない':lock?`入荷：${nx}`:`投資して入荷：${nx}`}</b><span>${nxt?'投資ずみ。品物は翌朝に届く':needItem(state.S,l)&&st<MAX_TIER?`<i class="req${hasItem(state.S,needItem(state.S,l))?' ok':''}">必要アイテム：${needItem(state.S,l)}${hasItem(state.S,needItem(state.S,l))?' ☑️':''}</i>`:lock||'翌朝、店に並ぶ'}</span><em>${lock?'—':investCost(state.S,l)}</em></button></div>`;}).join('')
        +(state.S.used[T].length?`<div class="blk"><h4 class="sec">おさがり（値引き）</h4><table class="eq"><tbody>${state.S.used[T].map(u=>`<tr><th scope="row">${LINES[u.l].n}</th><td>${u.from}のおさがりの${itemName(u.l,u.tier)}<small class="pr">${usedPrice(u.tier)}G</small></td></tr>`).join('')}</tbody></table></div>`:'');
    }
    else if(b.type==='tavern'){const T=Object.values(state.S.parties||{}).filter(P=>P.ids.length).map(P=>P.ids.map(i=>(state.S.advs.find(a=>a.id===i)||{}).name).join('・'));
      body=`<p class="lead">${BUILD.tavern.desc}</p><p class="rc-note">${state.S.phase==='day'?(T.length?`きょうの組：${T.join(' ／ ')}`:'きょうは約束なし'):'討伐の依頼を貼ると、受けた子がここで待ち合わせる'}</p><p class="rc-note">集合は10時。3人そろうか、10時を過ぎて受けた子が全員着いたら出発する。遅れて受けた子がいれば12時半まで待つ。家や立て札から近いと、早くそろう。</p>`;}
    else if(b.type==='clinic'){const d=state.S.docs.find(d=>d.clinic===b.id), pt=d&&d.patient!==null&&state.S.advs.find(a=>a.id===d.patient);
      body=`<p class="lead">${BUILD.clinic.desc}</p><p class="rc-note">医者：${!d?'明日から':pt?`${pt.name}の家へ往診中`:'診療所で待機'}</p>`;}
    else if(b.type!=='board')body=`<p class="lead">${BUILD[b.type].desc}</p>`;
    const st=siteAt(state.S,b.x,b.y), live=b.type==='board'||st; lastLive=live?liveHTML():'';
    const acts=st?'':state.sel.moving?`<p class="rc-note">移設先の空き地をタップしてください（${RES} ${moveCost(b.type)}）。</p><button class="toggle" id="moveOff">やめる</button>`
      :`<div class="actrow"><button class="toggle" id="moveOn">移設</button><button class="danger" id="demo">${state.sel.confirm?`撤去のおふれを出す（${RES}は撤去の翌朝もどる）`:'撤去'}</button></div>`;
    p.dataset.mode='building';
    p.innerHTML=`<h2>${BUILD[b.type].name} <button class="x xicon" id="close" aria-label="閉じる" title="閉じる（Esc）">×</button></h2>${body}${live?`<div id="liveBox" class="ad">${lastLive}</div>`:''}${acts}<p class="msg" id="msg"></p>`;
  } else renderRoster(p);
  afterPanel();
}
// 冒険者パネル。タブの並びは人数が変わったときだけ作り直し、中身は毎回更新する（横スクロールの位置を保つ）
let pickAdv=0;
// おふれの名前と中身（立て札・冒険者パネルで共通）
export const mini=a=>`<span class="tk"><img src="${faceURL(a)}" alt="">${a.name}</span>`;
// 立て札：張り出したおふれと、それを受けた冒険者
export function boardHTML(){
  const day=state.S.phase==='day', rest=state.S.advs.filter(a=>a.rep&&a.rep.rested), yet=state.S.advs.filter(a=>day&&a.rep&&!a.quest&&!a.rep.rested&&!a.rep.quest);
  const who=id=>(state.S.taken&&state.S.taken[id]||[]).map(i=>state.S.advs.find(a=>a.id===i)).filter(Boolean);
  const card=q=>{const w=day?who(q.id):[]; return `<div class="notice big"><b>${QK[q.k].name(q)}${q.bonus?'<small class="nm">手当</small>':''}</b><p>${QK[q.k].desc}。達成：${QK[q.k].done}。報酬 ${rewardOf(q)}G${q.party?'・3人ずつ組む':''}</p>${day?`<div class="takers"><span class="tkl">受けた冒険者</span>${w.length?w.map(mini).join(''):'<span class="tn">まだいない</span>'}</div>`:''}</div>`;};
  const self=day?who('self'):[], named=state.S.advs.filter(a=>state.S.nom[a.id]==='rest');
  return `<div class="blk"><h4 class="sec">貼ってある依頼 ${state.S.board.length}/${boardMax(state.S)}</h4>${state.S.board.length?state.S.board.map(card).join(''):'<p class="rc-note">何も貼っていない。冒険者はみな自主練に出る。</p>'}</div>
    ${self.length?`<div class="blk"><h4 class="sec">合う依頼がなく自主練</h4><div class="takers">${self.map(mini).join('')}</div></div>`:''}
    ${named.length?`<div class="blk"><h4 class="sec">個別のおふれ：休みをとれ</h4><div class="takers">${named.map(mini).join('')}</div></div>`:''}
    ${yet.length?`<div class="blk"><h4 class="sec">まだ見ていない</h4><div class="takers">${yet.map(mini).join('')}</div></div>`:''}
    ${rest.filter(a=>!named.includes(a)).length?`<div class="blk"><h4 class="sec">きょうはお休み</h4><div class="takers">${rest.filter(a=>!named.includes(a)).map(mini).join('')}</div></div>`:''}`;
}
// 建設のおふれ1件ぶんの表示
export const SITE_VERB={build:'を建設',demolish:'を撤去',move:'を移設',clear:'を片づけ',repair:'を修復'};
export const siteName=s=>s.kind==='clear'?WASTE[s.type].n:s.kind==='repair'?'荒れた道':BUILD[s.type].name+(s.clear?`（${WASTE[s.clear].n}を片づけてから）`:'');
export function siteRow(s){
  const n=state.S.carps.filter(c=>c.site===s.id).length, pc=Math.round(s.done/s.need*100), stage=s.kind==='move'?(s.stage?'（建て直し中）':'（解体中）'):'';
  const st=s.done===0&&!s.stage?(n?'大工が向かっている':'大工の手が空くのを待っている'):`作業 ${pc}%${stage}・大工${n}人`;
  return `<div class="siterow"><b>${siteName(s)}${SITE_VERB[s.kind]}${s.auto?'<span class="autotag">大工が自分で</span>':''}</b><div class="xpbar"><i style="width:${pc}%"></i></div><small>${st}</small>${s.done===0&&!s.stage?`<button class="linkb" data-cancel="${s.id}">取り下げる</button>`:''}</div>`;
}
export function castleHTML(){
  const idle=state.S.carps.filter(c=>c.state==='idle').length;
  return `<div class="blk"><h4 class="sec">建設の掲示板</h4>${state.S.sites.length?state.S.sites.map(siteRow).join(''):'<p class="rc-note">おふれは出ていない。空き地や建物をタップすると出せる。</p>'}</div>
    <div class="blk"><h4 class="sec">大工小屋</h4><p class="rc-note">大工 ${state.S.carps.length}人（うち待機 ${idle}人）。朝7時から夕方6時まで、歩いて現場へ行って作業する。城から遠い現場ほど着くのが遅れる。仕事がないときは街を見回って、落ちている${RES}を少しずつ拾ってくる${state.S.carpFound?`（きょう ${state.S.carpFound}）`:''}。</p>
    <button class="opt" id="hire" ${hireLock(state.S)||state.S.elem<hireCost(state.S)?'disabled':''}><b>大工を雇う</b><span>${hireLock(state.S)||'人数が増えると、同時に建てたり早く建てたりできる'}</span><em>${hireLock(state.S)?'—':hireCost(state.S)}</em></button></div>`;
}
export function liveHTML(){
  if(!state.sel)return null;
  if(state.sel.kind==='castle')return castleHTML();
  if(state.sel.kind==='site'){const st=state.S.sites.find(x=>x.id===state.sel.id); return st?siteRow(st):'<p class="rc-note">工事が終わった。</p>';}
  if(state.sel.kind==='building'){const b=at(state.S,state.sel.x,state.sel.y); if(b&&b.type==='board')return boardHTML(); const st=b&&siteAt(state.S,b.x,b.y); if(st)return siteRow(st);}
  return null;
}
let lastLive='';
export function updLive(){const el=$('liveBox'); if(!el)return; const h=liveHTML(); if(h!==null&&h!==lastLive){lastLive=h; el.innerHTML=h;}}
export const STAT_IC={hp:'<svg viewBox="0 0 10 10"><path d="M5 9S1 6.2 1 3.6A2.1 2.1 0 0 1 5 2.7 2.1 2.1 0 0 1 9 3.6C9 6.2 5 9 5 9z" fill="#b5533c"/></svg>',
    atk:'<svg viewBox="0 0 10 10"><path d="M7.5 1L9 2.5 4 7.5 2.5 6z" fill="#6b5a3e"/><path d="M1.5 6.5l2 2M2 8.5l-1 1" stroke="#6b5a3e" stroke-width="1.4"/></svg>',
    def:'<svg viewBox="0 0 10 10"><path d="M5 1l4 1.5v3C9 8 5 9.5 5 9.5S1 8 1 5.5v-3z" fill="#1d6a60"/></svg>'};
// 街の外にいる間は、出発したときの姿のまま見せる（冒険のようすは報告書で知る）
export const shownAt={};
// 装備の表：いま身につけている物と、持ち歩いている替えの物
export function gearRows(v,tag,nw){
  const row=(slot,lb)=>{const on=slot==='weapon'?v.wl:v.al, t=slot==='weapon'?v.wlv:v.alv, spare=SHOP_LINES[slot].filter(l=>l!==on&&v.own&&v.own[l]).map(l=>itemName(l,v.own[l]));
    return `<tr><th scope="row">${lb}</th><td>${itemName(on||(slot==='weapon'?'sword':'mail'),t)}${tag&&tag(slot)?`<small class="pr">${tag(slot)}のおさがり</small>`:''}${nw?nw(slot):''}${spare.length?`<small class="spare">替え：${spare.join('・')}</small>`:''}</td></tr>`;};
  return row('weapon','武器')+row('armor','防具');
}
export function shownStats(a){
  const out=a.state==='away'||a.state==='back';
  if(!out||!shownAt[a.id])shownAt[a.id]={lv:a.lv,hp:a.hp,hpMax:a.hpMax,atk:a.atk,def:a.def,gold:a.gold,wlv:a.wlv,alv:a.alv,wl:a.wl,al:a.al,own:{...a.own}};
  return shownAt[a.id];
}
export function renderRoster(p){
  if(!state.S.advs.length){p.innerHTML='<h2>冒険者</h2><p class="lead">まだ冒険者がいない</p>'; p.dataset.mode=''; return;}
  if(!state.S.advs.some(a=>a.id===pickAdv))pickAdv=state.S.advs[0].id;
  if(p.dataset.mode!=='roster'||p.dataset.n!==String(state.S.advs.length)){
    p.innerHTML=`<h2><span>冒険者 <small id="advCount"></small></span><span class="hlinks"><button class="x xicon winx" id="close" aria-label="閉じる" title="閉じる（Esc）">×</button></span></h2><div class="tabs" role="tablist">${state.S.advs.map(a=>`<button class="tabf" role="tab" data-adv="${a.id}" aria-label="${a.name}"><img src="${faceURL(a)}" alt=""><i class="st"></i><em class="md"></em></button>`).join('')}</div><div class="ad" id="advDetail" role="tabpanel"></div>`;
    p.dataset.mode='roster'; p.dataset.n=String(state.S.advs.length);
  }
  $('advCount').textContent=`${state.S.advs.length}/${advCap(state.S)}人`;
  p.querySelectorAll('.tabf').forEach(b=>{const a=state.S.advs.find(x=>x.id===+b.dataset.adv), [txt,cls]=status(a); b.setAttribute('aria-pressed',String(a.id===pickAdv)); b.querySelector('.st').className=`st ${cls}`; b.querySelector('.md').textContent=state.S.phase==='day'&&a.rep&&a.rep.mood&&a.rep.back!=null?MOOD[a.rep.mood]:''; b.title=`${a.name}：${txt}`;});
  const a=state.S.advs.find(x=>x.id===pickAdv), P=PP(a), [txt,cls]=status(a), r=a.rep, v=shownStats(a);
  const today=state.S.phase==='day'&&r&&!r.rested?[r.dep!=null?`${hm(r.dep)}に出発`:'', r.bought.length?`${r.bought.map(b=>b.name).join('、')}を買った`:''].filter(Boolean).join(' · '):'';
  $('advDetail').innerHTML=`
    <div class="ad-band"><div class="who"><b>${a.name}</b><small>${P.name} · ${jobName(a)} · Lv${v.lv}</small></div><span class="chip ${cls}">${txt}</span></div>
    <div class="blk"><h4 class="sec">やる気</h4><p class="moodline"><span class="mt m${moodLv(a.rep&&(a.state==='away'||a.state==='back')?a.rep.moraleFrom:a.morale)}">${tierName(a.rep&&(a.state==='away'||a.state==='back')?a.rep.moraleFrom:a.morale)}</span></p></div>
    <div class="blk"><h4 class="sec">受けた依頼</h4>${r&&r.quest?`<p class="notice">${r.quest.name}${r.quest.bonus?'<small class="nm">手当</small>':''}${r.questDone!==undefined?`<small class="nm">${r.questDone?'達成':'未達成'}</small>`:''}</p>`:`<p class="rc-note">${r&&r.rested?'きょうはお休み':state.S.phase==='day'?'まだ立て札を見ていない':'朝、立て札を見てから出発する'}</p>`}</div>
    <div class="blk"><h4 class="sec">ステータス</h4><dl class="tiles four">
      <div class="tile"><dt>${STAT_IC.hp}体力</dt><dd>${v.hp}<small>/${v.hpMax}</small></dd></div>
      <div class="tile"><dt>${STAT_IC.atk}攻撃</dt><dd>${v.atk}</dd></div>
      <div class="tile"><dt>${STAT_IC.def}守り</dt><dd>${v.def}</dd></div>${a.mag?`<div class="tile"><dt>魔力</dt><dd>${a.mag}</dd></div>`:''}
      <div class="tile"><dt><i class="coin"></i>所持金</dt><dd>${v.gold}</dd></div></dl></div>
    <div class="blk"><h4 class="sec">装備</h4><table class="eq"><tbody>
      ${gearRows(v,slot=>slot==='weapon'?(v.wl===a.wl&&v.wlv===a.wlv&&a.wTag):(v.al===a.al&&v.alv===a.alv&&a.aTag))}
      <tr><th scope="row">お守り</th><td class="none">なし</td></tr></tbody></table></div>
    ${today?`<p class="rc-note">今日：${today}</p>`:''}
    ${DEV?`<p class="devrow">開発用　やる気 ${a.morale}　／　いまの体力 ${a.hp}　経験値 ${a.exp}/${a.lv*25}</p>`:''}`;
}
$('panel').addEventListener('click',e=>{
  const t=e.target.closest('button'); if(!t)return;
  if(t.dataset.adv!==undefined){pickAdv=+t.dataset.adv; renderPanel(); setDrawer(true); return;}
  if(t.id==='close'){state.sel=null; state.advWin=false; renderPanel(); renderParty(); setDrawer(false); return;}
  if(t.id==='seeBoard'){const b=first(state.S,'board'); if(b){state.sel={kind:'building',x:b.x,y:b.y}; renderPanel();} return;}
  if(t.dataset.build){const err=orderBuild(state.S,t.dataset.build,state.sel.x,state.sel.y); if(err){$('msg').textContent=err; return;} state.baseDirty=true; const st=siteAt(state.S,state.sel.x,state.sel.y); state.sel={kind:'site',id:st.id,x:state.sel.x,y:state.sel.y}; renderPanel(); updateHud(); return;}
  if(t.dataset.clear){const err=orderClear(state.S,state.sel.x,state.sel.y); if(err){$('msg').textContent=err; return;} state.baseDirty=true; const st=siteAt(state.S,state.sel.x,state.sel.y); state.sel={kind:'site',id:st.id,x:state.sel.x,y:state.sel.y}; renderPanel(); updateHud(); return;}
  if(t.dataset.repair){const g=SEGS.find(g=>g.id===t.dataset.repair), err=orderRepair(state.S,g); if(err){$('msg').textContent=err; return;} state.baseDirty=true; const st=state.S.sites.find(x=>x.seg===g.id); state.sel={kind:'site',id:st.id,x:st.x,y:st.y}; renderPanel(); updateHud(); return;}
  if(t.dataset.cancel){const st=state.S.sites.find(x=>x.id===+t.dataset.cancel), err=st?cancelOrder(state.S,st):null; if(err){$('msg').textContent=err; return;} state.baseDirty=true; if(state.sel&&state.sel.kind==='site')state.sel=null; renderPanel(); updateHud(); return;}
  if(t.dataset&&t.dataset.invest){const err=invest(state.S,t.dataset.invest); if(err){$('msg').textContent=err; return;} renderPanel(); updateHud(); return;}
  if(t.id==='hire'){const err=hireCarp(state.S); if(err){$('msg').textContent=err; return;} renderPanel(); updateHud(); return;}
  if(t.id==='seeCastle'){state.sel={kind:'castle'}; renderPanel(); return;}
  if(t.id==='moveOn'){state.sel.moving=true; state.sel.confirm=false; renderPanel(); return;}
  if(t.id==='moveOff'){state.sel.moving=false; renderPanel(); return;}
  if(t.id==='demo'){
    if(!state.sel.confirm){state.sel.confirm=true; renderPanel(); return;}
    const b=at(state.S,state.sel.x,state.sel.y); const err=orderDemolish(state.S,b); if(err){$('msg').textContent=err; return;} state.baseDirty=true; state.sel={kind:'building',x:state.sel.x,y:state.sel.y}; renderPanel(); updateHud();
  }
});
export function tapAt(e){
  if(!state.GFX)return;
  {const r=$('town').getBoundingClientRect(), mx=e.clientX-r.left, my=e.clientY-r.top, a=state.GFX.towerScreen(), b=state.GFX.towerFoot(); // 鳩時計塔
   if(Math.abs(mx-a.x)<26&&my>a.y-10&&my<b.y+30){secMenu(); return;}}
  const hit=state.GFX.pick(e), now=performance.now();
  if(hit&&hit.adv){
    // 冒険者をタップすると声が聞ける（効果はなし）
    const a=hit.adv; sayLine(a,now); return;
  }
  if(hit&&hit.carp){carpLine(hit.carp,now); return;} // 大工をタップすると、いまの仕事に合わせてひとこと
  if(state.sel&&state.sel.kind==='building'&&state.sel.moving&&hit&&isLot(state.S.g,hit.x,hit.y)&&!at(state.S,hit.x,hit.y)){
    const b=at(state.S,state.sel.x,state.sel.y), err=b?orderMove(state.S,b,hit.x,hit.y):'建物がない';
    if(err){$('msg').textContent=err; return;} state.baseDirty=true; state.sel={kind:'building',x:state.sel.x,y:state.sel.y}; renderPanel(); updateHud(); return;
  }
  const st=hit&&siteAt(state.S,hit.x,hit.y);
  if(hit&&at(state.S,hit.x,hit.y))state.sel={kind:'building',x:hit.x,y:hit.y};
  else if(st)state.sel={kind:'site',id:st.id,x:hit.x,y:hit.y};
  else if(hit&&state.S.g[hit.y]&&state.S.g[hit.y][hit.x]==='C')state.sel={kind:'castle'};
  else if(hit&&isLot(state.S.g,hit.x,hit.y))state.sel={kind:'lot',x:hit.x,y:hit.y};
  else if(hit&&segAt(state.S,hit.x,hit.y)){const g=segAt(state.S,hit.x,hit.y); state.sel={kind:'road',seg:g.id,x:g.mid.x,y:g.mid.y};}
  else state.sel=null;
  renderPanel();
}
// 町の操作：1本指のドラッグで移動、2本指で拡大縮小、動かさずに離したらタップ。パソコンはホイールで拡大縮小
(function(){
  const cv=$('town'), pts=new Map(); let tap=null, pinch=null;
  const mid=()=>{const a=[...pts.values()]; return {x:(a[0].x+a[1].x)/2, y:(a[0].y+a[1].y)/2, d:Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)};};
  const local=e=>{const r=cv.getBoundingClientRect(); return {x:e.clientX-r.left, y:e.clientY-r.top};};
  cv.addEventListener('pointerdown',e=>{
    cv.setPointerCapture(e.pointerId); pts.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(pts.size===1)tap={x:e.clientX,y:e.clientY,moved:false,e}; else {tap=null; pinch=mid();}
  });
  cv.addEventListener('pointermove',e=>{
    const p=pts.get(e.pointerId); if(!p||!state.GFX)return;
    const dx=e.clientX-p.x, dy=e.clientY-p.y; p.x=e.clientX; p.y=e.clientY;
    if(pts.size>=2&&pinch){const m=mid(), r=cv.getBoundingClientRect(); state.GFX.panBy(m.x-pinch.x,m.y-pinch.y); if(pinch.d>0)state.GFX.zoomBy(m.d/pinch.d,m.x-r.left,m.y-r.top); pinch=m; return;}
    if(tap&&!tap.moved&&Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>8){tap.moved=true; cv.classList.add('dragging');}
    if(tap&&tap.moved)state.GFX.panBy(dx,dy);
  });
  const end=e=>{
    if(!pts.has(e.pointerId))return; pts.delete(e.pointerId);
    if(e.type==='pointerup'&&tap&&!tap.moved&&pts.size===0)tapAt(tap.e);
    if(pts.size===0){tap=null; pinch=null; cv.classList.remove('dragging');} else if(pts.size===1){pinch=null; tap=null;}
  };
  cv.addEventListener('pointerup',end); cv.addEventListener('pointercancel',end);
  cv.addEventListener('wheel',e=>{if(!state.GFX)return; e.preventDefault(); const q=local(e); state.GFX.zoomBy(Math.exp(-e.deltaY*.0015),q.x,q.y);},{passive:false});
})();
// 引き出し式のパネル（スマホ）。顔の列まで見える低い状態と、開いた状態の2段。つまみか見出しを引っぱるか、タップで開け閉めする
export const wideMQ=matchMedia('(min-width:1180px) and (min-height:520px)');
let drawerOpen=false, prevSel=null;
export function setDrawer(open){drawerOpen=open; const d=$('drawer'); d.classList.toggle('open',open); d.style.transform='';}
// 閉じたときに見せる高さ＝つまみ＋見出し＋顔の列。パネルのスクロールや開閉の途中に左右されないよう、中身の中での位置で測る
export function measurePeek(){
  if(wideMQ.matches)return; const p=$('panel'), d=$('drawer');
  const faces=[...p.querySelectorAll('.tabs .tabf')]; if(!faces.length)return; // 建物のパネルなどのときは、前の高さのまま
  const bottom=Math.max(...faces.map(e=>e.offsetTop+e.offsetHeight));
  const px=Math.max(70,Math.min(240,Math.ceil($('grab').offsetHeight+bottom+8)));
  if(d._peek!==px){d._peek=px; d.style.setProperty('--peekH',px+'px');}
}
export function afterPanel(){
  document.body.classList.toggle('planning',state.planning); document.body.classList.toggle('picked',!!state.sel);
  if(state.sel&&state.sel!==prevSel)setDrawer(true);
  prevSel=state.sel; measurePeek();
}
(function(){
  const d=$('drawer'), g=$('grab'); let drag=null;
  const safeB=()=>{const t=document.createElement('div'); t.style.cssText='position:fixed;height:env(safe-area-inset-bottom,0px)'; document.body.appendChild(t); const h=t.offsetHeight; t.remove(); return h;};
  const closedY=()=>d.offsetHeight-(d._peek||150)-safeB();
  const start=e=>{ if(wideMQ.matches)return; if(e.target.closest('button,a,select,input,label'))return;
    drag={y0:e.clientY,base:drawerOpen?0:closedY(),moved:false,id:e.pointerId}; d.classList.add('dragging'); e.currentTarget.setPointerCapture(e.pointerId); };
  const move=e=>{ if(!drag||e.pointerId!==drag.id)return; const dy=e.clientY-drag.y0; if(Math.abs(dy)>6)drag.moved=true;
    const y=Math.max(0,Math.min(closedY(),drag.base+dy)); d.style.transform=`translateY(${y}px)`; drag.y=y; };
  const end=e=>{ if(!drag||e.pointerId!==drag.id)return; d.classList.remove('dragging');
    const open=drag.moved?(drag.y<closedY()/2):!drawerOpen; drag=null; setDrawer(open); };
  for(const el of [g,$('panel')]){
    el.addEventListener('pointerdown',e=>{ if(el===$('panel')&&!e.target.closest('h2'))return; start(e); });
    el.addEventListener('pointermove',move); el.addEventListener('pointerup',end); el.addEventListener('pointercancel',end);
  }
  g.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault(); setDrawer(!drawerOpen);}});
  addEventListener('resize',measurePeek);
})();
document.querySelectorAll('.seg button[data-sp]').forEach(b=>b.addEventListener('click',()=>setSpeed(+b.dataset.sp)));
let lastSpeed=1;
$('spPlay').addEventListener('click',()=>setSpeed(state.speed?0:lastSpeed||1));
export function setSpeed(s){state.speed=s; if(s)lastSpeed=s; document.querySelectorAll('.seg button[data-sp]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.sp===s))); $('spPlay').querySelector('span').textContent=s?'⏸':'⏵'; $('spPlay').classList.toggle('paused',!s);}
$('trails').addEventListener('click',()=>{state.showTrails=!state.showTrails; $('trails').setAttribute('aria-pressed',String(state.showTrails));});
$('lite').setAttribute('aria-pressed',String(state.lite));
$('planDone').addEventListener('click',endPlanning);
document.addEventListener('keydown',e=>{
  if(e.key!=='Escape')return; if(document.querySelector('.modal:not([hidden])')||!$('dayCard').hidden||!$('duskCard').hidden||!$('stoneCard').hidden||!$('joinCard').hidden)return; // 報告書や指示の画面のときは何もしない
  if(!$('menu').hidden){$('menu').hidden=true; $('menuBtn').setAttribute('aria-expanded','false'); return;}
  if(!$('dlg').hidden){hideSecBub(); return;}
  if(state.sel||state.advWin){state.sel=null; state.advWin=false; renderPanel(); renderParty(); setDrawer(false);}
});
export function renderBook(){
  const tip={hard:'斧が効く',swift:'短剣が先に斬れる。旅装束なら逃げやすい',poison:'白魔道士の毒消しが効く',leech:'長引かせない',aura:'白魔道士の毒消しが効く',hits:'守りを固めると、かみつきの傷が減る',steal:'盗賊は盗まれない',cold:'よろいを着ていると冷えにくい',ghost:'剣や斧は効きにくい。魔法がよく効く',regen:'一気に倒す。魔法や二連斬りが効く'};
  $('bookBody').innerHTML=AREAS.map((A,ar)=>{ if(!(state.S.found[ar]||ar===0)||A.stub)return '';
    const ms=Object.keys(MON).filter(m=>MON[m].ar===ar).sort((x,y)=>(MON[x].boss?2:MON[x].master?1:0)-(MON[y].boss?2:MON[y].master?1:0));
    const known=ms.filter(m=>seenMon(state.S,m)).length;
    return `<h4 class="sec">${A.name}<small class="lnum">${known}/${ms.length}種</small></h4><div class="bk-list">`+ms.map(m=>{const M=MON[m], K=state.S.know[m];
      if(!K||(!K.seen&&!K.heard))return `<div class="bk unk"><b>？？？</b><small>${M.boss?'親玉・':M.master?'部屋の主・':''}まだ出会っていない</small></div>`;
      if(!K.seen&&!K.scouted){const tr=TRAITS.filter(([t])=>K[t]); return `<div class="bk unk"><b>${M.n}</b><small>まだ出会っていない。書き付けによると：</small><span class="bk-tr">${tr.map(([t,lb])=>`<i>${lb}</i>`).join('')}</span><small class="bk-tip">${tr.map(([t])=>tip[t]).join('。')}</small></div>`;}
      const tr=TRAITS.filter(([t])=>K[t]), more=TRAITS.some(([t])=>M[t]&&!K[t]);
      return `<div class="bk${M.boss?' boss':M.master?' master':''}"><b>${M.n}${M.boss?'<i class="bk-tag">親玉</i>':M.master?'<i class="bk-tag">部屋の主</i>':''}</b>
        <small class="bk-st">体力${M.hp}・攻撃${M.atk}・守り${M.def}　${K.seen?`出会った回数 ${K.seen}`:'物かげから見た'}</small>
        <span class="bk-tr">${tr.map(([t,lb])=>`<i title="${tip[t]}">${lb}</i>`).join('')}${more?'<i class="q">？まだ何かありそう</i>':tr.length?'':'<i class="q">とくに変わったところはない</i>'}</span>
        ${tr.length?`<small class="bk-tip">${tr.map(([t])=>tip[t]).join('。')}</small>`:''}</div>`;}).join('')+'</div>';}).join('');
}
$('tipsBtn').addEventListener('click',()=>{$('menu').hidden=true; state.S.tips={}; secSay('かしこまりました。仕組みが出てくるたびに、もう一度ご案内します',{pri:9});});
$('bookBtn').addEventListener('click',()=>{$('menu').hidden=true; renderBook(); $('bookModal').hidden=false;});
$('bookClose').addEventListener('click',()=>{$('bookModal').hidden=true;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('bookModal').hidden){e.preventDefault(); $('bookModal').hidden=true;}});
$('menuBtn').addEventListener('click',e=>{e.stopPropagation(); const m=$('menu'); m.hidden=!m.hidden; $('menuBtn').setAttribute('aria-expanded',String(!m.hidden));});
document.addEventListener('click',e=>{const m=$('menu'); if(!m.hidden&&!m.contains(e.target)&&e.target!==$('menuBtn')){m.hidden=true; $('menuBtn').setAttribute('aria-expanded','false');}});
$('lite').addEventListener('click',()=>{state.lite=!state.lite; $('lite').setAttribute('aria-pressed',String(state.lite)); try{localStorage.setItem('tct-lite',state.lite?'1':'0');}catch(e){} if(state.GFX)state.GFX.resize();});

/* ---------- 朝の報告書 ---------- */
