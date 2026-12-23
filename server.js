// Tayra online: serves index.html and runs every room. No packages needed.
// The game rules are read out of index.html (between the ENGINE and END marks), so there is one copy of them.
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').replace('<html ','<html data-online="1" ')
  .replace('</title>','</title>\n<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon.png"><link rel="apple-touch-icon" href="/icon.png"><meta name="theme-color" content="#073f4a"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="طيرة"><meta name="apple-mobile-web-app-status-bar-style" content="black">');
const icon=fs.readFileSync(path.join(__dirname,'icon.png'));
const manifest=JSON.stringify({id:'/',name:'لعبة طيرة',short_name:'طيرة',lang:'ar',dir:'rtl',start_url:'/',scope:'/',display:'standalone',orientation:'portrait',background_color:'#073f4a',theme_color:'#073f4a',
  icons:[{src:'/icon.png',sizes:'512x512',type:'image/png',purpose:'any'},{src:'/icon.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]});
const {fresh,deal,act,bot,actor,legal,can,sum}=new Function(html.split('/*ENGINE*/')[1].split('/*END*/')[0]+'\nreturn{fresh,deal,act,bot,actor,legal,can,sum}')();
const FAST=+process.env.FAST||1; // tests speed the clock up
const LIMIT=120e3/FAST,AWAY=20e3/FAST,BOT=1300/FAST,NEXT=20e3/FAST;
const BOTS=['أبو علي','حجي كريم','أبو سلام','ستار'];
const rooms=new Map();
const clean=x=>String(x||'').replace(/[<>&"'`\u0000-\u001f]/g,'').trim();
const face=x=>{const s=String(x||'');return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,60000}$/.test(s)?s:''};
const emoji=x=>clean(x).slice(0,12)||'😎';
const id=()=>crypto.randomBytes(12).toString('hex');
function code(){let c;do c=String(crypto.randomInt(10000,100000));while(rooms.has(c));return c}
const online=s=>!!s&&s.conns.size>0;
const live=S=>S&&S.ph!=='over'&&S.ph!=='end';

/* what seat k may see, turned so that k is always player 0 */
function view(R,k){
  const S=R.S;if(!S)return null;
  const p=x=>x==null?x:(x-k+4)%4,show=!live(S);
  return{ph:S.ph,mk:S.mk,c:S.c,max:S.max,turn:p(S.turn),last:p(S.last),starter:p(S.starter),
    arms:[0,1,2,3].map(i=>S.arms[(i+k)%4]),lastArm:S.lastArm<0?-1:p(S.lastArm),
    hands:[0,1,2,3].map(i=>{const h=S.hands[(i+k)%4];return i===0||show?h:h.map(()=>[0,0])}),
    rounds:S.rounds.map(r=>({type:r.type,p:p(r.p),pts:k%2?[r.pts[1],r.pts[0]]:r.pts})),
    say:S.say&&{...S.say,p:p(S.say.p)},gift:S.gift&&{to:p(S.gift.to),from:p(S.gift.from)},
    skip:S.skip&&{...S.skip,p:p(S.skip.p),by:p(S.skip.by)}}}
const write=(c,t,d)=>c.write('event: '+t+'\ndata: '+JSON.stringify(d)+'\n\n');
function sendState(R,only){R.seats.forEach((s,k)=>{if(!s||(only&&s!==only))return;const d={n:R.n,S:view(R,k),left:R.due&&actor(R.S)===k?Math.max(0,R.due-Date.now()):0,ready:R.ready.has(s.token)};s.conns.forEach(c=>write(c,'state',d))})}
function sendRoom(R,only){R.seats.forEach((s,k)=>{if(!s||(only&&s!==only))return;
  const seats=R.seats.map((x,i)=>x?{name:x.name,e:x.e,img:x.img,on:online(x),host:x.token===R.host}:{bot:1,name:BOTS[i],head:i%3+1});
  s.conns.forEach(c=>write(c,'room',{code:R.code,me:k,host:s.token===R.host,playing:!!R.S&&R.S.ph!=='end',seats}))})}

/* one timer a room: computer moves, automatic ماكو, time limits, next round */
function sched(R){
  clearTimeout(R.timer);R.due=0;const S=R.S;if(!S||S.ph==='end')return;
  if(S.ph==='over'){R.timer=setTimeout(()=>nextRound(R),NEXT);return}
  const k=actor(S),s=R.seats[k];
  if(!s){R.timer=setTimeout(()=>move(R,bot(S)),BOT);return}
  if(S.ph==='turn'&&!can(S,k)){R.timer=setTimeout(()=>move(R,{k:'maku'}),BOT);return}
  const t=online(s)?LIMIT:AWAY;R.due=Date.now()+t;R.timer=setTimeout(()=>move(R,late(S)),t)}
function options(S){const h=S.hands[actor(S)],o=[];
  if(S.ph==='fly')return[{k:'fly'},{k:'on'}];
  h.forEach((t,i)=>{const L=legal(S,t);if(S.ph==='start'){if(L.length)o.push({k:'start',i})}else if(L.length)L.forEach(n=>o.push({k:'play',i,n}));else if(S.ph==='maku')o.push({k:'give',i})});
  return o}
function late(S){if(S.ph==='fly')return{k:'fly'};const o=options(S);return o[crypto.randomInt(o.length)]}
function allowed(S,a){
  if(options(S).some(o=>o.k===a.k&&o.i===a.i&&o.n===a.n))return true;
  const k=actor(S);return a.k==='fly'&&S.ph==='turn'&&can(S,k)&&sum(S.hands[k])<=2}
function move(R,a){act(R.S,a);R.n++;R.ready.clear();sched(R);sendState(R);if(R.S.ph==='end')sendRoom(R)}
function nextRound(R){if(!R.S||R.S.ph!=='over')return;deal(R.S);R.n++;R.ready.clear();sched(R);sendState(R)}
function checkReady(R){if(R.S&&R.S.ph==='over'){const on=R.seats.filter(online);if(on.length&&on.every(s=>R.ready.has(s.token)))nextRound(R)}}
function drop(R,s){const k=R.seats.indexOf(s);if(k<0)return;s.conns.forEach(c=>c.end());R.seats[k]=null;
  if(!R.seats.some(Boolean)){clearTimeout(R.timer);rooms.delete(R.code);return}
  if(R.host===s.token)R.host=(R.seats.find(online)||R.seats.find(Boolean)).token;
  if(live(R.S)&&actor(R.S)===k)sched(R);sendRoom(R);sendState(R);checkReady(R)}

const API={
  create(b){if(rooms.size>=1000)return{err:'السيرفر مليان، جرب بعد شوية'};
    const R={code:code(),seats:[null,null,null,null],S:null,n:0,ready:new Set(),due:0,at:Date.now()};rooms.set(R.code,R);const s=seat(b);R.seats[0]=s;R.host=s.token;return{code:R.code,token:s.token}},
  join(b,R){const old=R.seats.find(s=>s&&s.token===b.token);if(old){Object.assign(old,who(b));sendRoom(R);return{code:R.code,token:old.token}}
    const k=[2,1,3,0].find(i=>!R.seats[i]);if(k==null)return{err:'الغرفة مليانة'};
    const s=seat(b);R.seats[k]=s;if(live(R.S)&&actor(R.S)===k)sched(R);sendRoom(R);sendState(R);return{code:R.code,token:s.token}},
  sit(b,R,s){const k=+b.seat;if(R.S&&R.S.ph!=='end')return{err:'ما يصير تبدل مكانك والمباراة شغالة'};
    if(![0,1,2,3].includes(k)||R.seats[k])return{err:'هذا المكان مأخوذ'};R.seats[R.seats.indexOf(s)]=null;R.seats[k]=s;R.S=null;sendRoom(R);sendState(R);return{}},
  start(b,R,s){if(s.token!==R.host)return{err:'صاحب الغرفة هو اللي يبدي'};if(R.S&&R.S.ph!=='end')return{};
    R.S=fresh(Math.max(1,Math.min(50,Math.floor(+b.max)||15)));R.n++;R.ready.clear();sched(R);sendRoom(R);sendState(R);return{}},
  act(b,R,s){const S=R.S,a=b.a||{};if(!live(S)||b.n!==R.n||R.seats[actor(S)]!==s||!allowed(S,a))return{err:'stale'};move(R,{k:a.k,i:a.i,n:a.n});return{}},
  ready(b,R,s){if(R.S&&R.S.ph==='over'){R.ready.add(s.token);sendState(R,s);checkReady(R)}return{}},
  emote(b,R,s){if(Date.now()-(s.em||0)<1200)return{};s.em=Date.now();const k=R.seats.indexOf(s),e=emoji(b.e);R.seats.forEach((x,i)=>x&&x!==s&&x.conns.forEach(c=>write(c,'emote',{p:(k-i+4)%4,e})));return{}},
  me(b,R,s){Object.assign(s,who(b));sendRoom(R);return{}},
  leave(b,R,s){drop(R,s);return{}},
  ping(){return{}}};
const who=b=>({name:clean(b.name).slice(0,14)||'لاعب',e:emoji(b.e),img:face(b.img)});
const seat=b=>({token:id(),conns:new Set(),...who(b)});
const hits=new Map();setInterval(()=>hits.clear(),10e3).unref();

http.createServer((q,r)=>{
  const u=new URL(q.url,'http://x'),json=(c,o)=>{r.writeHead(c,{'content-type':'application/json','cache-control':'no-store'});r.end(JSON.stringify(o))};
  if(q.method==='GET'&&u.pathname==='/'){r.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-cache','referrer-policy':'no-referrer','x-content-type-options':'nosniff'});return r.end(html)}
  if(q.method==='GET'&&u.pathname==='/icon.png'){r.writeHead(200,{'content-type':'image/png','cache-control':'max-age=86400'});return r.end(icon)}
  if(q.method==='GET'&&u.pathname==='/manifest.webmanifest'){r.writeHead(200,{'content-type':'application/manifest+json'});return r.end(manifest)}
  if(q.method==='GET'&&u.pathname==='/events'){
    const R=rooms.get(u.searchParams.get('code')),s=R&&R.seats.find(x=>x&&x.token===u.searchParams.get('token'));
    if(!s){r.writeHead(204);return r.end()} // tells EventSource to stop
    r.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache, no-transform','x-accel-buffering':'no'});r.write('retry: 1500\n\n');
    const was=online(s);s.conns.add(r);R.at=Date.now();
    if(!was&&live(R.S)&&R.seats[actor(R.S)]===s)sched(R);
    sendRoom(R);sendState(R,s);
    q.on('close',()=>{s.conns.delete(r);if(rooms.get(R.code)!==R||!R.seats.includes(s)||online(s))return;
      if(R.host===s.token)setTimeout(()=>{if(!online(s)&&R.host===s.token){const o=R.seats.find(online);if(o){R.host=o.token;sendRoom(R)}}},AWAY);
      if(live(R.S)&&R.seats[actor(R.S)]===s)sched(R);sendRoom(R);checkReady(R)});return}
  const f=q.method==='POST'&&u.pathname.startsWith('/api/')&&u.pathname.slice(5);
  if(!f||!Object.hasOwn(API,f))return json(404,{err:'404'});
  const ip=String(q.headers['x-forwarded-for']||q.socket.remoteAddress).split(',')[0],h=(hits.get(ip)||0)+1;hits.set(ip,h);if(h>150*FAST)return json(429,{err:'محاولات هواي، انتظر شوية'});
  let body='';q.setEncoding('utf8');q.on('data',d=>{body+=d;if(body.length>70000)q.destroy()});
  q.on('end',()=>{try{const b=JSON.parse(body||'{}');if(f==='create')return json(200,API.create(b));
    const R=rooms.get(String(b.code||''));if(!R)return json(200,{err:'ماكو غرفة بهذا الرقم',gone:1});R.at=Date.now();
    if(f==='join')return json(200,API.join(b,R));
    const s=R.seats.find(x=>x&&x.token===b.token);if(!s)return json(200,{err:'إنت مو بهاي الغرفة',gone:1});
    json(200,API[f](b,R,s))}catch(e){if(!(e instanceof SyntaxError))console.error(e);json(400,{err:'صار خلل، جرب مرة ثانية'})}});
}).listen(process.env.PORT||3000,()=>console.log('Tayra is running'));
setInterval(()=>rooms.forEach(R=>R.seats.forEach(s=>s&&s.conns.forEach(c=>c.write(': \n\n')))),20e3);
setInterval(()=>rooms.forEach((R,c)=>{if(!R.seats.some(online)&&Date.now()-R.at>10*60e3){clearTimeout(R.timer);rooms.delete(c)}}),60e3);
