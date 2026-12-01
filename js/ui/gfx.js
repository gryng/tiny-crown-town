import { BUILD, CASTLE_DOOR, GATE, H, MOOD, PLAZA, W, advCap, at, build, caster, count, isLot, siteAt, wasteAt, wk } from '../sim/index.js';
import { $, hash, state, walkerTile } from './state.js';
import { wideMQ } from './hud.js';
import { VOICE } from './voice.js';

/* ---------------- HD-2D 描画 ---------------- */
// ドット絵のテクスチャを貼った板と箱を3D空間に並べ、太陽の動く影・被写界深度・光のにじみで仕上げる。
// 1タイル = 1ワールド単位 = 16ドット。カメラは南から斜めに見下ろす固定アングル。
export async function initGfx(){
  const T=await import('three');
  const [EC,RP,SP,UB,OP]=await Promise.all(['EffectComposer','RenderPass','ShaderPass','UnrealBloomPass','OutputPass'].map(n=>import(`three/addons/postprocessing/${n}.js`)));
  const BGU=await import('three/addons/utils/BufferGeometryUtils.js');
  const cv=$('town');
  const renderer=new T.WebGLRenderer({canvas:cv,antialias:true,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(); scene.background=new T.Color(0xd8e8f0); scene.fog=new T.Fog(0xd8e8f0,50,61);
  const FOV=19*W/20, PITCH=55*Math.PI/180, DIST=41.5;
  const cam=new T.PerspectiveCamera(FOV,16/10,10,160);
  const tgt=new T.Vector3(0,.3,-.25);
  const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
  function placeCam(now){const s=still?0:Math.sin(now/9000)*.3; cam.position.set(tgt.x+s,tgt.y+Math.sin(PITCH)*DIST,tgt.z+Math.cos(PITCH)*DIST); cam.lookAt(tgt);}
  placeCam(0);
  const wx=x=>x-W/2+.5, wz=y=>y-H/2+.5, U=1/16;

  /* ----- ドット絵テクスチャの道具 ----- */
  const P=(g,c,x,y,w=1,h=1)=>{g.fillStyle=c; g.fillRect(x,y,w,h);};
  function canvasOf(w,h){const c=document.createElement('canvas'); c.width=w; c.height=h; return c;}
  function texOf(c,o={}){const t=new T.CanvasTexture(c); t.colorSpace=T.SRGBColorSpace; t.magFilter=o.soft?T.LinearFilter:T.NearestFilter; t.minFilter=o.mip?T.LinearMipmapLinearFilter:(o.soft?T.LinearFilter:T.NearestFilter); t.generateMipmaps=!!o.mip; if(o.repeat)t.wrapS=t.wrapT=T.RepeatWrapping; return t;}
  function tex(w,h,draw,o){const c=canvasOf(w,h); draw(c.getContext('2d'),w,h); return texOf(c,o);}
  function shade(hex,f){const n=parseInt(hex.slice(1),16); const ch=s=>Math.max(0,Math.min(255,Math.round(((n>>s)&255)*f))); return '#'+((1<<24)|(ch(16)<<16)|(ch(8)<<8)|ch(0)).toString(16).slice(1);}
  // 透明部分に接するふちへ1ドットの輪郭を足す
  function outline(g,w,h,col){
    const im=g.getImageData(0,0,w,h), d=im.data, src=new Uint8ClampedArray(d), n=parseInt(col.slice(1),16);
    const op=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&src[(y*w+x)*4+3]>0;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4; if(src[i+3]>0)continue; if(op(x-1,y)||op(x+1,y)||op(x,y-1)||op(x,y+1)){d[i]=n>>16&255; d[i+1]=n>>8&255; d[i+2]=n&255; d[i+3]=255;}}
    g.putImageData(im,0,0);
  }
  const lam=(map,o)=>new T.MeshLambertMaterial({map,...o});
  const cut=(map,o)=>new T.MeshLambertMaterial({map,alphaTest:.5,side:T.DoubleSide,...o});
  // 足もとを原点にした立て板（ドット絵スプライト用）
  const standGeo=(wpx,hpx)=>new T.PlaneGeometry(wpx*U,hpx*U).translate(0,hpx*U/2,0);
  // 立て板は横から光が当たると影が線になるので、直交する「影だけ落とす板」を重ねる（画面には描かれない）
  const crossGeo=(wpx,hpx)=>standGeo(wpx,hpx).rotateY(Math.PI/2);
  const caster=map=>new T.MeshBasicMaterial({map,alphaTest:.5,side:T.DoubleSide,colorWrite:false,depthWrite:false});
  function addCaster(mesh,geo,map){const c=new T.Mesh(geo,caster(map)); c.castShadow=true; mesh.add(c); return c;}
  // UVを実寸に合わせた箱（くり返しテクスチャ用）。底面が y=0
  function boxGeo(w,h,d){const g=new T.BoxGeometry(w,h,d), uv=g.attributes.uv, s=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]]; for(let f=0;f<6;f++)for(let i=0;i<4;i++){const k=f*4+i; uv.setXY(k,uv.getX(k)*s[f][0],uv.getY(k)*s[f][1]);} g.translate(0,h/2,0); return g;}
  function add(mesh,x,y,z,parent=scene,shadow=true){mesh.position.set(x,y,z); if(shadow){mesh.castShadow=true; mesh.receiveShadow=true;} parent.add(mesh); return mesh;}

  /* ----- 光 ----- */
  const hemi=new T.HemisphereLight(0xffffff,0x555555,1.2); scene.add(hemi);
  const sun=new T.DirectionalLight(0xffffff,2.6); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
  {const c=sun.shadow.camera; c.left=-W/2-3; c.right=W/2+3; c.top=H/2+5; c.bottom=-H/2-5; c.near=1; c.far=95; sun.shadow.bias=-.0008; sun.shadow.normalBias=.035; sun.shadow.radius=2.2;}
  scene.add(sun,sun.target);
  // 太陽は北寄りから差して影を手前に落とす。正面の壁やスプライトはこの補助光で照らす
  const fill=new T.DirectionalLight(0xffffff,1.5); fill.position.set(.1,.28,1); scene.add(fill);
  const torchA=new T.PointLight(0xff9a48,0,7,1.6); torchA.position.set(wx(GATE.x),1.25,H/2-.8); scene.add(torchA);
  const torchB=new T.PointLight(0xffb060,0,6,1.6); torchB.position.set(wx(CASTLE_DOOR.x)-.25,1.1,-H/2+3.4); scene.add(torchB);
  // かがり火は夜だけ影を落とす（昼は影の計算を止めておく）
  for(const l of [torchA,torchB]){l.castShadow=!state.lite; l.shadow.mapSize.set(512,512); l.shadow.camera.near=.1; l.shadow.camera.far=8; l.shadow.bias=-.006; l.shadow.normalBias=.04; l.shadow.radius=2; l.shadow.autoUpdate=false;}

  /* ----- 地面 ----- */
  function paintGround(g){
    const m=state.S.g, gr=(x,y)=>m[y]&&(m[y][x]==='G'||m[y][x]==='C');
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      const ox=x*16, oy=y*16, c=m[y][x];
      if(Math.abs(x-PLAZA.x)<=1&&Math.abs(y-PLAZA.y)<=1){ // 広場：石だたみ
        P(g,'#b9b2a2',ox,oy,16,16);
        for(let r=0;r<4;r++)for(let k=0;k<3;k++){const bx=ox+((r%2?3:0)+k*6)%16, by=oy+r*4, w=Math.min(5,ox+16-bx); P(g,hash(x*4+k,y*4+r,7)<.5?'#c9c2b0':'#aaa392',bx,by,w,3); P(g,'#8f8878',bx,by+3,w,1);}
        if(x===PLAZA.x&&y===PLAZA.y){P(g,'#8f8878',ox+2,oy+2,12,1);P(g,'#8f8878',ox+2,oy+13,12,1);P(g,'#8f8878',ox+2,oy+2,1,12);P(g,'#8f8878',ox+13,oy+2,1,12);}
      } else if(c==='G'||c==='C'){
        P(g,'#4f8a3a',ox,oy,16,16);
        for(let i=0;i<18;i++)P(g,hash(x,y,i)<.5?'#5c9c46':'#437c33',ox+(hash(x,y,i+20)*16|0),oy+(hash(x,y,i+40)*16|0));
        for(let i=0;i<3;i++){const tx=ox+1+(hash(x,y,i+60)*12|0), ty=oy+2+(hash(x,y,i+70)*11|0); P(g,'#6cb052',tx,ty,1,2); P(g,'#6cb052',tx+2,ty,1,2); P(g,'#3a6f2e',tx+1,ty+1);}
        if(hash(x,y,90)<.35){const fx=ox+2+(hash(x,y,91)*12|0), fy=oy+2+(hash(x,y,92)*12|0); P(g,hash(x,y,93)<.5?'#f6f0d8':'#f0d040',fx,fy);}
      } else if(c==='R'){
        P(g,'#bda472',ox,oy,16,16);
        for(let i=0;i<7;i++){const sx=ox+(hash(x,y,i+9)*13|0), sy=oy+(hash(x,y,i+30)*13|0); P(g,'#cfbb8a',sx,sy,3,2); P(g,'#a58d5e',sx,sy+2,3,1);}
        for(let i=0;i<6;i++)P(g,'#a99263',ox+(hash(x,y,i+50)*16|0),oy+(hash(x,y,i+56)*16|0));
        // 草との境目：影の線と、はみ出した草
        for(let i=0;i<16;i++){
          if(gr(x,y-1)){P(g,'#8f7a4e',ox+i,oy); if(hash(x,y,i+100)<.5)P(g,'#4f8a3a',ox+i,oy,1,1+(hash(x,y,i+116)<.3?1:0));}
          if(gr(x,y+1)){if(hash(x,y,i+132)<.5)P(g,'#5c9c46',ox+i,oy+15-(hash(x,y,i+148)<.3?1:0),1,2);}
          if(gr(x-1,y)){if(hash(x,y,i+164)<.5)P(g,'#4f8a3a',ox,oy+i,1+(hash(x,y,i+180)<.3?1:0),1);}
          if(gr(x+1,y)){if(hash(x,y,i+196)<.5)P(g,'#4f8a3a',ox+15-(hash(x,y,i+212)<.3?1:0),oy+i,2,1);}
        }
      } else {
        P(g,c==='D'?'#9a9488':'#5a554e',ox,oy,16,16);
        if(c==='D')for(let r=0;r<4;r++){P(g,'#7d776c',ox,oy+r*4+3,16,1); P(g,'#7d776c',ox+(r%2?4:0),oy+r*4,1,3); P(g,'#7d776c',ox+(r%2?4:0)+8,oy+r*4,1,3);}
      }
    }
  }
  const ground=new T.Mesh(new T.PlaneGeometry(W,H).rotateX(-Math.PI/2),lam(tex(W*16,H*16,paintGround,{mip:true})));
  ground.receiveShadow=true; scene.add(ground);
  // 城壁の外：草原と森、城門から南へのびる道
  const outTex=tex(32,32,g=>{P(g,'#4a8236',0,0,32,32); for(let i=0;i<70;i++)P(g,hash(i,3,1)<.5?'#579442':'#3f7430',hash(i,5,2)*32|0,hash(i,7,3)*32|0);},{mip:true,repeat:true});
  outTex.repeat.set(45,35);
  add(new T.Mesh(new T.PlaneGeometry(90,70).rotateX(-Math.PI/2),lam(outTex)),0,-.02,-4,scene,false).receiveShadow=true;
  const pathTex=tex(16,16,g=>{P(g,'#bda472',0,0,16,16); for(let i=0;i<7;i++){const sx=hash(i,1,9)*13|0, sy=hash(i,2,30)*13|0; P(g,'#cfbb8a',sx,sy,3,2); P(g,'#a58d5e',sx,sy+2,3,1);} for(let i=0;i<16;i++){if(hash(i,4,5)<.6)P(g,'#4a8236',0,i,1+(hash(i,6,7)<.3?1:0),1); if(hash(i,8,9)<.6)P(g,'#4a8236',15-(hash(i,10,11)<.3?1:0),i,2,1);}},{mip:true,repeat:true});
  pathTex.repeat.set(1,12);
  add(new T.Mesh(new T.PlaneGeometry(1,12).rotateX(-Math.PI/2),lam(pathTex)),wx(GATE.x),-.01,H/2+6,scene,false).receiveShadow=true;

  /* ----- 城壁と城門 ----- */
  const brick=(base,dark,light)=>tex(16,16,g=>{P(g,base,0,0,16,16); for(let r=0;r<4;r++){P(g,dark,0,r*4+3,16,1); for(let k=0;k<2;k++){const bx=((r%2?4:0)+k*8)%16; P(g,dark,bx,r*4,1,3); if(hash(r,k,3)<.6)P(g,light,(bx+2)%16,r*4,4,1); if(hash(r,k,8)<.4)P(g,dark,(bx+5)%16,r*4+2,2,1);}}},{mip:true,repeat:true});
  const wallMat=lam(brick('#77726a','#5b5650','#8a847a'));
  const castleMat=lam(brick('#aaa498','#8c867a','#bdb7aa'));
  const roofGreen=new T.MeshLambertMaterial({color:0x1b4332,flatShading:true});
  const goldMat=new T.MeshLambertMaterial({color:0xc9a84c,emissive:0x3a2c08});
  const darkMat=new T.MeshLambertMaterial({color:0x2a2420});
  const merlons=[]; // [x,y,z,w,d]
  function wall(x0,x1,z0,z1,h){const w=x1-x0, d=z1-z0; add(new T.Mesh(boxGeo(w,h,d),wallMat),(x0+x1)/2,0,(z0+z1)/2);
    if(w>=d){for(let x=x0+.2;x<x1-.15;x+=.5)merlons.push([x,h,(z0+z1)/2,.26,d]);} else {for(let z=z0+.2;z<z1-.15;z+=.5)merlons.push([(x0+x1)/2,h,z,w,.26]);}}
  const HX=W/2, HZ=H/2, GX=wx(GATE.x);   // 町の半分の幅と奥行き、城門の位置
  wall(-HX,HX,-HZ,-HZ+.8,1.5);              // 北
  wall(-HX,-HX+.75,-HZ+.8,HZ-.5,1.0);       // 西
  wall(HX-.75,HX,-HZ+.8,HZ-.5,1.0);         // 東
  wall(-HX,GX-.75,HZ-.5,HZ-.05,.5);         // 南（手前は低く、通りを隠さない）
  wall(GX+.75,HX,HZ-.5,HZ-.05,.5);
  {const g=new T.BoxGeometry(1,.18,1), im=new T.InstancedMesh(g,wallMat,merlons.length), o=new T.Object3D();
   merlons.forEach((m,i)=>{o.position.set(m[0],m[1]+.09,m[2]); o.scale.set(m[3],1,m[4]); o.updateMatrix(); im.setMatrixAt(i,o.matrix);}); im.castShadow=true; im.receiveShadow=true; scene.add(im);}
  function turret(x,z,r,h){add(new T.Mesh(new T.CylinderGeometry(r,r*1.06,h,8).translate(0,h/2,0),wallMat),x,0,z); add(new T.Mesh(new T.ConeGeometry(r*1.25,r*1.5,8).translate(0,r*.75,0),roofGreen),x,h,z);}
  turret(-HX+.4,-HZ+.4,.62,1.9); turret(HX-.4,-HZ+.4,.62,1.9); turret(-HX+.4,HZ-.4,.5,.85); turret(HX-.4,HZ-.4,.5,.85);
  // 城門：2本の門柱とかがり火
  for(const gx of [GX-.62,GX+.62]){add(new T.Mesh(boxGeo(.4,1.05,.6),wallMat),gx,0,HZ-.28); add(new T.Mesh(new T.BoxGeometry(.5,.08,.7),wallMat),gx,1.09,HZ-.28); add(new T.Mesh(new T.CylinderGeometry(.13,.08,.12,6),darkMat),gx,1.19,HZ-.28);}
  const CZ=6-HZ, CX=wx(CASTLE_DOOR.x)-.25;   // お城は、正門が大通りの正面に来るように置く
  const torches=[[GX-.62,1.3,HZ-.28],[GX+.62,1.3,HZ-.28],[CX-.67,.95,-3.03+CZ],[CX+.67,.95,-3.03+CZ]];

  /* ----- お城 ----- */
  const castle=new T.Group(); castle.position.set(CX,0,CZ); scene.add(castle);
  const castleGlow=new T.MeshBasicMaterial({color:new T.Color(3.2,2.2,.8),transparent:true,opacity:0});
  {
    add(new T.Mesh(boxGeo(2.3,1.45,1.25),castleMat),0,0,-4.1,castle);                 // 本館
    add(new T.Mesh(boxGeo(1.05,2.3,1.0),castleMat),0,0,-4.45,castle);                 // 中央の主塔
    const mainRoof=add(new T.Mesh(new T.ConeGeometry(.92,.95,4).rotateY(Math.PI/4).translate(0,.475,0),roofGreen),0,2.3,-4.45,castle);
    for(const s of [-1,1]){
      add(new T.Mesh(boxGeo(.78,1.95,.78),castleMat),s*1.3,0,-3.72,castle);            // 手前の左右の塔
      add(new T.Mesh(new T.ConeGeometry(.72,.8,4).rotateY(Math.PI/4).translate(0,.4,0),roofGreen),s*1.3,1.95,-3.72,castle);
      add(new T.Mesh(new T.BoxGeometry(.06,.14,.06),goldMat),s*1.3,2.8,-3.72,castle);
    }
    const im=new T.InstancedMesh(new T.BoxGeometry(.2,.16,.2),castleMat,10), o=new T.Object3D();
    for(let i=0;i<5;i++){o.position.set(-.72+i*.36,1.53,-3.57); o.updateMatrix(); im.setMatrixAt(i,o.matrix); o.position.set(-.72+i*.36,1.53,-4.6); o.updateMatrix(); im.setMatrixAt(5+i,o.matrix);}
    im.castShadow=true; im.receiveShadow=true; castle.add(im);
    // 正門
    const door=tex(14,16,g=>{P(g,'#8c867a',1,3,12,13); P(g,'#8c867a',3,1,8,2); P(g,'#8c867a',2,2,10,1); P(g,'#3a2616',3,5,8,11); P(g,'#3a2616',4,4,6,1); P(g,'#3a2616',5,3,4,1); P(g,'#4e3420',3,5,1,11); P(g,'#4e3420',6,4,1,12); P(g,'#4e3420',9,5,1,11); P(g,'#241710',7,4,1,12); P(g,'#c9a84c',5,10); P(g,'#c9a84c',8,10); P(g,'#c9a84c',3,8,8,1);});
    add(new T.Mesh(standGeo(14,16),cut(door)),0,0,-3.465,castle,false).receiveShadow=true;
    // 紋章の旗（ブランドの緑と金）
    const banner=tex(4,11,g=>{P(g,'#1b4332',0,0,4,10); P(g,'#c9a84c',0,0,4,1); P(g,'#c9a84c',1,3,2,2); P(g,'#c9a84c',0,8,4,1); P(g,'#1b4332',0,10,1,1); P(g,'#1b4332',3,10,1,1);});
    for(const s of [-1,1])add(new T.Mesh(new T.PlaneGeometry(4*U,11*U),cut(banner)),s*.78,1.0,-3.465,castle,false);
    // 窓（夜はあかりが灯る）
    const slit=new T.PlaneGeometry(2*U,5*U), wins=[[-1.3,1.25,-3.325],[1.3,1.25,-3.325],[0,1.9,-3.945],[-.3,1.9,-3.945],[.3,1.9,-3.945],[-1.3,.62,-3.325],[1.3,.62,-3.325]];
    for(const w of wins){add(new T.Mesh(slit,darkMat),w[0],w[1],w[2],castle,false); add(new T.Mesh(slit,castleGlow),w[0],w[1],w[2]+.004,castle,false);}
    // 主塔の旗
    const mainPole=add(new T.Mesh(new T.BoxGeometry(.04,.75,.04),darkMat),0,3.55,-4.45,castle);
    castle.userData.base=[mainRoof,mainPole];
  }
  /* ----- 王様の位が上がると、お城も立派になる ----- */
  const castleUp=[];
  {
    const redMat=new T.MeshLambertMaterial({color:0xa8322a,side:T.DoubleSide}), goldGlow=new T.MeshLambertMaterial({color:0xffd86a,emissive:0x6a4a10});
    const pennant=new T.BufferGeometry().setFromPoints([new T.Vector3(0,0,0),new T.Vector3(0,-.16,0),new T.Vector3(.34,-.08,0)]); pennant.computeVertexNormals();
    const tip=(g,x,y,z,r=.07)=>add(new T.Mesh(new T.SphereGeometry(r,8,6),goldMat),x,y,z,g);
    // 位2：主塔が高くのび、金の帯と赤い吹き流し
    const g2=new T.Group(); castle.add(g2); castleUp.push([2,g2]);
    add(new T.Mesh(boxGeo(.78,.7,.78),castleMat),0,2.3,-4.45,g2);
    add(new T.Mesh(new T.BoxGeometry(.84,.07,.84),goldMat),0,2.98,-4.45,g2);
    add(new T.Mesh(new T.ConeGeometry(.66,1.45,4).rotateY(Math.PI/4).translate(0,.725,0),roofGreen),0,3.0,-4.45,g2);
    tip(g2,0,4.5,-4.45,.09); add(new T.Mesh(new T.BoxGeometry(.035,.6,.035),darkMat),0,4.85,-4.45,g2);
    add(new T.Mesh(pennant,redMat),0,5.12,-4.45,g2,false);
    for(const sx of [-1,1]){add(new T.Mesh(new T.BoxGeometry(.82,.06,.82),goldMat),sx*1.3,1.93,-3.72,g2); add(new T.Mesh(pennant,redMat),sx*1.3,2.86,-3.72,g2,false);}
    add(new T.Mesh(new T.BoxGeometry(2.36,.06,1.31),goldMat),0,1.42,-4.1,g2);
    // 位3：奥に左右の高い塔と、正門の上の金の紋章
    const g3=new T.Group(); castle.add(g3); castleUp.push([3,g3]);
    for(const sx of [-1,1]){
      add(new T.Mesh(new T.CylinderGeometry(.28,.31,2.7,8).translate(0,1.35,0),castleMat),sx*1.75,0,-5.15,g3);
      add(new T.Mesh(new T.CylinderGeometry(.33,.33,.06,8),goldMat),sx*1.75,2.7,-5.15,g3);
      add(new T.Mesh(new T.ConeGeometry(.38,1.0,8).translate(0,.5,0),roofGreen),sx*1.75,2.72,-5.15,g3);
      tip(g3,sx*1.75,3.75,-5.15); add(new T.Mesh(pennant,redMat),sx*1.75,4.0,-5.15,g3,false); add(new T.Mesh(new T.BoxGeometry(.03,.3,.03),darkMat),sx*1.75,3.9,-5.15,g3);}
    add(new T.Mesh(new T.CircleGeometry(.17,16),goldGlow),0,1.2,-3.455,g3,false);
    add(new T.Mesh(new T.RingGeometry(.17,.21,16),goldMat),0,1.2,-3.454,g3,false);
    // 位4：主塔のてっぺんに金の王冠
    const g4=new T.Group(); castle.add(g4); castleUp.push([4,g4]);
    add(new T.Mesh(new T.CylinderGeometry(.26,.21,.2,12),goldGlow),0,4.61,-4.45,g4,false);
    for(let i=0;i<5;i++){const a=i/5*Math.PI*2; add(new T.Mesh(new T.ConeGeometry(.055,.2,4),goldGlow),Math.cos(a)*.24,4.8,-4.45+Math.sin(a)*.24,g4,false); add(new T.Mesh(new T.SphereGeometry(.035,6,4),goldGlow),Math.cos(a)*.24,4.92,-4.45+Math.sin(a)*.24,g4,false);}
    for(const [r,g] of castleUp){g.visible=false; g.userData.rank=r;}
  }
  let castleRank=0;
  function updCastle(now){ // 位が変わったら、新しい部分がにょきっと生える
    const rk=state.S.chapter||1; if(rk!==castleRank){const grow=castleRank>0&&rk>castleRank; castleRank=rk;
      for(const [r,g] of castleUp){const on=rk>=r; if(on&&!g.visible&&grow){g.userData.grow=now;} g.visible=on;}
      for(const m of castle.userData.base)m.visible=rk<2;}
    for(const [,g] of castleUp){const t0=g.userData.grow; if(t0==null)continue; const k=Math.min(1,(now-t0)/1400), e=k<1?1+2.2*Math.pow(k-1,3)+1.2*Math.pow(k-1,2):1; g.scale.set(1,Math.max(.01,e),1); if(k>=1)g.userData.grow=null;}
  }
  /* ----- 秘書の鳩時計塔（城の右どなり。話すときは扉から鳩が出てくる） ----- */
  const tower=new T.Group(); tower.position.set(CX+2.3,0,CZ-4.5); scene.add(tower);
  const woodTower=new T.MeshLambertMaterial({color:0xa8743f}), roofBrown=new T.MeshLambertMaterial({color:0x5b3a22,flatShading:true}), creamMat=new T.MeshLambertMaterial({color:0xf3ead3,emissive:0x2a2418});
  add(new T.Mesh(boxGeo(.62,.25,.62),castleMat),0,0,0,tower);
  add(new T.Mesh(boxGeo(.52,1.5,.52),woodTower),0,.25,0,tower);
  add(new T.Mesh(new T.ConeGeometry(.55,.62,4).rotateY(Math.PI/4).translate(0,.31,0),roofBrown),0,1.75,0,tower);
  add(new T.Mesh(new T.BoxGeometry(.05,.18,.05),goldMat),0,2.42,0,tower);
  add(new T.Mesh(new T.CircleGeometry(.17,16),creamMat),0,1.42,.262,tower,false);
  const hand1=add(new T.Mesh(new T.BoxGeometry(.018,.13,.01).translate(0,.065,0),darkMat),0,1.42,.27,tower,false), hand2=add(new T.Mesh(new T.BoxGeometry(.018,.09,.01).translate(0,.045,0),darkMat),0,1.42,.272,tower,false);
  add(new T.Mesh(new T.PlaneGeometry(.24,.22),darkMat),0,.98,.262,tower,false);
  const bird=new T.Group(); bird.position.set(0,.98,.12); tower.add(bird);
  const birdMat=new T.MeshLambertMaterial({color:0xdedad0}), beakMat=new T.MeshLambertMaterial({color:0xe0a040});
  add(new T.Mesh(new T.BoxGeometry(.15,.12,.15),birdMat),0,0,0,bird); add(new T.Mesh(new T.BoxGeometry(.11,.1,.11),birdMat),0,.1,.03,bird);
  add(new T.Mesh(new T.BoxGeometry(.04,.03,.05),beakMat),0,.1,.11,bird); add(new T.Mesh(new T.BoxGeometry(.1,.04,.1),roofGreen),0,.17,.03,bird);
  let birdOut=0, birdWant=0; const tp=new T.Vector3();
  function towerScreen(){tp.set(tower.position.x,2.2,tower.position.z).project(cam); return {x:(tp.x+1)/2*cv.clientWidth,y:(1-tp.y)/2*cv.clientHeight};}
  function towerFoot(){tp.set(tower.position.x,.9,tower.position.z).project(cam); return {x:(tp.x+1)/2*cv.clientWidth,y:(1-tp.y)/2*cv.clientHeight};}
  function secTalk(on){birdWant=on?1:0;}
  const flagTex=tex(24,5,g=>{for(let f=0;f<3;f++){const o=f*8; for(let x=0;x<7;x++){const dy=[[0,0,1,1,0,0,0],[0,1,1,0,0,1,1],[1,1,0,0,1,1,0]][f][x]; P(g,x<1?'#e4cf8f':'#c9a84c',o+x,dy,1,4); P(g,'#9c8236',o+x,dy+3,1,1);}}});
  flagTex.repeat.set(1/3,1);
  const flag=add(new T.Mesh(new T.PlaneGeometry(8*U,5*U).translate(4*U,0,0),new T.MeshLambertMaterial({map:flagTex,alphaTest:.5,side:T.DoubleSide,emissive:0x221a06})),.27,3.75,-4.45,scene,false);

  /* ----- 木（幹と葉のかたまりを立体で。建物と同じく、ドット絵テクスチャ＋面ごとの陰影） ----- */
  const leafTex=pal=>tex(16,16,g=>{P(g,pal[1],0,0,16,16); for(let i=0;i<46;i++)P(g,i%3?pal[0]:pal[2],hash(i,1,21)*16|0,hash(i,2,22)*16|0,1+(i%2),1); for(let i=0;i<8;i++){const x=hash(i,3,23)*15|0, y=hash(i,4,24)*15|0; P(g,pal[0],x,y,2,1); P(g,pal[2],x,y+1,2,1);}},{repeat:true});
  const PALS=[['#74c05a','#4a903e','#2f6630'],['#a4c456','#789c3a','#4f742c'],['#52a060','#2f7242','#1d4c2e']];
  const barkMat=lam(tex(8,8,g=>{P(g,'#6b4a2a',0,0,8,8); for(let i=0;i<4;i++)P(g,'#4e3420',i*2+(i%2),0,1,8); P(g,'#8a6238',1,2,1,3); P(g,'#8a6238',5,5,1,2);},{repeat:true}),{flatShading:true});
  // 高さで明暗をつける（下ほど暗く）。葉のかたまりの下側が沈んで、立体に見える
  function shadeY(g,y0,y1,lo,hi){const p=g.attributes.position, c=new Float32Array(p.count*3); for(let i=0;i<p.count;i++){const k=Math.max(0,Math.min(1,(p.getY(i)-y0)/(y1-y0))), v=lo+(hi-lo)*k; c[i*3]=c[i*3+1]=c[i*3+2]=v;} g.setAttribute('color',new T.BufferAttribute(c,3)); return g;}
  const uvMul=(g,u,v)=>{const a=g.attributes.uv; for(let i=0;i<a.count;i++)a.setXY(i,a.getX(i)*u,a.getY(i)*v); return g;};
  const blob=(r,x,y,z)=>uvMul(new T.IcosahedronGeometry(r,1),Math.max(1,Math.round(r*6.3)),Math.max(1,Math.round(r*3.2))).scale(1,.86,1).translate(x,y,z);
  const tier=(r,h,y)=>shadeY(uvMul(new T.ConeGeometry(r,h,7).toNonIndexed(),3,1).translate(0,y+h/2,0),y,y+h,.5,1.12);
  const trunk=(h,r)=>new T.CylinderGeometry(r*.7,r,h,6).toNonIndexed().translate(0,h/2,0);
  const round=()=>shadeY(BGU.mergeGeometries([blob(.33,0,.62,0),blob(.24,-.2,.48,.07),blob(.22,.21,.5,-.02),blob(.2,.03,.85,.02),blob(.17,.02,.5,.24)]),.28,1,.5,1.12);
  const TREE=[{c:round(),t:trunk(.4,.085)},{c:round().scale(.86,.9,.86),t:trunk(.36,.075)},{c:BGU.mergeGeometries([tier(.37,.46,.2),tier(.29,.42,.48),tier(.2,.42,.74)]),t:trunk(.26,.07)}];
  const leafMats=PALS.map(p=>new T.MeshLambertMaterial({map:leafTex(p),vertexColors:true,flatShading:true}));
  const trees=[], outer=[];
  for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
    if(state.S.g[y][x]!=='G'||isLot(state.S.g,x,y))continue; const r=hash(x,y,99); if(r>=.75)continue;
    trees.push({v:r<.34?0:r<.56?1:2,x:wx(x)+(hash(x,y,5)-.5)*.3,z:wz(y)+(hash(x,y,6)-.4)*.25,s:.88+hash(x,y,7)*.18,ry:hash(x,y,9)*6.28,ph:hash(x,y,8)*6.28});
  }
  for(let i=0;i<520;i++){const x=(hash(i,11,1)-.5)*56, z=-22+hash(i,13,2)*36; if(Math.abs(x)<W/2+1&&z>-H/2-1.2&&z<H/2+.9)continue; if(x>-.6&&x<1.6&&z>5)continue; outer.push({v:hash(i,17,3)*3|0,x,z,s:1.1+hash(i,19,4)*.8,ry:hash(i,23,5)*6.28,ph:0});}
  const treeObj=new T.Object3D();
  function treeSet(list,shadow){
    return [0,1,2].map(v=>{const arr=list.filter(t=>t.v===v), n=Math.max(1,arr.length);
      const c=new T.InstancedMesh(TREE[v].c,leafMats[v],n), k=new T.InstancedMesh(TREE[v].t,barkMat,n); c.count=k.count=arr.length;
      for(const m of [c,k]){m.frustumCulled=false; m.castShadow=shadow; m.receiveShadow=shadow; scene.add(m);} return {arr,c,k};});
  }
  function treePose(set,now){
    for(const {arr,c,k} of set){arr.forEach((t,i)=>{treeObj.position.set(t.x,0,t.z); treeObj.rotation.set(0,t.ry,now===null?0:Math.sin(now/1300+t.ph)*.02); treeObj.scale.setScalar(t.s); treeObj.updateMatrix(); c.setMatrixAt(i,treeObj.matrix); k.setMatrixAt(i,treeObj.matrix);}); c.instanceMatrix.needsUpdate=true; k.instanceMatrix.needsUpdate=true;}
  }
  const innerSet=treeSet(trees,true); treePose(innerSet,null); treePose(treeSet(outer,false),null);
  { // 根元の接地影（幹のまわりを少し暗くして、地面に生えて見えるように）
    const tx=tex(32,32,g=>{const r=g.createRadialGradient(16,16,1,16,16,15); r.addColorStop(0,'rgba(8,20,10,.62)'); r.addColorStop(.55,'rgba(8,20,10,.3)'); r.addColorStop(1,'rgba(8,20,10,0)'); g.fillStyle=r; g.fillRect(0,0,32,32);},{soft:true});
    const im=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:tx,transparent:true,depthWrite:false}),Math.max(1,trees.length)); im.count=trees.length;
    trees.forEach((t,i)=>{treeObj.position.set(t.x,.014,t.z+.04); treeObj.rotation.set(0,0,0); treeObj.scale.set(t.s*.95,1,t.s*.7); treeObj.updateMatrix(); im.setMatrixAt(i,treeObj.matrix);}); im.frustumCulled=false; scene.add(im);
  }

  /* ----- 建物 ----- */
  const ROOFS=['#a84a32','#8a5a2a','#4f6b9a','#9a6a3a','#7a3a3a'];
  const BW=14*U, BH=9*U, BD=11*U, RH=7*U;
  const cache=new Map(), memo=(k,f)=>{if(!cache.has(k))cache.set(k,f()); return cache.get(k);};
  function paintFront(type){return g=>{
    P(g,'#e9dab2',0,0,14,9); P(g,'#dccb9f',1,1,12,1); P(g,'#cdbb8e',0,7,14,1); P(g,'#9c8a62',0,8,14,1);
    P(g,'#7a5230',0,0,14,1); P(g,'#7a5230',0,0,1,9); P(g,'#7a5230',13,0,1,9);
    if(type==='house'){
      P(g,'#4e3019',5,3,4,1); P(g,'#6b4426',6,4,2,5); P(g,'#55351d',6,4,1,5); P(g,'#c9a84c',7,6);
      for(const x of [2,10]){P(g,'#7a5230',x-1,2,4,1); P(g,'#31495a',x,3,2,3); P(g,'#5d7f96',x,3,2,1); P(g,'#9c8a62',x-1,6,4,1);}
    } else {
      P(g,'#7a5230',1,2,5,1); P(g,'#c9a84c',2,3,3,3); P(g,'#e4cf8f',2,3,3,1); P(g,'#9c8a62',1,6,5,1);
      P(g,'#4e3019',6,3,4,1); P(g,'#6b4426',7,4,2,5); P(g,'#55351d',7,4,1,5); P(g,'#c9a84c',8,6);
      P(g,'#2a2420',10,2,3,5);
      if(type==='tavern'){P(g,'#3a2414',10,2,3,5); P(g,'#e8c070',10,3,3,3); P(g,'#fff6d8',10,2,3,1); P(g,'#c98a3a',13,3,1,2);}
      else if(type==='academy'){P(g,'#1d3b44',10,2,3,5); P(g,'#f6e7a8',11,2,1,5); P(g,'#f6e7a8',10,4,3,1); P(g,'#fffbe0',11,4);}
      else if(type==='dojo'){P(g,'#3a2414',10,2,3,5); P(g,'#d8d8e0',10,2,1,1); P(g,'#d8d8e0',11,3,1,1); P(g,'#d8d8e0',12,4,1,1); P(g,'#d8d8e0',12,2,1,1); P(g,'#d8d8e0',10,4,1,1); P(g,'#c9a84c',11,5,1,2);}
      else if(type==='clinic'){P(g,'#f4f1e8',10,2,3,5); P(g,'#c0392b',11,2,1,5); P(g,'#c0392b',10,4,3,1);}
      else if(type==='weapon'){P(g,'#d8d8e0',11,2,1,3); P(g,'#c9a84c',10,5,3,1); P(g,'#8a5a2a',11,6);}
      else {P(g,'#b0b4c0',10,3,3,2); P(g,'#b0b4c0',11,5); P(g,'#c9a84c',11,3);}
    }
  };}
  const backTex=t=>memo('back'+t,()=>tex(14,9,g=>{P(g,'#d9c9a0',0,0,14,9); P(g,'#9c8a62',0,8,14,1); P(g,'#7a5230',0,0,14,1); P(g,'#7a5230',0,0,1,9); P(g,'#7a5230',13,0,1,9); for(const x of t==='house'?[2,10]:[9]){P(g,'#7a5230',x-1,2,4,1); P(g,'#31495a',x,3,2,3); P(g,'#5d7f96',x,3,2,1); P(g,'#9c8a62',x-1,6,4,1);}}));
  const sideTex=()=>memo('side',()=>tex(11,9,g=>{P(g,'#d9c9a0',0,0,11,9); P(g,'#9c8a62',0,8,11,1); P(g,'#7a5230',0,0,11,1); P(g,'#7a5230',0,0,1,9); P(g,'#7a5230',10,0,1,9); P(g,'#7a5230',5,0,1,9); P(g,'#31495a',2,3,2,3); P(g,'#31495a',7,3,2,3);}));
  const roofTex=c=>memo('roof'+c,()=>tex(16,9,g=>{P(g,c,0,0,16,9); const d=shade(c,.74), l=shade(c,1.22); for(let r=0;r<3;r++){P(g,d,0,r*3+2,16,1); for(let k=0;k<4;k++)P(g,d,(k*4+(r%2?2:0))%16,r*3,1,2);} P(g,l,0,0,16,1); P(g,shade(c,.6),0,8,16,1);}));
  const gableTex=()=>memo('gable',()=>tex(13,7,g=>{P(g,'#d9c9a0',0,0,13,7); P(g,'#7a5230',6,0,1,7); P(g,'#7a5230',0,6,13,1); P(g,'#7a5230',3,3,7,1);}));
  // 切妻屋根（棟は東西）。手前と奥の斜面、左右の三角の壁
  function roofGeos(rw,rd,y0,rh,gw){
    const x=rw/2, z=rd/2, y1=y0+rh, gx=gw/2;
    const s=new T.BufferGeometry();
    s.setAttribute('position',new T.Float32BufferAttribute([-x,y0,z, x,y0,z, x,y1,0, -x,y0,z, x,y1,0, -x,y1,0,  x,y0,-z, -x,y0,-z, -x,y1,0, x,y0,-z, -x,y1,0, x,y1,0],3));
    s.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1, 0,0,1,1,0,1, 0,0,1,0,1,1, 0,0,1,1,0,1],2)); s.computeVertexNormals();
    const gg=new T.BufferGeometry();
    gg.setAttribute('position',new T.Float32BufferAttribute([gx,y0,z, gx,y0,-z, gx,y1,0,  -gx,y0,-z, -gx,y0,z, -gx,y1,0],3));
    gg.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,.5,1, 0,0,1,0,.5,1],2)); gg.computeVertexNormals();
    return [s,gg];
  }
  const GEO={body:new T.BoxGeometry(BW,BH,BD).translate(0,BH/2,0), roof:roofGeos(1,13*U,BH-U,RH,BW), chim:new T.BoxGeometry(2*U,5*U,2*U), pool:new T.PlaneGeometry(1.7,1.6).rotateX(-Math.PI/2)};
  const plain=new T.MeshLambertMaterial({color:0xd9c9a0}), chimMat=new T.MeshLambertMaterial({color:0x8a4a3a});
  // 窓からこぼれる光：壁ぎわがいちばん明るく、手前へ扇形に広がって消える（地面に光の中心を作らない）
  const poolTex=tex(48,48,g=>{const im=g.createImageData(48,48), d=im.data; for(let y=0;y<48;y++)for(let x=0;x<48;x++){const v=y/47, u=(x-23.5)/24, w=.2+v*.7, k=.8*Math.exp(-v*1.5)*Math.exp(-(u/w)*(u/w))*(1-v)*Math.min(1,(1-Math.abs(u))*3), i=(y*48+x)*4; d[i]=255; d[i+1]=168+34*(1-v); d[i+2]=92; d[i+3]=255*Math.min(1,k);} g.putImageData(im,0,0);},{soft:true});
  // ドット座標（正面テクスチャ上）の矩形を、壁の手前に浮かせた板にする
  function glowPlane(px,py,pw,ph,mat,grp){add(new T.Mesh(new T.PlaneGeometry(pw*U,ph*U),mat),(px+pw/2-7)*U,(9-py-ph/2)*U,BD/2+.004,grp,false);}
  function mkBuilding(b){
    const grp=new T.Group(); grp.position.set(wx(b.x),0,wz(b.y)); grp.userData={bid:b.id,type:b.type,born:performance.now(),glow:0,stag:hash(b.x,b.y,7)};
    const t=b.type;
    if(t==='house'||t==='weapon'||t==='armor'||t==='clinic'||t==='academy'||t==='tavern'||t==='dojo'){
      const rc=t==='dojo'?'#7a3a2a':t==='tavern'?'#a5552a':t==='house'?ROOFS[b.id%ROOFS.length]:t==='weapon'?'#3e6aa8':t==='clinic'?'#d9d2c0':t==='academy'?'#2f7f78':'#6b4f8f';
      const front=memo('front'+t,()=>lam(tex(14,9,paintFront(t)))), side=memo('sideM',()=>lam(sideTex()));
      add(new T.Mesh(GEO.body,[side,side,plain,plain,front,memo('backM'+t,()=>lam(backTex(t)))]),0,0,.04,grp);
      add(new T.Mesh(GEO.roof[0],memo('roofM'+rc,()=>lam(roofTex(rc),{side:T.DoubleSide}))),0,0,.04,grp);
      add(new T.Mesh(GEO.roof[1],memo('gableM',()=>lam(gableTex(),{side:T.DoubleSide}))),0,0,.04,grp);
      const gm=new T.MeshBasicMaterial({color:new T.Color(3.2,2.2,.8),transparent:true,opacity:0}), pm=new T.MeshBasicMaterial({map:poolTex,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,fog:false});
      grp.userData.gm=gm; grp.userData.pm=pm;
      const g2=new T.Group(); g2.position.z=.04; grp.add(g2);
      grp.userData.wins=t==='house'?[-4*U,4*U]:[-3.5*U];
      if(t==='house'){glowPlane(2,3,2,3,gm,g2); glowPlane(10,3,2,3,gm,g2); add(new T.Mesh(GEO.chim,chimMat),4*U,BH+5*U,-1*U,grp); grp.userData.smoke=new T.Vector3(wx(b.x)+4*U,BH+8*U,wz(b.y)-1*U);}
      else {
        glowPlane(2,3,3,3,gm,g2);
        const aw=memo('awn'+rc,()=>lam(tex(9,3,g=>{for(let i=0;i<9;i++)P(g,i%2?'#efe4c4':rc,i,0,1,3);})));
        const a=add(new T.Mesh(new T.BoxGeometry(9*U,U*.8,3.4*U),aw),-1.5*U,6.3*U,BD/2+1.5*U+.04,grp); a.rotation.x=.42;
      }
      // 窓あかりは正面と裏の両方からこぼれる（裏の窓は正面と同じ並び）
      for(const ox of grp.userData.wins){add(new T.Mesh(GEO.pool,pm),ox,.03,.04+BD/2+.8,grp,false); add(new T.Mesh(GEO.pool,pm),ox,.03,.04-BD/2-.8,grp,false).rotation.y=Math.PI;}
    } else if(t==='board'){
      const bt=memo('board',()=>cut(tex(16,15,(g,w,h)=>{P(g,'#6b4426',3,6,2,9); P(g,'#6b4426',11,6,2,9); P(g,'#8a5a2a',1,4,14,8); P(g,'#b88a52',2,5,12,6); P(g,'#f3ead7',3,6,3,4); P(g,'#f3ead7',8,5,4,5); P(g,'#c0503a',4,6); P(g,'#c0503a',10,5); P(g,'#9a8f78',4,8,1,1); P(g,'#9a8f78',9,7,2,1); P(g,'#9a8f78',9,8,2,1); P(g,'#7a3a3a',0,2,16,2); P(g,'#a84a32',1,1,14,1); P(g,'#a84a32',3,0,10,1); outline(g,w,h,'#2a1c12');})));
      const bm=add(new T.Mesh(standGeo(16,15),bt),0,0,.1,grp); addCaster(bm,crossGeo(16,15),bt.map);
    } else if(t==='park'){
      const lawn=memo('lawn',()=>tex(16,16,g=>{P(g,'#62a84c',1,1,14,14); for(let i=0;i<20;i++)P(g,i%2?'#70b858':'#559a42',1+(hash(i,1,1)*14|0),1+(hash(i,2,2)*14|0)); for(let i=0;i<16;i++){const a=i/16*6.283; P(g,i%2?'#b0aa9c':'#9a948a',Math.round(7.5+Math.cos(a)*6.4),Math.round(7.5+Math.sin(a)*6.4));} for(const [x,y,c] of [[1,1,'#e2603a'],[14,2,'#f0d040'],[2,14,'#e070b0'],[13,13,'#f0d040'],[2,6,'#f6f0d8'],[13,8,'#e2603a'],[7,1,'#e070b0'],[8,14,'#f6f0d8']])P(g,c,x,y);}));
      const d=add(new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshLambertMaterial({map:lawn,transparent:true})),0,.012,0,grp,false); d.receiveShadow=true;
      const stone=memo('stone',()=>new T.MeshLambertMaterial({color:0xa9a398,flatShading:true}));
      add(new T.Mesh(new T.CylinderGeometry(.33,.36,.15,10).translate(0,.075,0),stone),0,0,0,grp);
      const wt=memo('water',()=>{const t=tex(8,8,g=>{P(g,'#4f9bd8',0,0,8,8); for(let i=0;i<9;i++)P(g,i%3?'#7cc0ec':'#d6f0ff',hash(i,3,3)*8|0,hash(i,4,4)*8|0,1+(i%2),1);},{repeat:true}); t.repeat.set(1.5,1.5); return t;});
      grp.userData.water=wt;
      add(new T.Mesh(new T.CircleGeometry(.285,10).rotateX(-Math.PI/2),memo('waterM',()=>new T.MeshLambertMaterial({map:wt,emissive:0x12324a}))),0,.155,0,grp,false).receiveShadow=true;
      add(new T.Mesh(new T.BoxGeometry(.09,.36,.09).translate(0,.18,0),stone),0,.1,0,grp);
      add(new T.Mesh(new T.CylinderGeometry(.14,.07,.07,8),stone),0,.48,0,grp);
      grp.userData.jet=new T.Vector3(wx(b.x),.54,wz(b.y));
    }
    return grp;
  }
  const bmap=new Map(), bGroups=[]; let firstSync=true;
  function syncBuildings(){
    const live=new Set(state.S.b.map(b=>b.id));
    for(const [id,g] of bmap)if(!live.has(id)){scene.remove(g); bmap.delete(id); bGroups.splice(bGroups.indexOf(g),1); dust(g.position.x,g.position.z);}
    for(const b of state.S.b)if(!bmap.has(b.id)){const g=mkBuilding(b); if(firstSync)g.userData.born=-1e9; bmap.set(b.id,g); bGroups.push(g); scene.add(g);}
    firstSync=false;
  }

  /* ----- 工事中の現場：足場と、進み具合で高くなる骨組み ----- */
  const smap=new Map();
  const woodM=new T.MeshLambertMaterial({color:0x9a6a3a,flatShading:true}), frameM=new T.MeshLambertMaterial({color:0xd9c08a,flatShading:true}), tarpM=new T.MeshLambertMaterial({color:0x1d6a60,flatShading:true});
  function mkSite(){
    const grp=new T.Group(), post=new T.BoxGeometry(.05,.95,.05).translate(0,.475,0), beam=new T.BoxGeometry(.86,.04,.04);
    for(const [x,z] of [[-.4,-.36],[.4,-.36],[-.4,.36],[.4,.36]])add(new T.Mesh(post,woodM),x,0,z,grp);
    for(const y of [.4,.9])for(const z of [-.36,.36])add(new T.Mesh(beam,woodM),0,y,z,grp);
    const core=add(new T.Mesh(new T.BoxGeometry(.62,1,.5).translate(0,.5,0),frameM),0,0,0,grp); grp.userData.core=core;
    const flag=add(new T.Mesh(new T.BoxGeometry(.2,.13,.02),tarpM),.4,1.02,-.36,grp); grp.userData.flag=flag;
    return grp;
  }
  function syncSites(now){
    const live=new Set(state.S.sites.map(x=>x.id));
    for(const [id,g] of smap)if(!live.has(id)){scene.remove(g); smap.delete(id);}
    for(const st of state.S.sites){
      let g=smap.get(st.id); if(!g){g=mkSite(); smap.set(st.id,g); scene.add(g);}
      const at2=st.kind==='move'&&st.stage===1?st.to:st, k=st.done/st.need, grow=st.kind==='build'||(st.kind==='move'&&st.stage===1);
      g.position.set(wx(at2.x),0,wz(at2.y));
      g.userData.core.visible=grow; g.userData.core.scale.y=Math.max(.04,k*.8);
      g.userData.flag.rotation.y=Math.sin(now/400+st.id)*.5;
    }
  }

  /* ----- 空き地の目印・選択枠・足あと（地面に重ねる板） ----- */
  const lotCv=canvasOf(W*16,H*16), lotTex=texOf(lotCv);
  const lotMesh=add(new T.Mesh(new T.PlaneGeometry(W,H).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:lotTex,transparent:true,depthWrite:false,fog:false})),0,.02,0,scene,false);
  // いま建てられる建物が1つでもあるときだけ、空き地に目印を出す
  const canAfford=()=>Object.keys(BUILD).some(k=>{const n=count(state.S,k)+state.S.sites.filter(x=>x.kind==='build'&&x.type===k).length; return state.S.elem>=BUILD[k].cost&&n<BUILD[k].max&&!(k==='house'&&n>=advCap(state.S));});
  let lotOn=null;
  // 荒れ地と荒れた道の地面の汚れは、目印とは別の板に描く（目印は半透明、こちらはくっきり）
  const decCv=canvasOf(W*16,H*16), decTex=texOf(decCv);
  add(new T.Mesh(new T.PlaneGeometry(W,H).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:decTex,transparent:true,depthWrite:false})),0,.012,0,scene,false);
  function paintLots(){
    const gm=lotCv.getContext('2d'); gm.clearRect(0,0,lotCv.width,lotCv.height); const g=decCv.getContext('2d'); g.clearRect(0,0,decCv.width,decCv.height); const c='#f6e7a8'; lotOn=canAfford();
    for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){
      const ox=x*16, oy=y*16, wst=wasteAt(state.S,x,y);
      if(state.S.roughT&&state.S.roughT[wk(x,y)]){ // 荒れた道：ひび、穴、はみ出した草
        g.fillStyle='rgba(58,44,26,.3)'; g.fillRect(ox,oy,16,16);
        for(let i=0;i<3;i++){const hx=ox+1+(hash(x,y,i+280)*10|0), hy=oy+1+(hash(x,y,i+290)*10|0); P(g,'#3f3222',hx,hy,4,3); P(g,'#2c2318',hx+1,hy+1,2,1);}
        for(let i=0;i<5;i++){const hx=ox+1+(hash(x,y,i+300)*12|0), hy=oy+1+(hash(x,y,i+310)*12|0); P(g,'#6b5a3a',hx,hy,2+(hash(x,y,i+320)*3|0),1+(hash(x,y,i+330)*2|0)); P(g,'#4a3d28',hx+1,hy,1,1);}
        for(let i=0;i<4;i++){const hx=ox+(hash(x,y,i+340)*14|0), hy=oy+(hash(x,y,i+350)*14|0); P(g,'#4f8a3a',hx,hy,2,2); P(g,'#6cb052',hx+1,hy,1,1);}
        for(let i=0;i<6;i++)P(g,'#8f7a4e',ox+(hash(x,y,i+360)*16|0),oy+(hash(x,y,i+370)*16|0),1+(hash(x,y,i+380)*4|0),1);
      }
      if(wst){ // 荒れ地の地面：草むらは濃い緑、がれきと大岩は土がむき出し
        const base=wst==='grass'?'#3d7030':'#7a6a48', dot=wst==='grass'?'#2f5a26':'#63553a';
        for(let i=0;i<26;i++)P(g,hash(x,y,i+400)<.5?base:dot,ox+1+(hash(x,y,i+430)*13|0),oy+1+(hash(x,y,i+460)*13|0),1+(hash(x,y,i+490)*2|0),1+(hash(x,y,i+520)*2|0));
        continue;
      }
      if(!lotOn||!isLot(state.S.g,x,y)||at(state.S,x,y)||siteAt(state.S,x,y))continue;
      P(gm,c,ox+1,oy+1,3,1);P(gm,c,ox+1,oy+1,1,3);P(gm,c,ox+12,oy+1,3,1);P(gm,c,ox+14,oy+1,1,3);
      P(gm,c,ox+1,oy+14,3,1);P(gm,c,ox+1,oy+12,1,3);P(gm,c,ox+12,oy+14,3,1);P(gm,c,ox+14,oy+12,1,3);
    }
    lotTex.needsUpdate=true; decTex.needsUpdate=true; syncWaste();
  }
  /* ----- 荒れ地の小物：草むら・がれき・大岩（まとめて描く） ----- */
  const wObj=new T.Object3D(), wCol=new T.Color(), WMAX=1400;
  const wMat=()=>new T.MeshLambertMaterial({flatShading:true});
  const wBlade=new T.InstancedMesh(new T.ConeGeometry(.5,1,4).translate(0,.5,0),wMat(),WMAX), wBox=new T.InstancedMesh(new T.BoxGeometry(1,1,1).translate(0,.5,0),wMat(),WMAX), wRock=new T.InstancedMesh(new T.DodecahedronGeometry(.5,0).translate(0,.35,0),wMat(),300);
  for(const m of [wBlade,wBox,wRock]){m.frustumCulled=false; m.castShadow=true; m.receiveShadow=true; m.count=0; scene.add(m);}
  function syncWaste(){
    const n={b:0,x:0,r:0}, put=(m,k,px,pz,sx,sy,sz,ry,col,rz=0)=>{if(n[k]>=m.instanceMatrix.count)return; wObj.position.set(px,0,pz); wObj.rotation.set(0,ry,rz); wObj.scale.set(sx,sy,sz); wObj.updateMatrix(); m.setMatrixAt(n[k],wObj.matrix); m.setColorAt(n[k],wCol.set(col)); n[k]++;};
    for(const key in (state.S.waste||{})){
      const [x,y]=key.split(',').map(Number), k=state.S.waste[key], cx=wx(x), cz=wz(y), h=i=>hash(x,y,i+600), at2=i=>[cx+(h(i)-.5)*.74,cz+(h(i+40)-.5)*.7];
      if(k==='grass'){ for(let i=0;i<9;i++){const [px,pz]=at2(i); put(wBlade,'b',px,pz,.1+h(i+80)*.08,.26+h(i+90)*.3,.1+h(i+80)*.08,h(i+100)*6.28,h(i+110)<.5?'#4e9a3c':h(i+110)<.8?'#3b7d30':'#7fb64e',(h(i+120)-.5)*.3);}
        for(let i=0;i<2;i++){const [px,pz]=at2(i+20); put(wRock,'r',px,pz,.34,.26,.3,h(i+130)*6.28,'#3f8433');} }
      else if(k==='rubble'){ for(let i=0;i<6;i++){const [px,pz]=at2(i); put(wBox,'x',px,pz,.12+h(i+80)*.16,.07+h(i+90)*.12,.1+h(i+95)*.14,h(i+100)*6.28,h(i+110)<.45?'#9b968c':h(i+110)<.8?'#b8ad98':'#7d776d',(h(i+120)-.5)*.5);}
        put(wBox,'x',cx+(h(30)-.5)*.3,cz-.18,.55,.2+h(31)*.18,.1,(h(32)-.5)*.5,'#a89f8f'); put(wBox,'x',cx-.2,cz-.18,.14,.42,.1,(h(32)-.5)*.5,'#958d7f');   // 崩れた壁
        put(wBox,'x',cx+(h(33)-.5)*.3,cz+.16,.6,.035,.09,h(34)*3.14,'#7a5630',.12); put(wBlade,'b',cx+.26,cz+.2,.1,.24,.1,0,'#4e9a3c'); }
      else { put(wRock,'r',cx+(h(1)-.5)*.16,cz+(h(2)-.5)*.12,.72,.62+h(3)*.2,.64,h(4)*6.28,'#8b8f96'); put(wRock,'r',cx+.26,cz+.2,.3,.26,.28,h(5)*6.28,'#767a82'); put(wRock,'r',cx-.28,cz+.16,.22,.2,.22,h(6)*6.28,'#9a9ea6');
        put(wBlade,'b',cx-.3,cz-.2,.1,.3,.1,0,'#3b7d30'); put(wBlade,'b',cx+.3,cz-.24,.09,.22,.09,1,'#4e9a3c'); }
    }
    wBlade.count=n.b; wBox.count=n.x; wRock.count=n.r;
    for(const m of [wBlade,wBox,wRock]){m.instanceMatrix.needsUpdate=true; if(m.instanceColor)m.instanceColor.needsUpdate=true;}
  }
  const selMesh=add(new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:tex(16,16,g=>{P(g,'#f6e7a8',0,0,16,1);P(g,'#f6e7a8',0,15,16,1);P(g,'#f6e7a8',0,0,1,16);P(g,'#f6e7a8',15,0,1,16);P(g,'#c9a84c',1,1,14,1);P(g,'#c9a84c',1,14,14,1);P(g,'#c9a84c',1,1,1,14);P(g,'#c9a84c',14,1,1,14);g.fillStyle='rgba(246,231,168,.22)';g.fillRect(2,2,12,12);}),transparent:true,depthWrite:false,fog:false})),0,.03,0,scene,false);
  selMesh.visible=false;
  const trCv=canvasOf(W*32,H*32), trTex=texOf(trCv);
  const trMesh=add(new T.Mesh(new T.PlaneGeometry(W,H).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:trTex,transparent:true,depthWrite:false,fog:false})),0,.025,0,scene,false);
  trMesh.visible=false; let trTick=0;
  function paintTrails(){
    const g=trCv.getContext('2d'); g.clearRect(0,0,trCv.width,trCv.height); g.lineWidth=3; g.lineJoin='round'; g.lineCap='round';
    for(const a of state.S.advs){
      const tr=(state.S.phase==='day'&&a.trail.length>1)?a.trail:a.lastTrail; if(!tr||tr.length<2)continue;
      const o=((a.id%4)-1.5)*3; g.globalAlpha=.9;
      for(const [col,w] of [['#0a181199',5],[a.tunic,3]]){g.strokeStyle=col; g.lineWidth=w; g.beginPath(); tr.forEach((p,i)=>{const px=p.x*32+16+o, py=p.y*32+16+o; i?g.lineTo(px,py):g.moveTo(px,py);}); g.stroke();}
    }
    g.globalAlpha=1; trTex.needsUpdate=true;
  }

  /* ----- 冒険者（ドット絵の立て板。6コマ：正面の立ち・歩き2、背中の立ち・歩き2） ----- */
  const FW=14, FH=18;
  function paintWalker(g,a){
    g.clearRect(0,0,FW*6,FH);
    const skin=a.slow?'#8fb0e0':'#f1c89a', skinD=a.slow?'#7896c8':'#d9a878', hairD=shade(a.hair,.7), tunD=shade(a.tunic,.72), tunL=shade(a.tunic,1.25);
    for(let f=0;f<6;f++){
      const back=f>=3, st=f%3, ox=f*FW+1, oy=1, p=(c,x,y,w=1,h=1)=>P(g,c,ox+x,oy+y,w,h);
      // 足
      const l=st===1?[3,2]:st===2?[2,3]:[3,3];
      p('#4a3a2c',4,12,2,l[0]); p('#2a1e16',4,12+l[0],2,1); p('#4a3a2c',6,12,2,l[1]); p('#2a1e16',6,12+l[1],2,1);
      // 体
      p(a.tunic,3,7,6,5); p(tunD,3,11,6,1); p(tunD,2,7,1,4); p(tunD,9,7,1,4); p(skin,2,11); p(skin,9,11); p('#3a2a20',3,10,6,1);
      if(!back){p(tunL,5,7,2,1); p('#c9a84c',5,10,2,1);} else p(tunD,3,7,6,1);
      // 頭
      p(a.hair,3,0,6,1); p(a.hair,2,1,8,2);
      if(back){p(a.hair,2,3,8,4); p(hairD,2,6,8,1); p(hairD,5,2,2,1);}
      else {p(skin,3,3,6,4); p(skinD,3,6,6,1); p(a.hair,3,2,6,1); p(a.hair,2,3,1,3); p(a.hair,9,3,1,3); p(a.hair,3,3,1,1); p(a.hair,8,3,1,1); p('#1a1a1a',4,4,1,2); p('#1a1a1a',7,4,1,2);
        if(a.slow){p('#d6f0ff',10,2,1,2);} }
      // 装備
      if(a.wlv>0){p('#e4e4ee',10,4,1,6); p('#b4b4c4',11,5,1,5); p('#c9a84c',10,10,2,1);}
      if(a.alv>0&&!back){p('#9aa0b0',0,7,3,4); p('#c2c8d6',0,7,3,1); p('#c9a84c',1,8,1,2); p('#70768a',1,11,1,1);}
      if(a.alv>0&&back){p('#9aa0b0',4,8,4,3); p('#c9a84c',5,9,2,1);}
      if(a.doc){p('#f4f1e8',3,7,6,6); p('#d8d2c2',3,12,6,1); if(!back){p('#c0392b',5,8,2,1); p('#c0392b',5,8,1,3); p('#c0392b',6,8,1,3); p('#f4f1e8',5,8,2,3); p('#c0392b',5,9,2,1); p('#c0392b',5,8,1,1); p('#c0392b',6,10,1,1);} p('#7a5230',10,9,2,3);} // 医者：白い上着とかばん
      if(a.carp){p('#e8b828',2,0,8,2); p('#b88a18',1,2,10,1); p('#6b4426',10,5,1,6); p('#9aa0b0',9,4,3,2);} // 大工：黄色いかぶとと金づち
    }
    outline(g,FW*6,FH,'#231a14');
  }
  const bubTex={};
  // 吹き出しのアイコン（11×10のドット絵）
  const ICONS={
    heart:g=>{const c='#e0605a'; P(g,c,2,2,3,2);P(g,c,6,2,3,2);P(g,c,2,3,7,2);P(g,c,3,5,5,1);P(g,c,4,6,3,1);P(g,'#f6b0a8',3,2,1,1);},
    sparkle:g=>{const c='#d8a830'; P(g,c,5,1,1,6);P(g,c,2,4,7,1);P(g,c,4,3,3,3);P(g,'#fff3b0',5,4,1,1);},
    excl:g=>{const c='#c0503a'; P(g,c,5,1,2,4);P(g,c,5,6,2,1);},
    sweat:g=>{const c='#5a9ad8'; P(g,c,5,1,1,1);P(g,c,4,2,3,2);P(g,c,3,4,5,2);P(g,'#bfe0ff',4,4,1,1);},
    clock:g=>{const c='#3a4a6a'; P(g,c,3,1,5,1);P(g,c,2,2,1,4);P(g,c,8,2,1,4);P(g,c,3,6,5,1);P(g,'#fff',3,2,5,4);P(g,c,5,2,1,3);P(g,c,6,4,1,1);},
    sad:g=>{const c='#5a7ac8'; P(g,c,2,1,7,6);P(g,'#2a3a6a',4,3,1,1);P(g,'#2a3a6a',6,3,1,1);P(g,'#2a3a6a',4,5,3,1);P(g,'#bfe0ff',3,3,1,2);},
    talk:g=>{const c='#8a9a8a'; P(g,c,2,3,1,1);P(g,c,5,3,1,1);P(g,c,8,3,1,1);},
  };
  for(const k in ICONS)bubTex[k]=tex(11,10,(g,w,h)=>{P(g,'#f6efdc',1,0,9,7); P(g,'#f6efdc',0,1,11,5); P(g,'#f6efdc',4,7,3,1); P(g,'#f6efdc',5,8,1,1); ICONS[k](g); outline(g,w,h,'#231a14');});
  for(const k in MOOD)bubTex['m_'+k]=tex(44,40,g=>{g.fillStyle='#231a14'; g.beginPath(); g.roundRect(0,0,44,32,10); g.fill(); g.beginPath(); g.moveTo(15,30); g.lineTo(22,40); g.lineTo(29,30); g.fill(); g.fillStyle='#f6efdc'; g.beginPath(); g.roundRect(3,3,38,26,8); g.fill(); g.beginPath(); g.moveTo(18,28); g.lineTo(22,35); g.lineTo(26,28); g.fill();
    g.font='22px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.textAlign='center'; g.textBaseline='middle'; g.fillText(MOOD[k],22,17);},{soft:true});
  // 窓あかりの影：冒険者のシルエットを、近くの灯った窓それぞれと反対の向きへ地面に伸ばす（1人につき近い窓2つまで）
  const winGeo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2).translate(0,0,.5);
  {const uv=winGeo.attributes.uv, pos=winGeo.attributes.position; for(let i=0;i<uv.count;i++)uv.setXY(i,pos.getX(i)+.5,pos.getZ(i));}
  const winMat=map=>new T.ShaderMaterial({uniforms:{map:{value:map},fr:{value:new T.Vector2(0,1)},op:{value:0}},transparent:true,depthWrite:false,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D map;uniform vec2 fr;uniform float op;varying vec2 vUv;void main(){float u=fr.y>0.?vUv.x:1.-vUv.x;float a=texture2D(map,vec2(fr.x+u/6.,vUv.y)).a*op*(1.-.82*vUv.y);gl_FragColor=vec4(.02,.03,.09,a);}'});
  const walkers=new Map(), walkGeo=standGeo(FW,FH), walkX=crossGeo(FW,FH), bubGeo=new T.PlaneGeometry(11*U,10*U);
  function mkWalker(a){
    const c=canvasOf(FW*6,FH), t=texOf(c); t.repeat.set(1/6,1);
    const mesh=add(new T.Mesh(walkGeo,cut(t)),0,0,0); mesh.visible=false; addCaster(mesh,walkX,t);
    const bub=add(new T.Mesh(bubGeo,new T.MeshBasicMaterial({map:bubTex.talk,alphaTest:.5,side:T.DoubleSide,fog:false})),0,FH*U+.34,.02,mesh,false); bub.visible=false;
    const fs=[0,1].map(()=>{const m=new T.Mesh(winGeo,winMat(t)); m.visible=false; m.renderOrder=3; m.frustumCulled=false; scene.add(m); return m;});
    return {mesh,bub,c,t,fs,key:'',flip:1,back:false,rn:0};
  }
  function updWalkers(now){
    for(const a of state.S.advs.concat(state.S.carps,state.S.docs)){
      let w=walkers.get(a.id); if(!w){w=mkWalker(a); walkers.set(a.id,w);}
      const vis=!a.hidden&&state.S.phase==='day'; w.mesh.visible=vis; w.fs[0].visible=w.fs[1].visible=false; if(!vis)continue;
      const key=`${a.wlv>0}|${a.alv>0}|${a.slow}`; if(key!==w.key){w.key=key; paintWalker(w.c.getContext('2d'),a); w.t.needsUpdate=true;}
      const p=walkerTile(a), moving=p.moving&&state.speed>0;
      if(p.moving){if(p.dx<0)w.flip=-1; else if(p.dx>0)w.flip=1; if(p.dy<0)w.back=true; else if(p.dy>0||p.dx)w.back=false;} else w.back=false;
      const st=moving?1+((Math.floor(now/(a.slow?280:150))+a.id)%2):0;
      w.t.offset.x=((w.back?3:0)+st)/6;
      w.mesh.position.set(wx(p.x),0,wz(p.y)+.15+(a.id%50)*.004); w.mesh.scale.x=w.flip;
      // 灯った窓（正面・裏）のうち、光が届く側にいて近いもの2つを選ぶ
      let b1=null, b2=null; const px=w.mesh.position.x, pz=w.mesh.position.z;
      for(const g of bGroups){const u=g.userData; if(!u.gm||u.glow<.05)continue;
        for(const sd of [1,-1]){const dz=pz-(g.position.z+(sd>0?.4:-.32)), out=dz*sd; if(out<-.1||out>2.5)continue; // sd: 正面の窓か裏の窓か
          for(const ox of u.wins){const dx=px-(g.position.x+ox), d=Math.hypot(dx,dz); if(d>2.5)continue;
            const k=u.glow*(1-sm(.7,2.5,d))*Math.min(1,(out+.1)/.35)*(u.wins.length>1?.8:1); if(k<.03)continue; const e={k,dx,dz,d}; if(!b1||k>b1.k){b2=b1; b1=e;} else if(!b2||k>b2.k)b2=e;}}}
      [b1,b2].forEach((e,i)=>{if(!e)return; const m=w.fs[i]; m.visible=true; m.position.set(px,.036+i*.002,pz); m.rotation.y=Math.atan2(e.dx,e.dz); m.scale.set(FW*U,1,.8+e.d*.75);
        m.material.uniforms.fr.value.set(w.t.offset.x,w.flip); m.material.uniforms.op.value=e.k*.55;});
      // 計算側の反応（公園でハート、店できらきら…）を短い吹き出しにする
      if(a.react&&a.react.n!==w.rn){w.rn=a.react.n; a.bubble={kind:a.react.k,from:now,until:now+1600,mood:a.react.k.startsWith('m_')};}
      const b=a.bubble, on=b&&(now<b.until||(b.mood&&a.state==='walk'&&(a.goal==='castle'||a.goal==='clinic'))); w.bub.visible=!!on; // 帰りの顔は、城（か診療所）に着くまで出したまま
      if(on){if(w.bub.material.map!==(bubTex[b.kind]||bubTex.talk)){w.bub.material.map=bubTex[b.kind]||bubTex.talk; w.bub.material.needsUpdate=true;} const k=Math.min(1,(now-b.from)/160)*(b.mood?1.7:1); w.bub.scale.set(w.flip*k,k*(b.mood?1.25:1),1); w.bub.position.y=FH*U+.3+Math.sin(now/200)*.03;}
    }
  }

  /* ----- 粒（煙・きらめき・水しぶき・ほたる・かがり火） ----- */
  let ptScale=300;
  class Parts{
    constructor(n,additive){
      this.n=n; this.i=0; this.pos=new Float32Array(n*3); this.col=new Float32Array(n*4); this.size=new Float32Array(n);
      this.vel=new Float32Array(n*3); this.life=new Float32Array(n); this.max=new Float32Array(n); this.a0=new Float32Array(n); this.grav=new Float32Array(n); this.grow=new Float32Array(n);
      const g=new T.BufferGeometry(); g.setAttribute('position',new T.BufferAttribute(this.pos,3)); g.setAttribute('pcol',new T.BufferAttribute(this.col,4)); g.setAttribute('psize',new T.BufferAttribute(this.size,1)); this.g=g;
      this.mat=new T.ShaderMaterial({uniforms:{scale:{value:300}},transparent:true,depthWrite:false,blending:additive?T.AdditiveBlending:T.NormalBlending,
        vertexShader:'attribute vec4 pcol;attribute float psize;uniform float scale;varying vec4 vC;void main(){vC=pcol;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=psize*scale/-mv.z;gl_Position=projectionMatrix*mv;}',
        fragmentShader:'varying vec4 vC;void main(){gl_FragColor=vC;\n#include <colorspace_fragment>\n}'});
      this.pts=new T.Points(g,this.mat); this.pts.frustumCulled=false; scene.add(this.pts);
    }
    spawn(x,y,z,vx,vy,vz,life,size,r,g,b,a,grav=0,grow=0){
      const i=this.i; this.i=(i+1)%this.n;
      this.pos.set([x,y,z],i*3); this.vel.set([vx,vy,vz],i*3); this.col.set([r,g,b,0],i*4);
      this.life[i]=this.max[i]=life; this.size[i]=size; this.a0[i]=a; this.grav[i]=grav; this.grow[i]=grow;
    }
    update(dt){
      const {pos,vel,col,size,life,max,a0,grav,grow,n}=this;
      for(let i=0;i<n;i++){
        if(life[i]<=0)continue; life[i]-=dt;
        if(life[i]<=0){size[i]=0; col[i*4+3]=0; continue;}
        vel[i*3+1]-=grav[i]*dt; pos[i*3]+=vel[i*3]*dt; pos[i*3+1]+=vel[i*3+1]*dt; pos[i*3+2]+=vel[i*3+2]*dt; size[i]+=grow[i]*dt;
        const k=1-life[i]/max[i]; col[i*4+3]=a0[i]*Math.min(1,k*6)*Math.min(1,(1-k)*2.2);
      }
      this.g.attributes.position.needsUpdate=true; this.g.attributes.pcol.needsUpdate=true; this.g.attributes.psize.needsUpdate=true;
      this.mat.uniforms.scale.value=ptScale;
    }
  }
  const soft=new Parts(500,false), glow=new Parts(700,true);
  const rnd=(a,b)=>a+Math.random()*(b-a);
  function sparkle(x,z){for(let i=0;i<34;i++)glow.spawn(x+rnd(-.45,.45),rnd(.05,.9),z+rnd(-.4,.4),rnd(-.15,.15),rnd(.5,1.3),rnd(-.1,.1),rnd(.7,1.4),rnd(.06,.11),i%2?1.9:1.5,i%2?1.6:1.05,i%2?.8:.3,.95,.25,-.02);}
  function dust(x,z){for(let i=0;i<26;i++)soft.spawn(x+rnd(-.4,.4),rnd(.05,.5),z+rnd(-.35,.35),rnd(-.5,.5),rnd(.2,.7),rnd(-.3,.3),rnd(.6,1.2),rnd(.14,.24),.72,.66,.56,.6,.3,.25);}

  /* ----- 朝もやと光の筋 ----- */
  const mistTex=tex(128,64,g=>{for(let i=0;i<22;i++){const an=hash(i,1,7)*6.283, rr=Math.sqrt(hash(i,2,7)), x=64+Math.cos(an)*rr*34, y=32+Math.sin(an)*rr*12, r=10+hash(i,3,7)*12, gr=g.createRadialGradient(x,y,0,x,y,r); gr.addColorStop(0,'rgba(255,255,255,.34)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,128,64);}},{soft:true});
  const mistMat=new T.MeshBasicMaterial({map:mistTex,transparent:true,opacity:0,depthWrite:false,fog:false});
  const WHITE=new T.Color(0xffffff), mists=[]; for(let i=0;i<8;i++){const m=add(new T.Mesh(new T.PlaneGeometry(9+hash(i,4,4)*4,4.5).rotateX(-Math.PI/2),mistMat),-15+i*4.2,1.25+i*.03,-5.5+hash(i,5,5)*10,scene,false); m.userData.v=.12+hash(i,6,6)*.2; mists.push(m);}
  const RAYS=5, rayPos=new Float32Array(RAYS*18), rayUv=new Float32Array(RAYS*12);
  for(let i=0;i<RAYS;i++)rayUv.set([0,0,1,0,1,1, 0,0,1,1,0,1],i*12);
  const rayGeo=new T.BufferGeometry(); rayGeo.setAttribute('position',new T.BufferAttribute(rayPos,3)); rayGeo.setAttribute('uv',new T.BufferAttribute(rayUv,2));
  const rayMat=new T.ShaderMaterial({uniforms:{col:{value:new T.Color()},op:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 col;uniform float op;varying vec2 vUv;void main(){float a=sin(vUv.x*3.1416);a*=a*smoothstep(0.,.25,vUv.y)*smoothstep(1.,.5,vUv.y);gl_FragColor=vec4(col*op*a,1.);\n#include <colorspace_fragment>\n}'});
  const rays=new T.Mesh(rayGeo,rayMat); rays.frustumCulled=false; scene.add(rays);
  const rayAnchor=[[-6,2.5,.8],[-1.5,-2.5,1.1],[2.5,3,.6],[6.5,-.5,.9],[-8.5,-3,.7]];
  const vA=new T.Vector3(), vB=new T.Vector3(), vW=new T.Vector3(), vV=new T.Vector3();
  function updRays(dir,now){
    cam.getWorldDirection(vV); vW.crossVectors(dir,vV).normalize();
    for(let i=0;i<RAYS;i++){
      const a=rayAnchor[i], w=a[2]*(1+.08*Math.sin(now/2300+i*2));
      vA.set(a[0]+Math.sin(now/7000+i)*.4,0,a[1]).addScaledVector(dir,-1.5); vB.copy(vA).addScaledVector(dir,15);
      const o=i*18, q=(k,v,s)=>{rayPos[o+k*3]=v.x+vW.x*w*s; rayPos[o+k*3+1]=v.y+vW.y*w*s; rayPos[o+k*3+2]=v.z+vW.z*w*s;};
      q(0,vA,-1); q(1,vA,1); q(2,vB,1); q(3,vA,-1); q(4,vB,1); q(5,vB,-1);
    }
    rayGeo.attributes.position.needsUpdate=true;
  }

  /* ----- 時刻ごとの空気（太陽の色と強さ、空の色、霧、にじみ、色味） ----- */
  const KEYS=[
    // 時刻, 太陽色, 太陽の強さ, 空の環境光, 地面の環境光, 環境光の強さ, 霧の色, 霧の近/遠, にじみ, 色味
    [360, 0xff8a52,2.3, 0xa69ce0,0x565078,1.75, 0xd9b6b0,47,62, .42,  0xffe8dc],
    [420, 0xffb878,2.6, 0xb6bee4,0x66604e,1.55, 0xeed2b2,48,62, .36, 0xfff0e0],
    [540, 0xffeed2,2.35, 0xc4d8f2,0x707a4e,1.5,  0xd6e4ea,49,61, .24, 0xffffff],
    [780, 0xffffff,2.35, 0xcfe4ff,0x74824e,1.5,  0xd8e8f0,50,62, .2,  0xffffff],
    [960, 0xffe4b4,2.35, 0xcbd6ee,0x74744e,1.45, 0xead9ba,49,61, .26, 0xfff4e4],
    [1050,0xff9a52,2.5, 0xb894b0,0x54404c,1.35, 0xe4a684,48,61, .4, 0xffe4d0],
    [1100,0xe0625a,1.5, 0x7a6eb0,0x34304e,1.3,  0x8a6a8e,47,61, .5,  0xeedcf4],
    [1125,0x7a6ac0,.6,  0x5a5ea8,0x262a48,1.3,  0x3e3c6a,47,61, .58,  0xdcdcff],
    [1160,0x86a2ff,1.55,0x5364b4,0x222a4a,1.5, 0x232b52,47,61, .62, 0xd4dcff],
    [1200,0x86a2ff,1.55,0x5364b4,0x222a4a,1.5, 0x232b52,47,61, .62, 0xd4dcff],
  ].map(k=>({t:k[0],sun:new T.Color(k[1]),sunI:k[2],sky:new T.Color(k[3]),gnd:new T.Color(k[4]),hemiI:k[5],fog:new T.Color(k[6]),fn:k[7],ff:k[8],bloom:k[9],tint:new T.Color(k[10])}));
  const cur={sun:new T.Color(),sky:new T.Color(),gnd:new T.Color(),fog:new T.Color(),tint:new T.Color(),sunI:0,hemiI:0,fn:50,ff:61,bloom:.3,dir:new T.Vector3(0,1,.5),init:false};
  const tg={sun:new T.Color(),sky:new T.Color(),gnd:new T.Color(),fog:new T.Color(),tint:new T.Color(),dir:new T.Vector3()};
  const sm=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a))); return k*k*(3-2*k);};
  function updEnv(t,dt){
    let i=0; while(i<KEYS.length-2&&t>=KEYS[i+1].t)i++; const a=KEYS[i], b=KEYS[i+1], k=Math.max(0,Math.min(1,(t-a.t)/(b.t-a.t)));
    for(const c of ['sun','sky','gnd','fog','tint'])tg[c].lerpColors(a[c],b[c],k);
    const L=(x,y)=>x+(y-x)*k;
    if(t<1125){const an=Math.max(.02,Math.min(1,(t-345)/780))*Math.PI; tg.dir.set(Math.cos(an),Math.sin(an)*.95+.2,-.34);} else tg.dir.set(-.5,.9,-.3);
    tg.dir.normalize();
    const s=cur.init?1-Math.exp(-dt*4):1; cur.init=true;
    for(const c of ['sun','sky','gnd','fog','tint'])cur[c].lerp(tg[c],s);
    cur.sunI+=(L(a.sunI,b.sunI)-cur.sunI)*s; cur.hemiI+=(L(a.hemiI,b.hemiI)-cur.hemiI)*s; cur.fn+=(L(a.fn,b.fn)-cur.fn)*s; cur.ff+=(L(a.ff,b.ff)-cur.ff)*s; cur.bloom+=(L(a.bloom,b.bloom)-cur.bloom)*s;
    cur.dir.lerp(tg.dir,s).normalize();
    sun.color.copy(cur.sun); sun.intensity=cur.sunI; sun.position.copy(cur.dir).multiplyScalar(48);
    hemi.color.copy(cur.sky); hemi.groundColor.copy(cur.gnd); hemi.intensity=cur.hemiI;
    fill.color.copy(cur.sun).lerp(cur.sky,.45); fill.intensity=cur.sunI*.8+.35;
    scene.fog.color.copy(cur.fog); scene.fog.near=cur.fn; scene.fog.far=cur.ff; scene.background.copy(cur.fog);
  }

  /* ----- 仕上げ：ジオラマ風のぼかし（上下）、光のにじみ、色味と周辺減光 ----- */
  const rt=new T.WebGLRenderTarget(4,4,{type:T.HalfFloatType,samples:4});
  const composer=new EC.EffectComposer(renderer,rt);
  composer.addPass(new RP.RenderPass(scene,cam));
  const Tilt={uniforms:{tDiffuse:{value:null},dir:{value:new T.Vector2(1,0)},res:{value:new T.Vector2(1,1)},focus:{value:.5},range:{value:.25},amt:{value:1.5}},
    vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform sampler2D tDiffuse;uniform vec2 dir;uniform vec2 res;uniform float focus;uniform float range;uniform float amt;varying vec2 vUv;void main(){float b=smoothstep(range,range+.3,abs(vUv.y-focus))*amt;vec4 c=vec4(0.);float tw=0.;for(int i=-4;i<=4;i++){float w=exp(-float(i*i)/9.);c+=texture2D(tDiffuse,vUv+dir*float(i)*b/res)*w;tw+=w;}gl_FragColor=c/tw;}'};
  const tiltH=new SP.ShaderPass(Tilt), tiltV=new SP.ShaderPass(Tilt); tiltV.uniforms.dir.value.set(0,1);
  const bloom=new UB.UnrealBloomPass(new T.Vector2(256,256),.3,.4,.92);
  const grade=new SP.ShaderPass({uniforms:{tDiffuse:{value:null},tint:{value:new T.Color(1,1,1)},sat:{value:1.12},vig:{value:.34}},
    vertexShader:Tilt.vertexShader,
    fragmentShader:'uniform sampler2D tDiffuse;uniform vec3 tint;uniform float sat;uniform float vig;varying vec2 vUv;void main(){vec4 c=texture2D(tDiffuse,vUv);float l=dot(c.rgb,vec3(.2126,.7152,.0722));c.rgb=mix(vec3(l),c.rgb,sat)*tint;vec2 p=(vUv-.5)*vec2(1.,.82);c.rgb*=1.-vig*smoothstep(.3,.8,length(p)*1.3);gl_FragColor=c;}'});
  composer.addPass(tiltH); composer.addPass(tiltV); composer.addPass(bloom); composer.addPass(grade); composer.addPass(new OP.OutputPass());

  const ray=new T.Raycaster(), ndc=new T.Vector2(), gplane=new T.Plane(new T.Vector3(0,1,0),0), hp=new T.Vector3(), pv=new T.Vector3();
  // 拡大縮小と移動。zoom=1 で町の横幅がちょうど収まる。縦長の画面では最初から寄っておく
  let zoom=null, baseFov=FOV, wideFit=false, minZoom=1;
  // 広い画面：右のパネル（約430px）を除いた左側に、城壁の内側がちょうど収まる拡大にして、町をその真ん中に寄せる
  function fitWide(w,h){
    const vis=w-120, need=W+1.5; // 町の横幅（マス）＋少しの余白。窓は必要なときだけ開くので、町は画面の真ん中に
    const span=2*DIST*Math.tan(baseFov*Math.PI/360)*(w/h); // zoom=1で見える横幅（マス）
    zoom=Math.max(.55,Math.min(1.6,span*(vis/w)/need)); minZoom=Math.min(1,zoom); applyFov();
    tgt.x=0; tgt.z=.2;
  }
  const wideMQ=matchMedia('(min-width:1180px) and (min-height:520px)');
  function applyFov(){cam.fov=2*Math.atan(Math.tan(baseFov*Math.PI/360)/zoom)*180/Math.PI; cam.updateProjectionMatrix(); ptScale=cv.clientHeight*renderer.getPixelRatio()*.5/Math.tan(cam.fov*Math.PI/360);}
  function clampTgt(){tgt.x=Math.max(-W/2+1,Math.min(W/2-1,tgt.x)); tgt.z=Math.max(-H/2,Math.min(H/2+2,tgt.z));}
  function groundAt(px,py){const r=cv.getBoundingClientRect(); ndc.set(px/r.width*2-1,1-py/r.height*2); placeCam(performance.now()); cam.updateMatrixWorld(); ray.setFromCamera(ndc,cam); return ray.ray.intersectPlane(gplane,new T.Vector3());}
  function zoomBy(f,px,py){
    const max=wideMQ.matches?3:4, z1=Math.max(wideMQ.matches?minZoom:1,Math.min(max,zoom*f)); if(z1===zoom)return;
    const a=groundAt(px,py); zoom=z1; applyFov(); const b=groundAt(px,py);
    if(a&&b){tgt.x+=a.x-b.x; tgt.z+=a.z-b.z;} clampTgt();
  }
  function panBy(dx,dy){const h=cv.clientHeight, k=2*DIST*Math.tan(cam.fov*Math.PI/360)/h; tgt.x-=dx*k; tgt.z-=dy*k/Math.sin(PITCH); clampTgt();}
  function resize(){
    const w=cv.clientWidth, h=cv.clientHeight; if(!w||!h)return;
    const dpr=state.lite?1:Math.min(window.devicePixelRatio||1,wideMQ.matches?2:1.5); // 画面いっぱいに描くスマホは、解像度を少し抑えて軽くする
    renderer.setPixelRatio(dpr); renderer.setSize(w,h,false); composer.setPixelRatio(dpr); composer.setSize(w,h);
    // 画面が16:10より縦長のときは、町の横幅が収まるように画角を広げる（カメラは引かない＝霧のかかり方が変わらない）
    cam.aspect=w/h; baseFov=2*Math.atan(Math.tan(FOV*Math.PI/360)*Math.max(1,1.6/(w/h)))*180/Math.PI;
    if(zoom===null){zoom=w/h<1?2.1:1; if(zoom>1)tgt.z=1.2;}
    applyFov();
    if(wideMQ.matches&&!wideFit){wideFit=true; fitWide(w,h);}
    for(const p of [tiltH,tiltV]){p.uniforms.res.value.set(w*dpr,h*dpr); p.uniforms.amt.value=h*dpr/300;}
    torchA.castShadow=torchB.castShadow=!state.lite;
  }
  new ResizeObserver(resize).observe(cv); resize();

  /* ----- タップ判定 ----- */
  function pick(e){
    const r=cv.getBoundingClientRect(), mx=e.clientX-r.left, my=e.clientY-r.top;
    if(state.S.phase==='day'){
      pv.set(tgt.x,0,tgt.z).project(cam); const p0x=pv.x; pv.set(tgt.x+1,0,tgt.z).project(cam); const tile=Math.abs(pv.x-p0x)/2*r.width;
      let hit=null, hd=Math.max(18,tile*.75);
      for(const a of state.S.advs){if(a.hidden)continue; const w=walkers.get(a.id); if(!w||!w.mesh.visible)continue; pv.copy(w.mesh.position); pv.y+=.5; pv.project(cam); const d=Math.hypot((pv.x+1)/2*r.width-mx,(1-pv.y)/2*r.height-my); if(d<hd){hd=d; hit=a;}}
      if(hit)return {adv:hit};
      for(const c of state.S.carps){if(c.hidden)continue; const w=walkers.get(c.id); if(!w||!w.mesh.visible)continue; pv.copy(w.mesh.position); pv.y+=.5; pv.project(cam); const d=Math.hypot((pv.x+1)/2*r.width-mx,(1-pv.y)/2*r.height-my); if(d<hd){hd=d; hit=c;}}
      if(hit)return {carp:hit};
    }
    ndc.set(mx/r.width*2-1,1-my/r.height*2); ray.setFromCamera(ndc,cam);
    // 窓あかりの光だまり（地面の板）や影だけの板は、隣の空き地のタップを奪うので当たり判定から外す
    for(const h of ray.intersectObjects(bGroups,true)){if(h.point.y<.06||h.object.material.colorWrite===false)continue; let o=h.object; while(o&&o.userData.bid===undefined)o=o.parent; const b=o&&state.S.b.find(b=>b.id===o.userData.bid); if(b)return {x:b.x,y:b.y};}
    if(ray.ray.intersectPlane(gplane,hp))return {x:Math.floor(hp.x+W/2),y:Math.floor(hp.z+H/2)};
    return null;
  }

  /* ----- 毎フレーム ----- */
  let smokeAcc=0, flyAcc=0, torchAcc=0, jetAcc=0;
  function draw(now,dt){
    birdOut+=(birdWant-birdOut)*Math.min(1,dt*7); bird.position.z=.12+.3*birdOut; bird.position.y=.98+(birdOut>.5?Math.abs(Math.sin(now/140))*.04:0); bird.visible=birdOut>.05;
    {const m=state.S.t%60, h=(state.S.t/60)%12; hand1.rotation.z=-m/60*Math.PI*2; hand2.rotation.z=-h/12*Math.PI*2;}
    if(state.baseDirty){syncBuildings(); paintLots(); state.baseDirty=false;} else if(canAfford()!==lotOn)paintLots();
    syncSites(now);
    for(const f of state.S.fx)sparkle(wx(f.x),wz(f.y)); state.S.fx.length=0;
    const t=state.S.t; placeCam(now); updEnv(t,dt);
    const night=Math.max(sm(1060,1130,t),1-sm(350,395,t)), amb=1-.62*night;
    lotMesh.material.opacity=.34*(1-.7*night); // 空き地の目印は控えめに。夜はさらに沈める
    // 建物：建設時のぽよん、窓のあかり
    for(const g of bGroups){
      const u=g.userData, age=(now-u.born)/520;
      if(age<1){const c=1.70158, k=age-1, e=1+(c+1)*k*k*k+c*k*k; g.scale.set(.6+.4*e,Math.max(.05,e),.6+.4*e);} else g.scale.set(1,1,1);
      if(u.gm){const on=t>=1062+u.stag*55||t<366+u.stag*42; u.glow+=((on?1:0)-u.glow)*Math.min(1,dt*3); u.gm.opacity=u.glow*(.92+.08*Math.sin(now/170+u.stag*40)); u.pm.opacity=u.glow*.62*night;}
      if(u.water){u.water.offset.x=now/5200; u.water.offset.y=Math.sin(now/1700)*.08;}
    }
    updCastle(now);
    {const on=t>=1058||t<372; castleGlow.userData.g=(castleGlow.userData.g||0)+((on?1:0)-(castleGlow.userData.g||0))*Math.min(1,dt*3); castleGlow.opacity=castleGlow.userData.g;}
    // 空き地の目印と選択枠
    lotMesh.material.opacity=(.3+.16*Math.sin(now/400))*(1-.6*night);
    const s=state.sel&&(state.sel.kind==='lot'||state.sel.kind==='building'||state.sel.kind==='site'||state.sel.kind==='road'); selMesh.visible=!!s; if(s){selMesh.position.set(wx(state.sel.x),.03,wz(state.sel.y)); selMesh.material.opacity=.8+.2*Math.sin(now/180);}
    trMesh.visible=state.showTrails; if(state.showTrails&&(trTick++%8===0))paintTrails();
    updWalkers(now);
    // 木と旗のゆれ
    if(!still)treePose(innerSet,now);
    flagTex.offset.x=(Math.floor(now/220)%3)/3;
    // 粒
    const morning=1-sm(470,560,t), evening=sm(990,1060,t), smokeOn=Math.max(morning,evening);
    smokeAcc+=dt; if(smokeAcc>.22){smokeAcc=0; if(smokeOn>.05)for(const g of bGroups){const p=g.userData.smoke; if(p&&Math.random()<smokeOn)for(let k=0;k<2;k++)soft.spawn(p.x+rnd(-.03,.03),p.y,p.z,rnd(.08,.2),rnd(.22,.4),rnd(-.03,.03),rnd(2,3.2),rnd(.07,.1),.92*amb,.92*amb,.97*amb,.5,-.02,.045);}}
    jetAcc+=dt; if(jetAcc>.05){jetAcc=0; for(const g of bGroups){const p=g.userData.jet; if(!p)continue; const a=Math.random()*6.283, v=rnd(.12,.3), c=.5+amb*.9; glow.spawn(p.x,p.y,p.z,Math.cos(a)*v,rnd(.45,.8),Math.sin(a)*v,rnd(.5,.75),.065,.55*c,.8*c,1*c,.75,2.6,0);}}
    torchAcc+=dt; if(torchAcc>.045){torchAcc=0; if(night>.08)for(const p of torches)glow.spawn(p[0]+rnd(-.04,.04),p[1],p[2]+rnd(-.04,.04),rnd(-.05,.05),rnd(.3,.6),0,rnd(.25,.45),rnd(.09,.14),2.4*night,1.1*night,.3*night,.9,0,-.12);}
    flyAcc+=dt; if(flyAcc>.16){flyAcc=0; if(night>.6&&trees.length&&t>=1000){const m=trees[Math.random()*trees.length|0]; glow.spawn(m.x+rnd(-.8,.8),rnd(.2,1.1),m.z+rnd(-.5,.8),rnd(-.12,.12),rnd(-.04,.08),rnd(-.1,.1),rnd(2.5,4.5),.075,1.3,1.9,.5,.9,0,0);}}
    soft.update(dt); glow.update(dt);
    const fl=.82+.1*Math.sin(now/90)+.08*Math.sin(now/37); torchA.intensity=9*night*fl; torchB.intensity=7*night*(1.64-fl);
    torchA.shadow.autoUpdate=torchB.shadow.autoUpdate=night>.02;
    // もやと光の筋
    const mist=Math.max(1-sm(375,480,t),sm(1120,1180,t)*.4);
    mistMat.opacity=mist*.34; mistMat.color.copy(cur.fog).lerp(WHITE,.35);
    if(mist>.01)for(const m of mists){m.position.x+=m.userData.v*dt; if(m.position.x>17)m.position.x=-17;}
    const rayK=Math.max(sm(352,380,t)*(1-sm(470,570,t)),sm(960,1010,t)*(1-sm(1060,1100,t))*.8);
    rays.visible=rayK>.01; if(rays.visible){updRays(cur.dir,now); rayMat.uniforms.col.value.copy(cur.sun); rayMat.uniforms.op.value=rayK*(state.lite?.045:.075);}
    // 描く
    if(state.lite)renderer.render(scene,cam);
    else {bloom.strength=cur.bloom; grade.uniforms.tint.value.copy(cur.tint); composer.render(dt);}
  }
  const sp=new T.Vector3();
  function screenOf(a){const w=walkers.get(a.id); if(!w||!w.mesh.visible)return null; sp.copy(w.mesh.position); sp.y+=FH*U+.55; sp.project(cam); return {x:(sp.x+1)/2*cv.clientWidth, y:(1-sp.y)/2*cv.clientHeight};}
  function tileScreen(x,y){sp.set(wx(x),0,wz(y)).project(cam); const r=cv.getBoundingClientRect(); return {x:r.left+(sp.x+1)/2*r.width, y:r.top+(1-sp.y)/2*r.height};} // 開発用：マスの中心の画面位置
  return {draw,pick,resize,screenOf,panBy,zoomBy,tileScreen,towerScreen,towerFoot,secTalk};
}

/*VOICE-START*/
