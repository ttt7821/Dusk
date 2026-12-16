export const D=86400000,M=60000,date=t=>new Date(t+8*3600000).toISOString().slice(0,10),at=(d,h='00:00')=>Date.parse(d+'T'+h+':00+08:00'),plus=(d,i)=>date(at(d)+i*D),clock=t=>new Date(t+28800000).toISOString().slice(11,16)
export const weekday=d=>(new Date(d).getUTCDay()+6)%7,monday=d=>plus(d,-weekday(d))
export const schedule=(s,d)=>s.once?.date===d?s.once:s.days?.[weekday(d)]||{time:weekday(d)>4?s.weekend:s.plan,strict:false}
export const plan=(s,d)=>schedule(s,d).time
export const shop=['亚麻床品','杏色窗帘','粉陶墙面','雪夜窗景','橄榄树','小睡猫','条纹地毯','琥珀台灯','热牛奶','白花','香薰蜡烛','雨夜窗景','暮紫主题']
export const prices=[40,40,60,100,50,100,60,60,20,30,40,150,200]
export function initial(){
 const cats=['社交','学习','工作','娱乐','生活','情绪','其他'].map((name,i)=>({name,icon:[...'💬📚💻🎧🌿💭📝'][i],color:['#547ca5','#b88335','#548572','#9275b1','#c47b70','#728195','#928677'][i],tags:['回消息 聊天 电话','交作业 论文 考试','加班 邮件','短视频 游戏','洗漱 家务','想事情 焦虑',''].map(x=>x?x.split(' '):[])[i],rank:i}))
 return {cats,plan:'23:00',weekend:'23:00',minutes:10,goal:5,margin:15,alerts:[30,10,1,1,2],dark:false,decor:'星光',items:[],checks:{},nights:[],owned:[],room:[],points:0,bonus:[],rev:0}
}
export const target=n=>at(n.night,n.plan)
export const hit=n=>!!n.end&&n.end<=target(n)+n.margin*M
export function stats(s,d){
 const wins=s.nights.filter(hit).map(n=>n.night).sort()
 let best=0,k=0
 wins.forEach((v,i)=>{k=i&&plus(wins[i-1],1)===v?k+1:1;best=Math.max(k,best)})
 return {total:wins.length,best,count:wins.filter(v=>monday(v)===monday(d)).length}
}
export const active=(s,t)=>s.nights.find(n=>!n.end&&(n.night===date(t)||n.night===date(t-D)&&clock(t)<'06:00'))
export function apply(s,{id,night:d,at:time,type,value:v}){
 s.rev=id
 let n=s.nights.find(x=>x.night===d),t=n?.tasks.at(-1)
 const start=p=>{n={night:d,strict:schedule(s,d).strict,plan:p,margin:s.margin,at:time,tasks:[]};s.nights.push(n)}
 switch(type){
 case 'schedule':s.days=v.days;s.once=v.once;break
 case 'plan':s.plan=s.weekend=v;break
 case 'minutes':s.minutes=+v;break
 case 'dark':s.dark=v==='1';break
 case 'decor':s.decor=v;break
 case 'settings':for(const key of ['plan','weekend','minutes','margin','goal','alerts'])s[key]=v[key];break
 case 'category':s.cats[v.i]=v.cat;break
 case 'move':s.items.find(x=>x.id===v.id).date=v.date;break
 case 'list':s.items.push({id,name:v.name,repeat:v.repeat,date:v.date??(v.later?plus(d,1):d),later:v.later,cat:v.cat,tags:v.tags});break
 case 'remove':s.items=s.items.filter(x=>x.id!==v);break
 case 'check':{const item=s.items.find(x=>x.id===v),k=(item.repeat?d:item.date)+'_'+v;s.checks[k]=!s.checks[k];break}
 case 'trigger':start(v);break
 case 'task':case 'begin':{
 if(!n)start(plan(s,d))
 const cat=[0,1,2,4,6][['回消息','交作业','工作','家务','其他'].indexOf(v)]??6
 const data=type==='task'?{cat,tags:[v],note:'',minutes:s.minutes}:v
 n.tasks.push({...data,name:s.cats[data.cat].name,start:time,delays:[],due:time+data.minutes*M});break}
 case 'delay':t.delays.push(time);t.due=Math.max(t.due,time)+5*M;break
 case 'done':case 'scroll':case 'defer':
 if(type==='defer'){
 s.items.push({id,name:t.note||t.tags.join(' · ')||t.name,repeat:false,date:plus(d,1),later:true})
 t.deferred=true
 }
 t.done=time;t.reason=type;break
 case 'correct':
 if(!n)start(v.plan)
 n.revised=true;n.end=v.end
 n.tasks=v.tasks.map((x,i)=>({...n.tasks[i],...x,name:s.cats[x.cat].name,delays:n.tasks[i]?.delays||[]}))
 break
 case 'early':case 'close':{
 if(!n)start(plan(s,d))
 n.end=time
 const fast=t?.done&&!t.deferred&&time-t.done<=5*M
 n.reward=time<target(n)?15:hit(n)?10:fast?8:0
 const week=monday(d)
 if(hit(n)&&stats(s,d).count>=s.goal&&!s.bonus.includes(week)){
 n.reward+=30;s.bonus.push(week)
 }
 s.points+=n.reward;break}
 case 'teaPrize':s.points+=50;if(v.coop)s.starlight=true;break
 case 'wear':
 if(!s.owned.includes(v)){s.points-=prices[v];s.owned.push(v)}
 if(s.room.includes(v))s.room=s.room.filter(x=>x!==v)
 else{if([3,11].includes(v))s.room=s.room.filter(x=>![3,11].includes(x));s.room.push(v)}
 }
}




