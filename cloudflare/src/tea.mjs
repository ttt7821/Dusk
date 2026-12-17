import {randomInt,randomBytes} from 'node:crypto'
import {date,plus,at,plan,M,hit} from '../web/model.mjs'
export function games(db,load,transaction){
 db.exec(`CREATE TABLE IF NOT EXISTS tea(id INTEGER PRIMARY KEY,owner INTEGER,guest INTEGER,code TEXT UNIQUE,secret TEXT,created INTEGER,start TEXT,config TEXT,targets TEXT,stopped INTEGER DEFAULT 0,result TEXT);`)
 const all=db.prepare('SELECT * FROM tea WHERE owner=? OR guest=? ORDER BY id DESC')
 function tracks(g,now){
 const c=JSON.parse(g.config),targets=JSON.parse(g.targets)
 return [g.owner,g.guest].map((uid,j)=>{
 const nights=load(uid).nights
 return targets[j].map((time,i)=>{
 const d=plus(g.start,i),n=nights.find(n=>n.night===d&&!n.revised)
 if(!n?.end)return now<at(plus(d,1),'06:00')?'·':'—'
 const t=n.tasks.at(-1)
 return (c.rule==='fast'&&t?.done&&!t.deferred?n.end-t.done<=5*M:n.end<=at(d,time)+c.margin*M)?'✓':'×'
 })
 })
 }
 function view(g,uid,now){
 const c=JSON.parse(g.config),me=g.owner===uid?0:1
 const done=g.start&&now>=at(plus(g.start,c.days),'06:00')
 const rows=g.result?JSON.parse(g.result):g.start&&!g.stopped?tracks(g,now):[[],[]]
 const score=rows.map(xs=>xs.filter(x=>x==='✓').length)
 const status=g.stopped?'提前结束':!g.guest?(now-g.created>86400000?'邀请过期':'等待加入'):done?'已结算':'进行中'
 const result=!done||g.stopped?'':c.coop?(score[0]+score[1]>=Math.ceil(c.days*10/7)?'共同达标':'下次再试'):score[0]===score[1]?'平局':score[me]>score[1-me]?'你赢了':'好友获胜'
 if(result&&!g.result){
 transaction(()=>{
 const updated=db.prepare('UPDATE tea SET result=? WHERE id=? AND result IS NULL').run(JSON.stringify(rows),g.id)
 if(updated.changes)for(const [j,id] of [g.owner,g.guest].entries()){
 if(c.coop?result==='共同达标':score[j]>score[1-j])db.prepare("INSERT INTO events(uid,night,at,type,value) VALUES(?,?,?,'teaPrize',?)").run(id,date(now),now,JSON.stringify({coop:c.coop}))
 }
 })
 }
 return {...c,id:g.id,start:g.start,status,result,code:status==='等待加入'?g.code+'.'+g.secret:null,
 mine:rows[me],other:rows[1-me],score:score[me],peer:score[1-me],
 targets:g.targets?JSON.parse(g.targets)[me]:[],friend:db.prepare('SELECT nick FROM users WHERE id=?').get(me?g.owner:g.guest)?.nick||'等待好友'}
 }
 function action(uid,type,v,send){
 const now=Date.now(),mine=all.all(uid,uid),g=mine.find(x=>x.id===v?.id)
 if(type==='create'){
 if(!v||typeof v.title!=='string'||!v.title.trim()||v.title.length>24||![3,7,14,21].includes(v.days)||![0,5,15].includes(v.margin)||!['own','same','fast'].includes(v.rule)||typeof v.time!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(v.time)||typeof v.coop!=='boolean'||mine.filter(x=>x.created>now-86400000).length>=20)return send(400,{})
 let code
 do{code=String(randomInt(100000,1000000))}while(db.prepare('SELECT id FROM tea WHERE code=?').get(code))
 const {title,days,margin,rule,time,coop}=v
 db.prepare('INSERT INTO tea(owner,code,secret,created,config) VALUES(?,?,?,?,?)').run(uid,code,randomBytes(20).toString("hex"),now,JSON.stringify({title,days,margin,rule,time,coop}))
 }else if(type==='accept'){
 if(typeof v!=='string'||!/^\d{6}\.[a-f0-9]{40}$/.test(v))return send(400,{})
 const x=db.prepare('SELECT * FROM tea WHERE code=? AND secret=? AND guest IS NULL AND stopped=0 AND created>?').get(...v.split('.'),now-86400000)
 if(!x||x.owner===uid)return send(400,{})
 const start=plus(date(now),1),c=JSON.parse(x.config)
 const targets=[x.owner,uid].map(id=>{const s=load(id);return Array.from({length:c.days},(_,i)=>c.rule==='same'?c.time:plan(s,plus(start,i)))})
 db.prepare('UPDATE tea SET guest=?,start=?,targets=? WHERE id=?').run(uid,start,JSON.stringify(targets),x.id)
 }else if(type==='leave'&&g&&!view(g,uid,now).result)db.prepare('UPDATE tea SET stopped=1 WHERE id=?').run(g.id)
else if(type!=='list')return send(400,{})
 const items=all.all(uid,uid).map(x=>view(x,uid,now))
 return send(200,{items})
 }
 return action
}

