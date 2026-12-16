import {ip,invite} from './beta.mjs'
import QR from 'qrcode-terminal/vendor/QRCode/index.js'

import {randomBytes,scryptSync,timingSafeEqual,createHash} from 'node:crypto'
const random=()=>randomBytes(32).toString('hex')
const digest=x=>createHash('sha256').update(x).digest('hex')
const hash=(p,s)=>scryptSync(p,s,64,{N:32768,maxmem:67108864})
export function accounts(db){
 db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,name TEXT UNIQUE,salt TEXT,pass BLOB,nick TEXT,avatar TEXT);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expires INTEGER,device TEXT);`)
 if(!db.prepare("pragma table_info(events)").all().some(x=>x.name==='uid'))db.exec('ALTER TABLE events ADD COLUMN uid INTEGER NOT NULL DEFAULT 1')
 const attempts=new Map(),pairs=new Map()
 return function auth(req,res,send,action,f){
 const now=Date.now(),local=req.socket.localAddress==="127.0.0.1"
 const key=digest(req.headers.cookie?.match(local?/(?:^|; *)sid=([a-f0-9]{64})/:/(?:^|; *)mobile=([a-f0-9]{64})/)?.[1]||'')
 const user=db.prepare('SELECT users.* FROM users JOIN sessions ON users.id=sessions.uid WHERE token=? AND expires>?').get(key,now)
 const first=!db.prepare('SELECT id FROM users LIMIT 1').get()
 if(!action)return user
 if(action==='qr'&&!ip)return send(400,{})
 if((action==='qr'||action==='testQR'&&user?.id===1)&&local&&user){

 const code=random(),qr=new QR(0,0)
 if(action==='testQR'){
 const v=invite(db)
 if(!ip||!v||v.until<=now)return send(400,{})
 qr.addData('http://'+ip+':3790/#test='+v.code)
 qr.make()
 return send(200,{matrix:qr.modules})
 }
 qr.addData('http://'+ip+':3790/#pair='+code)
 qr.make()
 for(const [id,p] of pairs)if(p.until<now||p.uid===user.id)pairs.delete(id)
 pairs.set(digest(code),{uid:user.id,key,until:now+120000})
 return send(200,{matrix:qr.modules})
 }
 if(action==='pair'&&!local&&typeof f==='string'){
 const id=digest(f),p=pairs.get(id)
 pairs.delete(id)
 if(!p||p.until<now||!db.prepare('SELECT 1 FROM sessions WHERE token=? AND uid=? AND expires>?').get(p.key,p.uid,now))return send(403,{})
 const token=random()
 db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(digest(token),p.uid,now+43200000,'手机 · '+(req.headers['user-agent']||'').slice(0,100))
 res.setHeader('Set-Cookie','mobile='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=43200')
 return send(200,{})
 }
 if(!local&&!['info','logout'].includes(action))return send(403,{})
 if(user&&['logout','revoke','password'].includes(action))for(const [id,p] of pairs)if(p.uid===user.id)pairs.delete(id)
 if(req.method==='GET')return send(200,{first,local})
 if(['login','register','password'].includes(action)){
 const ip=req.socket.remoteAddress
 let a=(attempts.get(ip)||[]).filter(t=>now-t<60000)
 if(a.length>=10)return send(429,{})
 attempts.set(ip,[...a,now])
 const {name,password}=f
 if(typeof password!=='string'||password.length<10||password.length>128)return send(400,{})
 const salt=random()
 let u=user
 if(action==='register'){
 if((first&&!local)||!local||typeof name!=='string'||!/^[-_a-zA-Z0-9\u4e00-\u9fff]{2,24}$/.test(name)||db.prepare('SELECT id FROM users WHERE name=?').get(name))return send(403,{})
 db.prepare('INSERT INTO users(name,salt,pass,nick,avatar) VALUES(?,?,?,?,?)').run(name,salt,hash(password,salt),name,'☾')
 u=db.prepare('SELECT * FROM users WHERE name=?').get(name)
 }else{
 if(action==='login')u=db.prepare('SELECT * FROM users WHERE name=?').get(name)
 const check=action==='password'?f.old:password
 if(!u?.pass||typeof check!=='string'||!u||!timingSafeEqual(hash(check,u.salt),u.pass))return send(403,{})
 if(action==='password'){
 db.prepare('UPDATE users SET salt=?,pass=? WHERE id=?').run(salt,hash(password,salt),u.id)
 db.prepare('DELETE FROM sessions WHERE uid=?').run(u.id)
 }
 }
 const token=random()
 db.prepare('INSERT INTO sessions VALUES(?,?,?,?)').run(digest(token),u.id,now+2592000000,req.headers['user-agent']?.slice(0,150)||'浏览器')
 res.setHeader('Set-Cookie','sid='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age=2592000'+(local?'':'; Secure'))
 }else if(!user)return send(401,{})
 else if(action==='logout')db.prepare('DELETE FROM sessions WHERE token=?').run(key)
 else if(action==='revoke')db.prepare('DELETE FROM sessions WHERE uid=? AND token<>?').run(user.id,key)
 else if(action==='profile'&&typeof f.nick==='string'&&f.nick.trim()&&f.nick.length<=24&&typeof f.avatar==='string'&&f.avatar.length<=10)db.prepare('UPDATE users SET nick=?,avatar=? WHERE id=?').run(f.nick,f.avatar,user.id)
 else return send(400,{})
 return send(200,{})
 }
}
