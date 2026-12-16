import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {DatabaseSync} from 'node:sqlite'
import {mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
const DB=join(mkdtempSync(join(tmpdir(),'dusk-')),'test.sqlite')
const start=async()=>{
 const p=spawn(process.execPath,[join(import.meta.dirname,'server.mjs')],{env:{...process.env,DB,PORT:3797},stdio:['ignore','pipe','inherit']})
 await once(p.stdout,'data')
 return p
}
let p=await start(),s
async function register(name){
 const r=await fetch('http://127.0.0.1:3797/account',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type:'register',value:{name,password:'test-only-123'}})})
 assert.equal(r.status,200)
 return r.headers.get('set-cookie').split(';')[0]
}
let cookie
async function api(type,value='',status=200){
 const r=await fetch('http://127.0.0.1:3797/api',type?{method:'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify({type,value,rev:s.rev})}:{headers:{cookie}})
 assert.equal(r.status,status)
 if(r.ok)s=await r.json()
}
try{
 cookie=await register("tester")

 await api();await api('settings',{plan:'00:00',weekend:'00:00',minutes:10,goal:5,margin:15,alerts:[30,10,1,1,2]})
 await api('trigger');await api('begin',{cat:1,note:'作业',tags:['测试'],minutes:10})
 await api('delay');await api('delay');await api('close','',400);await api('defer');await api('close')
 await api('wear',12,400)
 await api('correct',{night:'2025-01-31',plan:'23:30',tasks:[],end:Date.parse('2025-02-01T00:30+08:00')})
 await api('list',{name:'test',later:false,repeat:true});await api('check',s.items.at(-1).id)
 const snapshot=s.nights
 p.kill();await once(p,'exit');p=await start();await api()
 assert.deepEqual(s.nights,snapshot)
 assert.equal(s.nights[0].tasks[0].delays.length,2)
 assert.equal(s.nights[1].revised,true)
 assert.ok(Object.values(s.checks)[0])
 cookie=await register('other');await api();assert.equal(s.nights.length,0);console.log('OK')
}finally{p.kill()}



