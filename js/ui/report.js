import { AREAS, BUILD, DAY_END, DAY_START, EDGES, GOAL_GROUPS, JOBS, LINES, LINE_IDS, MON, NODES, PERSONAS, QK, RES, RETURN_TIME, W, at, boardMax, cancelOrder, dangerOf, ev, first, goalsOf, investLock, jobLock, jobName, known, moodLv, names, needItem, questsAvail, rankUnlocks, rewardOf, startDay, step, syncBoard, tierName } from '../sim/index.js';
import { $, RM, state } from './state.js';
import { STAT_IC, gearRows, hm, renderPanel, setDrawer, setSpeed, siteRow, updateHud, wideMQ } from './hud.js';
import { pickLine, voiceScene } from './voice.js';
import { showDayCard, showEnding, transit, typeInto } from './cards.js';
import { BIRD_HTML, secDayStart, secSayHTML, secTypeOrders } from './secretary.js';

export function pct(m){return Math.max(0,Math.min(100,(m-DAY_START)/(DAY_END-DAY_START)*100));}
export function hintsFor(rep){
  const h=[], av=questsAvail(state.S), on=id=>state.S.board.some(b=>b.id===id);
  const bo=av.find(q=>q.k==='boss'&&!on(q.id)), m=av.find(q=>q.k==='master'&&!on(q.id));
  if(bo)h.push('親玉の間が開いています。いつでも挑めます。');
  if(m)h.push(`${NODES[m.n].n}の主が先をふさいでいます。主に挑むのは、討伐の依頼を受けた者だけです。`);
  const low=state.S.advs.filter(a=>a.morale<40&&!a.injured); if(low.length)h.push(`${low.map(a=>a.name).join('と')}のやる気が下がっております。公園か、休みで戻ります。`);
  const ready=LINE_IDS.filter(l=>!investLock(state.S,l)&&needItem(state.S,l)&&state.S.stock[l]>=2); if(ready.length)h.push(`${ready.map(l=>`${BUILD[LINES[l].shop].name}の${LINES[l].n}`).join('と')}は、必要な品がそろっています。`);
  if(rep){const w=rep.advs.filter(a=>a.wish); if(w.length){const a=w[0], t=Object.keys(a.wish)[0]; h.push(`${a.name}が${a.wish[t]}を欲しがっておりました。`);}}
  return h;
}
// 1. きのうの報告書 → 2. 日付の演出 → 3. きょうの指示
export const faceCache={};
// 報告書用の顔アイコン（12×12のドット絵）
export function faceURL(a){
  const key=a.hair+a.tunic; if(faceCache[key])return faceCache[key];
  const c=document.createElement('canvas'); c.width=12; c.height=12; const g=c.getContext('2d'), p=(col,x,y,w=1,h=1)=>{g.fillStyle=col; g.fillRect(x,y,w,h);};
  p('#0f2219',0,0,12,12); p(a.tunic,1,9,10,3); p('#00000033',1,11,10,1);
  p(a.hair,3,1,6,1); p(a.hair,2,2,8,2); p('#f1c89a',3,4,6,5); p('#d9a878',3,8,6,1); p(a.hair,3,3,6,1); p(a.hair,2,4,1,3); p(a.hair,9,4,1,3);
  p('#1a1a1a',4,5,1,2); p('#1a1a1a',7,5,1,2); p('#e08466',4,7,1,1); p('#e08466',7,7,1,1);
  return faceCache[key]=c.toDataURL();
}
// タイムラインの印
export const EVI={
  w:'<svg viewBox="0 0 10 10"><path d="M7.5 1L9 2.5 4 7.5 2.5 6z" fill="#e4cf8f"/><path d="M1.5 6.5l2 2M2 8.5l-1 1" stroke="#c9a84c" stroke-width="1.4"/></svg>',
  l:'<svg viewBox="0 0 10 10"><path d="M5 1l4 1.5v3C9 8 5 9.5 5 9.5S1 8 1 5.5v-3z" fill="#e08466"/><path d="M5 2L4 5l2 1-1 3" stroke="#0f2219" stroke-width="1" fill="none"/></svg>',
  B:'<svg viewBox="0 0 10 10"><path d="M1 8V3l2.2 2L5 1.5 6.8 5 9 3v5z" fill="#f6e7a8"/></svg>',
  b:'<svg viewBox="0 0 10 10"><path d="M1 8V3l2.2 2L5 1.5 6.8 5 9 3v5z" fill="#7a8a7a"/></svg>',
  x:'<svg viewBox="0 0 10 10"><path d="M2 2l6 6M8 2l-6 6" stroke="#e08466" stroke-width="2"/></svg>',
  u:'<svg viewBox="0 0 10 10"><path d="M5 .5l1.3 3h3.2L7 5.5l1 3.5L5 7 2 9l1-3.5L.5 3.5h3.2z" fill="#f6e7a8"/></svg>',
};
export const EVN={w:'勝ち',l:'負け',B:'親玉を倒した',b:'親玉に負けた',x:'やられた',u:'レベルアップ'};
// ---------- 報告書：結果が1人ずつ届く演出 ----------
let repTok=0, repFast=false;
// 時間をかけて値を動かす。スキップされたら最後の値へ飛ぶ。報告書が閉じられたら何もしない
export function tween(ms,fn){return new Promise(res=>{
  const tok=repTok; if(repFast||RM){fn(1); return res();}
  const t0=performance.now();
  (function f(now){ if(tok!==repTok)return res(); if(repFast){fn(1); return res();} const k=Math.min(1,(now-t0)/ms); fn(k); k<1?requestAnimationFrame(f):res(); })(t0);
});}
export const wait=ms=>tween(ms,()=>{});
export const easeOut=k=>1-Math.pow(1-k,3);
export function logHTML(r){
  // 時刻つきの旅の記録（いまある出来事の記録から組み立てる）
  const L=[]; const add=(t,txt)=>L.push({t,txt});
  if(r.moraleFrom!=null)add(r.leftHome??360,`けさのやる気は「${tierName(r.moraleFrom)}」`);
  if(r.leftHome!=null)add(r.leftHome,'家を出た');
  r.bought.forEach(b=>add(r.leftHome+1,`${b.name}を買った`));
  if(r.dep!=null)add(r.dep,'城門から出発した');
  const withCo=e=>e.co&&e.co.length?`${e.co.join('と')}と力を合わせて、`:'';
  const DT={forest:['木の実を見つけてつまんだ','きれいな花に見とれた','小川で顔を洗った','鳥の声に耳をすませた','切り株に腰かけて空を見上げた','リスを追いかけた'],
            cave:['光るコケに見とれた','水晶のかけらを眺めた','壁の古い落書きを読んだ','地底の水たまりをのぞきこんだ','こだまで遊んだ','きのこを数えた']};
  let prevRest=null;
  for(const e of r.ev){
    const m=e.m&&MON[e.m], node=e.n&&NODES[e.n]; let txt='';
    if(e.k!=='r')prevRest=null;
    switch(e.k){
      case 'n': txt=`${EDGES.find(x=>x.id===e.e).n}を初めて歩いた`; break;
      case 'w': {
        const crit=e.c?'会心の一撃が決まり、':'';
        const heal=(e.sp?`${e.sp>1?'攻撃の魔法を重ねて':'攻撃の魔法を放ち'}、`:'')+(e.sk?`${e.sk>1?`二連斬りを${e.sk}度決めて`:'二連斬りを決めて'}、`:'')+(e.h?`いやしの光で支えながら、`:e.hb?`${e.hb}のいやしの光に助けられ、`:'')+(e.mi>=2?'空振りを重ねながらも、':'');
        if(m.master)txt=`${withCo(e)}${heal}${crit}部屋の主・${m.n}を${e.r}ラウンドで倒した！`;
        else if(e.r<=2){ // 楽に勝った戦いが続いたら1行にまとめる（同じ仲間との共闘どうしもまとめる）
          const key=(e.co||[]).join('と'), last=L[L.length-1];
          if(last&&last.q&&last.qk===key){last.q[m.n]=(last.q[m.n]||0)+1; last.c=last.c||e.c;} else {add(e.t,''); Object.assign(L[L.length-1],{q:{[m.n]:1},qk:key,c:e.c});}
          const cur=L[L.length-1], q=cur.q, names=Object.keys(q).map(k=>q[k]>1?`${k}${q[k]}匹`:k), n=Object.values(q).reduce((x,y)=>x+y,0);
          cur.txt=n===1?`${withCo(e)}${cur.c?'会心の一撃が決まり、':''}${names[0]}をあっさり倒した`:`${withCo(e)}${names.join('、')}を次つぎに倒した`;
          continue; }
        else if(m.hard&&e.r>=5)txt=`${withCo(e)}${m.n}の硬さに手こずったが、${crit}${e.r}ラウンドかけて倒した`;
        else txt=`${withCo(e)}${heal}${crit}${m.n}を${e.r}ラウンドで倒した`;
        if(e.st)txt+=`（${e.st}ゴールド盗まれた）`;
        break; }
      case 'l': txt=e.late?`${m.n}と戦っているうちに日が傾き、切り上げた`:m.hard&&e.r>=5?`${m.n}に${e.r}ラウンドねばったが刃が立たず、逃げ出した`:`${m.n}に押されて、逃げ出した`; break;
      case 'f': txt=`${m.n}がすばやくて、逃げそこなった`; break;
      case 'B': txt=`${withCo(e)}${e.h?'いやしの光で支えながら、':e.hb?`${e.hb}のいやしの光に助けられ、`:''}${e.c?'会心の一撃も決まり、':''}${e.r}ラウンドの死闘の末、${m.n}を倒した！`; break;
      case 'b': txt=`${withCo(e)}${m.n}に挑んだが、${e.r}ラウンドで押し返された`; break;
      case 'x': txt='力尽きて、逃げ帰ることにした'; break;
      case 'u': txt='レベルが上がった'; break;
      case 'p': txt='毒を受けてしまった'; break;
      case 'pt': txt=`${e.co.join('、')}と組んで、城門を出た`; break;
      case 'dj': txt=`訓練場で${Math.round(e.m/60)}時間ほど鍛えた（経験値+${e.x}）`; break;
      case 'dk': txt=`${AREAS[e.ar].name}の入口を見つけた。まずは知らせに戻ることにした`; break;
      case 'ho': txt=`いやしの光で、${e.to}の傷をふさいだ`; break;
      case 'hg': txt=`${e.by}のいやしの光で、傷をふさいでもらった`; break;
      case 'pc': txt='毒を受けたが、白魔道士の毒消しで事なきを得た'; break;
      case 'hs': if(L.length&&L[L.length-1].hs){L[L.length-1].txt='いやしの光で、何度か自分の傷をふさいだ'; continue;} add(e.t,'いやしの光で、自分の傷をふさいだ'); L[L.length-1].hs=true; continue;
      case 'r': if(prevRest===e.n){L[L.length-1].txt=`${node.n}でしばらく休んだ`; continue;} prevRest=e.n; txt=`${node.n}でひと休みした`; break;
      case 's': if(e.mine||e.treasure){ // 同じ部屋で続けて掘ったら1行にまとめる
          const last=L[L.length-1], key=(e.mine?'m':'t')+e.n, v=e.mine?e.e:e.g;
          if(last&&last.dk===key){last.dn++; last.dv+=v;} else {add(e.t,''); Object.assign(L[L.length-1],{dk:key,dn:1,dv:v});}
          const c=L[L.length-1]; c.txt=e.mine?`${node.n}で${RES}を${c.dn>1?`${c.dn}回掘り、あわせて`:''}${c.dv}掘り出した`:`${node.n}で宝を${c.dn>1?`${c.dn}回探し、あわせて`:'探し、'}${c.dv}ゴールドを見つけた`;
          continue; }
        txt=`${node.n}を${e.first?'初めて':''}調べ、${RES}を${e.e}見つけた`+(e.chest?`。宝箱から${e.chest}ゴールドも出てきた`:'')+(e.clue?'。近道の手がかりも見つけた':''); break;
      case 'o': txt='泉へ抜ける近道を切り開いた！'; break;
      case 'sc': txt=e.got?`物かげから${MON[e.m].n}のようすを探った。${/ほど$/.test(e.got)?e.got:e.got+'らしい'}`:`物かげから${MON[e.m].n}をのぞいたが、新しいことはわからなかった`; break;
      case 'k': txt=`${NODES[e.n].n}を詳しく調べて、「${e.name}」を見つけた！`; break;
      case 'd': txt=`寄り道：${(DT[e.z==='forest'?'forest':'cave'])[e.v%6]}`; break;
    }
    if(txt)add(e.t,txt);
  }
  if(r.back!=null)add(r.back,'街に帰ってきた');
  if(r.clinic)add(r.back+10,'診療所に寄って、手当てを受けた');
  if(!L.length)return '';
  return `<div class="blk"><h4 class="sec">旅の記録</h4><ol class="logl">${L.map(e=>`<li><time>${hm(e.t)}</time><span>${e.txt}</span></li>`).join('')}</ol></div>`;
}
export function cardHTML(r,day,rows){
  const a=state.S.advs.find(x=>x.id===r.id)||r, P=PERSONAS[r.pid], scene=voiceScene(r), line=pickLine(a,scene,day*131+r.id*17,r,rows);
  const went=!r.rested&&r.dep!==null;
  let bar='', marks='';
  if(r.leftHome!==null){
    bar=r.dep!==null?`<i class="p" style="left:${pct(r.leftHome)}%;width:${pct(r.dep)-pct(r.leftHome)}%"></i><i class="a" style="left:${pct(r.dep)}%;width:${pct(r.back||RETURN_TIME)-pct(r.dep)}%"></i>`:`<i class="p" style="left:${pct(r.leftHome)}%;width:${100-pct(r.leftHome)}%"></i>`;
    marks=r.ev.filter(e=>EVI[e.k]).map(e=>`<i class="ev" style="left:${pct(e.t)}%" title="${hm(e.t)} ${EVN[e.k]}">${EVI[e.k]}</i>`).join('');
  }
  const tl=r.leftHome!==null?`<div class="tlw"><div class="bar">${bar}</div>${marks}</div><div class="tlaxis"><span>6:00</span><span>10:00</span><span>14:00</span><span>17:00</span><span>20:00</span></div>`:'';
  const nw=k=>r.bought.some(b=>b.slot===k)?'<em>NEW</em>':'';
  const IC=STAT_IC;
  const stats=`<div class="blk"><h4 class="sec">ステータス</h4><dl class="tiles four">
      <div class="tile"><dt>${IC.hp}体力</dt><dd>${r.hp}<small>/${r.hpMax}</small></dd></div>
      <div class="tile"><dt>${IC.atk}攻撃</dt><dd>${r.atk}</dd></div>
      <div class="tile"><dt>${IC.def}守り</dt><dd>${r.def}</dd></div>${r.mag?`<div class="tile"><dt>魔力</dt><dd>${r.mag}</dd></div>`:''}
      <div class="tile"><dt><i class="coin"></i>所持金</dt><dd>${r.held}</dd></div></dl></div>`;
  const gear=`<div class="blk"><h4 class="sec">装備</h4><table class="eq"><tbody>
      ${gearRows(r,slot=>slot==='weapon'?r.wTag:r.aTag,nw)}
      <tr><th scope="row">お守り</th><td class="none">なし</td></tr></tbody></table></div>`;
  const flow=tl?`<div class="blk"><h4 class="sec">一日の流れ</h4>${tl}</div>`:'';
  const qline=r.quest?`<p class="qline"><span class="xl">依頼</span><b>${r.jobNew?`${r.jobNew}に転職したあと、`:''}${r.quest.name}</b>${r.quest.k==='self'?'<small>合う依頼がなく自主練</small>':r.questDone?`<em class="qok">達成！ ${r.pay?r.pay+'G':'（受け取りそびれ）'}</em>`:`<em class="qng">未達成${r.pay?' '+r.pay+'G':''}</em>`}</p>`:r.behest==='rest'?'<p class="qline"><span class="xl">依頼</span><b>休ませた</b></p>':'';
  const bits=[]; if(r.ar!=null&&r.dep!=null&&r.ar!==(state.S.lastReport?state.S.lastReport.area:state.S.area))bits.push(`腕前に合った${AREAS[r.ar].name}へ向かった`); if(r.party)bits.push(`酒場で待ち合わせて、${r.party.join('、')}と組んで出かけた`); if(r.leftBehind)bits.push('酒場の待ち合わせに間に合わず、ひとりで出かけた'); if(r.noMate)bits.push('酒場で待ったが仲間が来ず、ひとりで出かけた'); if(r.jobNew)bits.push(`学び舎で手ほどきを受けて、${r.jobNew}になった`); if(r.overslept)bits.push(`きのうの傷がひびいて${r.overslept}分寝坊した`); if(r.healed)bits.push('往診のおかげで昼から動けた');
  if(r.note&&!(r.note==='傷ついて引き返した'&&r.hurt)&&!(r.note==='やられて逃げ帰った'&&r.ko))bits.push(r.note); if(r.missedWage&&r.quest&&r.quest.k!=='self')bits.push('城に寄れず、報酬を受け取りそびれた');
  if(r.gear&&r.gear.why)bits.push(r.gear.why); if(r.learned)bits.push(`戦ってみて、${r.learned.join('、')}とわかった`); if(r.scouted&&r.scouted.length)bits.push(`物かげから親玉をのぞいた（${r.scouted.join('、')}）`);
  if(r.wish)bits.push(`${Object.values(r.wish).join('と')}が欲しいが、まだ店に入っていない`);
  const hurt=r.injuredNew==='big'?'<span class="hurt">大けが。あすから2日は療養（医者の往診があれば1日）</span>':r.ko?'<span class="hurt">やられた。あすは療養（医者の往診があれば昼から動ける）</span>'
    :r.hurt?`<span class="hurt">傷ついて帰ってきた。あすは寝坊しそう${r.clinic?'（診療所に寄ったので軽くすむ）':''}</span>`:'';
  const note=bits.length||hurt?`<p class="rc-note">${bits.join('。')}${bits.length?'。':''}${hurt}</p>`:'';
  const chip=r.ko?'<span class="chip hurt">やられた</span>':r.boss?'<span class="chip prep">親玉撃破</span>':r.rested?'<span class="chip off">休み</span>':r.dep!==null?`<span class="chip away">${r.wins}勝${r.losses}敗</span>`:'<span class="chip off">出発せず</span>';
  const need0=r.lvFrom*25;
  return `<article class="rc" data-id="${r.id}">
    <div class="rc-top"><div class="rc-face"><img class="face" src="${faceURL(r)}" alt=""><span class="lvb">Lv<b class="lvn">${r.lvFrom}</b></span><i class="burst"></i></div>
      <div class="who"><b>${r.name}</b><small>${P.name} · ${jobName(r)}</small></div>${chip}</div>
    <div class="rc-body">
      <p class="bub">${line}</p>
      ${qline}
      <div class="lvbanner"><strong>レベルアップ！</strong><span>Lv${r.lvFrom} → Lv${r.lv}</span><span>体力 +${r.ups.reduce((m,u)=>m+u.hp,0)}${r.ups.some(u=>u.atk)?`　攻撃 +${r.ups.reduce((m,u)=>m+u.atk,0)}`:''}${r.ups.some(u=>u.mag)?`　魔力 +${r.ups.reduce((m,u)=>m+(u.mag||0),0)}`:''}${r.ups.some(u=>u.def)?`　守り +${r.ups.reduce((m,u)=>m+(u.def||0),0)}`:''}</span></div>
      ${went?`<div class="blk"><h4 class="sec">きょうの成果</h4><dl class="tiles">
        <div class="tile"><dt><i class="shard"></i>${RES}</dt><dd>+<b class="gv-res">0</b></dd></div>
        <div class="tile"><dt><i class="coin"></i>ゴールド</dt><dd>+<b class="gv-gold">0</b></dd></div>
        <div class="tile"><dt>探索</dt><dd>+<b class="gv-ex">0.0</b><small>%</small></dd></div></dl>
        <div class="xp"><span class="xl">経験値</span><div class="xpbar"><i style="width:${r.expFrom/need0*100}%"></i></div><span class="xn"><b class="xv">${r.expFrom}</b>/<span class="xm">${need0}</span></span></div></div>`:''}
      ${r.moraleFrom!=null?`<p class="moodrow"><span class="xl">あすのやる気</span><span class="mt m${moodLv(r.morale)}">${tierName(r.morale)}</span>${moodLv(r.morale)<moodLv(r.moraleFrom)?'<i class="up">↑</i>':moodLv(r.morale)>moodLv(r.moraleFrom)?'<i class="dn">↓</i>':''}</p>`:''}
      ${note}
      <details class="more"><summary>くわしく見る</summary><div class="more-body">${flow}${stats}${gear}${logHTML(r)}</div></details>
    </div>
  </article>`;
}
// ---------- 報告書：探索の地図 ----------
// 行ったことのある場所だけを描く。道は安全度で線が変わり、きょう初めて歩いた道は金色で目立たせる
// 地図の向き：南の洞窟は城門から下へ、東の湿地は城門から右へ進む（ほかのエリアは MAPXY のとおり）
export const MAPXY={fork:[92,66],spring:[84,136],mouth:[150,48],r1:[200,78],r2:[236,128],hall:[288,90],boss:[306,154],
  lodge:[36,98],drip:[238,32],forge:[168,162],nest:[306,42],
  sfork:[78,104],hut:[92,44],s1:[150,140],s2:[206,86],s3:[262,126],sboss:[314,74],
  reed:[100,160],kura:[34,30],smithy:[216,170],inner:[214,26],deepnest:[300,170],
  z0:[120,70],z1:[210,112],zboss:[296,150],
  y0:[168,128],yhut:[92,114],y1:[244,104],y2:[168,76],y3:[96,48],yboss:[178,20],ycave:[298,64],yshrine:[32,24],
  k0:[256,96],kinn:[262,34],k1:[204,138],k2:[160,74],k3:[110,128],k4:[70,66],kboss:[26,120],kruin:[150,170],kshrine:[40,26]};
export const GATEXY=[[30,36],[22,100],[312,98],[168,160],[40,30]];
// 地図の城門は、小さな城の絵で
export const castleIcon=(x,y,k=1)=>`<svg class="castle-ic" x="${x-14*k}" y="${y-19*k}" width="${28*k}" height="${30*k}" viewBox="-14 -22 28 30" overflow="visible"><path d="M0 -15 V-21" stroke="#120a05" stroke-width="1.2"/><path d="M0 -21 l5 1.8 -5 1.8z" fill="#c9a84c" stroke="#120a05" stroke-width=".8"/><rect x="-12" y="-5" width="6" height="11" fill="#efe4c8" stroke="#120a05" stroke-width="1.3"/><rect x="6" y="-5" width="6" height="11" fill="#efe4c8" stroke="#120a05" stroke-width="1.3"/><rect x="-6" y="-8" width="12" height="14" fill="#f6eedb" stroke="#120a05" stroke-width="1.3"/><path d="M-13 -5 L-9 -12 L-5 -5Z M5 -5 L9 -12 L13 -5Z" fill="#1b4332" stroke="#120a05" stroke-width="1.2" stroke-linejoin="round"/><path d="M-7 -8 L0 -16 L7 -8Z" fill="#1b4332" stroke="#120a05" stroke-width="1.2" stroke-linejoin="round"/><path d="M-2.2 6 V2 a2.2 2.2 0 0 1 4.4 0 V6Z" fill="#3a2616"/><path d="M-7 -8 h14" stroke="#c9a84c" stroke-width="1"/></svg>`;
export const MAP_ABOVE=new Set(['k0','kinn','k4','kshrine','gate','fork','mouth','r1','hall','nest','drip','hut','kura','inner','sboss','s2','smithy','deepnest']), MAP_SIDE=new Set(['spring','boss','r2','hall','hut','sboss','s2','s3','lodge','drip','forge','nest','reed','kura','smithy','inner','deepnest']);
export function mapHTML(rep){
  const W=rep.world, W0=rep.worldFrom; if(!W)return '';
  const ar=rep.area||0, EA=EDGES.filter(e=>e.ar===ar), NA={}; for(const id in NODES)if(NODES[id].ar===undefined||NODES[id].ar===ar)NA[id]=NODES[id];
  const trips=id=>W.trips[id]||0, saf=id=>trips(id)>=60?2:trips(id)>=1?1:0;
  const known={gate:true}; for(const e of EA)if(trips(e.id)){known[e.a]=true; known[e.b]=true;}
  const P=id=>id==='gate'?GATEXY[ar]:MAPXY[id], mid=(e)=>{const a=P(e.a),b=P(e.b), up=(a[1]+b[1])/2<94; return e.cut?`M${a[0]} ${a[1]} Q ${(a[0]+b[0])/2} ${up?Math.min(a[1],b[1])-34:Math.max(a[1],b[1])+34} ${b[0]} ${b[1]}`:`M${a[0]} ${a[1]} L${b[0]} ${b[1]}`;};
  let roads='', glow='', marks='', labels='', faces='';
  for(const e of EA){
    if(e.cut&&!W.cut){ if(W.clue&&known[e.b])roads+=`<path d="${mid(e)}" class="rd q"/>`; continue; }
    if(e.bossWay&&!trips(e.id)){ if(known[e.a]&&rep.explore>=100)roads+=`<path d="${mid(e)}" class="rd q"/>`; continue; }
    if(!trips(e.id)){ if(known[e.a]||known[e.b])roads+=`<path d="${mid(e)}" class="rd q"/>`; continue; }
    if(!(W0.trips[e.id]))glow+=`<path d="${mid(e)}" class="rd new"/>`;
    roads+=`<path d="${mid(e)}" class="rd s${saf(e.id)}"/>`;
  }
  for(const id in NA){
    const n=NODES[id], [x,y]=P(id);
    const near=EA.some(e=>(e.a===id||e.b===id)&&(known[e.a]||known[e.b])&&!(e.cut&&!W.cut)&&!(e.bossWay&&rep.explore<100));
    if(!known[id]){ if(near)marks+=`<circle cx="${x}" cy="${y}" r="5" class="nd unk"/><text x="${x}" y="${y+3}" class="qm">?</text>`; continue; }
    const alive=n.master&&!W.master[id], bossAlive=n.boss&&!rep.bossDown;
    if(n.room||n.boss)marks+=`<rect x="${x-7}" y="${y-7}" width="14" height="14" rx="2" class="nd ${alive||bossAlive?'foe':W.searched[id]||n.boss?'done':''}"/>`;
    else if(id==='gate')marks+=castleIcon(x,y,1.15);
    else marks+=`<circle cx="${x}" cy="${y}" r="5" class="nd ${n.rest?'rest':''}"/>`;
    if(alive||bossAlive)marks+=`<text x="${x}" y="${y+3.5}" class="foe-t">${n.boss?'親':'主'}</text>`;
    else if(n.keys&&(n.keys.length-((W.keysTaken||{})[id]||0))>0)marks+=`<text x="${x}" y="${y+3.5}" class="key-t">品</text>`;
    else if((n.master&&W.master[id])||(n.boss&&rep.bossDown))marks+=`<path d="M${x-3.5} ${y} l2.5 3 l4.5 -6" class="chk"/>`;
    const below=!MAP_ABOVE.has(id);
    labels+=`<text x="${x}" y="${id==='gate'?y+22:below?y+19:y-12}" class="lb">${n.n}</text>`;
  }
  // きょう、それぞれがいちばん奥まで行った場所に顔を置く
  const at={}; for(const r of rep.advs){ if(!r.reach||r.reach==='gate'||(NODES[r.reach].ar??0)!==ar)continue; (at[r.reach]=at[r.reach]||[]).push(r); }
  for(const id in at){ const [x,y]=P(id), below=MAP_SIDE.has(id); at[id].forEach((r,i)=>{ const fx=below?x+12+i*15:x-((at[id].length-1)*7)+i*14-7, fy=below?y-7:y-27;
      faces+=`<g><circle cx="${fx+7}" cy="${fy+7}" r="8" class="fc"/><image href="${faceURL(r)}" x="${fx}" y="${fy}" width="14" height="14" clip-path="circle(7px at 7px 7px)" style="image-rendering:pixelated"/><title>${r.name}</title></g>`; }); }
  const newN=EA.filter(e=>trips(e.id)&&!W0.trips[e.id]).length;
  const news=[]; if(newN)news.push(`新しい道 ${newN}本`);
  for(const id in NA){ if(W.master[id]&&!W0.master[id])news.push(`${NODES[id].n}の主を倒した`); }
  for(const id in NA){ const k=(W.keysTaken||{})[id]||0, k0=(W0.keysTaken||{})[id]||0; if(k>k0)news.push(`${NODES[id].n}で鍵の品を${k-k0}つ見つけた`); }
  if(W.clue&&!W0.clue&&!W.cut)news.push('近道の手がかりを発見'); if(W.cut&&!W0.cut)news.push('近道が開通');
  return `<section class="rmap" id="rpMap"><h4 class="sec">探索の地図：${AREAS[ar].name}</h4>
    <div class="mapbox"><svg viewBox="0 0 336 188" role="img" aria-label="これまでに歩いた道と、きょうの到達点">${glow}${roads}${marks}${labels}${faces}</svg></div>
    <div class="maplg"><span><i class="l q"></i>未踏</span><span><i class="l s1"></i>踏みあと</span><span><i class="l s2"></i>ならされた道</span><span><i class="l new"></i>きょう初めて</span></div>
    ${news.length?`<p class="rc-note">${news.join(' ／ ')}</p>`:''}</section>`;
}
// opts.instant: 演出なしで結果だけ見せる（指示の画面から見返すとき）
// きょうのハイライト：重みの大きい順に3つ。主や親玉を倒した行は帯にする
// 一面：いちばん大事なできごとを1つだけ。中身の長さで文字の大きさを変える
export function leadHTML(rep){
  const h=(rep.hl||[])[0], txt=h?h.txt:'静かな一日でした', n=[...txt].length;
  const won=rep.won&&rep.cleared&&rep.cleared.stone?`<p class="won-sub" id="rpWon">${rep.cleared.stone}を手に入れた。王様の位が${rep.cleared.rank}に上がり、${rankUnlocks(rep.cleared.rank).join('・')}が開いた。</p>`:'<p id="rpWon" hidden></p>';
  return `<div class="lead${h&&h.big?' big':''}${h&&h.bad?' bad':''}${h?'':' calm'}${n>34?' long':n>20?' mid':''}" ${h&&h.id!==undefined?`data-go="${h.id}"`:''}><small class="kicker">${rep.cleared?'号外':'一面'}</small><p class="headline">${txt}</p>${won}</div>`;
}
// そのほかの記事：見出しの2つめ以降・街のできごと・小目標を、同じ形の行で並べる
export function logBoxHTML(rep){
  const hl=(rep.hl||[]).slice(1,7), seen=new Set((rep.hl||[]).map(h=>h.txt)), built=(rep.built||[]).filter(b=>!seen.has(b));
  const rows=[...hl.map(h=>`<li class="${h.bad?'bad':''}" ${h.id!==undefined?`data-go="${h.id}"`:''}>${h.txt}</li>`),...built.map(b=>`<li class="town">${b}</li>`)];
  const G=rep.goalsNew||[];
  return `<div class="log-sec"><h4 class="sec">そのほかのできごと</h4>${rows.length?`<ul class="loglist">${rows.join('')}</ul>`:'<p class="rc-note">ほかに知らせはありません。</p>'}</div>
    ${G.length?`<div class="goalgot" id="rpGoals"><b>小目標を達成 <small>${rep.goalsDone}/${rep.goalsAll}</small></b>${G.map((q,i)=>`<span style="--i:${i}">${q.ar!=null&&q.ar===(rep.area||0)?'':`${q.ar!=null?AREAS[q.ar].short:(GOAL_GROUPS.find(x=>x[0]===q.g)||[])[1]||''}：`}${q.name}<em>+${q.reward}</em></span>`).join('')}</div>`:''}`;
}
export function openReport(opts={}){
  const rep=state.S.lastReport;
  if(!rep){showDayCard(); return;}
  const tok=++repTok; repFast=!!opts.instant;
  const total=rep.advs.reduce((m,a)=>m+(a.elem||0),0), res0=(rep.elemAfter??state.S.elem)-total, ex0=rep.exploreFrom??rep.explore;
  $('reportSheet').innerHTML=`
    <div class="rp-mast"><div class="rp-head"><div class="rp-title"><small class="rp-paper">王国通信</small><h2>${rep.day}日目の報告書</h2><small class="rp-area">王の位${rep.rank||rep.chapterNow||1}・${AREAS[rep.area||0].name}</small></div><div class="stamp" id="rpStamp"><span>第${rep.day}日</span></div></div></div>
    <div class="rp-lead">${leadHTML(rep)}</div>
    <div class="rp-tally"><div class="tally">
      <div class="t-res"><span class="t-lbl"><i class="shard"></i>${RES}</span><b id="tRes">${res0}</b><em id="tAdd">+0</em></div>
      <div class="t-ex"><span class="t-lbl">${AREAS[rep.area||0].short}の探索</span><div class="xpbar big"><i id="tExBar" style="width:${ex0}%"></i></div><b id="tEx">${Math.floor(ex0)}%</b></div>
    </div></div>
    <div class="rp-mapc">${mapHTML(rep)}</div>
    <div class="rp-log">${logBoxHTML(rep)}</div>
    <div class="cards">${rep.advs.map(r=>cardHTML(r,rep.day,rep.advs)).join('')}</div>
    <div class="rp-sec"><span class="sec-face">${BIRD_HTML}</span><p id="rpSay"></p></div>`;
  $('reportModal').classList.add('paper'); $('reportSheet').classList.toggle('special',!!rep.cleared); $('reportSheet').classList.toggle('quiet',!(rep.hl&&rep.hl.length));
  $('reportActions').innerHTML='<button class="toggle" id="skipRep">スキップ</button>';
  $('reportModal').hidden=false; $('reportModal').scrollTop=0;
  const sheet=$('reportSheet');
  const skip=e=>{if(e&&e.target.closest('summary,button,a'))return; repFast=true; sheet.classList.add('lead-in','map-in');};
  sheet.onclick=skip; $('skipRep').onclick=()=>{repFast=true;};
  sheet.querySelectorAll('[data-go]').forEach(li=>li.addEventListener('click',e=>{e.stopPropagation(); repFast=true; const c=sheet.querySelector(`.rc[data-id="${li.dataset.go}"]`); if(c)c.scrollIntoView({block:'start',behavior:RM?'auto':'smooth'});}));
  playReport(rep,tok,res0,ex0,total).then(()=>{
    if(tok!==repTok)return; sheet.onclick=null;
    const fin=rep.final&&state.S.ending&&!opts.back;
    $('reportActions').innerHTML=`<button class="primary" id="next1">${opts.back?'指示にもどる':fin?'エンディングへ':'あすの指示へ'}</button>`;
    $('next1').addEventListener('click',()=>{repTok++; transit(()=>fin?showEnding():openOrders(!opts.back));});
  });
}
// カードが画面に入ったら（または、もう通り過ぎていたら）進む。スクロールは読む人にまかせる
export function inView(el,alive){return new Promise(res=>{const box=$('reportModal'), row=el.parentElement;
  const ok=()=>el.getBoundingClientRect().top<innerHeight*.88; // PCの横並びは、列が見えたら順に（横には送らない）
  if(ok())return res();
  const done=()=>{box.removeEventListener('scroll',chk); row.removeEventListener('scroll',chk); removeEventListener('resize',chk); clearInterval(iv); res();};
  const chk=()=>{if(!alive()||repFast||ok())done();}, iv=setInterval(chk,250);
  box.addEventListener('scroll',chk,{passive:true}); row.addEventListener('scroll',chk,{passive:true}); addEventListener('resize',chk);});}
export async function playReport(rep,tok,res0,ex0,total){
  const q=(el,sel)=>el.querySelector(sel), alive=()=>tok===repTok;
  let res=res0, ex=ex0, sum=0;
  const tRes=$('tRes'), tAdd=$('tAdd'), tExBar=$('tExBar'), tEx=$('tEx');
  const sheet=$('reportSheet'); sheet.classList.remove('lead-in','map-in','goals-in');
  await wait(300); if(!alive())return; $('rpStamp').classList.add('in');
  await wait(350); if(!alive())return; sheet.classList.add('lead-in');
  await wait(500); if(!alive())return; sheet.classList.add('map-in');
  await wait(wideMQ.matches?900:300);
  for(const r of rep.advs){
    if(!alive())return;
    const el=document.querySelector(`.rc[data-id="${r.id}"]`); if(!el)return; // 途中で画面が切りかわったら止める
    if(!repFast&&!RM){await inView(el,alive); if(!alive())return;} // 画面を勝手に動かさず、プレイヤーがそのカードまで来たら始める
    el.classList.add('in');
    await wait(320); if(!alive())return;
    if(!r.rested&&r.dep!==null){
      // かけら・ゴールド・探索が数え上がり、上の集計も一緒に増える
      const gR=q(el,'.gv-res'), gG=q(el,'.gv-gold'), gE=q(el,'.gv-ex'), r0=res, e0=ex, s0=sum;
      tRes.classList.add('roll');
      await tween(Math.min(900,300+r.elem*5),k=>{const e=easeOut(k), v=Math.round(r.elem*e);
        gR.textContent=v; gG.textContent=Math.round(r.gold*e); gE.textContent=(r.explore*e).toFixed(1);
        tRes.textContent=r0+v; tAdd.textContent=`+${s0+v}`; const x=e0+r.explore*e; tExBar.style.width=`${x}%`; tEx.textContent=`${Math.floor(x)}%`;});
      if(!alive())return; tRes.classList.remove('roll'); tRes.classList.remove('bump'); void tRes.offsetWidth; tRes.classList.add('bump');
      res+=r.elem; ex+=r.explore; sum+=r.elem;
      // 経験値バーが伸びる。満タンになったらレベルアップ
      const barI=q(el,'.xpbar i'), xv=q(el,'.xv'), xm=q(el,'.xm'), lvn=q(el,'.lvn');
      let lv=r.lvFrom, xp=r.expFrom, gain=r.exp;
      while(gain>0&&alive()){
        const need=lv*25, step=Math.min(gain,need-xp), from=xp;
        await tween(220+step*9,k=>{const v=from+step*easeOut(k); barI.style.width=`${v/need*100}%`; xv.textContent=Math.round(v);});
        xp+=step; gain-=step;
        if(xp>=need){
          if(!alive())return;
          lv++; xp=0; lvn.textContent=lv; el.classList.add('up'); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash');
          await wait(520); if(!alive())return;
          barI.style.transition='none'; barI.style.width='0%'; xv.textContent=0; xm.textContent=lv*25; void barI.offsetWidth; barI.style.transition='';
        }
      }
      if(!alive())return;
      // 最後は記録どおりの値にそろえる
      lvn.textContent=r.lv; xm.textContent=r.lv*25; xv.textContent=r.expNow; barI.style.width=`${r.expNow/(r.lv*25)*100}%`;
      if(r.ups.length)el.classList.add('up');

    }
    await wait(160);
  }
  if(!alive())return;
  tRes.textContent=res0+total; tAdd.textContent=`+${total}`; tExBar.style.width=`${rep.explore}%`; tEx.textContent=`${Math.floor(rep.explore)}%`;
  tAdd.classList.add('done'); if(rep.won)$('rpWon').classList.add('in');
  $('reportSheet').classList.add('goals-in');
  const say=$('rpSay'); if(say)typeInto(say,secReportLine(rep));
}
export function secReportLine(rep){
  if(rep.cleared)return `王様、${rep.cleared.name}を平定しました！ 民も大喜びです`;
  const h=rep.hl||[]; if(!h.length)return '静かな一日でした。こういう日も大切です';
  const ups=rep.advs.filter(a=>a.ups&&a.ups.length).map(a=>a.name);
  const T=h.map(x=>x.txt).join(' ');
  if(/を見つけた/.test(T))return '王様、品が見つかりました。あすは店をのぞいてみましょう';
  if(/主を討伐/.test(T))return '主を倒しました。この先へ道が開けます';
  if(/らしい/.test(T))return '魔物のことが少しわかりました。記録帳に書きとめておきます';
  if(ups.length)return `${names(ups)}が腕を上げました。あすも頼もしいですね`;
  return 'きょうの報告は以上です。あすの立て札を決めましょう';
}
export function endPlanning(){state.planning=false; document.body.classList.remove('planning'); $('planBar').hidden=true; state.sel=null; renderPanel(); setDrawer(false); openOrders();}
export function openOrders(dawn){
  if(dawn===true)state.ordersDawn=state.S.day; repTok++; $('reportModal').classList.remove('paper'); $('reportSheet').classList.remove('special','quiet'); // 報告書の演出が動いていたら止める
  const rep=state.S.lastReport;
  const hints=hintsFor(rep);
  syncBoard(state.S);
  for(const id in state.S.nom){const a=state.S.advs.find(a=>a.id===+id), v=state.S.nom[id]; if(!a||a.injured||(v.startsWith('job:')&&jobLock(state.S,a,v.slice(4))))delete state.S.nom[id];}
  state.S.goals=state.S.goals||{}; const G=goalsOf(state.S), gd=G.filter(q=>state.S.goals[q.id]).length;
  const li=q=>`<li class="${state.S.goals[q.id]?'done':''}"><span>${q.name}</span><em>+${q.reward}</em></li>`;
  const gsec=([key,lab],past)=>{const L=G.filter(q=>q.g===key), left=L.filter(q=>!state.S.goals[q.id]); if(!L.length||past&&!left.length)return ''; return `<h5 class="gch">${lab}${past?`（やり残し ${left.length}）`:`　${L.length-left.length}/${L.length}`}</h5><ul>${(past?left:L).map(li).join('')}</ul>`;};
  const gsecs=()=>[gsec(GOAL_GROUPS[0]),...AREAS.map((A,ar)=>state.S.found[ar]&&!A.stub&&!A.final&&!state.S.down[ar]?gsec(['d'+ar,A.name]):''),...GOAL_GROUPS.slice(1).map(x=>gsec(x)),...AREAS.map((A,ar)=>state.S.found[ar]&&!A.stub&&!A.final&&state.S.down[ar]?gsec(['d'+ar,A.name],true):'')].join('');
  const nomOpts=a=>`<option value="">立て札から</option><option value="rest" ${state.S.nom[a.id]==='rest'?'selected':''}>休ませる</option>${Object.keys(JOBS).map(j=>{const l=jobLock(state.S,a,j); return first(state.S,JOBS[j].school)&&a.job!==j&&(state.S.chapter||1)>=JOBS[j].rank&&JOBS[j].from.includes(a.job||null)?`<option value="job:${j}" ${state.S.nom[a.id]==='job:'+j?'selected':''} ${l?'disabled':''}>${JOBS[j].name}に転職${l?`（${l}）`:''}</option>`:'';}).join('')}`;
  $('reportSheet').innerHTML=`
    <h2>${state.S.day}日目の指示</h2>
    ${secSayHTML(hints)}
    ${boardEditHTML()}
    <div class="blk"><h4 class="sec">冒険者</h4>
    <div class="nomlist">${state.S.advs.map(a=>`<label class="nomrow"><img class="face" src="${faceURL(a)}" alt=""><span class="nn"><b>${a.name}</b><small>Lv${a.lv} · ${jobName(a)} · <span class="mt m${moodLv(a.morale)}">${tierName(a.morale)}</span></small></span>
      ${a.injured?'<span class="chip off">療養中</span>':a.joinDay>state.S.day?'<span class="chip off">あすから</span>':`<select data-nom="${a.id}" aria-label="${a.name}へのおふれ">${nomOpts(a)}</select>`}</label>`).join('')}</div></div>
    <div class="blk"><h4 class="sec">大工</h4>
      ${state.S.sites.length?state.S.sites.map(siteRow).join(''):''}
      <button class="toggle" id="planBtn">町を見て、おふれを出す</button></div>
    <details class="goals blk"><summary>小目標　${gd}/${G.length}</summary>${gsecs()}</details>
`;
  $('reportActions').innerHTML=`${rep?'<button class="toggle" id="back3">報告書を見る</button>':''}<button class="primary" id="go" ${first(state.S,'board')&&!state.S.board.length?'disabled':''}>${first(state.S,'board')&&!state.S.board.length?'依頼を貼ってください':`${state.S.day}日目をはじめる`}</button>`;
  $('reportModal').hidden=false; $('reportModal').scrollTop=0; secTypeOrders(); // いちばん上から（貼り直しなどで開き直すときは、呼んだ側が位置を戻す）
  const reopen=()=>{const y=$('reportModal').scrollTop; openOrders(); $('reportModal').scrollTop=y;};
  $('reportSheet').querySelectorAll('[data-qadd]').forEach(el=>el.addEventListener('click',()=>{const q=questsAvail(state.S).find(q=>q.id===el.dataset.qadd); if(q&&state.S.board.length<boardMax(state.S))state.S.board.push({...q}); reopen();}));
  $('reportSheet').querySelectorAll('[data-qdel]').forEach(el=>el.addEventListener('click',()=>{state.S.board=state.S.board.filter(q=>q.id!==el.dataset.qdel); reopen();}));
  $('reportSheet').querySelectorAll('[data-qup]').forEach(el=>el.addEventListener('click',()=>{const i=state.S.board.findIndex(q=>q.id===el.dataset.qup); if(i>0)[state.S.board[i-1],state.S.board[i]]=[state.S.board[i],state.S.board[i-1]]; reopen();}));
  $('reportSheet').querySelectorAll('[data-qbon]').forEach(el=>el.addEventListener('click',()=>{const q=state.S.board.find(q=>q.id===el.dataset.qbon); if(q)q.bonus=!q.bonus; reopen();}));
  $('reportSheet').querySelectorAll('select[data-nom]').forEach(el=>el.addEventListener('change',()=>{ if(el.value)state.S.nom[el.dataset.nom]=el.value; else delete state.S.nom[el.dataset.nom]; }));
  $('reportSheet').querySelectorAll('[data-cancel]').forEach(el=>el.addEventListener('click',()=>{const st=state.S.sites.find(x=>x.id===+el.dataset.cancel); if(st&&!cancelOrder(state.S,st)){state.baseDirty=true; updateHud(); const y=$('reportModal').scrollTop; openOrders(); $('reportModal').scrollTop=y;}}));
  $('planBtn').addEventListener('click',()=>{state.planning=true; $('reportModal').hidden=true; $('planBar').hidden=false; state.sel=null; renderPanel(); updateHud();});
  if(rep)$('back3').addEventListener('click',()=>{openReportOnly();});
  $('go').addEventListener('click',()=>{ if(first(state.S,'board')&&!state.S.board.length)return; transit(()=>{$('reportModal').hidden=true; startDay(state.S); secDayStart(); if(state.speed===0)setSpeed(1); renderPanel(); updateHud();}); });
}
// 立て札に貼る依頼を選ぶ（指示画面）。貼った順が立て札の上からの順
export function boardEditHTML(){
  if(!first(state.S,'board'))return '<div class="blk"><h4 class="sec">立て札に貼る依頼</h4><p class="rc-note">立て札がない。</p></div>';
  const av=questsAvail(state.S), on=state.S.board, off=av.filter(q=>!on.some(b=>b.id===q.id)), full=on.length>=boardMax(state.S);
  const line=q=>`報酬：<em>${rewardOf(q)}G</em>${q.party?'・3人で組む':q.k==='final'?'・全員で挑む':''}`;
  const qAr=q=>q.ar??(q.n?NODES[q.n].ar:null), top=Math.max(1,...state.S.advs.map(a=>a.lv));
  const risk=q=>{const ar=qAr(q); return ar==null||q.k==='field'||!state.S.found[ar]?0:dangerOf(state.S,ar);};
  const qTitle=q=>{const ar=qAr(q), d=risk(q); return QK[q.k].name(q).replace(/【(.+?)】$/,'<i class="q-ar">$1</i>')+(d?`<i class="q-warn${d>1?' hi':''}">⚠ ${d>1?'かなり危険':'ちょっと危険'}</i>`:'');};
  const row=(q,i)=>`<div class="qrow on${risk(q)?' risky':''}"><span class="qn">${i+1}</span><b>${qTitle(q)}</b><small>${line(q)}</small>
      <span class="qa">${i?`<button data-qup="${q.id}" aria-label="上へ">↑</button>`:''}<button data-qdel="${q.id}" aria-label="はがす">×</button></span></div>`;
  const cand=q=>`<div class="qrow${risk(q)?' risky':''}"><span class="qn off">＋</span><b>${qTitle(q)}</b><small>${line(q)}</small><span class="qa"><button data-qadd="${q.id}" ${full?'disabled':''}>貼る</button></span></div>`;
  return `<div class="blk"><div class="qhead"><h4 class="sec">立て札に貼る依頼 ${on.length}/${boardMax(state.S)}</h4></div>
        <div class="qboard">${on.map(row).join('')||'<p class="rc-note">まだ何も貼っていない。</p>'}</div>
    ${off.length?`<h4 class="sec" style="margin-top:12px">出せる依頼</h4><div class="qboard">${off.map(cand).join('')}</div>`:''}</div>`;
}
// エンディング：影の王を倒した日の報告書のあと。物語と、この王国の記録が流れて、タイトルへ
// 指示画面から報告書を見返す（閉じると指示に戻る）
export function openReportOnly(){openReport({instant:true,back:true});}
