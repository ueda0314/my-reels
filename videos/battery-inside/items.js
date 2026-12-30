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

// Long-form diagrams: yellow points are electrons; red and blue points are ions.
const electronMat=mat(0xffd945,{emissive:0xffbf18,emissiveIntensity:.75});
const positiveIon=mat(0xe8594d), negativeIon=mat(0x376fcb);
function vessel(g,w=.52,h=.32){
  box(w,.025,.30,.009,glass,V(0,.013,0),g);
  for(const x of [-w/2,w/2])box(.017,h,.30,.008,glass,V(x,h/2,0),g);
  box(w,h,.017,.008,glass,V(0,h/2,-.15),g);
  box(w-.025,h*.72,.27,.012,mat(0x6ac9e5,{transparent:true,opacity:.25,roughness:.2}),V(0,h*.36,.005),g);
}
function movingIons(g,number=12){
  const points=Array.from({length:number},(_,i)=>ball(.020,i%2?positiveIon:negativeIon,V(0,0,0),g));
  return t=>points.forEach((p,i)=>{const phase=(t*.26+i*.137)%1;const x=(phase-.5)*.40*(i%2?1:-1);p.position.set(x,.08+(i%4)*.038,.035+(i%3)*.025);});
}
function wire(g,pts){
  tube(pts,.012,dark,g);
  const curve=new THREE.CatmullRomCurve3(pts.map(p=>V(...p)));
  const points=Array.from({length:5},()=>ball(.020,electronMat,V(0,0,0),g));
  const p=curve.getPointAt(.5);box(.074,.063,.055,.01,mat(0xf4df8d),V(p.x,p.y,p.z),g);
  return t=>points.forEach((e,i)=>e.position.copy(curve.getPointAt((t*.52+i/5)%1)));
}
function diagramCell(g,mode){
  vessel(g);box(.055,.40,.16,.004,zinc,V(-.17,.22,.015),g);box(.055,.40,.16,.004,copper,V(.17,.22,.015),g);
  const ions=movingIons(g);let circuit=null;if(mode!=='plain')circuit=wire(g,[[-.17,.41,.02],[-.17,.55,.02],[0,.58,.02],[.17,.55,.02],[.17,.41,.02]]);
  const bubbles=mode==='bubble'?Array.from({length:10},(_,i)=>ball(.019+i%3*.009,mat(0xe6faff,{transparent:true,opacity:.85}),V(0,0,0),g)):[];
  g.userData.tick=t=>{ions(t);circuit?.(mode==='bubble'?t*.3:t);bubbles.forEach((b,i)=>b.position.set(.21+.025*Math.sin(i*3),.05+(t*.20+i*.041)%.34,.02+(i%3)*.035));};
}
function zincCarbonCutaway(g){
  half(g,.165,.47,zinc,.245);half(g,.14,.405,separator,.245);half(g,.125,.405,manganese,.245);half(g,.025,.405,dark,.245);
  edge(g,.165,.14,.47,zinc,.245);edge(g,.14,.125,.405,separator,.245);edge(g,.125,.025,.405,manganese,.245);box(.05,.405,.012,.002,dark,V(0,.245,.004),g);
  cyl(.165,.165,.024,steel,V(0,.012,0),g);cyl(.165,.165,.024,steel,V(0,.482,0),g);cyl(.055,.055,.027,steel,V(0,.507,0),g);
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
  },

  familiarMetals(g){
    cyl(.13,.13,.027,copper,V(-.18,.035,0),g);let coin=cyl(.105,.105,.03,copper,V(-.18,.18,.03),g);coin.rotation.x=Math.PI/2;
    const face=mesh(new THREE.PlaneGeometry(.17,.12),new THREE.MeshStandardMaterial({map:textTex('10円',{w:512,h:256,bg:'#b9764d',fg:'#fff3d6',size:140})}),V(-.18,.18,.05),g);face.castShadow=false;
    for(let i=0;i<4;i++)box(.075,.25,.02,.005,zinc,V(.035+i*.055,.15,.015*(i%2)),g);
    box(.25,.025,.18,.006,steel,V(.12,.015,0),g);
  },
  electronComparison(g){
    box(.18,.37,.08,.01,zinc,V(-.16,.185,0),g);box(.18,.37,.08,.01,copper,V(.16,.185,0),g);
    for(let i=0;i<4;i++)ball(.025,electronMat,V(.16-.05+i*.033,.21,.055),g);
    const points=Array.from({length:4},()=>ball(.018,electronMat,V(0,0,0),g));
    g.userData.tick=t=>points.forEach((e,i)=>{const k=(t*.51+i*.24)%1;e.position.set(-.21+i*.032,.22+.16*k,.055+.05*k);});
  },
  telegraph(g){
    const wood=mat(0x805638), brass=mat(0xd5a44c,{metalness:.5}), black=mat(0x16212b);
    box(.48,.045,.26,.02,wood,V(0,.026,0),g);
    for(const x of [-.16,.16]){cyl(.045,.05,.08,brass,V(x,.08,0),g);cyl(.014,.014,.13,brass,V(x,.14,0),g);}
    const arm=new THREE.Group();arm.position.set(-.12,.18,0);g.add(arm);
    box(.33,.035,.045,.012,brass,V(.08,0,0),arm);ball(.055,black,V(.22,.015,0),arm,[1,.55,1]);
    g.userData.tick=t=>{arm.rotation.z=-.1*Math.max(0,Math.sin(t*9));};
  },
  saltDissolve(g){
    vessel(g,.5,.32);const ions=movingIons(g,20);const crystals=[];
    for(let i=0;i<11;i++)crystals.push(box(.025,.025,.025,.004,mat(0xffffff),V(0,0,0),g));
    g.userData.tick=t=>{ions(t);crystals.forEach((c,i)=>{const k=(t*.65+i*.09)%1;c.position.set(-.08+(i%5)*.035,.38-.27*k,.03+(i%3)*.035);c.scale.setScalar(1-Math.pow(k,3));c.rotation.set(k*2,i*.6,k*3);});};
  },
  saltIons(g){vessel(g);const ions=movingIons(g,18);g.userData.tick=ions;},
  plainCell(g){diagramCell(g,'plain');},
  flowCell(g){diagramCell(g,'flow');},
  hydrogenCell(g){diagramCell(g,'bubble');},
  explodedPile(g){
    const layers=[];
    for(let i=0;i<3;i++){
      const materials=[zinc,mat(0xa7e5ed),copper];
      for(let j=0;j<3;j++){
        const n=i*3+j;
        const disc=cyl(j===1?.158:.17,j===1?.158:.17,.026,materials[j],V(0,.05+n*.05,0),g);
        layers.push(disc);
      }
    }
    g.userData.tick=t=>{
      const phase=(t%3.6)/3.6;
      const spread=.5-.5*Math.cos(phase*2*Math.PI);
      layers.forEach((disc,n)=>{disc.position.y=.05+n*(.032+.025*spread);disc.position.x=.032*spread*Math.sin(n*1.7);});
    };
  },
  daniellCell(g){
    vessel(g,.58,.33);box(.025,.31,.27,.003,separator,V(0,.17,0),g);
    box(.265,.22,.26,.009,mat(0x367fc2,{transparent:true,opacity:.35}),V(.145,.125,0),g);
    box(.045,.40,.14,.004,zinc,V(-.19,.22,.03),g);box(.045,.40,.14,.004,copper,V(.19,.22,.03),g);
    const circuit=wire(g,[[-.19,.41,.02],[-.19,.53,.02],[0,.56,.02],[.19,.53,.02],[.19,.41,.02]]);
    const ions=Array.from({length:8},()=>ball(.012,positiveIon,V(0,0,0),g));
    for(let i=0;i<5;i++)ball(.012,copper,V(.16,.10+i*.02,.08),g);
    g.userData.tick=t=>{circuit(t);ions.forEach((p,i)=>{const k=(t*.24+i*.14)%1;p.position.set(.035+k*.12,.07+i%4*.042,.05+i%3*.035);});};
  },
  manganeseReceive(g){
    for(let i=0;i<8;i++){const a=i*2.4;const o=mesh(new THREE.DodecahedronGeometry(.08+(i%3)*.019,0),manganese,V(Math.sin(a)*.12,.08+(i%3)*.046,Math.cos(a)*.10),g);o.rotation.y=i*.8;}
    const dots=Array.from({length:5},()=>ball(.016,electronMat,V(0,0,0),g));g.userData.tick=t=>dots.forEach((p,i)=>{const k=(t*.27+i*.2)%1;p.position.set(-.27+k*.28,.22-.1*k,.07+i*.026);});
  },
  leclancheFlow(g){
    cell(g);const circuit=wire(g,[[-.105,.47,.02],[-.105,.59,.02],[.055,.59,.02],[.055,.49,.02]]);
    const dots=Array.from({length:5},()=>ball(.012,electronMat,V(0,0,0),g));g.userData.tick=t=>{circuit(t);dots.forEach((p,i)=>{const k=(t*.30+i*.2)%1;p.position.set(.055+(.065*k)*Math.cos(i*2.4),.39-.19*k,.04+(.065*k)*Math.sin(i*2.4));});};
  },
  zincCanSection(g){zincCarbonCutaway(g);},
  surfaceCompare(g){
    box(.20,.20,.20,.006,zinc,V(-.18,.11,0),g);
    const chunks=[];
    for(let x=0;x<2;x++)for(let y=0;y<2;y++)for(let z=0;z<2;z++){
      const q=new THREE.Group();g.add(q);
      box(.1,.1,.1,.004,zinc,V(0,0,0),q);
      box(.075,.075,.006,.004,mat(0xf4d461,{emissive:0xf4c441,emissiveIntensity:.3}),V(0,0,.052),q);
      chunks.push({q,x,y,z});
    }
    g.userData.tick=t=>{
      const spread=.5-.5*Math.cos((t%3.4)*Math.PI*2/3.4);
      const gap=.102+.065*spread;
      chunks.forEach(({q,x,y,z})=>q.position.set(.085+x*gap,.055+y*gap,-.07+z*gap));
    };
  },
  alkaliIons(g){vessel(g);const ions=movingIons(g,18);g.userData.tick=t=>ions(t*1.7);},
  separatorDiagram(g){
    box(.17,.38,.18,.015,zinc,V(-.16,.20,0),g);box(.17,.38,.18,.015,manganese,V(.16,.20,0),g);box(.035,.41,.22,.005,separator,V(0,.21,0),g);
    const points=Array.from({length:8},(_,i)=>ball(.014,i%2?positiveIon:negativeIon,V(0,0,0),g));g.userData.tick=t=>points.forEach((p,i)=>{const k=(t*.20+i*.12)%1;p.position.set((k-.5)*.25*(i%2?1:-1),.07+i%4*.07,.13+i%2*.02);});
  },
};
