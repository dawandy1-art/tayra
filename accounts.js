// Accounts, friends, istikans and levels, kept in one SQLite file. No packages needed (Node 22 has SQLite built in).
// On Railway attach a Volume to the service: the file then survives every update.
process.removeAllListeners('warning');process.on('warning',w=>{if(w.name!=='ExperimentalWarning')console.warn(w.message)});
const {DatabaseSync}=require('node:sqlite'),crypto=require('crypto'),fs=require('fs'),path=require('path');
const DIR=process.env.DATA_DIR||process.env.RAILWAY_VOLUME_MOUNT_PATH||path.join(__dirname,'data');
fs.mkdirSync(DIR,{recursive:true});
const db=new DatabaseSync(path.join(DIR,'tayra.db'));
db.exec(`PRAGMA journal_mode=WAL;PRAGMA synchronous=NORMAL;PRAGMA foreign_keys=ON;PRAGMA busy_timeout=4000;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,num TEXT UNIQUE NOT NULL,name TEXT NOT NULL,e TEXT NOT NULL,img TEXT NOT NULL DEFAULT '',xp INTEGER NOT NULL DEFAULT 0,cups INTEGER NOT NULL DEFAULT 0,google TEXT UNIQUE,noreq INTEGER NOT NULL DEFAULT 0,day TEXT NOT NULL DEFAULT '',made INTEGER NOT NULL,seen INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(hash TEXT PRIMARY KEY,uid INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS stats(uid INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,game TEXT NOT NULL,played INTEGER NOT NULL DEFAULT 0,won INTEGER NOT NULL DEFAULT 0,fly INTEGER NOT NULL DEFAULT 0,x INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(uid,game));
CREATE TABLE IF NOT EXISTS rel(a INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,b INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,k TEXT NOT NULL,at INTEGER NOT NULL,PRIMARY KEY(a,b,k));
CREATE INDEX IF NOT EXISTS rel_b ON rel(b,k);CREATE INDEX IF NOT EXISTS sess_u ON sessions(uid);`);
const cache=new Map(),Q=s=>{let q=cache.get(s);if(!q)cache.set(s,q=db.prepare(s));return q};
const get=(s,...a)=>Q(s).get(...a),all=(s,...a)=>Q(s).all(...a),run=(s,...a)=>Q(s).run(...a);
const tx=f=>{db.exec('BEGIN IMMEDIATE');try{const r=f();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}};
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');

/* levels belong to the whole app; stats belong to one game. Level L starts at 20*L*(L-1) experience. */
const lvl=xp=>Math.floor((1+Math.sqrt(1+xp/5))/2),floorOf=L=>20*L*(L-1);
const TITLES=[[50,'أسطورة'],[30,'شيخ'],[20,'أسطة'],[10,'خبير'],[5,'لاعب'],[1,'جديد']];
const title=L=>TITLES.find(t=>L>=t[0])[1];
const today=()=>new Date(Date.now()+3*36e5).toISOString().slice(0,10); // Baghdad day
const byId=i=>get('SELECT * FROM users WHERE id=?',i),byNum=n=>get('SELECT * FROM users WHERE num=?',String(n||'').replace(/\D/g,''));
const has=(a,b,k)=>!!get('SELECT 1 x FROM rel WHERE a=? AND b=? AND k=?',a,b,k);
const blocked=(a,b)=>has(a,b,'b')||has(b,a,'b');

function session(uid){const key=crypto.randomBytes(24).toString('hex');run('INSERT INTO sessions VALUES(?,?,?)',sha(key),uid,Date.now());return key}
function user(key){if(!/^[0-9a-f]{48}$/.test(key||''))return null;return get('SELECT u.* FROM sessions s JOIN users u ON u.id=s.uid WHERE s.hash=?',sha(key))||null}
function create(p){let num;do num=String(crypto.randomInt(10000000,100000000));while(byNum(num));
  const r=run('INSERT INTO users(num,name,e,img,made,seen) VALUES(?,?,?,?,?,?)',num,p.name,p.e,p.img,Date.now(),Date.now());return byId(Number(r.lastInsertRowid))}
const nonce=key=>sha('nonce'+key).slice(0,32);
const stat=u=>get('SELECT played,won,fly,x FROM stats WHERE uid=? AND game=?',u.id,'tayra')||{played:0,won:0,fly:0,x:0};
function mine(u,key){const L=lvl(u.xp);return{num:u.num,name:u.name,e:u.e,img:u.img,xp:u.xp,cups:u.cups,lvl:L,title:title(L),from:floorOf(L),to:floorOf(L+1),google:!!u.google,noreq:!!u.noreq,stats:stat(u),nonce:nonce(key)}}
/* once a day, on the first visit */
function gift(u){const d=today();if(u.day===d)return 0;run('UPDATE users SET day=?,cups=cups+5 WHERE id=?',d,u.id);return 5}

/* after a match. rows: {uid,rounds,won,fly,x}; full: long enough for the win or loss prize */
function reward(rows,full){return tx(()=>rows.map(r=>{const u=byId(r.uid);if(!u)return null;
  const xp=2*r.rounds*(r.won?2:1)+3*r.fly+5*r.x;let cups=(full?(r.won?10:3):0)+r.fly+2*r.x;const a=lvl(u.xp),b=lvl(u.xp+xp),up=b-a;cups+=up*10;
  run('UPDATE users SET xp=xp+?,cups=cups+? WHERE id=?',xp,cups,u.id);
  run('INSERT INTO stats VALUES(?,?,1,?,?,?) ON CONFLICT(uid,game) DO UPDATE SET played=played+1,won=won+excluded.won,fly=fly+excluded.fly,x=x+excluded.x',u.id,'tayra',r.won?1:0,r.fly,r.x);
  return{uid:u.id,xp,cups,lvl:b,up,title:title(b)}}).filter(Boolean))}

/* Google's ID token, checked against Google's public keys */
const CLIENT=process.env.GOOGLE_CLIENT_ID||'670390541536-b0fab28krron8bp57ciqrcm02a4t4t4f.apps.googleusercontent.com';
let certs={at:0,keys:[]};
async function keys(force){if(!force&&Date.now()<certs.at)return certs.keys;
  const r=await fetch(process.env.GOOGLE_CERTS_URL||'https://www.googleapis.com/oauth2/v3/certs',{signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error('certs');
  const age=+((r.headers.get('cache-control')||'').match(/max-age=(\d+)/)||[])[1]||3600;certs={at:Date.now()+age*1000,keys:(await r.json()).keys};return certs.keys}
async function google(tok,want){
  const p=String(tok||'').split('.');if(p.length!==3)return null;let h,c;
  try{h=JSON.parse(Buffer.from(p[0],'base64url'));c=JSON.parse(Buffer.from(p[1],'base64url'))}catch(e){return null}
  if(h.alg!=='RS256')return null;let k=(await keys()).find(x=>x.kid===h.kid);if(!k)k=(await keys(certs.at-Date.now()<3.5e6)).find(x=>x.kid===h.kid);if(!k)return null;
  if(!crypto.verify('RSA-SHA256',Buffer.from(p[0]+'.'+p[1]),crypto.createPublicKey({key:k,format:'jwk'}),Buffer.from(p[2],'base64url')))return null;
  if(c.aud!==CLIENT||!['accounts.google.com','https://accounts.google.com'].includes(c.iss)||!(c.exp*1000>Date.now())||c.nonce!==want||!c.sub)return null;
  return String(c.sub)}

/* guests who never played, made a friend or came back are cleared after 60 days */
function tidy(){const t=Date.now()-60*864e5;run("DELETE FROM users WHERE google IS NULL AND xp=0 AND seen<? AND id NOT IN(SELECT a FROM rel) AND id NOT IN(SELECT b FROM rel)",t);run('DELETE FROM sessions WHERE at<?',Date.now()-400*864e5)}
tidy();setInterval(tidy,864e5).unref();
module.exports={DIR,CLIENT,get,all,run,tx,lvl,title,byId,byNum,has,blocked,session,user,create,nonce,stat,mine,gift,reward,google,sha};
