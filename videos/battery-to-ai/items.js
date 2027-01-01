import {V,mat,box,cyl,ball} from '/video3d/parts.js';
const metal=mat(0xcbd5e1,{metalness:.7}), dark=mat(0x182331), copper=mat(0xe6a44b,{metalness:.6}), white=mat(0xeceff7), blue=mat(0x1c83ed);
const b=(g,w,h,d,x,y,z,m)=>box(w,h,d,.026,m,V(x,y,z),g);
function train(g,color,fast=false){b(g,.98,.34,.38,0,.25,0,white);b(g,.98,.07,.39,0,.15,0,color);for(let i=0;i<4;i++)b(g,.15,.11,.02,-.34+i*.22,.3,.2,dark);b(g,.025,.18,.32,.49,.32,0,dark);for(const x of [-.33,.33])for(const z of [-.14,.14])ball(.07,dark,V(x,.08,z),g);if(fast)ball(.19,white,V(.48,.23,0),g,[1.6,.8,.85]);}
export default {
 battery(g){cyl(.10,.10,.44,dark,V(0,.22,0),g);cyl(.101,.101,.16,copper,V(0,.36,0),g);cyl(.043,.043,.035,metal,V(0,.46,0),g);b(g,.085,.018,.009,0,.30,.102,white);b(g,.018,.085,.009,0,.30,.103,white);},
 alarm(g){cyl(.31,.31,.12,white,V(0,.06,0),g);cyl(.22,.22,.055,dark,V(0,.148,0),g);cyl(.19,.19,.045,white,V(0,.194,0),g);ball(.025,mat(0xdc3838),V(.13,.225,.05),g);},
 microwave(g){b(g,.82,.52,.46,0,.26,0,white);b(g,.55,.37,.04,-.08,.26,.24,dark);b(g,.05,.29,.035,.215,.26,.25,metal);for(let i=0;i<3;i++)ball(.038,metal,V(.33,.15+i*.10,.25),g);},
 ih(g){b(g,.78,.09,.60,0,.045,0,dark);for(const x of [-.18,.18]){cyl(.15,.15,.01,metal,V(x,.10,0),g);cyl(.135,.135,.012,dark,V(x,.11,0),g);}b(g,.24,.012,.065,0,.105,.23,blue);},
 ev(g){b(g,.83,.22,.44,0,.18,0,blue);b(g,.43,.18,.37,-.04,.36,0,dark);for(const x of [-.27,.27])for(const z of [-.22,.22])ball(.10,dark,V(x,.10,z),g);b(g,.10,.055,.02,.28,.18,.23,white);},
 subway(g){train(g,mat(0xe0a331));},commuter(g){train(g,mat(0x13ad6b));},bullet(g){train(g,blue,true);},
 rack(g){b(g,.31,.65,.32,0,.325,0,dark);for(let i=0;i<7;i++){b(g,.27,.065,.024,0,.08+i*.079,.167,metal);ball(.012,mat(0x37dcad,{emissive:0x15a06b}),V(.10,.08+i*.079,.187),g);}}
};
