// 6G2U Awards - servidor local (sem dependências). Uso: node server.js
const http=require('http'),fs=require('fs'),os=require('os'),path=require('path');
const PORT=+process.env.PORT||3000,PIN=process.env.PIN||String(1000+Math.floor(Math.random()*9000));
const FILE=path.join(__dirname,'data.json');
let store={};try{store=JSON.parse(fs.readFileSync(FILE,'utf8'))}catch(e){}
const CATS=['Taradagem','Otários de SIGAA','Pirocudos','Mentira','Mascaradagem','Loucura','Miséria','Dinheiro','Godela','Bitola em Nota','Conversador de Merda','Punheta','Medo de BCT','Inconsequência','Papangu','Gelados','Top 3 Histórias Absurdas','Zé Listinha','Má Vontade pra Trabalho','Vagabundagem'];
if(!Object.keys(store).some(k=>k.startsWith('cats/')))CATS.forEach((t,i)=>store['cats/k'+String(i+1).padStart(2,'0')]={title:t,desc:'',mode:'rank',order:i+1});
let timer;const save=()=>{clearTimeout(timer);timer=setTimeout(()=>fs.writeFile(FILE,JSON.stringify(store),()=>{}),300)};
const clients=new Set();
const snap=adm=>JSON.stringify(Object.entries(store).filter(([k])=>adm||!k.startsWith('votes/')).map(([k,v])=>({k,v})));
function push(){const a=snap(true),p=snap(false);for(const c of clients)c.res.write('data: '+(c.adm?a:p)+'\n\n')}
const pub=p=>p.startsWith('votes/')||p.startsWith('done/');
const list=pre=>Object.entries(store).filter(([k])=>k.startsWith(pre)&&k.split('/').length===2).map(([k,v])=>({id:k.split('/')[1],...v}));
function validate(p,d){ // voto de participante (sem PIN)
  const [col,id]=p.split('/');if(!id||!/^[\w-]+_[\w-]+$/.test(id))return 'id inválido';
  const st=store['ceremony/state']||{},cats=list('cats/').sort((a,b)=>(a.order||0)-(b.order||0)),c=cats[st.catIdx];
  const pl=id.slice(id.lastIndexOf('_')+1),cid=id.slice(0,id.lastIndexOf('_')),players=list('players/');
  if(st.phase!=='voting'||!c||c.id!==cid)return 'votação fechada';
  if(!players.some(x=>x.id===pl))return 'participante inexistente';
  if(store[p])return 'voto já registrado';
  if(col==='done'){d.cat=cid;return ''}
  if(!store['done/'+id])return 'sem registro';
  const r=d.ranks;if(!Array.isArray(r)||new Set(r).size!==r.length||r.some(x=>!players.some(y=>y.id===x)))return 'ranking inválido';
  const need=c.mode==='single'?1:players.length-(st.selfVote===false?1:0);
  if(r.length!==need||(st.selfVote===false&&r.includes(pl)))return 'ranking inválido';
  d.cat=cid;d.player=pl;d.single=c.mode==='single';return '';
}
const body=req=>new Promise((ok,no)=>{let s='';req.on('data',c=>{s+=c;if(s.length>2e6){no();req.destroy()}});req.on('end',()=>{try{ok(JSON.parse(s||'{}'))}catch(e){no(e)}})});
http.createServer(async(req,res)=>{
  const u=new URL(req.url,'http://x'),pin=req.headers['x-pin']||u.searchParams.get('pin')||'',adm=pin===PIN,p=u.searchParams.get('path')||'';
  const send=(c,o)=>{res.writeHead(c,{'content-type':'application/json'});res.end(JSON.stringify(o||{}))};
  try{
  if(u.pathname==='/'||u.pathname==='/index.html'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});return res.end(fs.readFileSync(path.join(__dirname,'index.html')))}
  if(u.pathname==='/api/check')return send(adm?200:401);
  if(u.pathname==='/api/stream'){res.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache',connection:'keep-alive'});
    const c={res,adm};clients.add(c);res.write('retry: 1500\ndata: '+snap(adm)+'\n\n');req.on('close',()=>clients.delete(c));return}
  if(u.pathname==='/api/ping')return send(200);
  if(u.pathname==='/api/backup'){if(!adm)return send(401);res.writeHead(200,{'content-type':'application/json'});return res.end(JSON.stringify(store))}
  if(u.pathname==='/api/restore'&&req.method==='POST'){if(!adm)return send(401);const d=await body(req);if(!d||typeof d!=='object'||Array.isArray(d))return send(400);store=d;save();push();return send(200)}
  if(u.pathname==='/api/doc'){
    if(!/^[\w-]+\/[\w-]+$/.test(p))return send(400,{error:'path'});
    if(req.method==='GET'){if(p.startsWith('votes/')&&!adm)return send(403);const v=store[p];return send(200,{exists:v!==undefined,data:v})}
    if(req.method==='PUT'){const d=await body(req);
      if(!adm){if(!pub(p))return send(401,{error:'pin'});const e=validate(p,d);if(e)return send(409,{error:e})}
      store[p]=d;save();push();return send(200)}
    if(req.method==='DELETE'){if(!adm)return send(401);delete store[p];save();push();return send(200)}
  }
  send(404)}catch(e){send(500,{error:String(e)})}
}).listen(PORT,'0.0.0.0',()=>{
  const ips=Object.values(os.networkInterfaces()).flat().filter(i=>i.family==='IPv4'&&!i.internal).map(i=>i.address);
  console.log('\n🏆 6G2U AWARDS no ar!\nPIN do apresentador: '+PIN+'\n');
  (ips.length?ips:['localhost']).forEach(ip=>console.log(`Celulares : http://${ip}:${PORT}/\nTelevisão : http://${ip}:${PORT}/#tv\nApresentador: http://${ip}:${PORT}/#admin\n`));
});
