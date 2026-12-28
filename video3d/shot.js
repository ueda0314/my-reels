// 撮影と自動チェックの入口（ブラウザで1コマずつ描く）
//   node shot.js <slug> frames            全コマ → out/frames/（WORKERS と WK で分担）
//   node shot.js <slug> stills 0,5.5,12   指定した秒の静止画 → out/stills/
//   node shot.js <slug> sheet [秒の間隔]   静止画の一覧（既定1秒ごと）→ out/sheet-*.jpg
//   node shot.js <slug> probe             自動チェック用の記録 → out/probe-<WK>.json
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const ROOT=path.dirname(__dirname),TYPES={'.html':'text/html','.js':'text/javascript','.json':'application/json','.ttf':'font/ttf','.jpg':'image/jpeg','.png':'image/png'};
const srv=http.createServer((q,r)=>{const f=path.normalize(path.join(ROOT,decodeURIComponent(q.url.split('?')[0])));if(!f.startsWith(ROOT)){r.writeHead(403);return r.end()}fs.readFile(f,(e,d)=>{r.writeHead(e?404:200,{'Content-Type':TYPES[path.extname(f)]||'application/octet-stream'});r.end(e?'':d)})}).listen(0,'127.0.0.1');
(async()=>{
 const [slug,mode,arg]=process.argv.slice(2),out=path.join(ROOT,'videos',slug,'out'),W=+(process.env.WORKERS||1),K=+(process.env.WK||0);
 const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const p=await b.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});let err=null;
 p.on('pageerror',e=>{err=e.message});p.on('console',m=>{if(m.type()==='error'&&!/404/.test(m.text()))console.error('[page]',m.text())});
 const q=mode==='probe'?.2:mode==='sheet'?.5:mode==='frames'?+(process.env.QUALITY||.8):1;await p.goto(`http://127.0.0.1:${srv.address().port}/video3d/engine.html?ep=${slug}&q=${q}`);
 for(let i=0;i<600&&!err&&!(await p.evaluate('window.READY===true'));i++)await p.waitForTimeout(100);
 if(err){console.error('✗ 台本か部品のまちがい: '+err);process.exit(1)}
 const total=await p.evaluate('TOTAL'),mine=(_,i)=>i%W===K;
 if(mode==='probe'){const ts=[...Array(Math.floor(total*4)).keys()].map(i=>i/4),r=[];const from=Math.floor(ts.length*K/W),to=Math.floor(ts.length*(K+1)/W);for(const t of ts.slice(from,to))r.push(await p.evaluate(t=>probe(t),t));fs.writeFileSync(`${out}/probe-${K}.json`,JSON.stringify({info:await p.evaluate('INFO'),samples:r}))}
 else{const dir=`${out}/${mode==='sheet'?'sheet':mode}`;fs.mkdirSync(dir,{recursive:true});
  const list=mode==='stills'?arg.split(',').map(Number):mode==='sheet'?[...Array(Math.ceil(total/(+arg||1))).keys()].map(i=>i*(+arg||1)):[...Array(Math.ceil(total*30)).keys()].map(i=>i/30);
  const t0=Date.now();let n=0;for(let i=0;i<list.length;i++){if(!mine(0,i))continue;const f=`${dir}/${mode==='stills'?'t'+list[i]:String(i).padStart(5,'0')}.jpg`;if(process.env.RESUME&&fs.existsSync(f))continue;await p.evaluate(t=>{renderAt(t)},list[i]);await p.screenshot({path:f,type:'jpeg',quality:92});if(++n%200===0)console.log(`${n} コマ / ${((Date.now()-t0)/1000).toFixed(0)}秒`)}}
 await b.close();srv.close();
})().catch(e=>{console.error('✗ '+e.message);process.exit(1)});
