// 部品集: 小物・人・部屋。動画ごとの台本（script.json）から名前で呼び出す。
// 小物は「床に置いた状態」で作る（原点 = 底の中央、正面 = +z、大きさの目安 = 高さ 0.5）。
// 新しい小物が要るときは videos/<slug>/items.js に同じ形で足す（例は README）。
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const cache={};
export const mat=(c,o={})=>{const k=c+JSON.stringify(o);return cache[k]??=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.55,metalness:0},o))};
export function mesh(g,m,p,parent){const o=new THREE.Mesh(g,m);o.castShadow=o.receiveShadow=true;if(p)o.position.copy(p);if(parent)parent.add(o);return o}
export const box=(w,h,d,r,m,p,parent)=>mesh(new RoundedBoxGeometry(w,h,d,4,Math.min(r,w/2.01,h/2.01,d/2.01)),m,p,parent);
export const ball=(r,m,p,parent,s)=>{const o=mesh(new THREE.SphereGeometry(r,32,24),m,p,parent);if(s)o.scale.set(...s);return o};
export const cyl=(a,b,h,m,p,parent,n=36)=>mesh(new THREE.CylinderGeometry(a,b,h,n),m,p,parent);
export const lathe=(pts,m,p,parent)=>mesh(new THREE.LatheGeometry(pts.map(q=>new THREE.Vector2(...q)),48),m,p,parent);
export function limb(a,b,r,m,parent){const d=b.clone().sub(a),L=d.length();const o=mesh(new THREE.CapsuleGeometry(r,Math.max(L,.01),8,16),m,a.clone().add(b).multiplyScalar(.5),parent);o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return o}
export const tube=(pts,r,m,parent,n=32)=>mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q=>V(...q))),n,r,12),m,null,parent);
export const seeded=s=>()=>{s=(s*16807)%2147483647;return s/2147483647};
const G=()=>new THREE.Group();
const dbl={side:THREE.DoubleSide};
// 文字の板（看板・札など）
export function textTex(text,{w=512,h=256,bg='#ffffff',fg='#111111',size=120}={}){
 const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,w,h);g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';
 const ls=String(text).split('\n');let s=size;for(;s>20;s-=4){g.font=`900 ${s}px JP`;if(Math.max(...ls.map(l=>g.measureText(l).width))<w*.88&&ls.length*s*1.2<h*.95)break}
 ls.forEach((l,i)=>g.fillText(l,w/2,h/2+(i-(ls.length-1)/2)*s*1.2));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}
function bowl(g,r,h,out,rim){lathe([[0,.02],[r*.45,.02],[r*.5,0],[r*.55,.03],[r*.85,h*.5],[r,h],[r*.95,h],[r*.8,h*.52],[r*.5,.07],[0,.06]],mat(out,{roughness:.3,...dbl}),null,g);
 if(rim){const t=mesh(new THREE.TorusGeometry(r*.93,.014,10,48),mat(rim),V(0,h*.78,0),g);t.rotation.x=Math.PI/2}}
const leaf=(w,h,m,parent,p,rx,ry)=>{const s=new THREE.Shape();s.moveTo(0,0);s.bezierCurveTo(w,h*.25,w*.9,h*.9,0,h);s.bezierCurveTo(-w*.9,h*.9,-w,h*.25,0,0);
 const ge=new THREE.ShapeGeometry(s,16),a=ge.attributes.position;for(let i=0;i<a.count;i++){const x=a.getX(i),y=a.getY(i);a.setZ(i,-x*x/w*.9-y*y/h*.35)}ge.computeVertexNormals();
 const o=mesh(ge,m,p,parent);o.rotation.order='YXZ';o.rotation.set(rx,ry,0);return o};

export const ITEMS={
 // ---- 食べ物 ----
 beef(g,o={}){const mt=o.cooked?0x7d4526:0xa81f2a;for(const [x,y,z,a] of [[-.17,.17,0,.1],[.17,.17,.02,-.12],[0,.43,-.02,.05]]){const s=G();s.position.set(x,y,z);s.rotation.set(Math.PI/2-.12,0,a);g.add(s);
   cyl(.185,.185,.12,mat(0xf0cfae,{roughness:.4}),null,s);cyl(.158,.158,.128,mat(mt,{roughness:.35}),null,s);for(let k=0;k<6;k++){const q=k/6*6.283+.3;const f=box(.1,.131,.012,.005,mat(0xf0cfae),V(Math.cos(q)*.108,0,Math.sin(q)*.108),s);f.rotation.y=-q}
   cyl(.058,.058,.142,mat(0xfff0d8),null,s);cyl(.028,.028,.15,mat(0xd98f80),null,s)}},
 peanut(g){const m=mat(0xc98a3e,{roughness:.8}),d=mat(0x9a6426,{roughness:.8});
  for(const [x,y,z,r] of [[-.14,.13,.05,1.25],[.15,.13,.08,-1.0],[.02,.33,0,.35]]){const s=G();s.position.set(x,y,z);s.rotation.z=r;g.add(s);
   lathe([[0,-.23],[.07,-.215],[.118,-.15],[.118,-.09],[.082,-.01],[.082,.02],[.108,.09],[.108,.15],[.06,.21],[0,.225]],m,null,s);
   for(let k=0;k<8;k++){const q=k/8*6.283,c=Math.cos(q),n=Math.sin(q);tube([[c*.075,-.21,n*.075],[c*.12,-.12,n*.12],[c*.084,0,n*.084],[c*.11,.12,n*.11],[c*.062,.205,n*.062]],.006,d,s,14)}for(const y of [-.16,-.08,.07,.14]){const R=y<0?(y<-.1?.116:.114):(y>.1?.11:.102);const t=mesh(new THREE.TorusGeometry(R,.005,6,28),d,V(0,y,0),s);t.rotation.x=Math.PI/2}}},
 rice(g){bowl(g,.3,.22,0x4b86a8,0xffffff);ball(.265,mat(0xf5e3b8),V(0,.17,0),g,[1,.8,1]);const r=seeded(5);for(let i=0;i<110;i++){const a=r()*6.283,b=r()*1.35;const o=mesh(new THREE.CapsuleGeometry(.012,.026,4,8),mat(i%3?0xfff6dc:0xe2bb74),V(Math.cos(a)*Math.sin(b)*.268,.17+Math.cos(b)*.216,Math.sin(a)*Math.sin(b)*.268),g);o.rotation.set(r()*3,r()*3,r()*3)}},
 annatto(g){const s=G();s.position.set(-.06,.24,0);s.rotation.z=.3;g.add(s);const pod=mat(0x9c1f2b,{roughness:.6}),seed=mat(0xe2321f,{roughness:.35});
  ball(.24,pod,null,s,[.72,1,.5]);ball(.2,mat(0xf0b7a0),V(0,0,.055),s,[.66,.95,.42]);const r=seeded(3);
  for(let i=0;i<34;i++){const a=r()*6.283,q=Math.sqrt(r());ball(.03,seed,V(Math.cos(a)*q*.095,Math.sin(a)*q*.15,.135-q*q*.03),s)}
  for(let i=0;i<44;i++){const a=i/44*6.283;const p=V(Math.cos(a)*.17,Math.sin(a)*.235,(i%3-1)*.03);limb(p,p.clone().multiplyScalar(1.2),.006,pod,s)}
  for(let i=0;i<8;i++)ball(.032,seed,V(.13+(i%4)*.07,.032,.06+(i>3?.08:0)+(i%2)*.03),g)},
 bananaflower(g){const m=mat(0x8f2a5e,{roughness:.4}),m2=mat(0xb8457c,{roughness:.4,...dbl});const s=G();s.position.y=.02;s.rotation.z=-.12;g.add(s);
  lathe([[0,0],[.07,.02],[.15,.1],[.185,.22],[.16,.38],[.09,.52],[.03,.6],[0,.62]],m,null,s);
  leaf(.17,.5,m2,s,V(-.1,.06,.12),-.35,-.7);leaf(.15,.46,mat(0xa23a6c,{roughness:.4,...dbl}),s,V(.09,.05,.13),-.18,.5);
  for(let i=0;i<5;i++)limb(V(-.13+i*.026,.03,.14),V(-.16+i*.032,.1,.2),.011,mat(0xffe08a),s);cyl(.035,.045,.1,mat(0x7fa650),V(0,0,0),s)},
 eggplant(g){const s=G();s.position.set(0,.17,0);s.rotation.z=1.15;g.add(s);lathe([[0,-.28],[.09,-.265],[.15,-.19],[.16,-.09],[.12,.06],[.08,.19],[.05,.25],[0,.26]],mat(0x4a2272,{roughness:.18}),null,s);
  const c=mat(0x5f9a3f);lathe([[.0,.3],[.045,.27],[.085,.2],[.07,.215],[0,.25]],c,null,s);limb(V(0,.28,0),V(.03,.38,0),.02,c,s)},
 beans(g){const r=seeded(9);for(let i=0;i<8;i++){const x=(i-3.5)*.05,h=.5+r()*.12,k=(r()-.5)*.24;tube([[x,.03,.02*i-.08],[x+k*.3,h*.4,.02*i-.05],[x+k,h,.02*i-.08]],.021,mat(i%2?0x4f9a3a:0x6db84c,{roughness:.4}),g)}const t=mesh(new THREE.TorusGeometry(.17,.016,8,32),mat(0xe4c27a),V(0,.24,-.02),g);t.rotation.x=Math.PI/2;t.scale.set(1.1,.7,1)},
 greens(g){for(let i=0;i<9;i++){const a=i/9*6.283,o=.06+(i%2)*.035;const s=G();s.rotation.y=a;g.add(s);const st=mat(0xeef6da);limb(V(0,.05,o),V(0,.24,o+.045),.045,st,s).scale.z=.55;leaf(.16,.36,mat(i%2?0x3f8f3a:0x58a94a,dbl),s,V(0,.2,o+.05),.18+(i%2)*.14,0)}},
 paste(g){bowl(g,.24,.17,0xfdf6ea,0xc8443a);const m=mat(0x8d2f3c,{roughness:.35});cyl(.205,.18,.05,m,V(0,.125,0),g);for(let i=0;i<7;i++){const a=i/7*6.283;const t=mesh(new THREE.TorusGeometry(.04,.015,8,16,4),mat(0xf09a80),V(Math.cos(a)*.11,.16,Math.sin(a)*.11),g);t.rotation.set(-1.3,0,a)}},
 stew(g){bowl(g,.52,.34,0xfffaf0,0xc8443a);cyl(.47,.44,.04,mat(0xd9772b,{roughness:.25}),V(0,.29,0),g);
  const put=(n,x,z,s,ry=0,y=.28)=>{const o=G();ITEMS[n](o,{cooked:true});o.position.set(x,y,z);o.scale.setScalar(s);o.rotation.y=ry;g.add(o)};
  put('beef',-.17,.05,.62,.3);put('greens',.17,-.16,.5);put('eggplant',.19,.14,.52,.5);put('beans',-.02,-.24,.4,1);const r=seeded(4);for(let i=0;i<26;i++)ball(.013,mat(0xf3d9a4),V((r()-.5)*.6,.315,(r()-.5)*.6),g)},
 tomato(g){ball(.22,mat(0xe03a2e,{roughness:.2}),V(0,.19,0),g,[1.05,.86,1.05]);for(let i=0;i<5;i++)leaf(.035,.14,mat(0x4c9a3c,dbl),g,V(0,.375,0),1.35,i*1.257)},
 carrot(g){const s=G();s.position.set(0,.1,0);s.rotation.z=1.35;g.add(s);lathe([[0,-.34],[.03,-.3],[.075,0],[.1,.22],[.08,.27],[0,.28]],mat(0xf5822a),null,s);for(let i=0;i<5;i++)limb(V(0,.26,0),V((i-2)*.05,.46,(i%2-.5)*.08),.014,mat(0x55a244),s)},
 onion(g){lathe([[0,0],[.1,.01],[.2,.1],[.215,.18],[.16,.29],[.05,.36],[.025,.44],[0,.45]],mat(0xdd9a4c,{roughness:.3}),null,g)},
 egg(g){lathe([[0,0],[.08,.012],[.15,.09],[.165,.17],[.14,.28],[.08,.375],[0,.4]],mat(0xfff1df,{roughness:.4}),null,g)},
 apple(g){lathe([[0,.05],[.06,.01],[.14,.03],[.21,.14],[.22,.24],[.16,.35],[.06,.37],[0,.33]],mat(0xd62f33,{roughness:.2}),null,g);limb(V(0,.34,0),V(.03,.45,0),.012,mat(0x6b4226),g);leaf(.05,.15,mat(0x58a94a,dbl),g,V(.02,.41,0),-.4,1.2)},
 fish(g){const m=mat(0x5fa8d8,{roughness:.25});ball(.2,m,V(0,.2,0),g,[1.5,.75,.5]);const t=mesh(new THREE.ConeGeometry(.15,.2,4),m,V(-.36,.2,0),g);t.rotation.z=-Math.PI/2;t.scale.z=.3;for(const z of [-1,1]){ball(.03,mat(0xffffff),V(.17,.24,.07*z),g);ball(.016,mat(0x111111),V(.185,.245,.092*z),g)}},
 bread(g){box(.5,.32,.22,.1,mat(0xc98240),V(0,.17,0),g);box(.44,.27,.225,.08,mat(0xf6dfb4),V(0,.165,.004),g)},
 jar(g,o){lathe([[0,0],[.15,0],[.17,.03],[.17,.27],[.14,.31]],mat(o.color??0xc1121f,{roughness:.15}),null,g);cyl(.16,.16,.08,mat(0xfff8ee),V(0,.35,0),g);cyl(.165,.165,.02,mat(0xe63946),V(0,.4,0),g);box(.17,.13,.02,.01,mat(0xfffbe6),V(0,.15,.165),g)},
 cup(g,o){lathe([[0,0],[.13,0],[.16,.04],[.18,.3],[.16,.3],[.14,.05],[0,.04]],mat(o.color??0xffffff,{roughness:.25,...dbl}),null,g);const h=mesh(new THREE.TorusGeometry(.08,.022,10,24),mat(o.color??0xffffff,{roughness:.25}),V(.21,.16,0),g);h.scale.x=.8;cyl(.165,.165,.01,mat(0x6b3f22,{roughness:.2}),V(0,.25,0),g)},
 // ---- もの ----
 book(g,o){box(.42,.54,.1,.02,mat(o.color??0x2a6f97),V(0,.28,0),g);box(.4,.5,.08,.01,mat(0xfffdf2),V(.02,.28,0),g);box(.24,.08,.012,.005,mat(0xffe14d),V(-.01,.4,.05),g)},
 phone(g,o){box(.28,.54,.04,.05,mat(0x20242e,{roughness:.25}),V(0,.27,0),g);box(.25,.49,.01,.03,mat(o.color??0x8fd0ff,{emissive:o.color??0x8fd0ff,emissiveIntensity:.35}),V(0,.27,.018),g);for(let i=0;i<3;i++)box(.17,.035,.008,.012,mat(0xffffff),V(0,.36-i*.08,.026),g)},
 laptop(g){box(.62,.035,.4,.015,mat(0xc7ccd4,{metalness:.3}),V(0,.02,.1),g);const s=G();s.position.set(0,.03,-.1);s.rotation.x=-.25;g.add(s);box(.62,.4,.025,.02,mat(0xc7ccd4,{metalness:.3}),V(0,.2,0),s);box(.57,.35,.01,.01,mat(0x9fe0ff,{emissive:0x9fe0ff,emissiveIntensity:.35}),V(0,.2,.013),s)},
 clock(g){const c=cyl(.26,.26,.08,mat(0xe85d4e),V(0,.29,0),g);c.rotation.x=Math.PI/2;const f=cyl(.22,.22,.085,mat(0xffffff),V(0,.29,.004),g);f.rotation.x=Math.PI/2;for(let i=0;i<12;i++){const a=i/12*6.283;box(.014,.04,.01,.004,mat(0x222222),V(Math.sin(a)*.185,.29+Math.cos(a)*.185,.05),g).rotation.z=-a}
  const mk=(L,w)=>{const p=G();p.position.set(0,.29,.056);g.add(p);box(w,L,.01,.004,mat(0x222222),V(0,L/2,0),p);return p};const a=mk(.16,.016),b=mk(.1,.024);g.userData.tick=t=>{a.rotation.z=-t*1.2;b.rotation.z=-t*.1-1};for(const x of [-.13,.13])limb(V(x,.08,0),V(x*1.3,.02,.02),.018,mat(0x333333),g)},
 coin(g){for(let i=0;i<4;i++){const c=cyl(.17,.17,.05,mat(0xf5c33b,{metalness:.35,roughness:.3}),V((i%2)*.02,.025+i*.052,0),g);}const c=cyl(.17,.17,.045,mat(0xffd457,{metalness:.35,roughness:.3}),V(.02,.4,0),g);c.rotation.set(Math.PI/2-.1,0,.2);const d=cyl(.12,.12,.052,mat(0xf0b92c,{metalness:.35,roughness:.3}),V(.02,.4,0),g);d.rotation.copy(c.rotation)},
 bill(g){for(let i=0;i<5;i++){const b=box(.56,.018,.27,.006,mat(i%2?0xa9d8a5:0x8cc88a),V(0,.012+i*.024,0),g);b.rotation.y=(i-2)*.05}cyl(.07,.07,.01,mat(0xf6fff2),V(0,.13,0),g)},
 box(g,o){box(.5,.4,.42,.02,mat(o.color??0xd9a566,{roughness:.8}),V(0,.2,0),g);box(.09,.404,.424,.01,mat(0xf1dcb4),V(0,.201,0),g)},
 gift(g,o){box(.46,.34,.46,.03,mat(o.color??0xe8505b),V(0,.17,0),g);box(.5,.09,.5,.02,mat(o.color??0xe8505b),V(0,.37,0),g);box(.09,.43,.505,.01,mat(0xffe14d),V(0,.215,0),g);box(.505,.43,.09,.01,mat(0xffe14d),V(0,.215,0),g);for(const s of [-1,1]){const t=mesh(new THREE.TorusGeometry(.075,.024,10,24),mat(0xffe14d),V(.075*s,.47,0),g);t.rotation.z=.4*s}},
 pill(g){for(const [x,z,r] of [[-.12,0,.5],[.13,.06,-.7]]){const s=G();s.position.set(x,.09,z);s.rotation.set(0,r,Math.PI/2);g.add(s);const c=(m,y,sg)=>{const h=mesh(new THREE.SphereGeometry(.09,24,16,0,6.283,0,Math.PI/2),m,V(0,y,0),s);if(sg<0)h.rotation.x=Math.PI;cyl(.09,.09,.1,m,V(0,y-sg*.05,0),s)};c(mat(0xe63946,{roughness:.2}),.1,1);c(mat(0xffffff,{roughness:.2}),-.1,-1)}},
 bulb(g){const m=mat(0xffe46b,{emissive:0xffd23f,emissiveIntensity:.7,roughness:.2});lathe([[.07,.14],[.09,.2],[.19,.34],[.2,.44],[.14,.56],[0,.6]],m,null,g);for(let i=0;i<3;i++)cyl(.075,.075,.035,mat(0x9aa0a8,{metalness:.4}),V(0,.12-i*.042,0),g)},
 heart(g,o){const s=new THREE.Shape();s.moveTo(0,-.24);s.bezierCurveTo(-.34,.0,-.27,.27,-.12,.27);s.bezierCurveTo(-.04,.27,0,.2,0,.15);s.bezierCurveTo(0,.2,.04,.27,.12,.27);s.bezierCurveTo(.27,.27,.34,0,0,-.24);const e=new THREE.ExtrudeGeometry(s,{depth:.08,bevelEnabled:true,bevelSize:.04,bevelThickness:.04,bevelSegments:6,curveSegments:24});mesh(e,mat(o.color??0xe8364f,{roughness:.25}),V(0,.29,-.04),g)},
 brain(g){const m=mat(0xf2a1ac,{roughness:.5});const r=seeded(12);for(const s of [-1,1]){ball(.19,m,V(.1*s,.27,0),g,[.85,.95,1.2]);for(let i=0;i<13;i++){const a=r()*6.283,b=r()*2.4;const p=V(Math.cos(a)*Math.sin(b)*.15+.1*s,.27+Math.cos(b)*.17,Math.sin(a)*Math.sin(b)*.21);const t=mesh(new THREE.TorusGeometry(.05,.022,8,18,4),mat(0xe78a98,{roughness:.5}),p,g);t.lookAt(p.clone().multiplyScalar(2));t.rotateZ(r()*6)}}limb(V(0,.12,-.05),V(0,.02,-.08),.05,m,g)},
 flask(g,o){const w=mat(0xdff3ff,{transparent:true,opacity:.35,roughness:.05,...dbl});lathe([[0,0],[.2,0],[.22,.03],[.07,.36],[.065,.52],[.085,.54]],w,null,g);lathe([[0,.015],[.19,.015],[.2,.04],[.12,.23],[0,.23]],mat(o.color??0x35b5a0,{roughness:.2}),null,g)},
 key(g){const m=mat(0xf2bd33,{metalness:.4,roughness:.3});mesh(new THREE.TorusGeometry(.12,.035,12,32),m,V(0,.45,0),g);cyl(.03,.03,.34,m,V(0,.17,0),g);box(.1,.04,.04,.01,m,V(.05,.04,0),g);box(.08,.04,.04,.01,m,V(.045,.12,0),g)},
 mail(g){box(.56,.38,.04,.02,mat(0xfffbf0),V(0,.2,0),g);for(const s of [-1,1])limb(V(.26*s,.37,.024),V(0,.18,.03),.008,mat(0xd9b98a),g);ball(.045,mat(0xe63946),V(0,.19,.03),g,[1,1,.4])},
 magnifier(g){const s=G();s.position.set(.05,.36,0);s.rotation.z=.6;g.add(s);mesh(new THREE.TorusGeometry(.17,.028,12,40),mat(0x3b4252),null,s);const l=cyl(.16,.16,.015,mat(0xcfeeff,{transparent:true,opacity:.45}),null,s);l.rotation.x=Math.PI/2;limb(V(0,-.2,0),V(0,-.4,0),.034,mat(0xc77b3b),s)},
 trophy(g){const m=mat(0xf5c33b,{metalness:.35,roughness:.25,...dbl});lathe([[.05,.12],[.05,.2],[.17,.3],[.2,.52],[.18,.52],[.14,.32],[0,.24]],m,null,g);for(const s of [-1,1])mesh(new THREE.TorusGeometry(.085,.02,10,24),m,V(.21*s,.4,0),g);box(.26,.12,.2,.02,mat(0x5b3a29),V(0,.06,0),g)},
 bed(g){box(1.0,.16,.6,.04,mat(0xb98455),V(0,.14,0),g);box(.96,.14,.56,.06,mat(0xffffff),V(0,.27,0),g);box(.66,.08,.6,.04,mat(0x7fb3e0),V(.15,.34,0),g);box(.2,.1,.4,.05,mat(0xfdf6ea),V(-.36,.38,0),g);box(.06,.5,.6,.03,mat(0xa5724a),V(-.5,.25,0),g)},
 table(g,o){box(1.3,.06,.6,.02,mat(o.color??0xc2905f,{roughness:.7}),V(0,.6,0),g);for(const x of [-.58,.58])for(const z of [-.24,.24])box(.06,.58,.06,.015,mat(0xa5774c),V(x,.29,z),g)},
 chair(g,o){const m=mat(o.color??0xe76f51);box(.4,.06,.38,.02,m,V(0,.36,0),g);box(.4,.4,.05,.02,m,V(0,.6,-.17),g);for(const x of [-.16,.16])for(const z of [-.15,.15])box(.04,.34,.04,.01,mat(0x6b4a35),V(x,.17,z),g)},
 tree(g){cyl(.06,.085,.5,mat(0x8a5a3b),V(0,.25,0),g);for(const [x,y,z,r] of [[0,.85,0,.32],[-.2,.68,.05,.22],[.2,.7,-.03,.24]])ball(r,mat(0x6fb56a,{roughness:.8}),V(x,y,z),g)},
 house(g,o){box(.8,.6,.6,.02,mat(0xfff3df),V(0,.3,0),g);const r=mesh(new THREE.ConeGeometry(.68,.42,4),mat(o.color??0xe76f51),V(0,.81,0),g);r.rotation.y=Math.PI/4;box(.18,.32,.03,.01,mat(0x8a5a3b),V(-.18,.16,.3),g);box(.2,.18,.03,.01,mat(0x9fd8f5),V(.18,.34,.3),g)},
 car(g,o){const m=mat(o.color??0x3d8bd0,{roughness:.25});box(.95,.22,.42,.08,m,V(0,.21,0),g);box(.52,.2,.38,.08,m,V(-.03,.4,0),g);box(.42,.13,.39,.03,mat(0xd6f0ff),V(-.03,.4,0),g);for(const x of [-.29,.29])for(const z of [-.2,.2]){const w=cyl(.1,.1,.07,mat(0x23262e),V(x,.1,z),g);w.rotation.x=Math.PI/2}},
 sign(g,o){cyl(.025,.025,.5,mat(0x8a5a3b),V(0,.25,-.03),g);box(.74,.4,.05,.03,mat(0x8a5a3b),V(0,.62,0),g);const p=mesh(new THREE.PlaneGeometry(.68,.34),new THREE.MeshStandardMaterial({map:textTex(o.text??'？'),roughness:.8}),V(0,.62,.027),g);p.castShadow=false},
 card(g,o){box(.5,.66,.03,.02,mat(0xffffff),V(0,.33,0),g);const p=mesh(new THREE.PlaneGeometry(.45,.6),new THREE.MeshStandardMaterial({map:textTex(o.text??'？',{w:384,h:512,size:300,bg:o.bg??'#fff7d6'}),roughness:.8}),V(0,.33,.017),g);p.castShadow=false},
 plant(g){lathe([[0,0],[.12,0],[.16,.22],[.14,.22],[0,.18]],mat(0xe08a5b),null,g);for(let i=0;i<8;i++)leaf(.08,.42,mat(i%2?0x4f9e57:0x6cba6a,dbl),g,V(0,.18,0),.25+(i%3)*.2,i*.785)},
};

// ---- 人（正面 +z、身長 約1.65）----
export function person(g,o={}){
 const s=G();s.scale.setScalar(.66);g.add(s);const shirt=mat(o.shirt??0x2a9d8f),pants=mat(o.pants??0x3d405b),skin=mat(o.skin??0xf8c8a2,{roughness:.6}),shoe=mat(0x2b2d42),dark=mat(0x1b1b1f,{roughness:.3});
 const body=G();s.add(body);mesh(new THREE.CapsuleGeometry(.29,.46,8,24),shirt,V(0,1.22,0),body);if(o.coat){const c=mesh(new THREE.CapsuleGeometry(.315,.56,8,24),mat(0xffffff),V(0,1.16,-.02),body);c.scale.z=.97;box(.2,.7,.05,.02,shirt,V(0,1.28,.28),body)}
 const legs=[-1,1].map(k=>{const l=G();l.position.set(.14*k,.86,0);s.add(l);limb(V(0,0,0),V(0,-.7,0),.11,pants,l);box(.15,.1,.28,.045,shoe,V(0,-.81,.05),l);return l});
 const head=G();head.position.set(0,1.98,0);body.add(head);ball(.36,skin,null,head);
 const hm=mat(o.hair??0x3a2a22,{roughness:.7});const cap=mesh(new THREE.SphereGeometry(.378,40,28,0,6.283,0,Math.PI*.44),hm,V(0,.02,-.03),head);cap.rotation.x=-.38;
 if(o.style==='long'){const b=ball(.36,hm,V(0,-.14,-.1),head,[1.06,1.05,.8]);b.scale.z=.72;b.position.z=-.14}
 if(o.style==='bun')ball(.15,hm,V(0,.36,-.16),head);
 const eyes=[-1,1].map(k=>ball(.042,dark,V(.125*k,.02,.335),head,[1,1.25,.5]));for(const k of [-1,1]){ball(.05,mat(0xffa3a0,{transparent:true,opacity:.7}),V(.22*k,-.09,.275),head,[1,.65,.4]);const b=box(.09,.016,.02,.008,hm,V(.125*k,.125,.33),head);b.rotation.z=-.12*k}
 const smile=mesh(new THREE.TorusGeometry(.055,.012,8,20,Math.PI),dark,V(0,-.1,.338),head);smile.rotation.z=Math.PI;const mouth=ball(.045,mat(0xa83242),V(0,-.125,.335),head,[1,.9,.4]);mouth.visible=false;
 if(o.glasses)for(const k of [-1,1])mesh(new THREE.TorusGeometry(.085,.013,8,28),dark,V(.125*k,.02,.355),head);
 const arms=[-1,1].map(k=>{const a=G();a.position.set(.33*k,1.52,0);body.add(a);const sl=o.coat?mat(0xffffff):shirt;limb(V(0,0,0),V(.03*k,-.42,0),.082,sl,a);const f=G();f.position.set(.03*k,-.44,0);a.add(f);limb(V(0,0,0),V(0,-.34,0),.072,sl,f);ball(.095,skin,V(0,-.44,0),f);return {a,f,k}});
 // 腕の形: [前に上げる, 横に開く, ひじを曲げる]（左右）
 const POSE={idle:[[.05,.08,.15],[.05,.08,.15]],think:[[.05,.08,.15],[.75,-.25,2.05]],point:[[.05,.08,.15],[1.45,.1,.05]],cheer:[[2.75,.35,.15],[2.75,.35,.15]],hold:[[.85,-.1,.75],[.85,-.1,.75]],shrug:[[.35,.5,1.5],[.35,.5,1.5]],work:[[.9,.05,.6],[.9,.05,.6]]};
 const P={s,head,arms,legs,height:1.57};
 P.apply=(t,st)=>{const A=POSE[st.from]||POSE.idle,B=POSE[st.to]||POSE.idle,k=st.k;const w=st.walk;
  arms.forEach((r,i)=>{const v=A[i].map((x,j)=>x+(B[i][j]-x)*k);let up=v[0];if(w)up+=Math.sin(t*9+(i?0:Math.PI))*.55*w;if(st.to==='cheer')up+=Math.sin(t*9+i)*.12*k;if(st.to==='work')up+=Math.sin(t*6+i*2)*.18*k;r.a.rotation.set(-up,0,r.k*v[1]);r.f.rotation.x=-v[2]});
  legs.forEach((l,i)=>l.rotation.x=w?Math.sin(t*9+(i?Math.PI:0))*.55*w:0);const ph=o.seed??0;
  body.position.y=(w?Math.abs(Math.sin(t*9))*.05*w:Math.sin(t*2.1+ph)*.012)+(st.to==='cheer'?Math.abs(Math.sin(t*6))*.1*k:0);
  head.rotation.set((st.to==='think'?.12*k:0)+(st.nod?Math.sin(t*8)*.16*st.nod:0),Math.sin(t*.9+ph)*.13+(st.shake?Math.sin(t*9)*.35*st.shake:0),(st.to==='think'?.14*k:0)+Math.sin(t*1.3+ph)*.03);
  const bl=((t+ph*1.7)%3.3)<.11?.1:1;eyes.forEach(e=>e.scale.y=1.25*bl);mouth.visible=!!st.talk;smile.visible=!st.talk;if(st.talk)mouth.scale.y=.35+.75*Math.abs(Math.sin(t*13))};
 return P}

// ---- 部屋 ----  focus: カメラの中心 / dist: 標準の距離 / top: 物を置く面の高さ / slots: 置き場所の名前
const wallTex=(a,b,n,brick)=>{const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');g.fillStyle=a;g.fillRect(0,0,512,512);g.strokeStyle=b;g.lineWidth=7;const h=512/n;for(let i=0;i<=n;i++){g.beginPath();g.moveTo(0,i*h);g.lineTo(512,i*h);g.stroke();if(brick)for(let k=0;k<=n/2;k++){const x=k*h*2+(i%2?h:0);g.beginPath();g.moveTo(x,i*h);g.lineTo(x,(i+1)*h);g.stroke()}}const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t};
const wall=(g,w,h,z,m,y=0)=>{const o=mesh(new THREE.PlaneGeometry(w,h),m,V(0,y+h/2,z),g);o.castShadow=false;return o};
const floorCol=(g,c)=>{const o=mesh(new THREE.PlaneGeometry(30,30),mat(c,{roughness:.9}),V(0,0,0),g);o.rotation.x=-Math.PI/2;o.castShadow=false};
const put=(g,n,x,y,z,s=1,o={},ry=0)=>{const q=G();ITEMS[n](q,o);q.position.set(x,y,z);q.scale.setScalar(s);q.rotation.y=ry;g.add(q);return q};
export const SETS={
 kitchen(g){const t=wallTex('#86c5b3','#b9e0d4',8,true);t.repeat.set(5,2.5);wall(g,12,6,-1.35,new THREE.MeshStandardMaterial({map:t,roughness:.6}));
  box(12,.12,6.4,.04,mat(0xb5703f,{roughness:.6}),V(0,.94,1.85),g);
  box(3.6,.07,.36,.02,mat(0xa9714a),V(0,2.75,-1.15),g);['jar','plant','cup','jar'].forEach((n,i)=>put(g,n,-1.05+i*.7,2.785,-1.13,.8,{color:[0xe9a23b,0,0x5fa8d8,0x6a994e][i]||undefined}));
  box(.95,.05,.95,.02,mat(0x2c313c,{roughness:.3}),V(0,1.02,-.1),g);
  return {bg:0x9fd3c4,focus:V(0,1.22,.1),dist:7.5,pitch:.38,top:1.0,main:'pot',mainPos:V(0,1.045,-.1),slots:{left:[-.78,.2],right:[.78,.2],center:[0,.72],frontleft:[-.5,.72],frontright:[.5,.72]},row:{z:.72,dz:.42,w:1.42}}},
 room(g){floorCol(g,0xc4925c);wall(g,14,6,-1.9,mat(0xf3d3ae,{roughness:.9}));box(14,.16,.06,.01,mat(0xffffff),V(0,.08,-1.86),g);
  box(1.0,1.0,.06,.02,mat(0xffffff),V(.85,2.1,-1.86),g);box(.86,.86,.07,.01,mat(0xaedff7,{emissive:0xaedff7,emissiveIntensity:.35}),V(.85,2.1,-1.85),g);box(.04,.9,.08,.01,mat(0xffffff),V(.85,2.1,-1.84),g);box(.9,.04,.08,.01,mat(0xffffff),V(.85,2.1,-1.84),g);
  const r=cyl(1.5,1.5,.02,mat(0x9cc9c0,{roughness:.95}),V(0,.01,.1),g);r.castShadow=false;box(.8,1.25,.32,.03,mat(0xb98455),V(-1.2,.62,-1.65),g);for(let j=0;j<3;j++)for(let i=0;i<5;i++)box(.1,.27,.2,.01,mat([0xe76f51,0x2a9d8f,0xe9c46a,0x457b9d,0xb5838d][(i+j*2)%5]),V(-1.46+i*.13,.28+j*.38,-1.52),g);put(g,'plant',1.35,0,-1.5,1.4);
  return {bg:0xf3d3ae,focus:V(0,.74,0),dist:8.9,pitch:.16,top:0,slots:{left:[-.72,0],right:[.72,0],center:[0,0],back:[0,-1],frontleft:[-.55,.8],frontright:[.55,.8]},row:{z:.5,dz:.5,w:1.6}}},
 lab(g){floorCol(g,0x9db8c9);wall(g,14,6,-1.9,mat(0xbfdcec,{roughness:.9}));box(3.6,.06,.4,.02,mat(0xffffff),V(0,2.2,-1.68),g);['flask','book','flask','jar','flask'].forEach((n,i)=>put(g,n,-1.1+i*.55,2.23,-1.65,.7,{color:[0xe76f51,0x457b9d,0x8ab17d,0xe9a23b,0x9b6fd0][i]}));
  box(3.4,.85,.6,.03,mat(0xffffff),V(0,.42,-1.55),g);box(3.5,.06,.68,.02,mat(0x7a8a99),V(0,.88,-1.55),g);
  return {bg:0xbfdcec,focus:V(0,.74,0),dist:8.9,pitch:.16,top:0,slots:{left:[-.72,0],right:[.72,0],center:[0,0],back:[0,-1],frontleft:[-.55,.8],frontright:[.55,.8]},row:{z:.5,dz:.5,w:1.6}}},
 shop(g){floorCol(g,0xc99a66);wall(g,14,6,-2.1,mat(0xf0cf9c,{roughness:.9}));const cs=[0xf4a261,0x2a9d8f,0xe76f51,0x8ab17d,0x457b9d,0xe9c46a];for(const x of [-1.6,0,1.6]){box(1.5,2.1,.4,.03,mat(0xe9dcc6),V(x,1.05,-1.85),g);for(let j=0;j<4;j++)for(let i=0;i<7;i++){const h=.2+((i*7+j*3)%4)*.045;box(.15,h,.2,.025,mat(cs[(i+j*2+Math.round(x+2))%6]),V(x-.6+i*.2,.16+j*.5+h/2,-1.62),g)}}
  return {bg:0xf0cf9c,focus:V(0,.74,0),dist:8.9,pitch:.18,top:0,slots:{left:[-.72,0],right:[.72,0],center:[0,0],back:[0,-1],frontleft:[-.55,.8],frontright:[.55,.8]},row:{z:.5,dz:.5,w:1.6}}},
 street(g){floorCol(g,0x8fc46f);const r=mesh(new THREE.PlaneGeometry(30,1.5),mat(0xd8d3c8,{roughness:.95}),V(0,.006,.1),g);r.rotation.x=-Math.PI/2;r.castShadow=false;[[-2.1,-2.6,0xe76f51],[0,-3,0x457b9d],[2.1,-2.6,0xe9a23b]].forEach(([x,z,c])=>put(g,'house',x,0,z,1.9,{color:c}));for(const [x,z] of [[-1.15,-1.4],[1.25,-1.5],[-2.6,-1.2],[2.7,-1.3]])put(g,'tree',x,0,z,1.2);
  return {bg:0xcdeafd,focus:V(0,.74,0),dist:8.9,pitch:.18,top:0,slots:{left:[-.72,0],right:[.72,0],center:[0,0],back:[0,-1],frontleft:[-.55,.8],frontright:[.55,.8]},row:{z:.5,dz:.5,w:1.6}}},
 stage(g,o){const c=o.color??0xa99be6;floorCol(g,c);cyl(1.55,1.62,.12,mat(0xffffff,{roughness:.5}),V(0,.06,0),g,64);const t=mesh(new THREE.TorusGeometry(1.57,.025,10,80),mat(0xffd23f),V(0,.12,0),g);t.rotation.x=Math.PI/2;
  return {bg:c,focus:V(0,.56,0),dist:7.6,pitch:.24,top:.12,slots:{left:[-.6,0],right:[.6,0],center:[0,0],back:[0,-.7],frontleft:[-.5,.6],frontright:[.5,.6]},row:{z:.35,dz:.5,w:1.5}}},
};
// 鍋（kitchen の主役）
export function pot(g){const m=mat(0x237a7b,{roughness:.25,...dbl});lathe([[0,0],[.5,0],[.56,.05],[.58,.55],[.62,.56],[.62,.6],[.55,.6],[.53,.56],[.52,.07],[0,.05]],m,null,g);for(const s of [-1,1]){const h=mesh(new THREE.TorusGeometry(.1,.035,12,24,Math.PI),m,V(.58*s,.42,0),g);h.rotation.set(Math.PI/2,0,-Math.PI/2*s)}
 const lm=new THREE.MeshStandardMaterial({color:0xdfeef0,roughness:.18});const l=cyl(.54,.54,.02,lm,V(0,.46,0),g,64);l.castShadow=false;
 const bub=[];const r=seeded(21);for(let i=0;i<16;i++){const b=ball(.03,lm,V(0,0,0),g);b.castShadow=false;const a=r()*6.283,q=Math.sqrt(r())*.45;bub.push({b,x:Math.cos(a)*q,z:Math.sin(a)*q,ph:r(),sp:.7+r()*.6})}
 return {lm,surf:.47,tick:t=>bub.forEach(q=>{const k=(t*q.sp+q.ph)%1;q.b.position.set(q.x,.465,q.z);q.b.scale.setScalar(Math.sin(k*Math.PI)*.9+.001)})}}
