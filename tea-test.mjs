import {DatabaseSync} from 'node:sqlite'
import assert from 'node:assert/strict'
import {games} from './tea.mjs'
import {initial,date,at,M,plus,D} from './model.mjs'
const db=new DatabaseSync(':memory:')
db.exec("create table events(uid,night,at,type,value);create table users(id integer,nick text);insert into users values(1,'a'),(2,'b'),(3,'c');create table beta(uid integer);insert into beta values(1),(2)")
const states=[null,initial(),initial()]
const tea=games(db,id=>states[id])
const run=(id,a,v,status=200)=>tea.action(id,a,v,(c,obj)=>{assert.equal(c,status);return obj.items?.[0]})
const config={title:'奶茶',coop:false,days:3,time:'23:00',margin:5,rule:'own'}
const g=run(1,'create',config)
run(1,'accept',g.code,400)
const accepted=run(2,'accept',g.code)
run(3,'accept',g.code,400)
assert.equal(accepted.start,plus(date(Date.now()),1))
states[1].plan='17:00'
states[1].nights=[{tasks:[],night:accepted.start,end:at(accepted.start,'23:00')+4*M}]
states[2].nights=[{tasks:[],night:accepted.start,end:at(accepted.start,'22:00'),revised:true}]
assert.equal(run(1,'list').score,1)
Date.now=()=>at(plus(accepted.start,3),'06:00')
assert.equal(run(2,'list').result,'好友获胜')
assert.equal(run(1,'list').result,'你赢了')
assert.equal(tea.report().对局完成率,'100.0%')
assert.equal(db.prepare('select count(*) n from events').get().n,1)
const h=run(1,'create',{...config,coop:true})
run(2,'accept',h.code)
assert.equal(run(1,'leave',{id:h.id}).status,'提前结束')
console.log('tea OK')


