import {randomInt,randomBytes} from 'node:crypto'
import {date,plus,at,plan,M,hit} from './model.mjs'
import QR from 'qrcode-terminal/vendor/QRCode/index.js'

import {ip,invite} from './beta.mjs'

export function games(db,load){
 db.exec(`CREATE TABLE IF NOT EXISTS tea(id INTEGER PRIMARY KEY,owner INTEGER,guest INTEGER,code TEXT UNIQUE,secret TEXT,created INTEGER,start TEXT,config TEXT,targets TEXT,stopped INTEGER DEFAULT 0,result TEXT);`)
 if(!db.prepare("pragma table_info(tea)").all().some(x=>x.name==='secret'))db.exec('ALTER TABLE tea ADD COLUMN secret TEXT')
 const all=db.prepare('SELECT * FROM tea WHERE owner=? OR guest=? ORDER BY id DESC')
 const attempts=new Map()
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
 db.exec('SAVEPOINT settlement')
 try{
 const updated=db.prepare('UPDATE tea SET result=? WHERE id=? AND result IS NULL').run(JSON.stringify(rows),g.id)
 if(updated.changes)for(const [j,id] of [g.owner,g.guest].entries()){
 if(c.coop?result==='共同达标':score[j]>score[1-j])db.prepare("INSERT INTO events(uid,night,at,type,value) VALUES(?,?,?,'teaPrize',?)").run(id,date(now),now,JSON.stringify({coop:c.coop}))
 }
 db.exec('RELEASE settlement')
 }catch(e){db.exec('ROLLBACK TO settlement; RELEASE settlement');throw e}
 }
 return {...c,id:g.id,start:g.start,status,result,code:status==='等待加入'?g.code:null,
 mine:rows[me],other:rows[1-me],score:score[me],peer:score[1-me],
 targets:g.targets?JSON.parse(g.targets)[me]:[],friend:db.prepare('SELECT nick FROM users WHERE id=?').get(me?g.owner:g.guest)?.nick||'等待好友'}
 }
 function report(){
 const ids=new Set(db.prepare('SELECT uid FROM beta').all().map(x=>x.uid))
 const games=db.prepare('SELECT * FROM tea').all().filter(g=>ids.has(g.owner)||ids.has(g.guest))
 const joined=games.filter(g=>g.guest),completed=joined.filter(g=>view(g,g.owner,Date.now()).result)
 const users=[...ids].filter(id=>joined.some(g=>[g.owner,g.guest].includes(id)))
 const rate=(a,b)=>b?(100*a/b).toFixed(1)+'%':'—'
 const data=[[],[]]
 for(const id of users){
 const first=completed.find(g=>[g.owner,g.guest].includes(id))
 if(!first)continue
 const days=JSON.parse(first.config).days
 for(const n of load(id).nights)if(n.end&&!n.revised&&n.night>=plus(first.start,-days)&&n.night<plus(first.start,days))data[+(n.night>=first.start)].push(n)
 }
 const gap=ns=>{const a=ns.filter(n=>n.tasks.at(-1)?.done).map(n=>(n.end-n.tasks.at(-1).done)/M).sort((x,y)=>x-y);return a.length?((a[a.length>>1]+a[(a.length-1)>>1])/2).toFixed(1)+' 分':'—'}
 return {参与对局率:rate(users.length,ids.size),邀请接受率:rate(joined.length,games.length),对局完成率:rate(completed.length,joined.length),再次发起率:rate(users.filter(id=>games.filter(g=>g.owner===id).length>1).length,users.length),首局前与局内达标率:data.map(a=>rate(a.filter(hit).length,a.length)).join(' → '),首局前与局内收尾中位数:data.map(gap).join(' → ')}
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
 let tries=(attempts.get(uid)||[]).filter(t=>now-t<M)
 if(tries.length>=8)return send(429,{})
 attempts.set(uid,[...tries,now])
 const x=db.prepare('SELECT * FROM tea WHERE code=? AND guest IS NULL AND stopped=0 AND created>?').get(String(v),now-86400000)
 if(!x||x.owner===uid)return send(400,{})
 const start=plus(date(now),1),c=JSON.parse(x.config)
 const targets=[x.owner,uid].map(id=>{const s=load(id);return Array.from({length:c.days},(_,i)=>c.rule==='same'?c.time:plan(s,plus(start,i)))})
 db.prepare('UPDATE tea SET guest=?,start=?,targets=? WHERE id=?').run(uid,start,JSON.stringify(targets),x.id)
 }else if(type==='leave'&&g&&!view(g,uid,now).result)db.prepare('UPDATE tea SET stopped=1 WHERE id=?').run(g.id)
 else if(type==='qr'&&g&&view(g,uid,now).code&&ip){
 const inv=invite(db),qr=new QR(0,0)
 qr.addData('http://'+ip+':3790/#duel='+g.code+'.'+g.secret)
 qr.make()
 return send(200,{matrix:qr.modules,allow:inv?.until>now})
 }else if(type!=='list')return send(400,{})
 const items=all.all(uid,uid).map(x=>view(x,uid,now))
 return send(200,{items})
 }
 return {action,report}
}
