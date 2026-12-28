// 台本（timed.json）どおりに3Dの場面を動かす共通部分。動画ごとに書きかえない。
// どの秒を渡しても同じ絵になる（renderAt(秒)）。1コマずつ撮って動画にする。
import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {ITEMS,SETS,person,pot,mat,mesh,box,ball,V,seeded} from './parts.js';

const Q=new URLSearchParams(location.search),SLUG=Q.get('ep'),RES=+(Q.get('q')||1),AA=Q.get('aa')!=='0',W=1080,H=1920;
const T=await (await fetch(`/videos/${SLUG}/out/timed.json`)).json(),SC=T.scenes;
await document.fonts.load('900 40px JP');
try{const r=await fetch(`/videos/${SLUG}/items.js`,{method:'HEAD'});if(r.ok)Object.assign(ITEMS,(await import(`/videos/${SLUG}/items.js`)).default)}catch(e){throw new Error('items.js: '+e.message)}
document.documentElement.style.setProperty('--accent',T.accent);

const canvas=document.getElementById('c');
const renderer=new THREE.WebGLRenderer({canvas,antialias:AA,preserveDrawingBuffer:true});
renderer.setPixelRatio(RES);renderer.setSize(W,H,false);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(32,W/H,.1,60);
scene.environment=new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(),.04).texture;scene.environmentIntensity=.45;
const hemi=new THREE.HemisphereLight(0xffffff,0xd8c8b0,.65);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffffff,2.2);sun.position.set(2.6,6,5);sun.castShadow=true;const SM=+Q.get('sm')||(RES<1?512:2048);sun.shadow.mapSize.set(SM,SM);
Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-3,near:1,far:18});sun.shadow.radius=6;sun.shadow.bias=-.0005;scene.add(sun);

const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),lerp=(a,b,k)=>a+(b-a)*k;
const E={io:x=>{x=clamp(x);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2},out:x=>1-Math.pow(1-clamp(x),3),in:x=>clamp(x)**2,lin:x=>clamp(x),
 back:x=>{x=clamp(x);return 1+2.7*Math.pow(x-1,3)+1.7*Math.pow(x-1,2)},bounce:x=>{x=clamp(x);return x<.6?(x/.6)**2:1-.16*Math.sin((x-.6)/.4*Math.PI)}};
const problems=[];const die=m=>{throw new Error(m)};

// ---- 部屋 ----
const rooms={};
function room(name){if(rooms[name])return rooms[name];SETS[name]||die(`部屋「${name}」はありません。使えるのは ${Object.keys(SETS).join(' / ')}`);
 const g=new THREE.Group();g.visible=false;scene.add(g);return rooms[name]={g,name,...SETS[name](g,{})}}

// ---- 物の動き: 値ごとに「いつからいつまで、どこへ」を並べておき、秒を渡すと計算する ----
const objs=[],byId={},fx=[],labels=[],counts=[],events=[];
class Obj{constructor(id,g,h){this.id=id;this.g=g;this.h=h;this.tr={x:[],y:[],z:[],s:[],r:[],tilt:[]};this.base={x:0,y:0,z:0,s:0,r:0,tilt:0};scene.add(g);objs.push(this)}
 val(p,t){let v=this.base[p];for(const q of this.tr[p]){if(t<q.t0)break;v=t>=q.t1?q.b:lerp(q.a,q.b,E[q.e]((t-q.t0)/(q.t1-q.t0)))}return v}
 to(p,t0,d,b,e='io'){const a=this.val(p,t0);const L=this.tr[p];while(L.length&&L[L.length-1].t0>=t0)L.pop();L.push({t0,t1:t0+Math.max(d,.001),a,b,e})}
 set(p,t,b){this.to(p,t,0,b,'lin')}
 pos(t){return V(this.val('x',t),this.val('y',t),this.val('z',t))}}
const size=g=>{const b=new THREE.Box3().setFromObject(g);return b.max.y-b.min.y};
function make(id,kind,o){const g=new THREE.Group(),inner=new THREE.Group();g.add(inner);let P=null;
 if(T.cast[kind]){P=person(inner,{seed:objs.length*1.3,...T.cast[kind]})}else{ITEMS[kind]||die(`部品「${kind}」はありません。使えるのは ${Object.keys(ITEMS).join(' / ')}（人は cast に書く）`);ITEMS[kind](inner,o||{})}
 const ob=new Obj(id,g,P?P.height:size(inner));ob.kind=kind;ob.inner=inner;ob.P=P;if(P){ob.gest=[];ob.walks=[];ob.talks=[];ob.nods=[]}byId[id]=ob;return ob}
const find=(id,s)=>byId[id]||die(`場面「${s.id}」: 「${id}」がまだ画面に出ていません（先に show する）`);

// ---- 台本を動きに変える ----
let cur=null,rowN={};const shots=[];
const slot=(R,at,s)=>{if(Array.isArray(at))return V(at[0],at[1]??R.top,at[2]??0);if(R.slots[at])return V(R.slots[at][0],R.top,R.slots[at][1]);die(`場面「${s.id}」: 置き場所「${at}」はありません。使えるのは ${Object.keys(R.slots).join(' / ')} / row`)};
const live=new Set();
for(const [i,s] of SC.entries()){
 const R=room(s.set||(cur&&s.keep?cur.name:null)||T.set),t0=s.start,cut=!cur||R!==cur;s.R=R;
 if(R.main==='pot'&&!R.obj){const g=new THREE.Group();const p=pot(g);R.obj=new Obj('pot',g,.62);R.obj.pot=p;R.obj.kind='pot';byId.pot=R.obj;R.obj.base={...R.obj.base,x:R.mainPos.x,y:R.mainPos.y,z:R.mainPos.z,s:1};R.obj.cols=[];R.obj.room=R}
 if(!s.keep||cut){for(const o of live){o.to('s',cut?t0:t0-.12,cut?0:.22,0,'in');o.dead=true;if(byId[o.id]===o)delete byId[o.id]}live.clear();if(R.obj&&R.obj.val('s',t0)<1)R.obj.to('s',t0,.3,1,'back')}
 cur=R;const rows=s.acts.filter(a=>a.do==='show'&&a.at==='row');let ri=0;
 for(const a of s.acts){const t=a.t,d=a.do;events.push({t,do:d,scene:s.id});
  if(d==='show'||d==='reveal'){const kind=a.item||a.who||die(`場面「${s.id}」: ${d} には item か who が必要です`);const o=make(a.id||kind,kind,a);live.add(o);o.scene=s.id;
   let p;if(a.at==='row'){const n=rows.length,per=n>5?Math.ceil(n/2):n,r=Math.floor(ri/per),inr=Math.min(per,n-r*per),c=ri%per;p=V(inr>1?lerp(-R.row.w/2,R.row.w/2,c/(inr-1)):0,R.top,R.row.z+r*R.row.dz);ri++}else p=slot(R,a.at||'center',s);
   const sc=a.size??(a.at==='row'&&rows.length>4?.58:rows.length>3?.76:1);
   if(d==='reveal'){if(R.obj){R.obj.to('s',t-.1,.25,0,'in')}const c=R.main?V(0,R.top+.03,.15):p;o.base={...o.base,x:c.x,y:c.y,z:c.z};o.to('s',t+.05,.55,a.size??1.35,'back');o.to('r',t+.05,1.2,Math.PI*2,'out');o.spin=true;fx.push({kind:'burst',t:t+.05,p:c.clone().add(V(0,.3,0))});fx.push({kind:'confetti',t:t+.1,p:c.clone().add(V(0,.6,0))})}
   else if(a.from){const w=a.sec||1.1,x=a.from==='left'?-2.4:2.4;o.base={...o.base,x,y:p.y,z:p.z,s:sc,r:o.P?(x<0?1.4:-1.4):0};o.tr.s.unshift({t0:-1,t1:t-.001,a:0,b:0,e:'lin'},{t0:t-.001,t1:t,a:0,b:sc,e:'lin'});o.to('x',t,w,p.x,'out');if(o.P){o.walks.push([t,t+w]);o.to('r',t+w-.15,.35,a.face??0)}}
   else{const h=o.P?0:.75;o.base={...o.base,x:p.x,y:p.y+h,z:p.z};o.to('s',t,.28,sc,'back');if(h)o.to('y',t+.06,.42,p.y,'bounce')}
   if(a.face!=null&&!a.from)o.to('r',t,.01,a.face);if(o.P&&a.pose)o.gest.push({t,to:a.pose})}
  else if(d==='drop'){const pt=byId.pot,n=a.count||1,hold=a.hold??.45;pt||die(`場面「${s.id}」: drop は kitchen（鍋のある部屋）で使います`);
   for(let k=0;k<n;k++){const items=Array.isArray(a.item)?a.item:[a.item],kind=items[k%items.length];const o=make('drop'+objs.length,kind,a),tt=t+k*(a.gap??.14),x=(k-(n-1)/2)*(n>1?.72/Math.max(1,n-1):0),top=pt.base.y+.76;
    o.base={...o.base,x,y:top-.12,z:pt.base.z+.12};o.to('s',tt,.26,n>1?.72:1,'back');o.to('y',tt,.3,top,'out');const f=tt+hold,hit=f+.42;o.to('y',f,.42,pt.base.y+.3,'in');o.to('tilt',f,.42,k%2?.9:-.9,'in');o.to('s',f+.3,.2,0,'in');o.to('x',f,.42,x*.55);fx.push({kind:'splash',t:hit,p:V(x*.7,pt.base.y+.5,pt.base.z+.05)});
    // 入れたものは、小さくなって鍋の中に浮かび続ける
    if(a.float!==false){const q=pt.floats||(pt.floats=[]);const ang=q.length*2.4,rr=.16+.17*((q.length*.618)%1);const m=make('fl'+objs.length,kind,{...a,cooked:true});m.pot=pt;m.kind='float';m.rel=[Math.cos(ang)*rr,.35,Math.sin(ang)*rr*.95];m.base={...m.base,tilt:.35,r:ang};m.to('s',hit+.15,.45,.34,'back');m.ph=q.length;q.push(m)}
    if(k===n-1&&a.color)pt.cols.push({t:hit,c:new THREE.Color(a.color)})}}
  else if(d==='hide'){const o=find(a.id||a.item||a.who,s);o.to('s',t,.25,0,'in');live.delete(o)}
  else if(d==='move'||d==='walk'){const o=find(a.id||a.item||a.who,s),p=byId[a.to]?byId[a.to].pos(t).add(V(a.side??.6,0,.1)):slot(R,a.to,s),w=a.sec||(d==='walk'?1.2:.7),x=o.val('x',t);if(a.size)o.to('s',t,w,a.size);o.to('x',t,w,p.x);o.to('z',t,w,p.z);if(d==='walk'&&o.P){o.walks.push([t,t+w]);o.to('r',t,.25,p.x>x?1.35:-1.35);o.to('r',t+w-.1,.3,a.face??0)}else{const y=o.val('y',t);o.to('y',t,w/2,Math.max(y,p.y)+.35,'out');o.to('y',t+w/2,w/2,p.y,'in')}}
  else if(d==='give'){const o=find(a.item||a.id,s),A=find(a.who,s),B=find(a.to,s),hand=(P,q)=>P.pos(q).add(V(P.pos(q).x<0?.3:-.3,.72,.3));for(const P of [A,B])if(P.P)P.gest.push({t:P===A?t:t+.5,to:'hold'});const p=hand(A,t),q=hand(B,t+1);
   for(const [c,v] of [['x',p.x],['y',p.y],['z',p.z]])o.to(c,t,.35,v);o.to('s',t,.35,.6);o.to('x',t+.5,.6,q.x);o.to('z',t+.5,.6,q.z);o.to('y',t+.5,.3,p.y+.25,'out');o.to('y',t+.8,.3,q.y,'in');A.P&&A.to('r',t,.3,q.x>p.x?.6:-.6);B.P&&B.to('r',t,.3,q.x>p.x?-.6:.6)}
  else if(d==='gesture'){const o=find(a.who,s);o.P||die(`「${a.who}」は人ではないので gesture できません`);if(a.pose==='nod'||a.pose==='shake')o.nods.push({t,k:a.pose});else o.gest.push({t,to:a.pose})}
  else if(d==='say'){const o=find(a.who,s),e=t+(a.sec||Math.max(1.1,a.text.length*.16));if(o.P)o.talks.push([t,e]);labels.push({t,e:Math.min(e+.4,t0+s.len),o,text:a.text,cls:'bub',dy:.1})}
  else if(d==='label'){labels.push({t,e:a.sec?t+a.sec:t0+s.len,o:byId[a.to],p:byId[a.to]?null:slot(R,a.to||'center',s),text:a.text,cls:(a.color||'')+(a.big?' big':''),dy:a.up??.12,below:a.below})}
  else if(d==='bars'){const n=a.bars.length,mx=a.max||Math.max(...a.bars.map(b=>b.value)),gp=a.gap??.9;a.bars.forEach((b,k)=>{const g=new THREE.Group();const bw=Math.min(.5,1.5/n);box(bw,1,bw,.05,mat(b.color??[0xe35d5b,0x2a9d8f,0x457b9d,0xe9a23b][k%4],{roughness:.35}),V(0,.5,0),g);const o=new Obj('bar'+k,g,1);o.kind='bar';o.bar=true;live.add(o);byId['bar'+k]=o;const x=(k-(n-1)/2)*(1.75/n);o.base={...o.base,x,y:R.top,z:.1};const h=Math.max(.02,b.value/mx*(a.height??1.05));o.barH=h;o.to('s',t+k*gp,.7,1,'back');events.push({t:t+k*gp,do:'bars',scene:s.id});
    labels.push({t:t+k*gp+.35,e:t0+s.len,o,text:b.text??String(b.value),cls:'big '+(b.cls||'w'),dy:.1});labels.push({t:t+k*gp,e:t0+s.len,p:V(x,R.top,.5),text:b.label,cls:'',dy:-.12})})}
  else if(d==='grid'){const n=a.n,per=a.per||Math.ceil(Math.sqrt(n*1.3)),c=slot(R,a.at||'center',s),sc=a.size??.3,st=a.step??.17;for(let k=0;k<n;k++){const o=make((a.id||a.item)+'_g'+k,a.item,{...a});live.add(o);const r=Math.floor(k/per);o.base={...o.base,x:c.x+((k%per)-(per-1)/2)*st,y:c.y,z:c.z-r*st*.9+.3};o.to('s',t+k*(a.gap??.05),.25,sc,'back')}const h=new Obj(a.id||a.item+'s',new THREE.Group(),sc*.55+Math.ceil(n/per)*st*.32);h.kind='grid';h.base={...h.base,x:c.x,y:c.y,z:c.z,s:1};byId[h.id]=h;live.add(h)}
  else if(d==='count'){const n=a.sec||3;counts.push({t,n});for(let k=1;k<n;k++)events.push({t:t+k,do:'count',scene:s.id})}
  else if(d==='stir'){const pt=byId.pot;(pt.stirs||(pt.stirs=[])).push([t,t+(a.sec||2)])}
  else if(d==='confetti')fx.push({kind:'confetti',t,p:R.focus.clone().add(V(0,.5,.3))});
  else if(d==='shake'){const o=find(a.id||a.item||a.who,s);(o.shakes||(o.shakes=[])).push(t)}
  else die(`場面「${s.id}」: 動き「${d}」はありません`)}
 // ---- カメラ割り: 台本の cam（1つでも並びでも可）。書かなければ自動。4.2秒より長い場面は自動でカットを足す ----
 const AUTO=['front','right','near','left'];let cams=s.cam?(Array.isArray(s.cam)?s.cam:[s.cam]):[AUTO[i%4]];
 const need=Math.max(1,Math.ceil(s.len/4.2));while(cams.length<need)cams.push(cams[cams.length-1]==='near'?'front':'near');
 const L=s.len/cams.length;cams.forEach((c,k)=>{let at=t0+k*L;if(k){const near=s.acts.map(a=>a.t-.05).filter(x=>Math.abs(x-at)<L*.4).sort((x,y)=>Math.abs(x-at)-Math.abs(y-at))[0];if(near)at=near}const o=typeof c==='string'?{view:c}:c;shots.push({t:at,o,s,R});events.push({t:at,do:'cam',scene:s.id})})}
shots.sort((a,b)=>a.t-b.t);shots.forEach((q,i)=>q.e=shots[i+1]?shots[i+1].t:T.total);
if(byId.pot||rooms.kitchen?.obj){const p=rooms.kitchen.obj;p.cols.unshift({t:-9,c:new THREE.Color(0xdfeef0)})}
const spoon=new THREE.Group();{const m=mat(0xb77a45);const l=mesh(new THREE.CapsuleGeometry(.028,.85,6,12),m,V(0,.45,0),spoon);ball(.08,m,V(0,0,0),spoon,[1,.5,1]);scene.add(spoon);spoon.visible=false}

// ---- カメラ ----
const VIEW={front:[0,0,1],near:[.1,.05,.84],left:[-.5,.02,1],right:[.5,.02,1],high:[0,.32,1.05],low:[.12,-.12,.95],far:[0,.05,1.22]};
const cd=v=>VIEW[v]||die(`カメラ「${v}」はありません。使えるのは ${Object.keys(VIEW).join(' / ')}`);shots.forEach(q=>cd(q.o.view||'front'));
function cam(t){let q=shots[0];for(const s of shots)if(t>=s.t)q=s;const k=(t-q.t)/Math.max(.1,q.e-q.t),v=cd(q.o.view||'front'),R=q.R,sg=v[0]>=0?-1:1;
 const f=R.focus.clone();const o=q.o.on&&objs.filter(o=>o.id===q.o.on&&o.val('s',t)>.05).pop();if(o){const p=o.pos(t);f.lerp(V(p.x,p.y+o.h*(o.P?.62:.5),p.z),v[2]<1||q.o.zoom?.85:.5)}
 const yaw=v[0]+sg*.13*(E.io(k)-.5),pit=R.pitch+v[1]+.02*Math.sin(t*.7),dist=R.dist*v[2]*(q.o.zoom||1)*lerp(1.03,.93,E.io(k));
 camera.position.set(f.x+Math.sin(yaw)*Math.cos(pit)*dist,f.y+Math.sin(pit)*dist,f.z+Math.cos(yaw)*Math.cos(pit)*dist);camera.lookAt(f.x,f.y+.02,f.z);camera.updateMatrixWorld();return q}

// ---- 湯気・しぶき・紙ふぶき ----
const puffT=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,2,32,32,32);r.addColorStop(0,'rgba(255,255,255,.75)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})();
const steam=[...Array(9)].map((_,i)=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:puffT,transparent:true,depthWrite:false}));scene.add(s);s.userData={x:(i%3-1)*.24,ph:i/9,z:((i*7)%3-1)*.15};return s});
const rnd=seeded(77),pool=[...Array(70)].map((_,i)=>{const m=mesh(new THREE.PlaneGeometry(.075,.05),new THREE.MeshBasicMaterial({color:[0xff5a5f,0xffd23f,0x2ec4b6,0x4d8df6,0xff9f1c,0xb07cf0][i%6],side:THREE.DoubleSide}),null,scene);m.castShadow=false;m.visible=false;return {m,a:rnd()*6.283,v:.9+rnd()*1.6,u:1.6+rnd()*1.7,r:rnd()*9}});
const drops=[...Array(48)].map((_,i)=>{const m=mesh(new THREE.SphereGeometry(.024,10,8),new THREE.MeshStandardMaterial({roughness:.2}),null,scene);m.visible=false;return {m,a:i*2.4,v:.3+rnd()*.55,u:1.0+rnd()*1.1}});
const rays=mesh(new THREE.CircleGeometry(4.5,64),new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,map:(()=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.translate(256,256);for(let i=0;i<16;i++){g.fillStyle=i%2?'rgba(255,214,70,.0)':'rgba(255,214,70,.75)';g.beginPath();g.moveTo(0,0);g.arc(0,0,256,i/16*6.283,(i+1)/16*6.283);g.fill()}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t})()}),V(0,0,-1.25),scene);rays.castShadow=rays.receiveShadow=false;rays.visible=false;
const GR=3.6;
function effects(t,R,potObj){
 const on=potObj&&potObj.val('s',t)>.6;steam.forEach(s=>{const k=(t*.42+s.userData.ph)%1;s.visible=!!on;if(on){s.position.set(potObj.base.x+s.userData.x+Math.sin(t*1.4+s.userData.ph*9)*.06,potObj.base.y+.62+k*.85,potObj.base.z+s.userData.z);s.scale.setScalar(.2+k*.42);s.material.opacity=.75*Math.sin(k*Math.PI)}});
 pool.forEach(q=>q.m.visible=false);drops.forEach(q=>q.m.visible=false);rays.visible=false;let di=0;
 for(const f of fx){const u=t-f.t;if(u<0)continue;
  if(f.kind==='confetti'&&u<2.6)for(const q of pool){const y=q.u*u*1.25-GR*.42*u*u;q.m.visible=true;q.m.position.set(f.p.x+Math.cos(q.a)*q.v*u*.8,f.p.y+y,f.p.z+Math.sin(q.a)*q.v*u*.5);q.m.rotation.set(q.r+u*7,q.r*2+u*5,u*3);q.m.scale.setScalar(clamp((2.6-u)/.5))}
  if(f.kind==='splash'&&u<.75)for(let k=0;k<12&&di<drops.length;k++){const q=drops[di++];q.m.visible=true;q.m.material.color.copy(potObj?potObj.pot.lm.color:new THREE.Color(0xffffff));q.m.position.set(f.p.x+Math.cos(q.a)*q.v*u,f.p.y+q.u*u-GR*.75*u*u,f.p.z+Math.sin(q.a)*q.v*u);q.m.scale.setScalar(1.2*(1-u/.8))}
  if(f.kind==='burst'&&R.main){const sc=fxScene(f.t);if(t<sc){rays.visible=true;rays.position.set(0,f.p.y+.1,-1.3);rays.rotation.z=t*.25;rays.scale.setScalar(E.back(u/.5));rays.material.opacity=.95}}}}
const fxScene=t=>{let e=T.total;for(let i=0;i<SC.length;i++)if(t>=SC[i].start-.2&&t<SC[i].start+SC[i].len){e=SC[i].start+SC[i].len;for(let j=i+1;j<SC.length&&SC[j].keep;j++)e=SC[j].start+SC[j].len}return e};

// ---- 文字 ----
const $=id=>document.getElementById(id),headEl=$('head'),capEl=$('cap'),labsEl=$('labs'),cardEl=$('card'),folEl=$('follow'),cntEl=$('count');
cardEl.innerHTML=`<div class="ch">出典</div>${T.citation.text}<div class="warn">${T.citation.note||''}</div><div class="small">音声：${T.credit}</div>`;folEl.textContent=T.button;
const fit=(s,b,w=960)=>{let u=0;for(const c of s)u+=c.charCodeAt(0)>255?1:.58;return Math.min(b,Math.floor((w-62)/u))};
let hi=-1;const caps=SC.flatMap((s,i)=>s.id==='cite'?[]:s.caps.map((c,k)=>({t:k?c.t:s.start,text:c.text,s})));caps.forEach((c,i)=>{const n=caps[i+1];const cnt=counts.find(q=>q.t>=c.t&&q.t<c.s.start+c.s.len);c.e=Math.min(n&&SC.indexOf(n.s)-SC.indexOf(c.s)<=1?n.t:c.s.start+c.s.len,cnt?cnt.t:1e9)});
labels.forEach(l=>{l.el=document.createElement('div');l.el.className='lab '+l.cls;l.el.textContent=l.text;{const b=l.cls.includes('big')?92:l.cls.includes('bub')?52:46;l.el.style.fontSize=Math.min(...l.text.split('\n').map(q=>fit(q,b,980)))+'px'}labsEl.appendChild(l.el);l.w=0});
const face=(o,t)=>{const s=o.val('s',t),p=o.pos(t);const c=p.clone().add(V(0,1.98*.66*s,0)),e=c.clone().add(V(0,.34*.66*s,0));c.project(camera);e.project(camera);const cx=(c.x+1)/2*W,cy=(1-c.y)/2*H,r=cy-(1-e.y)/2*H;return {n:'「'+o.id+'」の顔',x:cx-r*.8,y:cy-r*.7,w:r*1.6,h:r*1.5}};
const overlay=(t,i)=>{const s=SC[i],u=t-s.start,cite=s.id==='cite',out=s.id==='outro';
 if(hi!==i){hi=i;headEl.innerHTML=cite?'':(s.head||[]).map((l,j)=>`<span class="ln${j===(s.hl??-1)?' hl':''}" style="font-size:${fit(l,j===s.hl?108:84)}px">${l}</span>`).join('')}
 const same=i>0&&JSON.stringify(SC[i-1].head)===JSON.stringify(s.head);
 [...headEl.children].forEach((e,j)=>{const d=(j===s.hl&&s.hlAt!=null)?s.hlAt:.03+.1*j,q=(i===0||same)&&!(j===s.hl&&s.hlAt!=null)?1:E.back((u-d)/.32);e.style.transform=`scale(${Math.max(0,q)})`;e.style.opacity=q>0?1:0});
 const c=caps.find(c=>t>=c.t&&t<c.e);capEl.textContent=c?c.text:'';
 const ci=cite?E.out(u/.4):out?1-E.out(u/.3):0;cardEl.style.opacity=ci;cardEl.style.transform=`translateY(${(1-ci)*(cite?260:-200)}px)`;canvas.style.filter=ci>0?`blur(${8*ci}px)`:'none';
 const f=out?E.back((u-.7)/.4):0;folEl.style.opacity=f>0?1:0;folEl.style.transform=`translateX(-50%) scale(${Math.max(0,f)*(1+.04*Math.sin(t*6))})`;
 const q=counts.find(q=>t>=q.t&&t<q.t+q.n);cntEl.style.opacity=q?1:0;if(q){const v=t-q.t,k=v%1;cntEl.firstChild.textContent=q.n-Math.floor(v);cntEl.style.background=`conic-gradient(#d62f3c ${(1-k)*360}deg,rgba(255,255,255,.55) 0)`;cntEl.style.transform=`scale(${1+.18*(1-E.out(k/.3))})`}
 // ラベル: 物の上に出し、画面の外と重なりを自動でよける
 const vis=[];for(const l of labels){const on=t>=l.t&&t<l.e&&!cite&&!out&&(!l.o||l.o.val('s',t)>.05);l.el.style.opacity=on?1:0;if(!on)continue;l.w||(l.w=l.el.offsetWidth,l.hh=l.el.offsetHeight);
  const p=l.o?l.o.pos(t).add(V(0,(l.o.bar?l.o.barH*l.o.val('s',t):l.o.h*l.o.val('s',t))+l.dy,0)):l.p.clone().add(V(0,l.dy,0));p.project(camera);
  const k=E.back((t-l.t)/.32)*(t>l.e-.15&&l.cls.includes('bub')?clamp((l.e-t)/.15):1);let x=(p.x+1)/2*W-l.w/2,y=(1-p.y)/2*H-(l.dy<0?0:l.hh+(l.cls.includes('bub')?34:0));x=clamp(x,40,W-40-l.w);y=clamp(y,545,1310-l.hh);if(l.o&&l.o.P){const f=face(l.o,t);if(y+l.hh>f.y-6&&y<f.y+f.h)y=l.cls.includes('bub')&&f.y-l.hh-30>530?f.y-l.hh-30:f.y+f.h+30;l.el.classList.toggle('under',y>f.y)}vis.push({l,x,y,k})}
 vis.sort((a,b)=>a.l.t-b.l.t);for(let n=0;n<4;n++)for(let a=0;a<vis.length;a++)for(let b=0;b<a;b++){const A=vis[a],B=vis[b],ox=Math.min(A.x+A.l.w,B.x+B.l.w)-Math.max(A.x,B.x),oy=Math.min(A.y+A.l.hh,B.y+B.l.hh)-Math.max(A.y,B.y);if(ox>0&&oy>-10){const dn=B.y+B.l.hh+12,up=B.y-A.l.hh-12;A.y=(A.y>=B.y&&dn+A.l.hh<1310)||up<545?dn:up}}
 vis.forEach(v=>{v.l.el.style.left=v.x+'px';v.l.el.style.top=v.y+'px';v.l.el.style.transform=`scale(${Math.max(0,v.k)})`})};

// ---- 1コマ描く ----
const tmp=new THREE.Color();
window.renderAt=t=>{let i=0;SC.forEach((s,k)=>{if(t>=s.start)i=k});const q=cam(t),R=SC[i].R;Object.values(rooms).forEach(r=>r.g.visible=r===R);
 scene.background=tmp.set(R.bg).clone();scene.fog=null;let po=null;
 for(const o of objs){if(o.pot&&o.kind==='float')continue;const s=o.val('s',t),v=s>.004&&(!o.room||o.room===R);o.g.visible=v;if(!v)continue;o.g.position.set(o.val('x',t),o.val('y',t),o.val('z',t));if(o.bar)o.g.scale.set(1,Math.max(.01,s*o.barH),1);else o.g.scale.setScalar(s);
  let r=o.val('r',t),tl=o.val('tilt',t);if(o.spin)r+=.16*Math.sin(t*1.5);else if(!o.P&&!o.bar&&o.kind!=='pot'&&o.kind!=='grid'){r+=.14*Math.sin(t*1.7+o.g.id);tl+=.03*Math.sin(t*2.3+o.g.id)}
  (o.shakes||[]).forEach(q=>{const u=t-q;if(u>0&&u<.6)tl+=.22*Math.sin(u*42)*(1-u/.6)});o.g.rotation.set(0,r,tl);o.inner?.userData.tick?.(t);
  if(o.P){let a='idle',b='idle',k=1;for(const g of o.gest)if(t>=g.t){a=b;b=g.to;k=E.io((t-g.t)/.35)}const n=o.nods.find(n=>t>=n.t&&t<n.t+1);const w=o.walks.find(w=>t>=w[0]&&t<w[1]);const sw=w?Math.min(1,(t-w[0])/.15,(w[1]-t)/.15):0;o.P.apply(t,{from:a,to:b,k,walk:sw,talk:o.talks.some(w=>t>=w[0]&&t<w[1]),nod:n&&n.k==='nod'?1-(t-n.t):0,shake:n&&n.k==='shake'?1-(t-n.t):0})}
  if(o.kind==='pot'){po=o;o.pot.tick(t);const c=o.pot.lm.color;c.copy(o.cols[0].c);for(const k of o.cols)if(t>=k.t)c.lerp(k.c,E.io((t-k.t)/.8))}}
 spoon.visible=false;let sp=0;if(po){const st=(po.stirs||[]).find(s=>t>=s[0]&&t<s[1]);if(st){const e=Math.min(1,(t-st[0])/.3,(st[1]-t)/.3),a=t*4.2;spoon.visible=true;spoon.position.set(Math.cos(a)*.26,po.base.y+.4+(1-E.out(e))*1.4,po.base.z+Math.sin(a)*.24);spoon.rotation.set(.25*Math.sin(a),0,-.35*Math.cos(a)-.15)}for(const s of po.stirs||[])sp+=clamp(t-s[0],0,s[1]-s[0])}
 for(const o of objs)if(o.kind==='float'){const s=o.val('s',t);o.g.visible=!!po&&s>.004;if(o.g.visible){const a=sp*2.2+t*.12,[x,y,z]=o.rel,c=Math.cos(a),n=Math.sin(a);o.g.position.set(po.base.x+x*c+z*n,po.base.y+y+.012*Math.sin(t*2.6+o.ph),po.base.z-x*n+z*c);o.g.scale.setScalar(s*po.val('s',t));o.g.rotation.set(.25*Math.sin(t*1.9+o.ph),o.base.r+a,o.base.tilt)}}
 effects(t,R,po);overlay(t,i);renderer.render(scene,camera);return q.o.view};

// ---- 自動チェック用: いまの画面の状態を返す ----
const small=document.createElement('canvas');small.width=108;small.height=192;const sg=small.getContext('2d',{willReadFrequently:true});
window.probe=t=>{renderAt(t);sg.drawImage(canvas,0,0,108,192);const px=sg.getImageData(0,50,108,84).data;const g=[];for(let i=0;i<px.length;i+=4)g.push((px[i]*3+px[i+1]*6+px[i+2])/10|0);
 const rect=(e,n)=>{const r=e.getBoundingClientRect();return {n,x:r.left,y:r.top,w:r.width,h:r.height}};const vis=e=>+getComputedStyle(e).opacity>.5;const R=[];
 [...headEl.children].filter(vis).forEach(e=>R.push(rect(e,'見出し「'+e.textContent+'」')));labels.filter(l=>vis(l.el)).forEach(l=>R.push(rect(l.el,'ラベル「'+l.text.replace(/\n/g,' ')+'」')));if(capEl.textContent)R.push(rect(capEl,'字幕'));if(vis(folEl))R.push(rect(folEl,'フォローボタン'));
 for(const o of objs)if(o.P&&o.g.visible&&o.val('s',t)>.9&&!o.walks.some(w=>t<w[1]))R.push({...face(o,t),face:1});
 const off=[];for(const o of objs){if(!o.g.visible||o.kind==='float'||o.kind==='pot'||o.kind==='grid'||/_g\d+$/.test(o.id)||o.walks?.some(w=>t<w[1]))continue;if(o.val('s',t)<.3)continue;const p=o.pos(t).add(V(0,o.h*.5,0)).project(camera);const y=(1-p.y)/2*H;if(Math.abs(p.x)>.86||y<430||y>1400)off.push(o.id)}
 let i=0;SC.forEach((s,k)=>{if(t>=s.start)i=k});return {t,scene:SC[i].id,gray:g,rects:R,off,cap:capEl.textContent,count:vis(cntEl)}};
window.INFO={total:T.total,events:events.sort((a,b)=>a.t-b.t),scenes:SC.map(s=>({id:s.id,start:s.start,len:s.len}))};
window.TOTAL=T.total;renderAt(0);window.READY=true;
