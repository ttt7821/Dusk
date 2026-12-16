import {looks} from './looks.mjs'
import {games} from './tea.mjs'
import {ip,setup,invite,metrics,joinTest} from './beta.mjs'
import {accounts} from './accounts.mjs'

import {M,D,date,at,plus,plan,initial,apply,active,prices} from './model.mjs'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
process.env.TZ='Asia/Shanghai'
const db=new DatabaseSync(process.env.DB || 'dusk.sqlite')
db.exec('CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY,night TEXT,at INTEGER,type TEXT,value TEXT)')
const auth=accounts(db)
setup(db)
const look=looks(db)
const tea=games(db,load)
if(process.argv.includes('--invite')){invite(db,true);process.exit()}
const rows=db.prepare('SELECT * FROM events WHERE uid=? ORDER BY id')
const insert=db.prepare('INSERT INTO events(uid,night,at,type,value) VALUES(?,?,?,?,?)')

function load(uid){
const s=initial()
const events=rows.all(uid);for(const [i,row] of events.entries())if(row.type!=="undo"&&events[i+1]?.type!=="undo")apply(s,{...row,value:['wear','check','remove'].includes(row.type)?+row.value:row.value.startsWith('{')?JSON.parse(row.value):row.value})
s.last=events.at(-1)?.type;s.rev=events.at(-1)?.id||0;s.lastTime=events.at(-1)?.at;return s}
function state(s,user,now){return {...s,look:look.read(user.id),account:{beta:!!db.prepare("SELECT uid FROM beta WHERE uid=?").get(user.id),id:user.id,nick:user.nick,avatar:user.avatar,devices:db.prepare("SELECT device FROM sessions WHERE uid=? AND expires>?").all(user.id,now)},now,today:date(now),active:active(s,now)}}
const int=(v,max,min=0)=>Number.isInteger(v)&&v>=min&&v<=max
const str=(x,max=32)=>typeof x==='string'&&x.length<=max&&!!x.trim()
const hm=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x)
const tags=a=>Array.isArray(a)&&a.length<=20&&a.every(x=>str(x,20))
function valid(s,type,v,d,now){
 const n=active(s,now),t=n?.tasks.at(-1),busy=t&&!t.done
 const exists=s.nights.find(x=>x.night===d)
 switch(type){
 case 'schedule':return Array.isArray(v.days)&&v.days.length===7&&v.days.every(x=>hm(x.time)&&typeof x.strict==='boolean')&&(!v.once||hm(v.once.time)&&v.once.date===d&&typeof v.once.strict==='boolean')
 case 'undo':return ['done','remove','check','close','early'].includes(s.last)&&now-s.lastTime<15000
 case 'dark':return ['0','1'].includes(v)
 case 'decor':return ['星光','飞鸟','素净'].includes(v)
 case 'settings':return hm(v.plan)&&hm(v.weekend)&&int(v.goal,7,1)&&int(v.minutes,180,1)&&int(v.margin,120)&&Array.isArray(v.alerts)&&v.alerts.length===5&&v.alerts.every(x=>int(x,180))
 case 'category':{
 const c=v.cat
 return (v.i===s.cats.length||!c.hidden||s.cats.some((x,i)=>i!==v.i&&!x.hidden))&&int(v.i,s.cats.length)&&str(c.name,14)&&str(c.icon,12)&&/^#[0-9a-f]{6}$/i.test(c.color)&&tags(c.tags)&&int(c.rank,999)&&!s.cats.some((x,i)=>x.name===c.name&&v.i!==i)}
 case 'move':return s.items.some(x=>x.id===v.id&&!x.repeat&&!s.checks[x.date+'_'+x.id])&&(!v.date&&v.date===''||typeof v.date==='string'&&/^20\d\d-\d\d-\d\d$/.test(v.date)&&date(at(v.date))===v.date&&v.date>=d)
 case 'list':return (v.date===undefined||v.date===''||typeof v.date==='string'&&/^20\d\d-\d\d-\d\d$/.test(v.date)&&date(at(v.date))===v.date&&v.date>=d)&& (v.cat===undefined||int(v.cat,s.cats.length-1)&&tags(v.tags))&&str(v.name,100)&&typeof v.repeat==='boolean'&&typeof v.later==='boolean'
 case 'check':case 'remove':return s.items.some(x=>x.id===v)
 case 'trigger':return !n&&!exists&&now>=at(d,plan(s,d))
 case 'early':return !n&&!exists
 case 'begin':return (!exists||n)&&!busy&&int(v.cat,s.cats.length-1)&&!s.cats[v.cat].hidden&&tags(v.tags)&&typeof v.note==='string'&&v.note.length<=100&&int(v.minutes,180,1)
 case 'delay':case 'done':case 'scroll':case 'defer':return busy
 case 'close':return n&&!busy
 case 'wear':return int(v,prices.length-1)&&(s.owned.includes(v)||s.points>=prices[v])
 case 'correct':{
 if(typeof d!=='string'||!/^20\d\d-\d\d-\d\d$/.test(d)||!Number.isFinite(at(d))||date(at(d))!==d||d>date(now)||!hm(v.plan)||!Array.isArray(v.tasks)||v.tasks.length<(exists?.tasks.length||0))return false
 let prev=at(d)
 for(const x of v.tasks){
 if(!int(x.cat,s.cats.length-1)||!int(x.start,now,prev)||!int(x.done,now,x.start)||!tags(x.tags)||typeof x.note!=='string'||x.note.length>100)return false
 prev=x.done
 }
 return int(v.end,Math.min(now,at(d)+D+360*M),prev)
 }
 }
}
if(process.argv.includes('--report')){
 const ns=load(1).nights.filter(n=>!n.revised), tasks=ns.filter(n=>n.tasks.length), done=tasks.filter(n=>n.tasks.at(-1).done),closed=done.filter(n=>n.end)
 const times=closed.map(n=>(n.end-n.tasks.at(-1).done)/60000).sort((a,b)=>a-b),i=times.length>>1
 const rate=(a,b)=>b?a/b:null
 console.log({触发:ns.length,登记:tasks.length,办完:done.length,收尾:closed.length,中位分钟:times.length?(times[i]+times[(times.length-1)>>1])/2:null,重复延时率:rate(tasks.filter(n=>n.tasks.flatMap(t=>t.delays).length>=2).length,tasks.filter(n=>n.tasks.some(t=>t.delays.length)).length),办完后未收尾率:rate(done.length-closed.length,done.length)})
 process.exit()
}
async function handler(req,res){
 res.setHeader('Cache-Control','no-store')
 const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
 try{
 if(req.socket.localAddress!=='127.0.0.1'&&req.method==='POST'&&req.headers.origin!=='http://'+ip+':3790')return send(403,{})
 if(!(req.socket.localAddress!=='127.0.0.1'?req.headers.host===ip+':3790':['localhost','127.0.0.1'].includes(req.headers.host?.split(':')[0]))||req.headers['sec-fetch-site']==='cross-site')return send(403,{})

 if(req.method==='GET'&&['/','/app.js','/style.css','/model.mjs','/room.js','/wall.js','/tea.css','/extra.css','/manifest.webmanifest','/icon.svg'].includes(req.url)){
 res.setHeader('Content-Type',(req.url==='/'?'text/html':req.url.endsWith('.svg')?'image/svg+xml':req.url.endsWith('.webmanifest')?'application/manifest+json':req.url.endsWith('.css')?'text/css':'text/javascript')+'; charset=utf-8')
 return res.end(readFileSync(req.url==='/'?'index.html':req.url.slice(1)))
 }
 if(['/look','/look/day','/look/night'].includes(req.url)){
 const user=auth(req,res,send)
 if(!user)return send(401,{})
 return await look.handle(user.id,req,res,send)
 }
 if(!['/api','/account'].includes(req.url))return send(404,{})
 if(req.method==='GET'){
 if(req.url==='/account')return auth(req,res,send,'info')
 const user=auth(req,res,send)
 return user?send(200,state(load(user.id),user,Date.now())):send(401,{})
 }
 if(req.method!=='POST'||req.headers['content-type']!=='application/json')return send(400,{})
 let body=''
 for await(const b of req){body+=b.toString('latin1');if(body.length>65536)return send(413,{})}

 let {type,value='',rev}=JSON.parse(Buffer.from(body,'latin1').toString())
 if(req.url==='/account'&&type==='join'&&req.socket.localAddress===ip&&!auth(req,res,send)){
 if(typeof value?.duel==='string'&&/^\d{6}\.[a-f0-9]{40}$/.test(value.duel)&&db.prepare('SELECT id FROM tea WHERE code=? AND secret=? AND stopped=0 AND guest IS NULL AND created>?').get(...value.duel.split('.'),Date.now()-86400000))value.code=invite(db)?.code
 return joinTest(db,res,send,value)
 }
 if(req.url==='/account'&&type==='game'){
 const user=auth(req,res,send)
 return user?tea.action(user.id,value.action,value.data,send):send(401,{})
 }
 if(req.url==='/account'&&type==='dashboard'){
 const admin=auth(req,res,send)
 if(req.socket.localAddress!=='127.0.0.1'||admin?.id!==1)return send(403,{})
 if(value==='pause')db.exec('UPDATE invite SET until=0')
 const v=invite(db,value==='reset')
 return send(200,{...metrics(db,load),tea:tea.report(),until:v?.until||0})
 }
 if(req.url==='/account'&&['feedback','erase'].includes(type)){
 const uid=auth(req,res,send)?.id
 if(!uid||!db.prepare('SELECT uid FROM beta WHERE uid=?').get(uid))return send(403,{})
 if(type==='feedback'){
 if(!str(value,500)||db.prepare('SELECT count(*) n FROM feedback WHERE uid=?').get(uid).n>=30)return send(400,{})
 db.prepare('INSERT INTO feedback VALUES(?,?,?)').run(uid,Date.now(),value)
 }else{
 if(value!=='DELETE')return send(400,{})
 db.exec('BEGIN')
 try{
 db.prepare('DELETE FROM tea WHERE owner=? OR guest=?').run(uid,uid)
 for(const table of ['looks','sessions','feedback','events','beta'])db.prepare('DELETE FROM '+table+' WHERE uid=?').run(uid)
 db.prepare('DELETE FROM users WHERE id=?').run(uid)
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 res.setHeader('Set-Cookie','mobile=; Max-Age=0; Path=/; HttpOnly')
 }
 return send(200,{})
 }
 if(req.url==='/account'&&type)return auth(req,res,send,type,value)
 const user=auth(req,res,send)
 if(!user)return send(401,{})
 const now=Date.now(),s=load(user.id)
 if(rev!==s.rev)return send(409,state(s,user,now))
 const d=type==='correct'?value.night:['begin','delay','done','scroll','defer','close'].includes(type)?(active(s,now)?.night||date(now)):date(now)
 if(!value&&value!==0)value=''
 if(['category','settings','list','correct','begin'].includes(type)&&(!value||typeof value!=='object'||Array.isArray(value)))return send(400,{})
 if(typeof type!=='string'||!valid(s,type,value,d,now))return send(400,{})
 if(['early','delay','done','scroll','defer','close','undo'].includes(type))value=''
 if(type==='trigger')value=plan(s,d)
 const id=insert.run(user.id,d,now,type,typeof value==='object'?JSON.stringify(value):String(value)).lastInsertRowid
 send(200,state(load(user.id),user,now))
 }catch(e){console.error(e);send(400,{})}
}
if(process.env.DUSK_LAN_IP&&!ip)throw Error('Expected a private IPv4 address in DUSK_LAN_IP')
if(ip)createServer(handler).listen(3790,ip)
createServer(handler).listen(process.env.PORT||3789,'127.0.0.1',()=>console.log('Dusk ready'))








