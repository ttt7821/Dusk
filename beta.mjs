import {randomBytes,createHash} from 'node:crypto'
import {isIPv4} from 'node:net'
import {date,plus,D,M} from './model.mjs'
export const ip=isIPv4(process.env.DUSK_LAN_IP)&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(process.env.DUSK_LAN_IP)?process.env.DUSK_LAN_IP:undefined
const key=()=>randomBytes(24).toString('hex')
export function setup(db){
 db.exec(`CREATE TABLE IF NOT EXISTS beta(uid INTEGER PRIMARY KEY,joined INTEGER,version TEXT);
 CREATE TABLE IF NOT EXISTS invite(id INTEGER PRIMARY KEY,code TEXT,until INTEGER);
 CREATE TABLE IF NOT EXISTS feedback(uid INTEGER,at INTEGER,body TEXT);`)
}
export function invite(db,reset=false){
 if(reset)db.prepare('INSERT OR REPLACE INTO invite VALUES(1,?,?)').run(key(),Date.now()+7*D)
 return db.prepare('SELECT * FROM invite WHERE id=1').get()
}
export function joinTest(db,res,send,f){
 const v=invite(db),now=Date.now()
 if(!v||v.until<=now||v.code!==f?.code||f.consent!==true||db.prepare('SELECT count(*) n FROM beta').get().n>=50)return send(403,{})
 const name='体验者'+key().slice(0,8),token=key()+key().slice(0,16)
 db.exec('BEGIN')
 try{
 const uid=db.prepare('INSERT INTO users(id,name,nick,avatar) SELECT max(coalesce((SELECT max(id) FROM users),1),coalesce((SELECT max(uid) FROM events),1),coalesce((SELECT max(uid) FROM beta),1))+1,?,?,?').run('guest.'+key(),name,'☾').lastInsertRowid
 db.prepare('INSERT INTO beta VALUES(?,?,?)').run(uid,now,'0.3.1')
 db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(createHash('sha256').update(token).digest('hex'),uid,now+30*D,'内测浏览器')
 db.exec('COMMIT')
 }catch(e){db.exec('ROLLBACK');throw e}
 res.setHeader('Set-Cookie','mobile='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000')
 send(200,{})
}
export function metrics(db,load){
 const users=db.prepare('SELECT uid,joined FROM beta').all()
 const ns=[],daily={},today=date(Date.now())
 let active=0,returned=0,eligible=0
 for(const u of users){
 const nights=load(u.uid).nights.filter(n=>!n.revised)
 ns.push(...nights)
 if(nights.some(n=>n.night>=plus(today,-6)))active++
 const next=plus(date(u.joined),1)
 if(next<today){eligible++;if(nights.some(n=>n.night===next))returned++}
 }
 const flow=ns.filter(n=>n.at>=Date.parse(n.night+'T'+n.plan+':00+08:00'))
 const tasks=flow.filter(n=>n.tasks.length),done=tasks.filter(n=>n.tasks.at(-1).done),end=done.filter(n=>n.end)
 const delays=tasks.map(n=>n.tasks.flatMap(t=>t.delays).length).filter(Boolean)
 const gaps=end.map(n=>(n.end-n.tasks.at(-1).done)/M).sort((a,b)=>a-b),i=gaps.length>>1
 const rate=(n,d)=>d?(100*n/d).toFixed(1)+'%':'—'
 for(const n of ns){const d=daily[n.night]??={夜次:0,已收尾:0};d.夜次++;if(n.end)d.已收尾++}
 return {summary:{参与人数:users.length,近七晚有记录人数:active,次夜留存率:rate(returned,eligible),次夜可观察人数:eligible,严格模式夜次:ns.filter(n=>n.strict).length,任务优先夜次:ns.filter(n=>!n.strict).length,到点触发:flow.length,登记事项:tasks.length,确认办完:done.length,确认收尾:end.length,办完至收尾中位分钟:gaps.length?((gaps[i]+gaps[(gaps.length-1)>>1])/2).toFixed(2):'—',重复延时率:rate(delays.filter(x=>x>=2).length,delays.length),办完后未收尾率:rate(done.length-end.length,done.length)},daily,feedback:db.prepare('SELECT at,body FROM feedback ORDER BY at DESC').all()}
}
