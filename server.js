// Tayra online: serves index.html and runs every room. No packages needed.
// The game rules are read out of index.html (between the ENGINE and END marks), so there is one copy of them.
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),A=require('./accounts.js');
const html=fs.readFileSync(path.join(__dirname,'index.html'),'utf8').replace('<html ','<html data-online="1" data-gid="'+A.CLIENT+'" ')
  .replace('</title>','</title>\n<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon.png"><link rel="apple-touch-icon" href="/icon.png"><meta name="theme-color" content="#073f4a"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="طيرة"><meta name="apple-mobile-web-app-status-bar-style" content="black">');
const icon=fs.readFileSync(path.join(__dirname,'icon.png'));
const manifest=JSON.stringify({id:'/',name:'طيرة',short_name:'طيرة',lang:'ar',dir:'rtl',start_url:'/',scope:'/',display:'standalone',orientation:'portrait',background_color:'#073f4a',theme_color:'#073f4a',
  icons:[{src:'/icon.png',sizes:'512x512',type:'image/png',purpose:'any'},{src:'/icon.png',sizes:'512x512',type:'image/png',purpose:'maskable'}]});
const {fresh,deal,act,bot,actor,legal,can,sum}=new Function(html.split('/*ENGINE*/')[1].split('/*END*/')[0]+'\nreturn{fresh,deal,act,bot,actor,legal,can,sum}')();
const FAST=+process.env.FAST||1; // tests speed the clock up
const LIMIT=120e3/FAST,AWAY=20e3/FAST,BOT=1300/FAST,NEXT=20e3/FAST,FIND=30e3/FAST,QUICK=45e3/FAST;
// Voice: relayed by this server (see /voice at the end), or phone to phone where STUN finds a way. ICE_SERVERS (JSON) can replace the STUN list.
let ICE=[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}];try{if(process.env.ICE_SERVERS)ICE=JSON.parse(process.env.ICE_SERVERS)}catch(e){console.error('ICE_SERVERS is not valid JSON')}
const BOTS=['أبو علي','حجي كريم','أبو سلام','ستار'];
const rooms=new Map();
const MAIL='dawandy1@gmail.com';
const PRIVACY=`<!DOCTYPE html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>سياسة الخصوصية، طيرة</title><body style="font:17px/1.8 Tahoma,sans-serif;max-width:680px;margin:auto;padding:24px;background:#fff6e2;color:#1c1a1e"><h1>سياسة الخصوصية، تطبيق طيرة</h1>
<p>التطبيق ما بيه إعلانات، وما نبيع معلوماتك لأي أحد.</p>
<h2>حسابك</h2><p>من تفتح التطبيق ينطيك رقم لاعب. نحفظ بالسيرفر: رقم اللاعب، والاسم والصورة أو الإيموجي اللي تختارهم، ومستواك واستكاناتك واللي شريته من المتجر وإحصائيات لعبك، وقائمة أصدقائك وطلباتك واللي حظرتهم، وآخر وقت فتحت بيه التطبيق، وكم دقيقة استخدمته ولعبت بيه كل يوم. هاي الأرقام يشوفها صاحب التطبيق بس، حتى يعرف شلون يطوره. ونستخدم كوكي وحدة حتى نعرف حسابك.</p>
<h2>الربط بحساب Google</h2><p>اختياري. نحفظ رقم تعريف حساب Google بس، حتى ترجع لحسابك من جهاز ثاني. ما نحفظ إيميلك ولا اسمك بـ Google، وما نوصل لأي شي ثاني بحسابك.</p>
<h2>شنو يشوفون اللاعبين</h2><p>اسمك والإيموجي ومستواك وإحصائياتك يشوفوها اللي يلعبون وياك. صورتك يشوفوها أصدقاؤك واللي وياك بغرفة خاصة، وبس. رقم اللاعب يظهر لأصدقائك واللي تنطيه إياه.</p>
<h2>المحادثة الصوتية</h2><p>اختيارية وبغرف الأصدقاء بس. الصوت يمر من سيرفر التطبيق أو ينتقل مباشرة بين الأجهزة، وبالحالتين ما نسجله ولا نحفظه. وحتى يصير الاتصال المباشر، أجهزة اللاعبين بالمحادثة تتبادل عنوان الإنترنت (IP) بينها، ونستخدم خدمة STUN من Google وCloudflare.</p>
<h2>على جهازك</h2><p>سجل آخر المباريات والإعدادات تنحفظ بمتصفح جهازك. مزود الاستضافة ممكن يسجل عنوان الإنترنت (IP) لتشغيل الخدمة.</p>
<h2>حذف الحساب</h2><p>افتح الحساب داخل التطبيق واضغط "احذف حسابي". ينمسح حسابك وكل بياناته من السيرفر مباشرة. وإذا ما تكدر تدخل، راسلنا. حساب الضيف اللي ما لعب أونلاين وما عنده أصدقاء ينمسح بعد 60 يوم من آخر استخدام.</p>
<h2>للتواصل</h2><p><a href="mailto:${MAIL}">${MAIL}</a></p></body></html>`;
const BOARD=fs.readFileSync(path.join(__dirname,'admin.html'),'utf8');
const clean=x=>String(x||'').replace(/[<>&"'`\u0000-\u001f]/g,'').trim();
const face=x=>{const s=String(x||'');return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]{1,60000}$/.test(s)?s:''};
const emoji=x=>{const s=String(x||'').slice(0,16);return/^[\p{Extended_Pictographic}\p{Emoji_Modifier}\u200d\ufe0f\u2640\u2642]+$/u.test(s)?s:'😎'};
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
    say:S.say&&{...S.say,p:p(S.say.p)},kill:S.kill&&{...S.kill,p:p(S.kill.p)},gift:S.gift&&{to:p(S.gift.to),from:p(S.gift.from)},
    skip:S.skip&&{...S.skip,p:p(S.skip.p),by:p(S.skip.by)}}}
const badge=x=>{const u=x.uid&&A.byId(x.uid);if(!u)return{};const L=A.lvl(u.xp);return{lvl:L,title:A.title(L),acc:1}};
const write=(c,t,d)=>c.write('event: '+t+'\ndata: '+JSON.stringify(d)+'\n\n');
function sendState(R,only){R.seats.forEach((s,k)=>{if(!s||(only&&s!==only))return;const d={n:R.n,S:view(R,k),left:R.due&&actor(R.S)===k?Math.max(0,R.due-Date.now()):0,ready:R.ready.has(s.token)};s.conns.forEach(c=>write(c,'state',d))})}
function sendRoom(R,only){R.seats.forEach((s,k)=>{if(!s||(only&&s!==only))return;
  const seats=R.seats.map((x,i)=>x?{name:x.name,e:x.e,img:x.img,on:online(x),host:x.token===R.host,pid:x.pid,voice:x.voice,...badge(x)}:{bot:1,name:BOTS[i],head:i%3+1});
  s.conns.forEach(c=>write(c,'room',{code:R.code,me:k,host:!R.pub&&s.token===R.host,pub:!!R.pub,ice:R.pub?undefined:ICE,wait:R.startAt?Math.max(0,R.startAt-Date.now()):0,playing:!!R.S&&R.S.ph!=='end',seats}))})}

/* one timer a room: computer moves, automatic ماكو, time limits, next round */
function sched(R){
  clearTimeout(R.timer);R.due=0;const S=R.S;if(!S||S.ph==='end')return;const WAIT=BOT+(S.kill?1900/FAST:0);
  if(S.ph==='over'){R.timer=setTimeout(()=>nextRound(R),NEXT);return}
  const k=actor(S),s=R.seats[k];
  if(!s){R.timer=setTimeout(()=>move(R,bot(S)),WAIT);return}
  if(S.ph==='turn'&&!can(S,k)){R.timer=setTimeout(()=>move(R,{k:'maku'}),WAIT);return}
  const t=!online(s)?AWAY:R.pub?QUICK:LIMIT;R.due=Date.now()+t;R.timer=setTimeout(()=>{s.miss=(s.miss||0)+1;if(R.pub&&s.miss>=2){send(s,'out');drop(R,s);return}move(R,late(S))},t)}
const send=(s,t)=>s.conns.forEach(c=>write(c,t,{}));
function options(S){const h=S.hands[actor(S)],o=[];
  if(S.ph==='fly')return[{k:'fly'},{k:'on'}];
  h.forEach((t,i)=>{const L=legal(S,t);if(S.ph==='start'){if(L.length)o.push({k:'start',i})}else if(L.length)L.forEach(n=>o.push({k:'play',i,n}));else if(S.ph==='maku')o.push({k:'give',i})});
  return o}
function late(S){if(S.ph==='fly')return{k:'fly'};const o=options(S);return o[crypto.randomInt(o.length)]}
function allowed(S,a){
  if(options(S).some(o=>o.k===a.k&&o.i===a.i&&o.n===a.n))return true;
  const k=actor(S);return a.k==='fly'&&S.ph==='turn'&&can(S,k)&&sum(S.hands[k])<=2}
const SAYS=6; // quick messages, by number: the words are in index.html
function move(R,a){act(R.S,a);if(R.S.kill){const s=R.seats[R.S.kill.p];R.S.kill.fx=s?A.fxOf(s.uid):'hit'}R.n++;R.ready.clear();if(!live(R.S))tally(R);sched(R);sendState(R);if(R.S.ph==='end'){A.match((Date.now()-R.t0)/1000,R.S.max,R.seats.filter(online).length,R.pub);prize(R);sendRoom(R);presence(R)}}
/* who played which rounds, so a late joiner is paid for his own part only */
function tally(R){const r=R.S.rounds[R.S.rounds.length-1];R.seats.forEach((s,k)=>{if(!s||!s.uid)return;const t=R.tal.get(s.token)||{rounds:0,fly:0,x:0};t.rounds++;if(r.p===k&&r.type==='fly')t.fly++;if(r.p===k&&r.type==='x')t.x++;R.tal.set(s.token,t)})}
/* istikans and experience: online matches with two or more real players still there at the end */
function prize(R){
  const S=R.S,tot=[0,1].map(k=>S.rounds.reduce((a,r)=>a+r.pts[k],0)),seen=new Set(),rows=[];
  R.seats.forEach((s,k)=>{const t=s&&s.uid&&online(s)&&R.tal.get(s.token);if(!t||seen.has(s.uid))return;seen.add(s.uid);rows.push({s,uid:s.uid,...t,won:tot[k%2]<tot[1-k%2]})});
  const pay=rows.length>1?rows.map(w=>({w,g:A.reward([w],S.max>=5&&w.rounds>=S.max/2)[0]})):[];
  R.seats.forEach(s=>{if(!s||!s.uid)return;const p=pay.find(x=>x.w.s===s);s.conns.forEach(c=>write(c,'prize',p&&p.g?{cups:p.g.cups,xp:p.g.xp,up:p.g.up,lvl:p.g.lvl,title:p.g.title}:{none:1}));if(p)tell(s.uid,'acct',{})})}
function nextRound(R){if(!R.S||R.S.ph!=='over')return;deal(R.S);R.n++;R.ready.clear();sched(R);sendState(R)}
function begin(R,max){R.startAt=0;R.tal=new Map();R.t0=Date.now();R.S=fresh(max);R.n++;R.ready.clear();sched(R);sendRoom(R);sendState(R);presence(R)}
/* a public room starts when four people are in, or when the wait is over */
function waitPub(R){clearTimeout(R.timer);const full=R.seats.every(Boolean),at=full?Date.now()+3e3/FAST:R.openAt;R.startAt=at;R.timer=setTimeout(()=>{R.seats.forEach((s,k)=>{if(s&&!online(s))R.seats[k]=null});if(R.seats.some(Boolean))begin(R,5);else rooms.delete(R.code)},Math.max(0,at-Date.now()))}
function checkReady(R){if(R.S&&R.S.ph==='over'){const on=R.seats.filter(online);if(on.length&&on.every(s=>R.ready.has(s.token)))nextRound(R)}}
function drop(R,s){const k=R.seats.indexOf(s);if(k<0)return;s.conns.forEach(c=>c.end());R.seats[k]=null;nudge(s.uid);
  if(!R.seats.some(Boolean)){clearTimeout(R.timer);rooms.delete(R.code);return}
  if(R.host===s.token)R.host=(R.seats.find(online)||R.seats.find(Boolean)).token;
  if(R.pub&&!R.S)waitPub(R);if(live(R.S)&&actor(R.S)===k)sched(R);sendRoom(R);sendState(R);checkReady(R)}

const API={
  create(b,u){if(rooms.size>=1000)return{err:'السيرفر مليان، جرب بعد شوية'};
    const R={code:code(),seats:[null,null,null,null],S:null,n:0,ready:new Set(),due:0,at:Date.now()};rooms.set(R.code,R);const s=seat(b,u);R.seats[0]=s;R.host=s.token;return{code:R.code,token:s.token}},
  quick(b,u){const s=seat(b,u);s.img='';let R=[...rooms.values()].find(x=>x.pub&&!x.S&&x.seats.some(online)&&x.seats.some(y=>!y)&&!(u&&x.seats.some(y=>y&&y.uid&&(y.uid===u.id||A.blocked(u.id,y.uid)))));
    if(!R){if(rooms.size>=1000)return{err:'السيرفر مليان، جرب بعد شوية'};R={code:code(),pub:true,seats:[null,null,null,null],S:null,n:0,ready:new Set(),due:0,at:Date.now(),openAt:Date.now()+FIND};rooms.set(R.code,R)}
    R.seats[[0,1,2,3].find(i=>!R.seats[i])]=s;R.host=R.host||s.token;waitPub(R);sendRoom(R);return{code:R.code,token:s.token}},
  voice(b,R,s){const v=[1,2].includes(b.v)&&!R.pub?b.v:0;if(v!==s.voice){s.voice=v;sendRoom(R)}return{ice:ICE}},
  rtc(b,R,s){const t=R.seats.find(x=>x&&x.pid===b.to);if(t&&t!==s&&!R.pub&&s.voice&&t.voice)t.conns.forEach(c=>write(c,'rtc',{from:s.pid,d:b.d}));return{}},
  join(b,R,u){const old=R.seats.find(s=>s&&s.token===b.token);if(old){Object.assign(old,who(b));sendRoom(R);return{code:R.code,token:old.token}}
    if(R.pub)return{err:'ماكو غرفة بهذا الرقم'};const k=[2,1,3,0].find(i=>!R.seats[i]);if(k==null)return{err:'الغرفة مليانة'};
    const s=seat(b,u);R.seats[k]=s;if(live(R.S)&&actor(R.S)===k)sched(R);sendRoom(R);sendState(R);return{code:R.code,token:s.token}},
  sit(b,R,s){if(R.pub)return{};const k=+b.seat;if(R.S&&R.S.ph!=='end')return{err:'ما يصير تبدل مكانك والمباراة شغالة'};
    if(![0,1,2,3].includes(k)||R.seats[k])return{err:'هذا المكان مأخوذ'};R.seats[R.seats.indexOf(s)]=null;R.seats[k]=s;R.S=null;sendRoom(R);sendState(R);return{}},
  start(b,R,s){if(R.pub||s.token!==R.host)return{err:'صاحب الغرفة هو اللي يبدي'};if(R.S&&R.S.ph!=='end')return{};
    begin(R,Math.max(1,Math.min(50,Math.floor(+b.max)||15)));return{}},
  act(b,R,s){const S=R.S,a=b.a||{};if(!live(S)||b.n!==R.n||R.seats[actor(S)]!==s||!allowed(S,a))return{err:'stale'};s.miss=0;move(R,{k:a.k,i:a.i,n:a.n});return{}},
  ready(b,R,s){if(R.S&&R.S.ph==='over'){R.ready.add(s.token);sendState(R,s);checkReady(R)}return{}},
  emote(b,R,s){if(Date.now()-(s.em||0)<1200)return{};s.em=Date.now();const k=R.seats.indexOf(s),say=Number.isInteger(b.q)&&b.q>=0&&b.q<SAYS,e=say?undefined:emoji(b.e),q=say?b.q:undefined;R.seats.forEach((x,i)=>x&&x!==s&&x.conns.forEach(c=>write(c,'emote',{p:(k-i+4)%4,e,q})));return{}},
  me(b,R,s){Object.assign(s,who(b));if(R.pub)s.img='';sendRoom(R);return{}},
  leave(b,R,s){drop(R,s);return{}},
  ping(){return{}}};
const who=b=>({name:clean(b.name).slice(0,14)||'لاعب',e:emoji(b.e),img:face(b.img)});
const seat=(b,u)=>({token:id(),uid:u?u.id:0,pid:crypto.randomBytes(6).toString('hex'),voice:0,conns:new Set(),...who(b)});
/* ---- people: presence, friends, invitations ---- */
const lines=new Map(); // user id -> open connections
const tell=(uid,t,d)=>{const L=lines.get(uid);if(L)L.forEach(c=>write(c,t,d))};
const friends=uid=>A.all("SELECT u.* FROM rel r JOIN users u ON u.id=r.b WHERE r.a=? AND r.k='f' ORDER BY u.name",uid);
const nudge=uid=>{if(uid)friends(uid).forEach(f=>tell(f.id,'friends',{}))};
const presence=R=>R.seats.forEach(s=>s&&nudge(s.uid));
const seatOf=uid=>{for(const R of rooms.values()){const s=R.seats.find(x=>x&&x.uid===uid&&online(x));if(s)return{R,s}}return null};
const byPid=pid=>{for(const R of rooms.values()){const s=R.seats.find(x=>x&&x.pid===pid);if(s)return s.uid?A.byId(s.uid):null}return null};
const state=uid=>{const p=seatOf(uid);return p&&p.R.S&&p.R.S.ph!=='end'?2:lines.has(uid)||p?1:0};
/* a photo goes to friends only; a number to friends or whoever already has it */
function card(u,t,num){const f=A.has(u.id,t.id,'f'),L=A.lvl(t.xp);return{name:t.name,e:t.e,img:f||u.id===t.id?t.img:'',lvl:L,title:A.title(L),stats:A.stat(t),num:f||num?t.num:'',on:f?state(t.id):0,
  rel:u.id===t.id?'me':f?'f':A.has(u.id,t.id,'b')?'b':A.has(t.id,u.id,'r')?'in':A.has(u.id,t.id,'r')?'out':''}}
const count=(uid,k)=>A.get('SELECT count(*) n FROM rel WHERE a=? AND k=?',uid,k).n;
function link(a,b){A.tx(()=>{A.run("DELETE FROM rel WHERE k='r' AND ((a=? AND b=?) OR (a=? AND b=?))",a,b,b,a);for(const[x,y]of[[a,b],[b,a]])A.run("INSERT OR IGNORE INTO rel VALUES(?,?,'f',?)",x,y,Date.now())})}
function cut(a,b,ks){for(const k of ks)A.run('DELETE FROM rel WHERE k=? AND ((a=? AND b=?) OR (a=? AND b=?))',k,a,b,b,a)}
const target=b=>b.pid?byPid(String(b.pid)):A.byNum(b.num),NONE={err:'ماكو لاعب بهذا الرقم'};
const pace=new Map();setInterval(()=>pace.clear(),60e3).unref();
const slow=(uid,n)=>{const c=(pace.get(uid)||0)+1;pace.set(uid,c);return c>n*FAST};
const MIN=60/FAST;
setInterval(()=>{const at=new Set();rooms.forEach(R=>{if(live(R.S))R.seats.forEach(s=>{if(s&&s.uid&&online(s))at.add(s.uid)})});
  try{A.tx(()=>new Set([...lines.keys(),...at]).forEach(uid=>{if(A.byId(uid))A.tick(uid,60,at.has(uid)?60:0)}))}catch(e){console.error('tick',e.message)}},MIN*1000).unref();
const PEOPLE={
  admin(b,u){if(!A.isAdmin(u))return{err:'هاي الصفحة لصاحب التطبيق بس'};let people=0,games=0;rooms.forEach(R=>{if(live(R.S))games++;people+=R.seats.filter(online).length});return{...A.report(),now:{open:lines.size,people,rooms:rooms.size,games}}},
  friends(b,u){return{friends:friends(u.id).map(f=>card(u,f)),
    asks:A.all("SELECT u.* FROM rel r JOIN users u ON u.id=r.a WHERE r.b=? AND r.k='r' ORDER BY r.at DESC LIMIT 50",u.id).map(f=>card(u,f,1)),
    sent:A.all("SELECT u.* FROM rel r JOIN users u ON u.id=r.b WHERE r.a=? AND r.k='r' ORDER BY r.at DESC",u.id).map(f=>({name:f.name,e:f.e})),
    blocked:A.all("SELECT u.* FROM rel r JOIN users u ON u.id=r.b WHERE r.a=? AND r.k='b'",u.id).map(f=>({name:f.name,e:f.e,num:f.num}))}},
  card(b,u){if(slow(u.id,40))return{err:'انتظر شوية وجرب'};const t=target(b);if(!t||A.has(t.id,u.id,'b'))return NONE;return card(u,t,!b.pid)},
  ask(b,u){if(slow(u.id,40))return{err:'انتظر شوية وجرب'};const t=target(b);if(!t)return NONE;if(t.id===u.id)return{err:'هذا رقمك إنت'};if(A.has(u.id,t.id,'f'))return{err:'هو صديقك أصلاً'};
    if(A.has(u.id,t.id,'b'))return{err:'إنت حاظره. شيل الحظر أول.'};
    if(A.has(t.id,u.id,'r')){link(u.id,t.id);tell(t.id,'friends',{added:u.name});return{added:1}}
    if(A.has(t.id,u.id,'b')||(b.pid&&t.noreq))return{err:'هذا اللاعب ما يستقبل طلبات صداقة'};
    if(count(u.id,'r')>=50||count(u.id,'f')>=200)return{err:'وصلت للحد الأعلى من الطلبات أو الأصدقاء'};
    A.run("INSERT OR IGNORE INTO rel VALUES(?,?,'r',?)",u.id,t.id,Date.now());tell(t.id,'friends',{ask:u.name});return{sent:1}},
  answer(b,u){const t=A.byNum(b.num);if(!t||!A.has(t.id,u.id,'r'))return{err:'الطلب ما موجود بعد'};if(b.ok){if(count(u.id,'f')>=200||count(t.id,'f')>=200)return{err:'وصلتوا للحد الأعلى من الأصدقاء'};link(u.id,t.id);tell(t.id,'friends',{added:u.name});return{added:1}}
    A.run("DELETE FROM rel WHERE a=? AND b=? AND k='r'",t.id,u.id);tell(t.id,'friends',{});return{}},
  unfriend(b,u){const t=A.byNum(b.num);if(!t)return NONE;cut(u.id,t.id,['f','r']);tell(t.id,'friends',{});return{}},
  block(b,u){const t=target(b);if(!t||t.id===u.id)return NONE;cut(u.id,t.id,['f','r']);A.run("INSERT OR IGNORE INTO rel VALUES(?,?,'b',?)",u.id,t.id,Date.now());tell(t.id,'friends',{});return{}},
  unblock(b,u){const t=A.byNum(b.num);if(t)A.run("DELETE FROM rel WHERE a=? AND b=? AND k='b'",u.id,t.id);return{}},
  buy(b,u){const x=A.buy(u,String(b.item));return x.err?x:{ok:1}},
  wear(b,u){const x=A.wear(u,String(b.fx));return x.err?x:{ok:1}},
  opts(b,u){A.run('UPDATE users SET noreq=? WHERE id=?',b.noreq?1:0,u.id);return{}},
  invite(b,u){const t=A.byNum(b.num),R=rooms.get(String(b.code||''));if(!t||!A.has(u.id,t.id,'f'))return{err:'هو مو بقائمة أصدقائك'};
    if(!R||R.pub||!R.seats.some(s=>s&&s.uid===u.id&&s.token===b.token))return{err:'سوي غرفة أول'};if(R.seats.every(Boolean))return{err:'الغرفة مليانة'};
    const st=state(t.id);if(st===2)return{err:'صديقك ديلعب هسه'};if(!lines.has(t.id))return{err:'صديقك مو متصل. ارسله الرابط.'};if(slow(u.id,40))return{err:'انتظر شوية وجرب'};
    tell(t.id,'invite',{code:R.code,num:u.num,name:u.name,e:u.e,img:u.img});return{}},
  save(b,u){const w=who(b);A.run('UPDATE users SET name=?,e=?,img=? WHERE id=?',w.name,w.e,w.img,u.id);nudge(u.id);return{}}};
/* first call of every visit: finds the account, or makes a guest one */
const born=new Map();setInterval(()=>born.clear(),36e5).unref();
function hello(b,x){let u=A.user(x.key),key=x.key,fresh=0;
  if(!u){if(b.peek)return{none:1};const n=(born.get(x.ip)||0)+1;born.set(x.ip,n);if(n>80*FAST)return{err:'محاولات هواي، انتظر شوية'};u=A.create(who(b));key=A.session(u.id);x.cookie(key);fresh=1}
  else x.cookie(key);
  A.run('UPDATE users SET seen=? WHERE id=?',Date.now(),u.id);const g=A.gift(u);return{...A.mine(A.byId(u.id),key),gift:g,fresh}}
async function google(b,x){const u=A.user(x.key);if(!u)return{err:'افتح التطبيق من جديد وجرب'};if(slow(u.id,40))return{err:'انتظر شوية وجرب'};
  let sub;try{sub=await A.google(b.cred,A.nonce(x.key))}catch(e){console.error('google keys',e.message);return{err:'ما كدرنا نوصل لـ Google، جرب بعد شوية'}}
  if(!sub)return{err:'ما كدرنا نتأكد من حساب Google، جرب مرة ثانية'};
  const o=A.get('SELECT * FROM users WHERE google=?',sub);if(o&&o.id===u.id)return A.mine(u,x.key);
  if(o){if(!b.sure)return{other:{name:o.name,e:o.e,lvl:A.lvl(o.xp),cups:o.cups},lose:!u.google&&(u.xp>0||count(u.id,'f')>0)};
    A.run('DELETE FROM sessions WHERE hash=?',A.sha(x.key));const key=A.session(o.id);x.cookie(key);return{...A.mine(o,key),moved:1}}
  if(u.google)return{err:'حسابك مربوط بحساب Google ثاني'};
  A.run('UPDATE users SET google=? WHERE id=?',sub,u.id);return{...A.mine(A.byId(u.id),x.key),linked:1}}
function gone(u){const p=seatOf(u.id);if(p)p.s.uid=0;const L=lines.get(u.id);if(L)L.forEach(c=>c.end())}
const DOOR={hello,google,
  logout(b,x){const u=A.user(x.key);if(u&&!u.google)return{err:'اربط حسابك بـ Google أول حتى ما تخسره'};if(u){gone(u);A.run('DELETE FROM sessions WHERE hash=?',A.sha(x.key))}x.cookie('');return{}},
  erase(b,x){const u=A.user(x.key);if(!u||b.sure!==u.num)return{err:'صار خلل، جرب مرة ثانية'};const fs=friends(u.id);gone(u);A.run('DELETE FROM users WHERE id=?',u.id);fs.forEach(f=>tell(f.id,'friends',{}));x.cookie('');return{}}};
const hits=new Map();setInterval(()=>hits.clear(),10e3).unref();

const web=http.createServer((q,r)=>{
  const u=new URL(q.url,'http://x'),json=(c,o)=>{r.writeHead(c,{'content-type':'application/json','cache-control':'no-store'});r.end(JSON.stringify(o))};
  if(q.method==='GET'&&u.pathname==='/'){r.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-cache','referrer-policy':'strict-origin-when-cross-origin','x-content-type-options':'nosniff'});return r.end(html)}
  if(q.method==='GET'&&u.pathname==='/icon.png'){r.writeHead(200,{'content-type':'image/png','cache-control':'max-age=86400'});return r.end(icon)}
  if(q.method==='GET'&&u.pathname==='/manifest.webmanifest'){r.writeHead(200,{'content-type':'application/manifest+json'});return r.end(manifest)}
  if(q.method==='GET'&&u.pathname==='/admin'){r.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store','x-robots-tag':'noindex'});return r.end(BOARD)}
  if(q.method==='GET'&&u.pathname==='/privacy'){r.writeHead(200,{'content-type':'text/html; charset=utf-8'});return r.end(PRIVACY)}
  if(q.method==='GET'&&u.pathname==='/.well-known/assetlinks.json'){r.writeHead(200,{'content-type':'application/json'});return r.end(process.env.ASSETLINKS||'[]')}
  const key=((q.headers.cookie||'').match(/(?:^|;\s*)tk=([0-9a-f]{48})/)||[])[1]||'';
  if(q.method==='GET'&&u.pathname==='/me'){const m=A.user(key);if(!m){r.writeHead(204);return r.end()}
    r.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache, no-transform','x-accel-buffering':'no'});r.write('retry: 3000\n\n');
    let L=lines.get(m.id);const first=!L;if(!L)lines.set(m.id,L=new Set());L.add(r);if(first)nudge(m.id);
    q.on('close',()=>{L.delete(r);if(!L.size&&lines.get(m.id)===L){lines.delete(m.id);A.run('UPDATE users SET seen=? WHERE id=?',Date.now(),m.id);nudge(m.id)}});return}
  if(q.method==='GET'&&u.pathname==='/events'){
    const R=rooms.get(u.searchParams.get('code')),s=R&&R.seats.find(x=>x&&x.token===u.searchParams.get('token'));
    if(!s){r.writeHead(204);return r.end()} // tells EventSource to stop
    r.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-cache, no-transform','x-accel-buffering':'no'});r.write('retry: 1500\n\n');
    const was=online(s);s.conns.add(r);R.at=Date.now();
    if(!was&&live(R.S)&&R.seats[actor(R.S)]===s)sched(R);
    sendRoom(R);sendState(R,s);
    q.on('close',()=>{s.conns.delete(r);if(rooms.get(R.code)!==R||!R.seats.includes(s)||online(s))return;
      if(R.pub)setTimeout(()=>{if(rooms.get(R.code)===R&&R.seats.includes(s)&&!online(s))drop(R,s)},R.S?60e3/FAST:8e3/FAST);
      if(R.host===s.token)setTimeout(()=>{if(!online(s)&&R.host===s.token){const o=R.seats.find(online);if(o){R.host=o.token;sendRoom(R)}}},AWAY);
      if(live(R.S)&&R.seats[actor(R.S)]===s)sched(R);sendRoom(R);checkReady(R)});return}
  const f=q.method==='POST'&&u.pathname.startsWith('/api/')&&u.pathname.slice(5);
  if(!f||![API,PEOPLE,DOOR].some(o=>Object.hasOwn(o,f)))return json(404,{err:'404'});
  const ip=String(q.headers['x-forwarded-for']||q.socket.remoteAddress).split(',')[0],h=(hits.get(ip)||0)+1;hits.set(ip,h);if(h>500*FAST)return json(429,{err:'محاولات هواي، انتظر شوية'});
  let body='';q.setEncoding('utf8');q.on('data',d=>{body+=d;if(body.length>70000)q.destroy()});
  q.on('end',async()=>{try{const b=JSON.parse(body||'{}');if(!b||typeof b!=='object')return json(400,{err:'400'});
    if(Object.hasOwn(DOOR,f)){const tls=q.headers['x-forwarded-proto']==='https';return json(200,await DOOR[f](b,{key,ip,cookie:k=>r.setHeader('set-cookie',`tk=${k}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${k?34560000:0}${tls?'; Secure':''}`)}))}
    const m=A.user(key);
    if(Object.hasOwn(PEOPLE,f))return json(200,m?PEOPLE[f](b,m):{err:'افتح التطبيق من جديد وجرب'});
    if(f==='create'||f==='quick')return json(200,API[f](b,m));
    const R=rooms.get(String(b.code||''));if(!R)return json(200,{err:'ماكو غرفة بهذا الرقم',gone:1});R.at=Date.now();
    if(f==='join')return json(200,API.join(b,R,m));
    const s=R.seats.find(x=>x&&x.token===b.token);if(!s)return json(200,{err:'إنت مو بهاي الغرفة',gone:1});
    json(200,API[f](b,R,s))}catch(e){if(!(e instanceof SyntaxError))console.error(e);json(400,{err:'صار خلل، جرب مرة ثانية'})}});
});
web.listen(process.env.PORT||3000,()=>console.log('Tayra is running'+(process.env.RAILWAY_ENVIRONMENT&&!process.env.RAILWAY_VOLUME_MOUNT_PATH?'. WARNING: no Volume attached, accounts are lost on every update':'')));
setInterval(()=>{rooms.forEach(R=>R.seats.forEach(s=>s&&s.conns.forEach(c=>c.write(': \n\n'))));lines.forEach(L=>L.forEach(c=>c.write(': \n\n')))},20e3);
setInterval(()=>rooms.forEach((R,c)=>{if(!R.seats.some(online)&&Date.now()-R.at>10*60e3){clearTimeout(R.timer);rooms.delete(c)}}),60e3);


/* ---- voice relay: a small WebSocket endpoint. Sound frames go to the others in the same private room and are never kept. ---- */
const frame=(op,b)=>{const n=b.length;return Buffer.concat([n<126?Buffer.from([128|op,n]):Buffer.from([128|op,126,n>>8,n&255]),b])};
web.on('upgrade',(q,k)=>{
  k.on('error',()=>{});const no=()=>k.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');let u,o;try{u=new URL(q.url,'http://x');o=new URL(q.headers.origin||'').host}catch(e){return no()}
  const R=rooms.get(u.searchParams.get('code')),s=R&&!R.pub&&R.seats.find(x=>x&&x.token===u.searchParams.get('token')),key=q.headers['sec-websocket-key'];
  if(u.pathname!=='/voice'||!s||!key||![q.headers.host,q.headers['x-forwarded-host']].includes(o))return no();
  k.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+crypto.createHash('sha1').update(key+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')+'\r\n\r\n');
  k.setNoDelay(true);k.setTimeout(0);if(s.ear)s.ear.destroy();s.ear=k;s.direct=new Set();const me=Buffer.from(s.pid,'hex');let buf=Buffer.alloc(0),n=0;
  const beat=setInterval(()=>{n=0;if(!R.seats.includes(s)||rooms.get(R.code)!==R)k.destroy()},1000),ping=setInterval(()=>k.write(frame(9,Buffer.alloc(0))),25e3);
  k.on('close',()=>{clearInterval(beat);clearInterval(ping);if(s.ear===k)s.ear=null});
  k.on('data',d=>{buf=buf.length?Buffer.concat([buf,d]):d;
    while(buf.length>=6){const op=buf[0]&15;let len=buf[1]&127,at=2;if(!(buf[1]&128)||len===127)return k.destroy();if(len===126){if(buf.length<8)return;len=buf.readUInt16BE(2);at=4}if(len>2000)return k.destroy();if(buf.length<at+4+len)return;
      const m=buf.subarray(at,at+4),b=Buffer.from(buf.subarray(at+4,at+4+len));for(let i=0;i<len;i++)b[i]^=m[i&3];buf=buf.subarray(at+4+len);
      if(op===8)return k.end(frame(8,Buffer.alloc(0)));if(op===9)k.write(frame(10,b));
      if(op===1)try{const a=JSON.parse(b);if(Array.isArray(a))s.direct=new Set(a.slice(0,4).map(String))}catch(e){}
      if(op===2&&len===323&&s.voice===1&&++n<=60){const f=frame(2,Buffer.concat([me,b]));R.seats.forEach(x=>{if(x&&x!==s&&x.ear&&x.voice&&!x.direct.has(s.pid)&&x.ear.writableLength<60000)x.ear.write(f)})}}})});
/* Railway asks politely before it swaps versions */
for(const z of['SIGTERM','SIGINT'])process.on(z,()=>process.exit(0));
