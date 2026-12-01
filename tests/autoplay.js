// 自動プレイ：決まった種（seed）で、はじめから影の王を倒すまで遊ばせて、日数などを数える。
// 乱数はすべて S.rng（種つき）なので、しくみが変わらなければ毎回まったく同じ結果になる。
//
//   node tests/autoplay.js            … 10回遊ばせて、tests/baseline.json と比べる（ちがえば終了コード1）
//   node tests/autoplay.js --update   … いまの結果を tests/baseline.json に書き込む（しくみを意図して変えたときだけ）
//   node tests/autoplay.js --seeds 3  … 回数を変える（比べるのは、その回数ぶんだけ）
//
// 使う名前（ファイルを分けても、load-sim.js の G からこの名前で引けるようにすること）：
//   newState mulberry BUILD orderBuild hireLock hireCarp hireCost autoInvest orderClear autoBoard jobLock jobName startDay tick
const path=require('path'), fs=require('fs');
const G=require('./load-sim.js')(process.env.TCT_FILE);
const args=process.argv.slice(2), N=+(args[args.indexOf('--seeds')+1]||0)||10, UPDATE=args.includes('--update');
const BUILD=G('BUILD');
// 建てる順番（いつも同じ）
const plan=()=>[['weapon',13,9],['armor',15,9],['house',11,9],['clinic',13,11],['park',10,7],['house',15,11],['academy',10,9],['tavern',13,13],['dojo',9,11],['house',9,9],['house',16,13],['house',17,9]];
const runs=[];
for(let seed=1;seed<=N;seed++){
  const S=G('newState')(G('mulberry')(seed)), P=plan(), stones=[]; let tries=0, ko=0, out=0;
  for(let d=0;d<200&&!S.ending;d++){
    for(const q of P)if(!q.d&&S.elem>=BUILD[q[0]].cost){const e=G('orderBuild')(S,q[0],q[1],q[2]); if(!e)q.d=1;}
    if(!G('hireLock')(S)&&S.carps.length<2&&S.elem>=G('hireCost')(S)+150)G('hireCarp')(S);
    G('autoInvest')(S,P.some(q=>!q.d&&(BUILD[q[0]].ch||1)<=S.chapter)?160:0);
    const free=()=>S.sites.reduce((t,s)=>t+(s.need-s.done),0)<660*S.carps.length; let g=0;
    while(free()&&g++<6){const L=Object.keys(S.waste).map(k=>k.split(',').map(Number)).filter(([x,y])=>!S.sites.some(s=>s.x===x&&s.y===y)&&!P.some(q=>q[1]===x&&q[2]===y)).sort((a,b)=>Math.abs(a[0]-12)+Math.abs(a[1]-8)-Math.abs(b[0]-12)-Math.abs(b[1]-8)); if(!L.length)break; G('orderClear')(S,L[0][0],L[0][1]);}
    G('autoBoard')(S);
    // 職業：白1・黒1、あとは戦士。位3で戦士→上級戦士、黒→大魔導士、ひとりを盗賊
    const has=j=>S.advs.some(a=>a.job===j), nom=(a,j)=>{if(!G('jobLock')(S,a,j)&&!a.injured)S.nom[a.id]='job:'+j;};
    const ap=S.advs.filter(a=>!a.job).sort((x,y)=>x.atk-y.atk);
    if(!has('white')&&ap[0])nom(ap[0],'white'); else if(!has('black')&&ap[0])nom(ap[0],'black'); else if(!has('thief')&&ap[0]&&S.chapter>=3)nom(ap[0],'thief'); else for(const a of ap)nom(a,'warrior');
    for(const a of S.advs){if(a.job==='warrior'&&!S.nom[a.id])nom(a,'knight'); if(a.job==='black'&&!S.nom[a.id])nom(a,'sage');}
    const st0=S.stones, fin=S.board.some(q=>q.k==='final'); if(fin)tries++;
    G('startDay')(S); G('tick')(S,2000); const r=S.lastReport;
    for(const a of r.advs){ if(a.dep!=null){out++; if(a.ko)ko++;}
      for(const k of ['hp','held','morale','lv','exp','atk','def','hpMax'])if(!Number.isFinite(a[k]))throw new Error(`seed${seed} ${r.day}日目 ${a.name}の${k}がおかしい：${a[k]}`);
      if(a.held<0)throw new Error(`seed${seed} ${r.day}日目 ${a.name}の所持金がマイナス`); }
    if(!Number.isFinite(S.elem)||S.elem<0)throw new Error(`seed${seed} ${r.day}日目 時のかけらがおかしい：${S.elem}`);
    if(S.stones>st0)stones.push(r.day);
  }
  runs.push({seed,stones,clear:S.ending?S.ending.day:null,tries,ko,out,lv:S.advs.map(a=>a.lv).join('/'),jobs:S.advs.map(a=>G('jobName')(a)).join('/'),elem:S.elem,advs:S.advs.length});
  console.log(`seed ${seed}: 精霊石 ${stones.join(',')}日目 / クリア ${S.ending?S.ending.day+'日目':'なし'}（総力戦${tries}回） / Lv ${runs.at(-1).lv}`);
}
const avg=a=>a.length?+(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1):null;
const sum={seeds:N,stone:[0,1,2,3].map(i=>avg(runs.filter(r=>r.stones[i]).map(r=>r.stones[i]))),clear:avg(runs.filter(r=>r.clear).map(r=>r.clear)),noClear:runs.filter(r=>!r.clear).length,tries:avg(runs.map(r=>r.tries)),koRate:+(runs.reduce((t,r)=>t+r.ko,0)/runs.reduce((t,r)=>t+r.out,0)*100).toFixed(2)};
console.log(`\n平均：精霊石 ${sum.stone.join(' / ')}日目　クリア ${sum.clear}日目（未クリア${sum.noClear}）　総力戦 ${sum.tries}回　やられ率 ${sum.koRate}%`);
const file=path.join(__dirname,'baseline.json');
if(UPDATE){fs.writeFileSync(file,JSON.stringify({note:'node tests/autoplay.js の結果。しくみを変えていなければ、1回ごとに完全に一致する',runs,sum},null,1)); console.log('baseline.json を更新しました'); process.exit(0);}
if(!fs.existsSync(file)){console.log('baseline.json がありません（--update で作れます）'); process.exit(0);}
const base=JSON.parse(fs.readFileSync(file,'utf8')), diffs=[];
for(const r of runs){const b=base.runs.find(x=>x.seed===r.seed); if(!b){diffs.push(`seed ${r.seed}: 基準値なし`); continue;} for(const k of Object.keys(b))if(JSON.stringify(b[k])!==JSON.stringify(r[k]))diffs.push(`seed ${r.seed} の ${k}：基準 ${JSON.stringify(b[k])} → いま ${JSON.stringify(r[k])}`);}
if(diffs.length){console.log('\n✗ 基準値とちがいます：\n'+diffs.join('\n')); process.exit(1);}
console.log('\n✓ 基準値と完全に一致しました');
