export const W=24,H=15;
export const DAY_START=360, LEAVE=420, RETURN_TIME=1020, DAY_END=1200;
export const WALK=9, SLOW=18, PARK_CAP=4;
export const GATE={x:12,y:14}, CASTLE_DOOR={x:12,y:3}, PLAZA={x:12,y:7};
export const BUILD={
  house:{name:'民家',cost:150,max:12,desc:'家族が住む。若者がひとり冒険者になる。建てられる数は王様の位で決まる'},
  board:{name:'立て札',cost:50,max:1,desc:'おふれを貼る。冒険者は毎朝ここに寄る'},
  park:{name:'噴水の公園',cost:150,max:3,desc:'朝に寄るとやる気が回復。1か所に1日4人まで。3か所まで建てられる'},
  weapon:{name:'武器屋',cost:220,max:1,desc:'お金があれば武器を買う。攻撃+2'},
  armor:{name:'防具屋',cost:220,max:1,desc:'お金があれば防具を買う。守り+1・体力+6'},
  academy:{name:'魔法の学院',cost:260,max:1,ch:2,desc:'白魔道士（回復の魔法）・黒魔道士（攻撃の魔法）に転職できる。王様の位3からは大魔導士にも'},
  dojo:{name:'訓練場',cost:240,max:1,ch:2,desc:'外に出ずに、けがの心配なく経験値を稼げる（依頼「訓練場で鍛えよ」）。戦士への転職もここで。王様の位3からは盗賊・上級戦士にも'},
  tavern:{name:'酒場',cost:240,max:1,ch:2,desc:'主や親玉の討伐を「3人で組んで」出せるようになる。同じ依頼を受けた子が、朝ここで待ち合わせてから出かける'},
  clinic:{name:'診療所',cost:200,max:1,desc:'医者が1人住む。傷ついた冒険者が帰りに寄ると、翌朝の寝坊が半分になる。休んでいる子の家へ往診もする'},
};
export const NAMES=['アルト','ベル','コナ','ダイ','エマ','フウ','ギン','ハル','イオ','ジノ','ケイ','ルカ'];
export const LOOKS=[['#3b2a1e','#c0503a'],['#e0c060','#3f78b8'],['#5a3a7a','#d08a3a'],['#1e1e22','#4c9a5a'],['#b8582e','#8a4fa0'],['#e6e2d6','#2f8f8f'],['#6b4a2a','#d0607a'],['#1d3b6b','#b0a040'],['#a03030','#6a8ad0'],['#e8e0d0','#5a5aa8'],['#40302a','#c07a40'],['#c07020','#307070']];
export const DIRS=[[0,1],[0,-1],[-1,0],[1,0]];
// 資源の名前（仮）。表示はすべてここから読む
export const RES='時のかけら';
// 装備の名前（段階ごと）
export const WEAPONS=['素手','木の剣','銅の剣','鉄の剣','鋼の剣','白銀の剣','金の剣'];
export const ARMORS=['旅の服','革のよろい','鎖のよろい','鉄のよろい','鋼のよろい','白銀のよろい','金のよろい'];
// 装備の系統。店ごとに系統が並び、それぞれ段階が上がる。どれが上ということはなく、相手によって強さが入れ替わる
export const LINES={
  sword:{shop:'weapon',n:'剣',items:WEAPONS,desc:'どんな相手にも平均的に戦える'},
  axe:{shop:'weapon',n:'斧',items:['素手','手斧','銅の斧','鉄の斧','鋼の大斧','白銀の大斧','金の大斧'],desc:'硬い相手の守りを割る。すばやい相手には空振りしやすい'},
  dagger:{shop:'weapon',n:'短剣',items:['素手','石のナイフ','銅の短剣','鉄の短剣','鋼の短剣','白銀の短剣','金の短剣'],desc:'すばやい相手より先に斬りこめて、逃げ足も速い。硬い相手は苦手'},
  staff:{shop:'weapon',n:'杖',items:['素手','木の杖','樫の杖','銀の杖','魔石の杖','星の杖','精霊の杖'],desc:'魔法を使う職業のための武器。魔力が上がって魔法が強くなり、3段階と5段階で魔法の回数が1回ずつ増える。殴る力は弱い'},
  mail:{shop:'armor',n:'よろい',items:ARMORS,desc:'守りと体力が高い。ぬかるみでは足が重い'},
  cloth:{shop:'armor',n:'旅装束',items:['旅の服','麻の旅装束','革の旅装束','獣皮の旅装束','風切りの旅装束','白銀の旅装束','金の旅装束'],desc:'守りは低めだが、ぬかるみでも足が軽く、すばやい相手からも逃げやすい'},
};
export const SHOP_LINES={weapon:['sword','axe','dagger','staff'],armor:['mail','cloth']};
export const LINE_IDS=Object.keys(LINES);
// 系統と段階ごとの数字
export function gearStat(l,t){
  if(!t)return {atk:0,def:0,hp:0};
  if(l==='sword')return {atk:2*t,def:0,hp:0};
  if(l==='axe')return {atk:2*t-1,def:0,hp:0};
  if(l==='dagger')return {atk:2*t-1,def:0,hp:0};
  if(l==='staff')return {atk:Math.floor(t/2),def:0,hp:0,mag:t};
  if(l==='mail')return {atk:0,def:t,hp:6*t};
  return {atk:0,def:Math.max(0,t-1),hp:5*t};
}
export const itemName=(l,t)=>LINES[l].items[t||0];
// 性格ごとの好み（買うとき・選ぶときに少し効く）
export const LIKE={makezu:{axe:1.3},sekkachi:{dagger:1.3,cloth:1.25},okubyo:{mail:1.3},yumemi:{cloth:1.15,dagger:1.1},ippiki:{axe:1.15},nonbiri:{sword:1.1}};
// 性格：朝の動き・冒険中の振る舞い・口ぐせ
// leave:家を出る時刻のずれ(分) park:公園の長さ skipPark:公園に寄らない lovePark:元気でも公園に寄る maxShops:寄る店の数
// style:攻略の合間に自分からやること（mine=時のかけらを掘る treasure=宝を探す train=魔物の多い道で腕をみがく）
// armorFirst:防具を先に買う walk:1マスにかかる分 retreat:引き返す体力の割合 dmg:受けるダメージ倍率 atk:攻撃の上乗せ roll:会心が出やすく未踏の道を好む
// rest:休憩を始める体力の割合(0は休まない) detour:寄り道のしやすさ margin:帰りに見る余裕(ターン。負なら門限に遅れがち) safe:安全な道を選び主に慎重 brave:勝ち目がなくても挑む solo:共闘しない
export const PERSONAS={
  nonbiri:{style:'mine',name:'のんびり屋',leave:20,park:35,walk:10,retreat:.3,dmg:.85,rest:.65,detour:.2,margin:3,k:['まあ、なんとかなるって','ふぁ……いい天気','急がなくても逃げないよ']},
  sekkachi:{style:'train',name:'せっかち',leave:-10,skipPark:true,maxShops:1,walk:7,retreat:.25,rest:0,detour:0,margin:-3,k:['よし、行こう今すぐ！','待ってられない！','ほら早く早く！']},
  okubyo:{style:'mine',name:'臆病',armorFirst:true,retreat:.5,rest:.7,margin:5,safe:true,k:['ぼ、ぼくでいいのかな……','こ、こわくないし……','だ、大丈夫かな……']},
  makezu:{style:'train',name:'負けず嫌い',retreat:.15,rest:.35,brave:true,k:['次は勝つ','負けたままじゃ終われない','見てろよ']},
  kuishinbo:{style:'treasure',name:'食いしん坊',lovePark:true,park:30,detour:.3,k:['おなかすいた……','帰ったらなに食べよう','腹が減っては戦えない！']},
  yumemi:{style:'treasure',name:'夢見がち',roll:5,detour:.35,k:['いつかきっと','夢で見たんだ','物語の続きみたい']},
  sewazuki:{style:'mine',name:'世話好き',leave:-15,k:['みんな無事でよかった','無理しちゃだめだよ','わたしに任せて']},
  ippiki:{style:'train',name:'一匹狼',skipPark:true,atk:1,solo:true,k:['……ひとりで行く','群れるのは苦手だ','……別に']},
};
// はじめて町に来たときの紹介（ひとことの説明と、王様へのあいさつ）
export const INTRO={
  nonbiri:['マイペース。公園でゆっくりしてから出かけ、帰り道の寄り道も大好き。','あ、王様。のんびりやらせてもらいますね。……ふぁ'],
  sekkachi:['何でも急ぐ。公園には寄らず、店も一軒だけ。いつも真っ先に門を出る。','王様、さっそく行っていいですか！ 早く冒険に出たいんです！'],
  okubyo:['こわがり。防具を先に買い、危なくなると早めに引き返す。','ぼ、ぼくでいいのかな……。で、でも、がんばります'],
  makezu:['勝ち気。強い相手にもひるまず、負けた次の日はかえって燃える。','王様、見ててください。だれよりも強くなってみせます'],
  kuishinbo:['公園とごはんが大好き。宝探しが得意で、ゴールドに目がない。','王様、この町のごはんはおいしいですか？ ……あ、冒険もがんばります！'],
  yumemi:['物語にあこがれる冒険好き。まだだれも行っていない道や部屋に目がない。','ずっと夢見てたんです。王様の物語の、冒険者になるのを'],
  sewazuki:['面倒見がよく早起き。仲間と組むのが得意で、町の手伝いも好き。','みんなの面倒は、わたしに任せて。王様も無理しないでくださいね'],
  ippiki:['ひとりが好き。人とは組まないが、腕は確か。主の討伐を好む。','……ひとりで行く。それでいいなら、手を貸す'],
};
export const PIDS=Object.keys(PERSONAS);
export const PP=a=>PERSONAS[a.pid];
export const stepTicks=a=>a.carp||a.doc?WALK:a.slow?SLOW:(PP(a).walk||WALK);
export function react(a,k){a.react={k,n:(a.react?a.react.n:0)+1};}

// 城下町の地図。W:城壁 C:城 R:道 D:城門 .:草地（道に面した草地が空き地）。
// 城から広場へ大通りが下り、広場のまん中に立て札。そこから門へは東へ一度折れる。西は回り道、東は裏通りと小さな輪
export const TOWN=[
  "WWWWWWWWWWWWWWWWWWWWWWWW",
  "W.........CCCC.........W",
  "W.........CCCC.........W",
  "W..RRRRRRRRRRRRRRRRR...W",
  "W..R........R......R...W",
  "W..R........R......RRR.W",
  "W.RR.......RRR.......R.W",
  "W.R........R.R.......R.W",
  "W.RRRRRRRRRRRRRRRRR.RR.W",
  "W....R........R..R..R..W",
  "W....R........R..RRRR..W",
  "W..RRRRRR.....R....R...W",
  "W..R....RRRRRRRRRRRR...W",
  "W...........R..........W",
  "WWWWWWWWWWWWDWWWWWWWWWWW",
];
// ================= 町の外：すべてターン（5分）で進む =================
// 地点と道。len:通るのに必要なターン risk:1ターンごとに魔物と出くわす確率 zone:出る魔物の顔ぶれ
export const TURN=5, GATE_BY=1060;
export const NODES={
  gate:{n:'城門'}, fork:{n:'森の分かれ道'}, spring:{n:'森の泉',rest:true}, mouth:{n:'洞窟の入口'},
  r1:{n:'第一の部屋',room:true,rich:.6,master:'bigrat',chest:30}, r2:{n:'第二の部屋',room:true,rich:1,chest:40,clue:true},
  hall:{n:'奥の広間',room:true,rich:1.8,master:'king',chest:60}, boss:{n:'親玉の間',boss:true,mon:'boss'},
  // エリア2：東の湿地（ar:1）。ぬかるみ(mud)の道は、誰かが歩くまで1.3倍かかる
  sfork:{ar:1,n:'湿地の入口',app:true}, k0:{ar:2,n:'街道の入口',app:true},
  // エリア3：西の古い街道（ar:2）。追いはぎ・野犬・石像の出る、崩れかけた昔の街道
  kinn:{ar:2,n:'宿場の跡',rest:true}, k1:{ar:2,n:'見張り台',room:true,rich:.8,master:'wstatue',chest:160}, k2:{ar:2,n:'石の橋',room:true,rich:1,chest:120},
  k3:{ar:2,n:'野営地',room:true,rich:1.4,master:'dogking',chest:180}, k4:{ar:2,n:'関所の跡',room:true,rich:1.8,chest:200}, kboss:{ar:2,n:'盗賊のねぐら',boss:true,mon:'bandk'},
  // エリア4：北の雪の山（ar:3）。精霊石が3つそろうと、北の山道の岩が崩れて行けるようになる
  y0:{ar:3,n:'登山口',app:true}, yhut:{ar:3,n:'山小屋',rest:true}, y1:{ar:3,n:'氷の洞',room:true,rich:1,master:'yetik',chest:220}, y2:{ar:3,n:'凍った滝',room:true,rich:1.2,chest:200},
  y3:{ar:3,n:'見晴らしの尾根',room:true,rich:1.8,master:'iceq',chest:260}, yboss:{ar:3,n:'山頂',boss:true,mon:'snowlord'},
  // 城の地下（ar:4）。4つの精霊石がそろうと、城の床下に眠っていた扉が開く。いちばん奥に影の王
  z0:{ar:4,n:'地下への階段'}, z1:{ar:4,n:'忘れられた回廊',rest:true}, zboss:{ar:4,n:'約束の間',boss:true,mon:'shadowk'},
  ycave:{ar:3,side:true,n:'雪洞',room:true,rich:1.3,chest:210,info:[['snowlord','cold']]}, yshrine:{ar:3,side:true,n:'山の祠',room:true,rich:1.7,chest:240},
  kruin:{ar:2,side:true,n:'崩れた宿',room:true,rich:1.2,chest:150,keys:[['staff','宿場の銀の燭台']],info:[['bandk','hits']]}, kshrine:{ar:2,side:true,n:'道祖神の祠',room:true,rich:1.6,chest:190,keys:[['staff','祠の水晶']],info:[['bandk','steal']]}, hut:{ar:1,n:'渡し守の小屋',rest:true},
  s1:{ar:1,n:'葦の原',room:true,rich:.7,master:'bigfrog',chest:80}, s2:{ar:1,n:'沈んだ祠',room:true,rich:1,chest:100},
  s3:{ar:1,n:'ヒルの巣',room:true,rich:1.7,master:'leechq',chest:140}, sboss:{ar:1,n:'沼の主の間',boss:true,mon:'catfish'},
  // 脇道の部屋（side）。探索の割合には数えない。keys：詳しく調べると見つかる鍵の品（系統と名前） info：わかる魔物の特徴
  lodge:{ar:0,side:true,n:'きこりの小屋跡',room:true,rich:.5,chest:20,keys:[['axe','古い斧の刃'],['cloth','丈夫な麻布']],info:[['golem','hard']]},
  drip:{ar:0,side:true,n:'水の滴る横穴',room:true,rich:.8,chest:25,keys:[['dagger','鋭いコウモリの牙'],['staff','古い魔導書の切れ端']],info:[['bat','swift']]},
  forge:{ar:0,side:true,n:'崩れた鍛冶場',room:true,rich:1,chest:40,keys:[['sword','古い金床'],['mail','鉄の鋲']],info:[['boss','hard']]},
  nest:{ar:0,side:true,n:'岩トカゲの巣',room:true,rich:1.4,chest:50,keys:[['mail','岩トカゲの硬い鱗'],['axe','黒の鉄鉱石']],info:[['king','hard']]},
  reed:{ar:1,side:true,n:'葦刈りの小屋',room:true,rich:.6,chest:60,keys:[['cloth','葦の編み布'],['cloth','水をはじく油'],['staff','沼光りの苔']],info:[['snake','swift']]},
  kura:{ar:1,side:true,n:'渡し守の倉',room:true,rich:.8,chest:80,keys:[['dagger','渡し守の小刀'],['sword','古い砥石'],['cloth','カワウソの毛皮']],info:[['leechq','leech']]},
  smithy:{ar:1,side:true,n:'沈んだ鍛冶小屋',room:true,rich:1,chest:90,keys:[['sword','錆びない鋼'],['axe','沼鉄の塊']],info:[['mudhand','hard']]},
  inner:{ar:1,side:true,n:'祠の奥の間',room:true,rich:1.2,chest:110,keys:[['mail','祠の鎖'],['mail','銀の留め金']],info:[['catfish','aura']]},
  deepnest:{ar:1,side:true,n:'ヒルの巣の奥',room:true,rich:1.6,chest:130,keys:[['dagger','女王の針'],['axe','大ヒルの顎'],['dagger','ヘビの毒牙']],info:[['catfish','?']]},
};
NODES.hall.keys=[['sword','古い剣の柄']]; // 本道の部屋にも、主を倒したあと調べると見つかる品
export const STUDY_NEED=12; // 鍵の品ひとつを見つけるのにかかる手間（人数×ターン）
for(const id of ['fork','spring','mouth','r1','r2','hall','boss'])NODES[id].ar=0; NODES.fork.app=NODES.mouth.app=true; // app：入口までの野道（見つける前から歩ける）
// エリア（方角ごとのダンジョン。攻略の順番は自由）。画面で見ているのは S.area
export const AREAS=[{name:'南の洞窟',bossNode:'boss',short:'洞窟',min:1,dir:'南',door:'mouth',stone:'赤の精霊石'},{name:'東の湿地',bossNode:'sboss',short:'湿地',min:5,dir:'東',door:'sfork',stone:'青の精霊石'},{name:'西の古い街道',bossNode:'kboss',short:'街道',min:10,dir:'西',door:'k0',stone:'緑の精霊石'},{name:'北の雪の山',bossNode:'yboss',short:'雪山',min:15,dir:'北',door:'y0',stone:'白の精霊石',lock:S=>(S.stones||0)>=3},{name:'城の地下',bossNode:'zboss',short:'地下',min:18,dir:'城の下',door:'z0',stone:null,final:true,lock:S=>(S.stones||0)>=4}]; // final：4つの精霊石で開く、最後の戦いの場所 // min：ここで戦える目安のレベル door：入口 stub：まだ中を作っていない
// いま考えているエリア：外で動いている冒険者の向かったエリア（S._ar）、ふだんは画面で見ているエリア（S.area）
export const CA=S=>S._ar??S.area;
// 探索の割合・親玉を倒したか・親玉に挑むかは、エリアごと。S.explore などは「いま考えているエリア」のぶんを指す
export function areaAcc(S){for(const [k,arr] of [['explore','ex'],['bossDown','down'],['bossGo','go']])Object.defineProperty(S,k,{configurable:true,enumerable:false,get(){return S[arr][CA(S)];},set(v){S[arr][CA(S)]=v;}}); return S;}
export const openAreas=S=>AREAS.map((A,i)=>i).filter(i=>S.found[i]&&!AREAS[i].stub);
export const areaOpen=(S,ar)=>!AREAS[ar].lock||AREAS[ar].lock(S); // 北の道は、精霊石が3つそろうまで岩でふさがっている
export const firstUnfound=S=>{const i=S.found.findIndex((f,ar)=>!f&&areaOpen(S,ar)); return i<0?null:i;};
// 画面で見るエリア：見つけてあって、まだ親玉が残っているうちでいちばんやさしいところ
export const focusArea=S=>{const O=openAreas(S), L=O.filter(i=>!S.down[i]); if(L.length)return L.sort((x,y)=>AREAS[x].min-AREAS[y].min)[0]; return O.length?O[O.length-1]:0;};
// 危なさの目安（冒険者のいちばん高いレベルとくらべる）
export const dangerOf=(S,ar)=>{const top=Math.max(1,...S.advs.map(a=>a.lv)), d=AREAS[ar].min-top; return d<=0?0:d<5?1:2;};
// 冒険者が外で動いているあいだは、その子が向かったエリア（S._ar）で考える。ふだんは、いま挑んでいるエリア
export const inArea=(S,x)=>x.ar===undefined||x.ar===CA(S)&&(S.found[x.ar]||!!x.app); // 見つける前のエリアは、入口までの野道だけ
// 腕前に合った行き先：いま挑んでいるエリアまでのうち、目安のレベルに届いているいちばん奥
export const fitArea=(S,a)=>{const L=openAreas(S); if(!L.length)return null; let b=null; for(const i of L)if(!AREAS[i].final&&a.lv>=AREAS[i].min&&(b===null||AREAS[i].min>AREAS[b].min))b=i; return b??L.filter(i=>!AREAS[i].final).sort((x,y)=>AREAS[x].min-AREAS[y].min)[0]??null;}; // 城の地下は、総力戦の日だけ
export const bossMon=S=>MON[NODES[AREAS[CA(S)].bossNode].mon];
export const EDGES=[
  {id:'e1',a:'gate',b:'fork',len:12,risk:.16,zone:'forest',n:'森の道',app:true},
  {id:'e2',a:'fork',b:'spring',len:3,risk:.12,zone:'forest',n:'泉への小道'},
  {id:'e3',a:'fork',b:'mouth',len:8,risk:.16,zone:'forest',n:'洞窟への道',app:true,find:30},
  {id:'e4',a:'mouth',b:'r1',len:3,risk:.27,zone:'cave',n:'洞窟の通路'},
  {id:'e5',a:'r1',b:'r2',len:6,risk:.27,zone:'cave',n:'曲がりくねった通路'},
  {id:'e6',a:'r2',b:'hall',len:6,risk:.3,zone:'deep',n:'深い通路'},
  {id:'e7',a:'hall',b:'boss',len:3,risk:0,zone:'deep',n:'親玉の間への道',bossWay:true},
  {id:'cut',a:'spring',b:'r2',len:2,risk:.2,zone:'cave',n:'泉の裏の近道',cut:true},
  {id:'m1',ar:1,a:'gate',b:'sfork',len:12,risk:.16,zone:'forest',n:'湿地への道',app:true,find:150},
  {id:'w1',ar:2,a:'gate',b:'k0',len:10,risk:.14,zone:'forest',n:'西の野道',app:true,find:220},
  {id:'w2',ar:2,a:'k0',b:'kinn',len:4,risk:.12,zone:'road',n:'宿場への脇道'},
  {id:'w3',ar:2,a:'k0',b:'k1',len:6,risk:.24,zone:'road',n:'石畳の街道'},
  {id:'w4',ar:2,a:'k1',b:'k2',len:7,risk:.26,zone:'road',n:'ひび割れた街道'},
  {id:'w5',ar:2,a:'kinn',b:'k2',len:7,risk:.2,zone:'road',n:'宿場の裏道'},
  {id:'w6',ar:2,a:'k2',b:'k3',len:6,risk:.28,zone:'ruins',n:'草に埋もれた道'},
  {id:'w7',ar:2,a:'k3',b:'k4',len:6,risk:.3,zone:'ruins',n:'崩れた石垣の道'},
  {id:'w8',ar:2,a:'k4',b:'kboss',len:4,risk:0,zone:'ruins',n:'ねぐらへの坂',bossWay:true},
  {id:'n1',ar:3,a:'gate',b:'y0',len:10,risk:.14,zone:'forest',n:'北の山道',app:true,find:160},
  {id:'n2',ar:3,a:'y0',b:'yhut',len:4,risk:.14,zone:'snow',n:'山小屋への雪道'},
  {id:'n3',ar:3,a:'y0',b:'y1',len:6,risk:.24,zone:'snow',n:'雪の斜面'},
  {id:'n4',ar:3,a:'y1',b:'y2',len:7,risk:.26,zone:'snow',n:'吹きだまりの道'},
  {id:'n5',ar:3,a:'yhut',b:'y2',len:8,risk:.22,zone:'snow',n:'山小屋の裏道'},
  {id:'n6',ar:3,a:'y2',b:'y3',len:6,risk:.3,zone:'ice',n:'凍った尾根道'},
  {id:'n7',ar:3,a:'y3',b:'yboss',len:4,risk:0,zone:'ice',n:'山頂への道',bossWay:true},
  {id:'v1',ar:3,a:'y1',b:'ycave',len:5,risk:.26,zone:'snow',n:'雪洞への穴',side:true},
  {id:'f1',ar:4,a:'gate',b:'z0',len:3,risk:0,zone:'under',n:'城の床下の階段'},
  {id:'f2',ar:4,a:'z0',b:'z1',len:5,risk:.3,zone:'under',n:'影のただよう通路'},
  {id:'f3',ar:4,a:'z1',b:'zboss',len:3,risk:0,zone:'under',n:'約束の間への道',bossWay:true},
  {id:'v2',ar:3,a:'y3',b:'yshrine',len:4,risk:.3,zone:'ice',n:'祠への氷の階段',side:true},
  {id:'z1',ar:2,a:'k1',b:'kruin',len:5,risk:.26,zone:'road',n:'宿への小道',side:true},
  {id:'z2',ar:2,a:'k4',b:'kshrine',len:4,risk:.3,zone:'ruins',n:'祠への石段',side:true}, // find：はじめて入口を見つけるまでの手間（人×ターン、何日かに分けてもよい）
  {id:'m2',ar:1,a:'sfork',b:'hut',len:4,risk:.12,zone:'marsh',n:'小屋への木道'},
  {id:'m3',ar:1,a:'sfork',b:'s1',len:6,risk:.22,zone:'marsh',mud:true,n:'葦のあいだの道'},
  {id:'m4',ar:1,a:'s1',b:'s2',len:6,risk:.27,zone:'bog',mud:true,n:'沈みかけた石畳'},
  {id:'m5',ar:1,a:'hut',b:'s2',len:9,risk:.2,zone:'marsh',mud:true,n:'渡し守の裏道'},
  {id:'m6',ar:1,a:'s2',b:'s3',len:6,risk:.3,zone:'bog',mud:true,n:'ぬかるむ獣道'},
  {id:'m7',ar:1,a:'s3',b:'sboss',len:4,risk:0,zone:'bog',n:'沼の主の間への道',bossWay:true},
  // 脇道
  {id:'x1',ar:0,a:'fork',b:'lodge',len:5,risk:.14,zone:'forest',n:'きこりの踏みあと',side:true},
  {id:'x2',ar:0,a:'r1',b:'drip',len:4,risk:.3,zone:'cave',n:'狭い横穴',side:true},
  {id:'x3',ar:0,a:'r2',b:'forge',len:5,risk:.28,zone:'cave',n:'崩れかけた坑道',side:true},
  {id:'x4',ar:0,a:'hall',b:'nest',len:4,risk:.3,zone:'deep',n:'岩の割れ目',side:true},
  {id:'y1',ar:1,a:'sfork',b:'reed',len:5,risk:.2,zone:'marsh',mud:true,n:'葦刈りの道',side:true},
  {id:'y2',ar:1,a:'hut',b:'kura',len:4,risk:.16,zone:'marsh',n:'倉への桟橋',side:true},
  {id:'y3',ar:1,a:'s1',b:'smithy',len:5,risk:.26,zone:'bog',mud:true,n:'沈んだ小道',side:true},
  {id:'y4',ar:1,a:'s2',b:'inner',len:4,risk:.3,zone:'bog',n:'祠の裏の階段',side:true},
  {id:'y5',ar:1,a:'s3',b:'deepnest',len:5,risk:.3,zone:'bog',mud:true,n:'巣の奥へのぬかるみ',side:true},
];
for(const e of EDGES)if(e.ar===undefined)e.ar=0;
// 魔物。swift:先に動く・逃げにくい poison:毒 （硬さは守りの高さで表す）
export const MON={
  rat:{n:'森ネズミ',hp:6,atk:3,def:0,xp:5,elem:[4,7],gold:5},
  bat:{n:'洞窟コウモリ',hp:8,atk:5,def:0,swift:true,xp:6,elem:[5,8],gold:6},
  shroom:{n:'毒キノコ',hp:12,atk:3,def:0,poison:true,xp:7,elem:[6,9],gold:7},
  lizard:{n:'岩トカゲ',hp:22,atk:7,def:3,hard:true,xp:10,elem:[9,13],gold:9},
  golem:{n:'石の番人',hp:36,atk:9,def:5,hard:true,xp:13,elem:[12,16],gold:11},
  bigrat:{n:'大ネズミ',hp:20,atk:5,def:1,swift:true,master:true,xp:20,elem:[22,28],gold:25},
  king:{n:'岩トカゲの長',hp:34,atk:7,def:3,hard:true,master:true,xp:30,elem:[30,40],gold:40},
  boss:{n:'洞窟の親玉',hp:84,atk:10,def:4,hard:true,poison:true,boss:true,xp:40,elem:[120,120],gold:0},
  // 湿地。leech:吸いつく（与えたダメージの半分だけ回復） aura:戦っている全員が毎ラウンド受ける毒のダメージ
  frog:{n:'沼ガエル',hp:30,atk:10,def:3,xp:16,elem:[6,10],gold:8},
  leech:{n:'大ヒル',hp:26,atk:9,def:2,leech:true,xp:16,elem:[6,10],gold:8},
  snake:{n:'毒ヘビ',hp:22,atk:12,def:2,swift:true,poison:true,xp:18,elem:[7,11],gold:9},
  mudhand:{n:'泥の手',hp:44,atk:11,def:5,hard:true,xp:24,elem:[10,14],gold:12},
  bigfrog:{n:'沼の大ガエル',hp:100,atk:13,def:4,hard:true,master:true,xp:60,elem:[30,36],gold:40},
  leechq:{n:'ヒルの女王',hp:95,atk:14,def:3,leech:true,poison:true,master:true,xp:70,elem:[34,40],gold:50},
  // 西の古い街道。hits：1ラウンドに何回かみつくか steal：かみついたときにゴールドを盗む（盗賊は盗まれない）
  wdog:{n:'野犬',hp:32,atk:14,def:2,swift:true,hits:2,xp:18,elem:[8,12],gold:10},
  bandit:{n:'追いはぎ',hp:54,atk:18,def:5,steal:true,xp:20,elem:[9,13],gold:16},
  crow:{n:'大ガラス',hp:38,atk:18,def:3,swift:true,steal:true,xp:20,elem:[8,12],gold:12},
  statue:{n:'石像',hp:64,atk:17,def:11,hard:true,xp:22,elem:[10,14],gold:12},
  wstatue:{n:'見張りの石像',hp:270,atk:25,def:12,hard:true,master:true,xp:100,elem:[40,50],gold:60},
  dogking:{n:'野犬の頭',hp:190,atk:20,def:4,swift:true,hits:2,master:true,xp:90,elem:[40,50],gold:60},
  bandk:{n:'盗賊の頭',hp:470,atk:27,def:7,hits:2,steal:true,boss:true,xp:200,elem:[260,260],gold:0},
  // 北の雪の山。cold：戦っている全員が毎ラウンド冷える（よろいで減る） ghost：剣や斧が効きにくい（魔法はよく効く） regen：毎ラウンド傷がふさがる
  wolf:{n:'雪オオカミ',hp:52,atk:22,def:4,swift:true,hits:2,xp:24,elem:[10,14],gold:14},
  wisp:{n:'氷の精',hp:66,atk:21,def:3,ghost:true,cold:3,xp:26,elem:[11,15],gold:14},
  yeti:{n:'雪男',hp:120,atk:25,def:7,xp:26,elem:[12,16],gold:18},
  turtle:{n:'氷ガメ',hp:95,atk:20,def:18,hard:true,cold:3,xp:28,elem:[12,16],gold:16},
  yetik:{n:'雪男の長',hp:460,atk:33,def:9,regen:14,master:true,xp:130,elem:[50,60],gold:80},
  iceq:{n:'氷の女王の影',hp:360,atk:31,def:7,ghost:true,cold:5,master:true,xp:140,elem:[50,60],gold:80},
  snowlord:{n:'雪山の主',hp:880,atk:35,def:10,hits:2,cold:5,regen:12,boss:true,xp:280,elem:[320,320],gold:0},
  // 城の地下。影の王は、仲間が多くても全員に届く闇をまき（白魔道士Lv8〜で防げる）、傷もふさがる
  shade:{n:'影の兵',hp:150,atk:30,def:10,xp:30,elem:[12,16],gold:0},
  shadeb:{n:'影のけもの',hp:110,atk:28,def:6,swift:true,hits:2,xp:30,elem:[12,16],gold:0},
  shadowk:{n:'影の王',hp:2900,atk:45,def:12,hits:2,aura:6,regen:20,boss:true,xp:400,elem:[500,500],gold:0},
  catfish:{n:'沼の主',hp:180,atk:15,def:6,swift:true,leech:true,boss:true,aura:4,xp:120,elem:[200,200],gold:0},
};
for(const id of ['rat','bat','shroom','lizard','golem','bigrat','king','boss'])MON[id].ar=0; for(const id of ['frog','leech','snake','mudhand','bigfrog','leechq','catfish'])MON[id].ar=1; for(const id of ['wdog','bandit','crow','statue','wstatue','dogking','bandk'])MON[id].ar=2; for(const id of ['wolf','wisp','yeti','turtle','yetik','iceq','snowlord'])MON[id].ar=3; for(const id of ['shade','shadeb','shadowk'])MON[id].ar=4;
export const ZONE={under:[['shade',.55],['shadeb',.45]],forest:[['rat',1]],cave:[['bat',.45],['shroom',.35],['rat',.2]],deep:[['lizard',.45],['golem',.25],['bat',.15],['shroom',.15]],marsh:[['frog',.45],['leech',.3],['snake',.25]],bog:[['leech',.35],['snake',.25],['mudhand',.25],['frog',.15]],road:[['wdog',.4],['bandit',.35],['crow',.25]],ruins:[['bandit',.3],['statue',.3],['crow',.2],['wdog',.2]],snow:[['wolf',.4],['wisp',.3],['yeti',.3]],ice:[['turtle',.3],['wisp',.3],['yeti',.25],['wolf',.15]]};
export const DEPTH={z0:1,z1:2,zboss:3,y0:1,yhut:2,y1:2,y2:3,y3:4,yboss:5,ycave:3,yshrine:5,k0:1,kinn:2,k1:2,k2:3,k3:4,k4:5,kboss:6,kruin:3,kshrine:6,gate:0,fork:1,spring:2,mouth:2,r1:3,r2:4,hall:5,boss:6,sfork:1,hut:2,s1:2,s2:3,s3:4,sboss:5,lodge:2,drip:4,forge:5,nest:6,reed:2,kura:3,smithy:3,inner:4,deepnest:5};
export const inA=(S,x)=>x.ar===undefined||x.ar===CA(S);
// ジョブ。レベルが上がったときの伸びと、使える技が変わる（いまは白魔道士だけ）
// 職業。はじめはみんな「見習い」（job:null）。王様の位2で戦士・白魔道士・黒魔道士、位3で盗賊・上級戦士・大魔導士
// from：その職業になれる前の職業（null＝見習い） up：レベルが上がったときの伸び
export const JOBS={
  warrior:{name:'戦士',school:'dojo',minLv:3,rank:2,from:[null],up:lv=>({hp:4,atk:1,def:lv%3===0?1:0}),desc:'体力と守りが伸びる前衛'},
  white:{name:'白魔道士',school:'academy',minLv:3,rank:2,from:[null],up:lv=>({hp:3,atk:0,mag:1,def:lv%3===0?1:0}),desc:'いやしの光で自分や仲間を回復する'},
  black:{name:'黒魔道士',school:'academy',minLv:3,rank:2,from:[null],up:lv=>({hp:2,atk:0,mag:1}),desc:'守りを無視する攻撃の魔法。主や親玉に強い'},
  thief:{name:'盗賊',school:'dojo',minLv:4,rank:3,from:[null,'warrior'],up:lv=>({hp:3,atk:1}),desc:'すばやく先に斬りこみ、逃げ足も速い。道を早く歩き、宝探しが得意'},
  knight:{name:'上級戦士',school:'dojo',minLv:8,rank:3,from:['warrior'],up:lv=>({hp:5,atk:2,def:lv%2===0?1:0}),desc:'戦士の上の職業。技「二連斬り」で1ラウンドに2回斬る。会心が出やすく、受ける傷が少ない'},
  sage:{name:'大魔導士',school:'academy',minLv:8,rank:3,from:['white','black'],up:lv=>({hp:3,atk:1,mag:1}),desc:'回復と攻撃の魔法を両方使う、魔法の上の職業'},
};
export const jobName=a=>a.job&&JOBS[a.job]?JOBS[a.job].name:'見習い';
export const healer=a=>a.job==='white'||a.job==='sage', caster=a=>a.job==='white'||a.job==='black'||a.job==='sage', mage=a=>a.job==='black'||a.job==='sage';
export const castsOf=a=>caster(a)?3+Math.floor((a.mag||0)/3)+(a.job==='sage'?2:0)+(a.wl==='staff'?(a.wlv>=3)+(a.wlv>=5):0):a.job==='knight'?2+Math.floor(a.lv/4):0;   // 1日に魔法（上級戦士は技）を使える回数
export const spellDmg=a=>a.job==='sage'?(a.mag||0)*3+2:(a.mag||0)*2+2;  // 攻撃の魔法：守りを無視する
export function becomeJob(a,job){a.job=job; if(caster(a))a.mag=Math.max(a.mag||0,a.lv)+(job==='sage'?2:0); // それまでのレベルぶんの魔力を持って始める
  if(job==='warrior'){a.hpMax+=4; a.def+=1;} if(job==='knight'){a.hpMax+=8; a.atk+=2;}}
// ================= 魔物の記録帳 =================
// 一度戦えば名前と強さがわかる。特徴（硬い・すばやい・毒…）は戦うたびに少しずつわかる。主と親玉は戦うたびに必ずひとつ
export const TRAITS=[['hard','硬い'],['swift','すばやい'],['poison','毒を持つ'],['leech','血を吸う'],['aura','毒の沼をまく'],['hits','何度もかみつく'],['steal','ゴールドを盗む'],['cold','冷気をまとう'],['ghost','体がすけている'],['regen','傷がふさがる']];
