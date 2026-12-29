import * as THREE from 'three';
import {V, mat, ball, box, cyl, mesh, tube, lathe, seeded, textTex} from '/video3d/parts.js';

const zinc = mat(0xa9c5d2, {metalness:.36, roughness:.4});
const copper = mat(0xb76c42, {metalness:.42, roughness:.36});
const manganese = mat(0x303944, {roughness:.82});
const separator = mat(0xf6e8b8);
const steel = mat(0xd1dae0, {metalness:.52, roughness:.4});
const electrolyte = mat(0x279ecb, {transparent:true, opacity:.67, roughness:.18});
const glass = mat(0xe2f6fa, {transparent:true, opacity:.24, roughness:.12, side:THREE.DoubleSide});
const gold = mat(0xf6bb36, {metalness:.08, roughness:.32});
const dark = mat(0x182d43);
function discStack(g){
  for(let i=0;i<5;i++){
    const y=.04+i*.09;
    cyl(.17,.17,.026,zinc,V(0,y,0),g);
    cyl(.16,.16,.025,mat(0xa7e5ed),V(0,y+.025,0),g);
    cyl(.17,.17,.026,copper,V(0,y+.05,0),g);
  }
}
function cell(g){
  lathe([[0,0],[.16,0],[.18,.025],[.18,.43],[.17,.43],[.17,.025],[0,.025]],glass,null,g);
  cyl(.163,.163,.28,electrolyte,V(0,.17,0),g);
  cyl(.082,.082,.32,mat(0xb4a48d,{transparent:true,opacity:.28,roughness:.5}),V(.055,.2,0),g);
  cyl(.067,.067,.31,manganese,V(.055,.225,0),g);
  cyl(.021,.021,.48,dark,V(.055,.27,0),g);
  cyl(.027,.027,.43,zinc,V(-.105,.25,0),g);
  cyl(.047,.047,.035,steel,V(-.105,.465,0),g);
}
function fullBattery(g,wrapper){
  cyl(.145,.145,.45,wrapper,V(0,.235,0),g);
  cyl(.148,.148,.035,steel,V(0,.025,0),g);
  cyl(.148,.148,.035,steel,V(0,.455,0),g);
  cyl(.064,.064,.035,steel,V(0,.485,0),g);
  const p=mesh(new THREE.PlaneGeometry(.18,.14),new THREE.MeshStandardMaterial({map:textTex('+  |  −',{w:512,h:256,bg:'#f6bb36',fg:'#142b40',size:95})}),V(0,.24,.146),g);
  p.castShadow=false;
}
function half(g,r,h,m,y){
  mesh(new THREE.CylinderGeometry(r,r,h,40,1,false,Math.PI/2,Math.PI),m,V(0,y,0),g);
}
function edge(g,outer,inner,h,m,y){
  for(const side of [-1,1])box(outer-inner,h,.008,.002,m,V(side*(outer+inner)/2,y,.002),g);
}
export default {
  saltSet(g){
    lathe([[0,0],[.10,0],[.11,.03],[.11,.21],[.10,.21],[.10,.025],[0,.025]],glass,V(-.18,0,0),g);
    cyl(.099,.099,.14,electrolyte,V(-.18,.085,0),g);
    cyl(.105,.105,.055,mat(0xfbf4e8),V(.19,.035,0),g);
    ball(.073,mat(0xffffff),V(.19,.065,0),g,[1,.42,1]);
    const random=seeded(9);
    for(let i=0;i<19;i++)ball(.009,mat(0xffffff),V(.19+(random()-.5)*.11,.07+random()*.03,(random()-.5)*.11),g);
    box(.19,.023,.18,.006,copper,V(-.04,.025,.22),g);
    box(.19,.023,.18,.006,zinc,V(.06,.054,.22),g);
  },
  voltaPile(g){discStack(g);},
  voltaPowered(g){
    discStack(g);
    const path=[[-.17,.04,0],[-.35,.04,0],[-.35,.44,0],[-.17,.45,0]];
    tube(path,.012,dark,g);
    box(.10,.12,.07,.012,mat(0xeac66d),V(-.35,.24,.005),g);
    box(.065,.07,.006,.006,mat(0xffffff),V(-.35,.24,.042),g);
    const needle=box(.008,.041,.008,.003,mat(0xc84035),V(-.35,.242,.047),g);
    needle.rotation.z=-.55;
    const light=mat(0xffdc54,{emissive:0xffc439,emissiveIntensity:.9});
    const curve=new THREE.CatmullRomCurve3(path.map(p=>V(...p)));
    const points=Array.from({length:5},()=>ball(.016,light,V(0,0,0),g));
    g.userData.tick=t=>points.forEach((p,i)=>p.position.copy(curve.getPointAt((t*.45+i/5)%1)));
  },
  bubblePile(g){discStack(g);const bubbles=[];for(let i=0;i<12;i++)bubbles.push(ball(.02+(i%3)*.008,mat(0xd9f7ff,{transparent:true,opacity:.75,roughness:.1}),V(0,0,0),g));g.userData.tick=t=>bubbles.forEach((p,i)=>{const h=(t*.16+i*.043)%.38;p.position.set(.17+Math.sin(i*2.4)*.035,.07+h,.06+Math.cos(i*2.4)*.035);});},
  ore(g){const r=seeded(3);for(let i=0;i<9;i++){const a=i*2.4;const o=mesh(new THREE.DodecahedronGeometry(.07+r()*.06,0),manganese,V(Math.sin(a)*.13,.075+r()*.09,Math.cos(a)*.12),g);o.rotation.set(r()*2,r()*2,r()*2);}},
  wetCell(g){cell(g);},
  spillCell(g){const s=new THREE.Group();s.position.set(.035,.04,0);s.rotation.z=-.63;g.add(s);cell(s);ball(.16,electrolyte,V(.28,.013,.06),g,[1.5,.1,.7]);for(let i=0;i<4;i++)ball(.024,electrolyte,V(.23+i*.025,.22-i*.05,.02),g);},
  starch(g){cyl(.14,.12,.08,mat(0xf7f1dd),V(0,.055,0),g);ball(.123,mat(0xffffff),V(0,.09,0),g,[1,.35,1]);box(.15,.20,.035,.008,mat(0xe3a957),V(0,.19,-.06),g);const p=mesh(new THREE.PlaneGeometry(.13,.06),new THREE.MeshStandardMaterial({map:textTex("デンプン",{w:512,h:256,bg:"#f6d193",fg:"#172b38",size:110})}),V(0,.205,-.04),g);p.castShadow=false;},
  dryPaste(g){lathe([[0,0],[.16,0],[.17,.03],[.17,.21],[.16,.21],[.16,.03],[0,.03]],glass,null,g);ball(.157,mat(0xd7e9e2,{roughness:.75}),V(0,.15,0),g,[1,.42,1]);for(let i=0;i<3;i++)tube([[-.11,.18,i*.045-.045],[0,.22,i*.045-.045],[.11,.18,i*.045-.045]],.013,mat(0x9cbfb7),g);tube([[.07,.19,.015],[.14,.29,.015],[.25,.43,.015]],.018,steel,g);},
  dryCell(g){fullBattery(g,mat(0x7e4d36));},
  zincPlate(g){
    box(.33,.30,.035,.008,zinc,V(-.035,.15,.015),g);
    box(.30,.27,.035,.008,zinc,V(.045,.135,-.035),g);
  },
  zincPowder(g){
    const r=seeded(7);
    for(let i=0;i<90;i++){
      const a=r()*Math.PI*2,d=Math.sqrt(r())*.18;
      const h=.026+(1-d/.19)*.13+r()*.035;
      ball(.019+r()*.011,zinc,V(Math.cos(a)*d,h,Math.sin(a)*d),g);
    }
  },
  alkalineFull(g){fullBattery(g,gold);},
  alkalineSection(g){
    half(g,.165,.48,gold,.25);half(g,.152,.47,steel,.25);
    half(g,.137,.405,manganese,.25);half(g,.083,.405,separator,.25);
    half(g,.07,.405,zinc,.25);
    edge(g,.165,.152,.48,gold,.25);edge(g,.152,.137,.47,steel,.25);
    edge(g,.137,.083,.405,manganese,.25);edge(g,.083,.07,.405,separator,.25);
    box(.14,.405,.012,.002,zinc,V(0,.25,.004),g);
    const r=seeded(11);for(let i=0;i<38;i++)ball(.006,mat(i%3===0?0x72d4e8:0xd6e7eb),V((r()-.5)*.122,.06+r()*.38,.013),g);
    box(.018,.40,.016,.003,copper,V(0,.25,.023),g);
    cyl(.165,.165,.024,steel,V(0,.016,0),g);cyl(.165,.165,.024,steel,V(0,.487,0),g);cyl(.065,.065,.026,steel,V(0,.511,0),g);
  }
};
