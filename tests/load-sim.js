// ゲームのしくみ（シミュレーション）を Node で読み込む。
// いまは index.html の /*SIM-START*/〜/*SIM-END*/ を取り出して実行している。
// ファイルを分けたら、この関数だけを新しい構成に合わせて書き換えること。
// 返すのは「名前 → 値」を引く関数 G。tests はすべて G('名前') でゲームの関数や定数を使う。
const fs=require('fs'), path=require('path');
module.exports=function loadSim(file=path.join(__dirname,'..','index.html')){
  const src=fs.readFileSync(file,'utf8');
  const sim=src.split('/*SIM-START*/')[1].split('/*SIM-END*/')[0];
  return new Function(sim+';return n=>eval(n)')();
};
