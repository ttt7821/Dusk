import {M,D,date,at,plan,active,prices,initial,apply} from '../web/model.mjs'
const int=(v,max,min=0)=>Number.isInteger(v)&&v>=min&&v<=max
const str=(x,max=32)=>typeof x==='string'&&x.length<=max&&!!x.trim()
const hm=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x)
const tags=a=>Array.isArray(a)&&a.length<=20&&a.every(x=>str(x,20))
export function valid(s,type,v,d,now){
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

export function load(db,uid){
const s=initial()
const events=db.prepare('SELECT * FROM events WHERE uid=? ORDER BY id').all(uid);for(const [i,row] of events.entries())if(row.type!=="undo"&&events[i+1]?.type!=="undo")apply(s,{...row,value:['wear','check','remove'].includes(row.type)?+row.value:row.value.startsWith('{')?JSON.parse(row.value):row.value})
s.last=events.at(-1)?.type;s.rev=events.at(-1)?.id||0;s.lastTime=events.at(-1)?.at;return s}
