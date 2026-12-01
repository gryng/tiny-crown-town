/* ---------- LINE内蔵ブラウザ対策（3D表示の読み込みとは独立して動く） ---------- */
if(/\bLine\//i.test(navigator.userAgent)){
  const el=id=>document.getElementById(id);
  el('lineUrl').value=location.href; el('lineModal').hidden=false;
  el('lineCopy').addEventListener('click',()=>{navigator.clipboard.writeText(location.href).then(()=>{el('lineCopy').textContent='コピーした';}).catch(()=>{el('lineUrl').select();});});
  el('lineClose').addEventListener('click',()=>{el('lineModal').hidden=true;});
}

/* ===== 破れた紙を画像に焼く ===== */
// 紙全体を1枚の絵として、同じ座標の揺らぎで描く。上〜胴は長めに1枚（幅が変わるまで使い回す）、下端80pxは高さが変わるたびに描き直す。
// 揺らぎは紙の左上を原点にした座標で決まるので、どの切り出しでも縁の形がつながり、伸び縮みしても上と左右の縁は動かない
(function(){
  const P=14, FOOT=80, STEP=1200;
  function svgFor(w,h,y0,vh){ // 高さ h の紙のうち、y0 から vh ぶんを切り出した絵
    const W=w+P*2,H=h+P*2;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${vh}" viewBox="0 ${y0} ${W} ${vh}">`+
    `<defs><radialGradient id="pg" gradientUnits="userSpaceOnUse" cx="${W/2}" cy="360" r="${Math.max(W,640)}">`+ // 紙の色むらも高さに関係なく同じ（継ぎ目が出ないように）

    `<stop offset="0" stop-color="#f4ebd5"/><stop offset=".5" stop-color="#ece0c3"/><stop offset="1" stop-color="#d9c79f"/></radialGradient>`+
    `<filter id="r" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">`+
    `<feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="3" seed="3" result="t"/>`+
    `<feDisplacementMap in="SourceGraphic" in2="t" scale="9" result="d"/>`+
    `<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" result="g"/>`+
    `<feColorMatrix in="g" values="0 0 0 0 .14  0 0 0 0 .11  0 0 0 0 .08  0 0 0 .22 0" result="g2"/>`+
    `<feComposite in="g2" in2="d" operator="in" result="g3"/>`+
    `<feMerge><feMergeNode in="d"/><feMergeNode in="g3"/></feMerge></filter></defs>`+
    `<g filter="url(#r)"><rect x="${P+3}" y="${P+5}" width="${w}" height="${h}" fill="#000" fill-opacity=".47"/>`+
    `<rect x="${P-1.25}" y="${P-1.25}" width="${w+2.5}" height="${h+2.5}" fill="url(#pg)" stroke="#241c14" stroke-width="2.5"/></g></svg>`;
  }
  const url=svg=>'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
  // 新しい絵を読み込み終えてから差し替える。古い絵は下に敷いたまま（一瞬でも紙が消えないように）
  function swap(el,key,svg,check){
    const u=url(svg), img=new Image(); img.src=u.slice(5,-2);
    const apply=()=>{ if(!check())return; const cur=el['_'+key]; if(cur)el.style.setProperty(`--bk-${key}-old`,cur); el.style.setProperty(`--bk-${key}`,u); el['_'+key]=u; el.classList.add('baked'); };
    (img.decode?img.decode():new Promise(r=>{img.onload=img.onerror=r;})).then(apply,apply);
  }
  function bake(el){
    const w=el.offsetWidth,h=el.offsetHeight; if(!w||!h)return;
    // 胴：幅が変わったときか、用意した長さが足りなくなったときだけ描き直す（下端は描かないよう、十分長い紙として描く）
    const need=h+P*2;
    if(el._bw!==w||!el._bodyH||need>el._bodyH-STEP/4){
      const bh=Math.ceil((need+STEP/2)/STEP)*STEP; el._bw=w; el._bodyH=bh;
      swap(el,'body',svgFor(w,bh+400,0,bh),()=>el._bw===w&&el._bodyH===bh);
    }
    // 下端の帯：高さが変わるたびに、同じ座標系で最後の80pxを切り出す
    if(el._fw!==w||el._fh!==h){el._fw=w; el._fh=h; swap(el,'foot',svgFor(w,h,h+P*2-FOOT,FOOT),()=>el._fw===w&&el._fh===h);}
  }
  const ro=new ResizeObserver(es=>{for(const e of es)bake(e.target);}); // 描き直しはすぐ始める（読み込み待ちのあいだは前の絵）
  document.querySelectorAll('.sheet').forEach(el=>ro.observe(el));
})();
