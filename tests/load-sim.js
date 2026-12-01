// ゲームのしくみ（シミュレーション）を Node で読み込む。
// 分割後の js/sim/index.js を読み込んで、名前 → 値を引く関数 G を返す。
// tests はすべて G('名前') でゲームの関数や定数を使う。
const path=require('path');
module.exports=function loadSim(file=path.join(__dirname,'..','js','sim','index.js')){
  const sim=require(file);
  return n=>{
    if(!(n in sim))throw new Error('sim に '+n+' がありません');
    return sim[n];
  };
};
