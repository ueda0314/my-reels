import { V, mat, ball, box, cyl, tube } from '/video3d/parts.js';
const green=mat(0x18ae86), silver=mat(0xd4e1ea), dark=mat(0x34495e), amber=mat(0xf7bc49), blue=mat(0x56a9ff);
export default {
 battery(g){cyl(.22,.22,.66,green,V(0,.33,0),g);cyl(.22,.22,.06,silver,V(0,.69,0),g);cyl(.09,.09,.07,silver,V(0,.755,0),g);cyl(.22,.22,.045,dark,V(0,.023,0),g);},
 cellcut(g){box(.76,.48,.38,.025,dark,V(0,.24,0),g);box(.24,.4,.42,.025,blue,V(-.25,.25,.02),g);box(.22,.4,.42,.025,amber,V(0,.25,.02),g);box(.24,.4,.42,.025,green,V(.25,.25,.02),g);box(.12,.08,.14,.025,silver,V(-.25,.5,0),g);box(.12,.08,.14,.025,silver,V(.25,.5,0),g);},
 circuit(g){box(.85,.12,.48,.025,dark,V(0,.06,0),g);box(.25,.32,.25,.025,blue,V(-.30,.28,0),g);box(.25,.32,.25,.025,green,V(.30,.28,0),g);box(.25,.32,.25,.025,amber,V(0,.28,0),g);tube([[-.30,.44,0],[-.30,.67,0],[0,.67,0]],.022,silver,g);tube([[0,.67,0],[.30,.67,0],[.30,.44,0]],.022,silver,g);ball(.13,amber,V(0,.67,0),g);cyl(.075,.075,.08,silver,V(0,.53,0),g);},
 electron(g){ball(.09,blue,V(0,.14,0),g);}
};

