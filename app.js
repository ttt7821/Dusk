import {banner,editor} from './wall.js'
import {schedule,date,clock,at,plus,weekday,monday,plan,stats,hit,target,shop,prices,M,D} from './model.mjs'
import {room} from './room.js'
let s,page=0,offset=0,pending=false,selected,full=true,analysis=false,mode='周',a,b
const $=q=>document.querySelector(q),now=()=>Date.now()+offset
const btn=(label,action,cls='')=>`<button class="${cls}" onclick="${action}">${label}</button>`
const act=(label,type,value='',cls='')=>btn(label,`save('${type}','${value}')`,cls)
function toast(msg){if(document.querySelector('dialog[open]')){let el=dlg.querySelector('output')||document.createElement('output');el.textContent=msg;dlg.prepend(el);dlg.scrollTop=0;return}$('aside').textContent=msg;setTimeout(()=>{if($('aside').textContent===msg)$('aside').textContent=''},5000)}

const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const dlg=$('dialog'),row=x=>'<div class="row">'+x+'</div>',num=(k,v,min,max)=>`<input required type="number" name="${k}" min="${min}" max="${max}" value="${v}">`
function modal(title,body,submit,label='保存'){
 dlg.innerHTML=row('<h2>'+title+'</h2>'+'<button aria-label="关闭" class="cross" onclick="dlg.close()">×</button>')+(submit?'<form>'+body+'<button class="primary">'+label+'</button></form>':body)
 if(submit)dlg.querySelector('form').onsubmit=e=>{e.preventDefault();submit(Object.fromEntries(new FormData(e.target)))}
 dlg.dataset.draft=''
 if(['还有什么要处理？','添加事项','明天再做','补记与修正'].includes(title)){
 const key='draft-'+s.account.id+'-'+title+'-'+(title.includes('修正')?selected:s.today)
 dlg.dataset.draft=key
 const fields=()=>[...dlg.querySelectorAll('input,select')]
 dlg.oninput=()=>{if(dlg.dataset.draft===key)localStorage.setItem(key,JSON.stringify(fields().map(x=>[x.value,x.checked])))}
 if(localStorage[key]){
 const saved=JSON.parse(localStorage[key])
 saved.forEach(([v,c],i)=>{const x=fields()[i];if(!x)return;if(x.type==='checkbox'){if(x.value===v)x.checked=c}else{x.value=v;if(x.tagName==='SELECT')x.onchange?.()}})
 }
 }
 dlg.showModal()
}
async function save(type,value='',after,keep=false){
 if(pending||logging)return
 pending=true
 try{
 const r=await fetch('/api',type?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type,value,rev:s.rev})}:{})
 if(r.status===401)return login()
 $('#sync').textContent='已同步'
 if(!r.ok&&r.status!==409)return toast('请检查日期、事项顺序、名称或可用月光')
 const data=await r.json()
 offset=data.now-Date.now()
 if(s&&s.account.id!==data.account.id)return location.reload()
 if(type||!s||s.account.id!==data.account.id||s.look.version!==data.look.version||s.rev!==data.rev||s.today!==data.today||s.active?.night!==data.active?.night){
 s=data
 if(!keep&&type&&r.ok){if(dlg.dataset.draft&&['list','begin','correct'].includes(type))localStorage.removeItem(dlg.dataset.draft);dlg.close()}
 if(r.ok&&['early','done','remove','close','check'].includes(type)){
 $('aside').innerHTML='已保存 '+act('撤销','undo')
 setTimeout(()=>{$('aside').innerHTML=''},9000)
 }
 if(type==='trigger')page=0
 if(!selected){selected=s.today;setRange('周',selected)}
 render()
 if(r.ok&&after)after()
 if(r.status===409)toast('记录已更新，请重新操作')
 }
 }catch(e){$('#sync').textContent='离线 · 草稿暂存';console.error(e);toast('同步失败，请检查服务后重试')}
 finally{pending=false}
}
function go(i){page=i;render();scrollTo(0,0)}
function waiting(n){return n&&!n.end&&n.tasks.at(-1)?.done&&now()<target(n)}
function render(){
 const tight=s.active&&!waiting(s.active)&&(s.active.strict||s.active.tasks.at(-1)&&!s.active.tasks.at(-1).done)
 document.body.classList.toggle('focus',!!tight)
 if(tight)page=0
 $('#quick').hidden=!waiting(s.active)&&(!!s.active||!!byDate(s.today))
 document.body.classList.toggle('purple',s.room.includes(12))
 $('#wallet').innerText='✧ '+s.points
 document.body.classList.toggle('dark',s.dark)
 document.body.dataset.art=s.decor
 $('#theme').textContent=s.dark?'☀':'☾'
 $('#theme').onclick=()=>save('dark',s.dark?'0':'1')
 $('nav').innerHTML=['今晚','日历','我的'].map((x,i)=>btn(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="${['M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z','M3 5H21V21H3ZM3 10H21M8 2V7M16 2V7','M16 7a4 4 0 1 1-8 0a4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0'][i]}"/></svg>${x}`,`go(${i})`,page===i?'on':'')).join('')

 appearance()

 $('#main').innerHTML=[tonight,journal,mine][page]()
}
const byDate=d=>s.nights.find(n=>n.night===d)
function tonight(){
 const n=s.active||byDate(s.today),t=n?.tasks.at(-1),p=plan(s,s.today)
 let body
 const strict=schedule(s,s.today).strict
 if(!n)body='<em>今晚计划</em>'+btn(p,'week()','time')+'<p id="left"></p><div class="switch">'+btn('任务优先','toggleMode(false)',strict?'':'on')+btn('严格模式','toggleMode(true)',strict?'on':'')+'</div>'+act('提前休息','early','','primary')+btn('调整计划','week()')
 else if(waiting(n))body='<em>事项已办完 · 原计划保留</em><h1>'+n.plan+'</h1><p id="left" data-wait></p>'+act("提前休息","close","","primary")
 else if(n.end)body='<em>Good night</em><h1>晚安，明天见。</h1><p>'+clock(n.end)+' 确认收尾 · 月光 +'+(n.reward||0)+'</p>'
 else if(t&&!t.done)body='<h2>'+esc(t.name)+'</h2><div class="time" id="timer">'+clock(t.due)+'</div><small>原计划 '+n.plan+' · 已延长 '+t.delays.length+' 次</small>'+act('我办完了','done','','primary')+(n.strict?'':btn('再延长 5 分钟','delay()'))
 else body='<em>'+n.plan+'</em><h2>'+(t?'事情办完啦':'到休息时间了')+'</h2>'+act(t?'我要放下手机了':'现在就休息','close','','primary')+(n.strict?btn('紧急使用','emergency()'):btn('还有事情要做','begin()'))
 return '<em>'+s.today.replaceAll('-',' . ')+'</em><h1>'+esc(s.look.greeting||((clock(now())<'12:00'?'早上好':clock(now())<'18:00'?'下午好':'晚上好')+'，'+s.account.nick))+'</h1><section>'+banner(s,n?.end)+'<article>'+body+'</article></section>'+checklist()+'<article class="teaLink">'+row('<div><b>🧋 晚安搭子</b><p>一起坚持，按时收尾。</p></div>'+btn('查看对局','game()'))+'</article>'
}
function progress(){
 const x=stats(s,s.today)
 return '<article>'+row('<b>本周早睡</b><span>'+x.count+' / '+s.goal+' 晚</span>')+'<progress max="'+s.goal+'" value="'+x.count+'"></progress><small>累计达标 '+x.total+' 晚　最长连续 '+x.best+' 晚 · 以自报收尾为准</small></article>'
}
function checklist(){
 return '<article>'+row('<h2>睡前清单</h2>'+btn('＋ 添加','addItem(false)')+btn('明天再做','addItem(true)'))+s.items.filter(x=>x.repeat||x.date&&x.date<=s.today&&!s.checks[x.date+'_'+x.id]||x.date===s.today).map(x=>{
 const d=x.repeat?s.today:x.date
 return row('<label><input type="checkbox" '+(d>s.today?'disabled':'')+(s.checks[d+'_'+x.id]?' checked':'')+' onchange="save(\'check\','+x.id+')"> '+esc(x.name)+' '+esc(x.tags?.join(' · '))+' <small>'+(x.repeat?'每天':d>s.today?'明天':d<s.today?'待处理':'今天')+'</small></label>'+btn('移除','save(\'remove\','+x.id+')'))
 }).join('')+'<small>把挂心的事记下来，明早再看。</small></article>'
}
function addItem(later,date){modal(later?'明天再做':'添加事项','<input required name="name" placeholder="事项名称" maxlength="100"><select name="cat" onchange="prepareTags(this)">'+options()+'</select><div>'+tagsFor(categories().find(c=>!c.hidden)?.i??0)+'</div>'+(later||date!==undefined?'':'<label><input type="checkbox" name="repeat"> 每天重复</label>'),f=>save('list',{name:f.name.trim(),later,date,cat:+f.cat,tags:chosen($('#choices')||$('dialog form div')||dlg),repeat:!!f.repeat}))}
function delay(){if(!s.active.tasks.at(-1).delays.length)return save('delay')
 modal('这件事还需要继续吗？',act('确实没完成，再加 5 分钟','delay')+act('已办完，刚才在刷手机','scroll')+act('留到明天','defer'))}
const categories=()=>s.cats.map((c,i)=>({...c,i})).sort((x,y)=>Number(!!y.pin)-Number(!!x.pin)||x.rank-y.rank)
function options(i){return categories().filter(c=>!c.hidden||i===c.i).map(c=>'<option value="'+c.i+'" '+(i===c.i?'selected':'')+'>'+esc(c.icon+c.name)+'</option>').join('')}
const split=x=>[...new Set(x.split(/[,，、]/).map(y=>y.trim()).filter(Boolean))]
function begin(i){
 modal('还有什么要处理？','<div class="recent">'+recent().replaceAll('<button ','<button type="button" ')+'</div><label>事项分类<select name="cat" onchange="tagChoices()">'+options(i)+'</select></label><button type="button" onclick="category(undefined,true)">＋ 新建分类</button><div id="choices"></div><label>备注<input name="note" maxlength="100"></label><label>预计分钟'+num('minutes',s.minutes,1,180)+'</label>',f=>save('begin',{cat:+f.cat,minutes:+f.minutes,note:f.note,tags:chosen(dlg)}),'开始处理')
 if(!localStorage[dlg.dataset.draft])tagChoices()
}
function tagChoices(){const i=+$('[name=cat]').value;$('#choices').innerHTML=tagsFor(i);$('[name=minutes]').value=s.nights.flatMap(n=>n.tasks).reverse().find(x=>x.cat===i)?.minutes||s.minutes}
function category(i=s.cats.length,back=false){
 const c=s.cats[i]||{name:'',icon:'🌙',rank:i,color:'#698771',tags:[]}
 modal('分类与标签',`<label>名称<input required name="name" maxlength="14" value="${esc(c.name)}"></label><label>图标<input required name="icon" maxlength="12" value="${esc(c.icon)}"></label><label>颜色<input type="color" name="color" value="${c.color}"></label><label>标签（逗号分隔）<input name="tags" value="${esc(c.tags.join('，'))}"></label><label>排序（小的靠前）${num('rank',c.rank,0,999)}</label><label><input type="checkbox" name="pin" ${c.pin?'checked':''}> 常用置顶</label><label><input type="checkbox" name="hidden" ${c.hidden?'checked':''}> 归档</label>`,f=>save('category',{i,cat:{...f,name:f.name.trim(),tags:split(f.tags),rank:+f.rank,hidden:!!f.hidden,pin:!!f.pin}},back?()=>begin(i):null))
}
function settings(){
 modal('目标与提醒',
 '<label>每周目标（晚）'+num('goal',s.goal,1,7)+'</label><label>允许浮动（分钟）'+num('margin',s.margin,0,120)+'</label><label>默认计时（分钟）'+num('minutes',s.minutes,1,180)+'</label><h2>提醒 · 0 表示关闭</h2>'+
 ['准备提醒，提前几分钟','最后提醒，提前几分钟','到点提醒','计时结束提醒','办完几分钟后提醒'].map((x,i)=>'<label>'+x+(i===2||i===3?'<input type="checkbox" name="r'+i+'" '+(s.alerts[i]?'checked':'')+'>':num('r'+i,s.alerts[i],0,180))+'</label>').join('')+'<small>北京时间 · 修改不影响已触发的计划</small>',f=>save('settings',{plan:s.plan,weekend:s.weekend,goal:+f.goal,margin:+f.margin,minutes:+f.minutes,alerts:s.alerts.map((_,i)=>[2,3].includes(i)?+!!f['r'+i]:+f['r'+i])}))
}
function mine(){return '<h1>我的夜晚</h1><article class="menu">'+btn('🧋 晚安搭子','game()')+(desktop&&s.account.id===1?btn('内测管理','dashboard()','primary'):'')+(s.account.beta?btn('反馈与隐私','betaProfile()'):'')+(desktop?btn('个人手机配对','phoneQR()'):'')+btn(esc(s.account.avatar+'　'+s.account.nick)+'　›','profile()')+btn('每周计划与模式　›','week()')+btn('首页图片与问候语　›','wall()')+btn('字体与主题　›','preferences()')+btn('动效与振动　›','prefs()')+'</article><section>'+room(s)+'<article><h2>卧室与月光</h2>'+btn('✧ '+s.points+'　装饰商店','openShop()','primary')+row(['星光','飞鸟','素净'].map(x=>act(x,'decor',x,x===s.decor?'on':'')).join(''))+'</article></section>'+progress()+'<article>'+row(btn('目标与提醒','settings()')+btn('开启浏览器通知','notify()'))+'<small>请保持页面开启。浏览器休眠或关闭会影响提醒。</small></article><article>'+row('<h2>分类与标签</h2>'+btn('＋ 新建','category()'))+categories().map(c=>row('<b style="border-left:5px solid '+c.color+';padding-left:10px">'+esc(c.icon+c.name)+(c.hidden?' · 已归档':'')+'</b><small>'+esc(c.tags.join(' / '))+'</small>'+btn('编辑','category('+c.i+')'))).join('')+'</article>'}
function openShop(){
 modal('月光 · '+s.points,'<p>提前 +15，按时 +10，办完后 5 分钟内收尾 +8，每晚取最高。周目标额外 +30。补记不发奖。</p>'+room(s)+shop.map((x,i)=>row(x+(s.owned.includes(i)?btn(s.room.includes(i)?'收起':'布置','wear('+i+')'):s.points>=prices[i]?btn('兑换 ✧ '+prices[i],'wear('+i+')'):'<small>✧ '+prices[i]+'</small>'))).join(''))
}
function wear(i){if(s.owned.includes(i)||confirm('使用 '+prices[i]+' 月光兑换'+shop[i]+'？'))save('wear',i,openShop)}

function setRange(m,d){
 mode=m
 if(m==='年'){a=d.slice(0,4)+'-01-01';b=d.slice(0,4)+'-12-31'}
 if(m==='周'){a=monday(d);b=plus(a,6)}
 if(m==='月'){a=d.slice(0,7)+'-01';b=plus(plus(a,32).slice(0,7)+'-01',-1)}
}
function change(m,d=a){if(d){setRange(m,d);render()}}
function choose(d){selected=d;render()}
function move(k){const first=selected.slice(0,7)+'-01';choose(full?plus(first,k<0?-1:32).slice(0,7)+'-01':plus(selected,k*7))}
function journal(){
 return row('<h1>夜晚日历</h1><div>'+btn('记录','view(false)',!analysis?'on':'')+btn('洞察','view(true)',analysis?'on':'')+'</div>')+(analysis?charts():calendar())
}
function calendar(){
 const n=byDate(selected)
 return dateGrid()+'<article class="dayPanel">'+dayTasks()+row('<b>'+selected+(n?.revised?' · 已修正':'')+'</b>'+(selected<=s.today?btn(n?'修正':'补记','correct()'):''))+(n?'<p>原计划 '+n.plan+'　→　'+(n.end?stamp(n.end):'尚未确认')+'</p>'+n.tasks.filter(t=>filter<0||t.cat===filter).map(t=>'<p>'+stamp(t.start)+' — '+(t.done?stamp(t.done):'处理中')+'　'+esc(s.cats[t.cat].name+' '+t.tags.join(' · ')+' '+t.note)+(t.deferred?' · 已顺延':'')+'<br>'+t.delays.map(x=>stamp(x)+' 延长 5 分钟').join(' ')+'</p>').join(''):'<p>这一天还没有记录。</p>')+'</article>'
}
function stamp(t){return (date(t)>selected?'次日 ':'')+clock(t)}
let origin
document.addEventListener('touchstart',e=>{origin=e.target.closest('#cal')?e.touches[0]:null},{passive:true})
document.addEventListener('touchend',e=>{if(!origin)return
 const dx=e.changedTouches[0].clientX-origin.clientX,dy=e.changedTouches[0].clientY-origin.clientY
 if(Math.abs(dx)>60&&Math.abs(dx)>Math.abs(dy))move(dx<0?1:-1)
 else if(Math.abs(dy)>50&&e.target.closest('.handle')){full=dy>0;render()}
 origin=null})
function timeInput(t){return '<input required type="datetime-local" value="'+date(t)+'T'+clock(t)+'">'}
function taskForm(t){
 return '<fieldset><legend>处理时段</legend><select aria-label="分类" onchange="prepareTags(this)">'+options(t?.cat)+'</select><div>'+tagsFor(t?.cat??categories().find(c=>!c.hidden)?.i??0,t?.tags)+'</div><label>开始'+timeInput(t?.start||at(selected,plan(s,selected)))+'</label><label>办完'+timeInput(t?.done||Math.min(now(),at(selected,plan(s,selected))+10*M))+'</label><input aria-label="备注" placeholder="备注" maxlength="100" value="'+esc(t?.note)+'">'+(t?'':'<button type="button" onclick="this.parentElement.remove()">移除</button>')+'</fieldset>'
}
function correct(){
 const n=byDate(selected)
 modal('补记与修正','<p>按时间先后填写，跨午夜请选择次日。保存后标为自报修正，原始事件保留。</p><label>原计划<input name="p" type="time" required '+(n?'readonly':'')+' value="'+(n?.plan||plan(s,selected))+'"></label><div id="tasks">'+(n?.tasks||[]).map(taskForm).join('')+'</div><button type="button" onclick="addPeriod()">＋ 处理时段</button><label id="end">确认收尾'+timeInput(n?.end||Math.min(now(),at(selected,plan(s,selected))))+'</label>',f=>{
 const parse=x=>at(x.value.slice(0,10),x.value.slice(11,16))
 const tasks=[...dlg.querySelectorAll('fieldset')].map(el=>{const [cat,start,done,note]=el.querySelectorAll("select,input:not([type=checkbox])");return {cat:+cat.value,start:parse(start),done:parse(done),tags:chosen(el),note:note.value}})
 save('correct',{night:selected,plan:f.p,tasks,end:parse($('#end input'))})
 })
}
function addPeriod(){$('#tasks').insertAdjacentHTML('beforeend',taskForm())}
let count=false,focus=-1
function charts(){
 const controls='<article>'+row(['周','月','年','自定义'].map(m=>btn(m,"change('"+m+"')",mode===m?'on':'')).join(''))+row(mode==='自定义'?['a','b'].map((k,i)=>`<label>${i?'结束':'开始'}<input type="date" value="${i?b:a}" onchange="if(this.value)bound('${k}',this.value)"></label>`).join(''):`<label>${mode==='周'?'选择周内一天':mode==='年'?'选择年内月份':'选择月份'}<input type="${mode==='周'?'date':'month'}" value="${mode==='周'?a:a.slice(0,7)}" onchange="if(this.value)change('${mode}',this.value${mode==='月'?"+'-01'":''})"></label><small>${a} 至 ${b}</small>`)+'</article>'
 if(a>b)return controls+'结束日期不能早于开始日期'
 const ns=s.nights.filter(n=>n.night>=a&&n.night<=b).sort((x,y)=>x.night.localeCompare(y.night))
 const totals={},closed=ns.filter(n=>n.end)
 const mins=x=>Math.round(x/M)+' 分钟'
 const bars=ns.map(n=>{
 let work=0
 for(const t of n.tasks)if(t.done){
 const diff=Math.max(0,t.done-Math.max(target(n),t.start))
 work+=diff
 if(diff){const v=totals[t.cat]??={time:0,num:0};v.time+=diff;v.num++}
 }
 const last=n.tasks.at(-1),gap=n.end&&last?.done?Math.max(0,n.end-Math.max(last.done,target(n))):0
 return [work,gap,n.end?Math.max(0,n.end-target(n)-work-gap):0]
 })
 const list=Object.entries(totals).sort((x,y)=>y[1].time-x[1].time),key=count?'num':'time',sum=list.reduce((x,[,v])=>x+v[key],0)
 let pos=0
 const ring=list.map(([j,v])=>{let from=pos;pos+=100*v[key]/sum;return s.cats[j].color+' '+from+'% '+pos+'%'}).join(',')
 const top=list[0],peak=Math.max(M,...bars.map(x=>x.reduce((p,q)=>p+q)))
 let html=controls+report(ns)+'<article><h2>这段时间</h2>'+closed.filter(hit).length+' / '+closed.length+' 晚达标 · '+(ns.length-closed.length)+' 晚未收尾<p>'+(top?esc(s.cats[top[0]].name)+' 占用计划后时间最多，累计 '+mins(top[1].time)+'。':'暂无已办完的延误事项。')+' 办完后到收尾共 '+mins(bars.reduce((v,x)=>v+x[1],0))+'。</p></article>'
 html+='<article>'+row('<h2>哪些事推迟了休息？</h2>'+btn(count?'查看时长':'查看次数','toggleCount()'))+(sum?'<div class="pie"><div class="ring" style="background:conic-gradient('+ring+')" onclick="slice(event)" role="img" aria-label="分类占比，可通过下方分类查看详情"></div><div>'+list.map(([j,v])=>btn('<i style="background:'+s.cats[j].color+'"></i>'+esc(s.cats[j].name)+' '+Math.round(100*v[key]/sum)+'%','focusCat('+j+')',focus==j?'on':'')).join('')+'</div></div><p id="detail">'+(totals[focus]?esc(s.cats[focus].name)+' · '+mins(totals[focus].time)+' / '+totals[focus].num+' 次':(count?sum+' 次':mins(sum)))+'</p>':'暂无数据')+'<small>仅统计计划后已办完的处理时段。标签不重复计时。</small></article>'
 window.slice=e=>{const r=e.currentTarget.getBoundingClientRect(),f=(Math.atan2(e.clientX-r.left-r.width/2,r.top+r.height/2-e.clientY)/(2*Math.PI)+1)%1;let acc=0;for(const [j,v] of list)if((acc+=v[key]/sum)>f)return focusCat(+j)}
 if(ns.length){
 html+='<article><h2>每晚延误 · 分钟</h2><small>🟢 处理事项　🟠 办完后　⚪ 其他间隔</small><div class="bars">'+bars.map((x,i)=>'<button onclick="showBar(this)" data-info="'+ns[i].night+' · '+x.map(mins).join(' / ')+'">'+Math.round(x.reduce((p,q)=>p+q)/M)+x.map((v,k)=>'<div style="height:'+v/peak*140+'px;background:'+['#629579','#d89a64','#b8bdc7'][k]+'"></div>').join('')+ns[i].night.slice(5)+'</button>').join('')+'</div><small id="barInfo">点击柱子查看分段时长</small></article>'
 }
 if(closed.length){
 const values=closed.map(n=>[target(n)-at(n.night),n.end-at(n.night)]),low=Math.min(...values.flat())-5*M,high=Math.max(...values.flat())+5*M,w=Math.max(290,closed.length*65)
 html+='<article><h2>放下手机的时间</h2><small>绿色为计划，橙色为自报收尾 · + 表示次日</small><div class="scroll"><svg width="'+w+'" height="214">'+[0,1].map(k=>{
 const pts=values.map((v,i)=>[34+i*(w-68)/Math.max(1,values.length-1),25+145*(high-v[k])/(high-low)])
 return '<polyline fill="none" stroke="'+(k?'#da975b':'#68947c')+'" stroke-width="2" points="'+pts.join(' ')+'"/>'+pts.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="4" fill="${k?'#da975b':'#68947c'}"/><text x="${x}" y="${y+(k?-9:17)}">${values[i][k]>=D?'+':''}${k?clock(closed[i].end):closed[i].plan}</text>${k?'':'<text x="'+x+'" y="208">'+closed[i].night.slice(5)+'</text>'}`).join('')
 }).join('')+'</svg></div></article>'
 }
 const length=Math.round((at(b)-at(a))/D)+1
 return html+'<article><h2>早睡热力图</h2><div class="heat" style="--start:'+(weekday(a)+1)+'">'+Array.from({length:Math.min(length,366)},(_,i)=>{const d=plus(a,i),n=byDate(d);return `<button aria-label="${d}" title="${d}" onclick="view(false);choose('${d}')" style="background:${!n?.end?'var(--soft)':hit(n)?'#568369':n.end-target(n)<60*M?'#b4c7a2':'#e2ba92'}"></button>`}).join('')+'</div><small>深绿达标 · 浅绿延误不足一小时 · 杏色更晚 · 灰色未记录 '+(length>366?'（显示前 366 天）':'')+'</small></article>'
}
function focusCat(i){focus=i;render()}
function showBar(el){$('#barInfo').textContent=el.dataset.info}

async function notify(){toast('Notification'in window&&await Notification.requestPermission()==='granted'?'通知已开启':'浏览器不支持或未授权通知')}

function remind(key,msg){
 key='dusk-'+key
 if(localStorage.getItem(key))return
 localStorage.setItem(key,'1')
 toast(msg)
 if('Notification'in window&&Notification.permission==='granted')try{new Notification(msg)}catch{}
}
function tick(){
 if(!s||pending)return
 const n=s.active,t=n?.tasks.at(-1),time=now(),d=s.today,r=s.alerts
 if(date(time)!==d||n&&n.night!==d&&clock(time)>='06:00')return save()
 const diff=at(d,plan(s,d))-time
 if($('#left'))$('#left').textContent='距离休息还有 '+Math.max(0,Math.ceil(diff/M))+' 分钟'
 if(!n&&!byDate(d)){
 if(diff<=0&&!dlg.open)return save('trigger')
 for(const m of r.slice(0,2))if(m&&diff<=m*M&&diff>(m-1)*M)remind(d+m,'还有 '+m+' 分钟，准备休息吧')
 }
 for(const x of s.items)if(x.later&&x.date===d&&clock(time)>='08:00'&&!s.checks[d+'_'+x.id])remind('item'+x.id,'昨天留给今天的事：'+x.name)
 if(!n)return
 if(waiting(n))return
 if($('#left[data-wait]'))render()
 const due=t?t.done?t.done<target(n)?target(n):t.done+r[4]*M:t.due:n.at
 const sec=Math.ceil((due-time)/1000)
 if($('#timer')){
 $('#timer').style.setProperty('--elapsed',Math.max(0,Math.min(100,100*sec*M/60/(t.due-t.start)))+'%')
 $('#timer').textContent=sec>0?String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0'):'办完了吗？'
 }
 if(sec<=0&&r[t?.done<target(n)?2:t?t.done?4:3:2])remind(due,!t?'到休息时间了':t.done?'记得放下手机，晚安':'事情办完了吗？')
}
Object.assign(window,{dlg,save,go,openShop,settings,notify,addItem,begin,category,tagChoices,delay,wear,move,choose,change,correct,addPeriod,focusCat,showBar,view(x){analysis=x;render()},toggleFull(){full=!full;render()},toggleCount(){count=!count;render()},bound(k,v){if(k==='a')a=v;else b=v;render()},today(){choose(s.today)}})

let logging=false
async function account(type,value={}){
 const r=await fetch('/account',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({type,value})})
 if(r.ok)location.reload()
 else toast(r.status===429?'操作频繁，稍后再试':'请检查用户名和密码，或换一个用户名')
}
async function login(){
 if(logging)return
 logging=true;s=null;dlg.close()
 const {first,local}=await (await fetch('/account')).json()
 if(!local&&(/^#duel=\d{6}(?:\.[a-f0-9]{40})?$/.test(location.hash)||location.hash.startsWith('#test='))){
 document.body.classList.add('auth')
 $('#main').innerHTML='<article><em>Dusk · 体验邀请</em><h1>今晚，试着早点放下手机。</h1><p>点时间设置计划。还有事情时选「任务优先」，办完后点「我办完了」，准备休息时再确认。</p><p>在日历查看记录，在「我的」反馈或删除账号。</p><hr><p>加入后创建独立体验账号，登录保持 30 天。请使用同一浏览器，清除 Cookie 后无法找回。</p><p>计划、操作时间、分类、备注和反馈保存在组织者电脑，供内测分析。管理页展示统计及反馈原文，数据库管理者可接触原始记录。数据保留到主动删除或组织者清理。HTTP 未加密，请使用可信网络，勿填敏感信息。</p><button class="primary" onclick="joinBeta()">同意并开始体验</button></article>'
 return
 }
 if(!local){document.body.classList.add('auth');$('#main').innerHTML='<article><h2>扫码登录晚点</h2><p>请在电脑登录，打开「我的 → 个人手机配对」，用手机相机扫描新二维码。</p></article>';return}
 document.body.classList.add('auth')
 $('#main').innerHTML='<section>'+room({room:[],decor:'星光'})+'<article><em>☾　Dusk</em><h1>'+(first?'欢迎来到晚点':'欢迎回来')+'</h1>'+
 (first&&!local?'请先在电脑本机创建主账号。':'<form id="login"><input name="name" autocomplete="username" required maxlength="24" placeholder="用户名 · 2–24 位"><input type="password" required minlength="10" maxlength="128" name="password" autocomplete="'+(first?'new':'current')+'-password" placeholder="密码 · 至少 10 位"><button class="primary" value="'+(first?'register':'login')+'">'+(first?'创建主账号并接收旧记录':'登录')+'</button>'+(local&&!first?'<button value="register">注册新账号</button>':'')+'</form>')+'<small>账号与数据保存在这台电脑 · 仅电脑端可注册</small></article></section>'
 if($('#login'))$('#login').onsubmit=e=>{e.preventDefault();account(e.submitter.value,Object.fromEntries(new FormData(e.target)))}
}
function profile(){
 if(s.account.beta)return betaProfile()
 if(!desktop)return modal('手机已登录', '<p>配对有效期 12 小时。账号设置请在电脑修改。</p>'+btn('退出登录','manage(3)'))
 modal('账号与设备','<label>昵称<input name="nick" required maxlength="24" value="'+esc(s.account.nick)+'"></label><label>头像符号<input name="avatar" required maxlength="10" value="'+esc(s.account.avatar)+'"></label><h2>已登录设备</h2>'+s.account.devices.map(x=>'<p>'+esc(x.device)+'</p>').join('')+['退出其他设备','修改密码','导出数据','退出登录'].map((x,i)=>'<button type="button" onclick="manage('+i+')">'+x+'</button>').join(''),f=>account('profile',f))
}
function manage(i){
 if(i===1)return modal('修改密码','<input name="old" required type="password" placeholder="当前密码"><input name="password" required minlength="10" type="password" placeholder="新密码，至少 10 位">',f=>account('password',f))
 if(i===2){const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify(s,null,2)],{type:'application/json'}));link.download='dusk-'+s.today+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000);return}
 account(i?'logout':'revoke')
}
const days=()=>Array.from({length:7},(_,i)=>s.days?.[i]||{time:i<5?s.plan:s.weekend,strict:false})
function week(){
 const controls=(x,i)=>'<label>'+(i===7?'今晚':'周'+'一二三四五六日'[i])+'<input type="time" required name="t'+i+'" value="'+x.time+'"><select name="s'+i+'"><option value="">任务优先</option><option value="1" '+(x.strict?'selected':'')+'>严格</option></select></label>'
 modal('睡前计划',controls(schedule(s,s.today),7)+'<label><input name="once" type="checkbox" '+(s.once?.date===s.today?'checked':'')+'>今晚单独设置</label><hr>'+days().map(controls).join('')+'<small>严格模式仅限制网页内部操作。已触发的计划不变。</small>',f=>{
 const read=i=>({time:f['t'+i],strict:!!f['s'+i]})
 save('schedule',{days:days().map((_,i)=>read(i)),once:f.once?{...read(7),date:s.today}:null})
 })
}
function toggleMode(strict){save('schedule',{days:days(),once:{...schedule(s,s.today),date:s.today,strict}})}
function emergency(){modal('紧急使用','<label>原因<input name="note" required maxlength="100"></label><label>预计分钟'+num('minutes',5,1,180)+'</label>',f=>save('begin',{cat:6,tags:['紧急使用'],note:f.note,minutes:+f.minutes}))}
function tagsFor(i,selected=[]){
 const freq=x=>s.nights.flatMap(n=>n.tasks).filter(t=>t.cat===i&&t.tags.includes(x)).length
 return [...new Set([...s.cats[i].tags,...selected])].sort((a,b)=>freq(b)-freq(a)).map(x=>'<label class="chip"><input type="checkbox" '+(selected.includes(x)?'checked':'')+' value="'+esc(x)+'">'+esc(x)+'</label>').join('')+'<button type="button" onclick="newTag(this)">＋ 标签</button>'
}
function newTag(el){
 const field=el.closest('fieldset,form'),i=+field.querySelector('select').value
 const value=prompt('新标签')?.trim()
 if(!value||value.length>20)return
 const cat=s.cats[i]
 if(cat.tags.includes(value))return
 const node=document.createElement('label');node.className='chip';node.innerHTML='<input type="checkbox" checked value="'+esc(value)+'">'+esc(value);el.before(node)
 save('category',{i,cat:{...cat,tags:[...cat.tags,value]}},null,true)
}
const chosen=el=>[...el.querySelectorAll('input[type=checkbox]:checked')].map(x=>x.value)
function prepareTags(sel){sel.nextElementSibling.innerHTML=tagsFor(+sel.value)}
function recent(){return [...new Set(s.nights.flatMap(n=>n.tasks.map(t=>t.cat)).reverse())].filter(i=>!s.cats[i].hidden).slice(0,3).map(i=>btn(esc(s.cats[i].name),'begin('+i+')')).join('')}
function report(ns){
 const completed=ns.filter(n=>n.end)
 const average=arr=>arr.length?Math.round(arr.reduce((a,b)=>a+b,0)/arr.length):null
 const summary=arr=>arr.length?Math.round(arr.filter(hit).length*100/arr.length)+'% · '+arr.length+' 晚':'暂无记录'
 const tags=new Map()
 for(const n of ns)for(const t of n.tasks)for(const k of t.tags)tags.set(k,(tags.get(k)||0)+1)
 const avg=average(completed.map(n=>n.end-at(n.night)))
 return '<article><em>'+({周:'每周',月:'每月',年:'年度',自定义:'区间'}[mode])+'总结</em><h2>'+(avg===null?'还没有确认收尾的夜晚':'平均 '+(avg>=D?'次日 ':'')+clock(at(a)+avg)+' 放下手机')+'</h2>'+[['工作日',n=>weekday(n.night)<5],['周末',n=>weekday(n.night)>4],['严格模式',n=>n.strict],['任务优先',n=>!n.strict]].map(([label,fn])=>row('<span>'+label+'</span><small>'+summary(completed.filter(fn))+'</small>')).join('')+'<p>达标率按已确认收尾的夜晚计算</p>'+[...tags].sort((x,y)=>y[1]-x[1]).map(([x,v])=>'<span class="chip">'+esc(x)+' · '+v+' 次</span>').join('')+'</article>'
}
function prefs(){
 modal('动效与振动',['减少动效','轻触振动'].map((x,i)=>'<label>'+x+'<input type="checkbox" name="p'+i+'" '+(s.look[i?'buzz':'motion']?'checked':'')+'></label>').join(''),async f=>{if(await saveLook({motion:+!!f.p0,buzz:+!!f.p1}))dlg.close()})
}
document.addEventListener('click',e=>{if(e.target.closest('button')&&s?.look.buzz)navigator.vibrate?.(12)})
window.wall=()=>editor(s,modal,saveLook,toast)
async function saveLook(changes,image,version=s.look.version){
 try{
 const r=await fetch('/look',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({changes,image,version})})
 if(r.status===409){s.look=await r.json();render();toast('其他设备修改了外观，请重新打开设置');return false}
 if(!r.ok){toast('保存失败，请检查登录或图片格式');return false}
 s.look=await r.json();render();return true
 }catch{toast('未保存，请检查网络');return false}
}
Object.assign(window,{profile,manage,week,toggleMode,emergency,prepareTags,newTag,prefs})

const desktop=['localhost','127.0.0.1'].includes(location.hostname)
const pairing=(type,value)=>fetch('/account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type,value})})
window.joinBeta=async()=>{
 try{
 const r=await pairing('join',{code:location.hash.slice(6),duel:location.hash.startsWith('#duel=')?location.hash.slice(6):null,consent:true})
 if(!r.ok)return toast('邀请已暂停、过期或名额已满，请联系组织者')
 if(location.hash.startsWith('#duel=')){history.replaceState(null,'','/#duel='+location.hash.slice(6,12));location.reload()}else location.replace('/')
 }catch{toast('请检查 Wi-Fi 后重试')}
}
window.betaProfile=()=>modal('反馈与隐私','<p>反馈原文对组织者可见，请勿填写敏感信息。</p><textarea name="body" maxlength="500" required placeholder="哪里不方便？希望怎样改进？" rows="5" style="width:100%;font:inherit;padding:14px;border-radius:16px"></textarea><button type="button" onclick="manage(2)">导出我的记录</button><button type="button" onclick="eraseBeta()">删除账号与记录</button>',async f=>{
 const r=await pairing('feedback',f.body.trim())
 if(r.ok)dlg.close()
 toast(r.ok?'已收到，谢谢你的反馈':'提交失败，请检查内容或网络')
},'提交反馈')
window.eraseBeta=async()=>{
 if(!confirm('永久删除体验账号及所有记录和反馈？'))return
 if((await pairing('erase','DELETE')).ok){
 for(const k of Object.keys(localStorage))if(k.startsWith('draft-'+s.account.id+'-'))localStorage.removeItem(k)
 location.replace('/')
 }else toast('删除失败')
}
window.phoneQR=async(test=false)=>{
 const r=await pairing(test?'testQR':'qr','')
 if(!r.ok)return toast('请重新登录或检查服务')
 const {matrix}=await r.json(),size=matrix.length+8
 modal(test?'内测邀请':'个人配对，请勿分享','<canvas style="width:100%;max-width:330px;display:block;margin:auto" width="'+size*10+'" height="'+size*10+'"></canvas>'+(test?'<p>多人共用 · 同一 Wi-Fi 扫码加入</p>'+btn('返回管理','dashboard()'):'<p>同一 Wi-Fi · 仅可使用一次，2 分钟有效。HTTP 未加密，请仅在可信网络使用。</p>'+btn('刷新二维码','phoneQR()')))
 const ctx=dlg.querySelector('canvas').getContext('2d')
 ctx.fillStyle='white';ctx.fillRect(0,0,size*10,size*10);ctx.fillStyle='black'
 matrix.forEach((row,y)=>row.forEach((v,x)=>{if(v)ctx.fillRect((x+4)*10,(y+4)*10,10,10)}))
}
if(!desktop&&location.hash.startsWith('#pair=')){
 const value=location.hash.slice(6)
 history.replaceState(null,'','/')
 try{if(!(await pairing('pair',value)).ok)toast('二维码已失效，请重新扫码')}catch{toast('连接失败，请重新扫码')}
}
window.dashboard=async(action='view')=>{
 const r=await pairing('dashboard',action)
 if(!r.ok)return toast('仅限本机主账号')
 const {summary,daily,feedback,until,tea}=await r.json();Object.assign(summary,tea)
 const open=until>Date.now()
 modal('内测管理', '<p>最多 50 人 · '+(open?'招募至 '+new Date(until).toLocaleString():'招募已停止')+'</p>'+ (open?btn('显示内测码','phoneQR(true)','primary')+btn('暂停招募',"dashboard('pause')"):'')+btn('生成新码（旧码失效）',"dashboard('reset')")+btn('导出汇总 CSV','downloadStats()')+Object.entries(summary).map(([k,v])=>row(k+'<b>'+v+'</b>')).join('')+'<small>仅统计体验账号，剔除补记和修正。漏斗仅计到点后开始的夜次，未收尾含进行中。次夜留存按次夜有记录计算。</small><h2>体验反馈</h2>'+feedback.map(x=>'<p>'+new Date(x.at).toLocaleString()+'<br>'+esc(x.body)+'</p>').join(''))
 window.downloadStats=()=>{
 const csv=[['指标','值'],...Object.entries(summary),['日期','夜次','已收尾'],...Object.entries(daily).map(([d,x])=>[d,x.夜次,x.已收尾])].map(x=>x.join(',')).join('\n')
 const link=document.createElement('a');link.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}));link.download='Dusk-beta.csv';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
 }
}
const skins=['薄荷玻璃','奶油白','鼠尾草','雾霾蓝','奶茶棕','樱花粉','薰衣草','午夜蓝']
const colors=['#76e1ba','#ebd9b7','#b4c9ac','#a2c9eb','#dcbb9b','#ffbbcd','#c7b9f1','#9daedb']
const systemDark=matchMedia('(prefers-color-scheme: dark)')
function appearance(){
 const el=document.body
 const theme=s.look.skin||0;el.classList.toggle('still',!!s.look.motion)
 el.style.setProperty('--mint',colors[theme])
 el.dataset.font=s.look.font??0
 el.dataset.size=s.look.size??1
 el.dataset.timer=s.look.clockType??0
 const dark=s.look.light===2?systemDark.matches:Boolean(s.look.light??s.dark)
 el.classList.toggle('dark',dark)
 $('#theme').textContent=dark?'☀':'☾'
 $('#theme').onclick=()=>saveLook({light:dark?0:1})
}
systemDark.onchange=()=>{if(s)render()}
function preferences(){
 const group=(name,key,values,fallback=0)=>'<h2>'+name+'</h2><div class="choices">'+values.map((v,i)=>btn((key==='skin'?'<i style="background:'+colors[i]+'"></i>':'')+v,"pickStyle('"+key+"',"+i+")",+(s.look[key]??fallback)===i?'on':'')).join('')+'</div>'
 modal('个性化','<p class="sample">今晚 23:00　慢慢放下</p>'+group('显示','light',['日间','夜间','跟随系统'],+s.dark)+group('主题','skin',skins)+group('字体','font',['系统','清爽黑体','温柔圆体','文艺宋体'])+group('大小','size',['小','标准','大','特大'],1)+group('计时','clockType',['纯数字','翻页','圆环'])+btn('动效与振动','prefs()')+'<small>外观跟随账号同步，字体取决于设备字库。</small>')
}
async function pickStyle(k,i){const y=dlg.scrollTop;if(await saveLook({[k]:i})){preferences();dlg.scrollTop=y}}
let gamesList=[]
async function game(action='list',data=null){
 const r=await pairing('game',{action,data})
 if(!r.ok){toast('请检查邀请码、有效期或操作频率');return}
 const result=await r.json()
 if(action==='qr'){
 modal('邀请好友','<canvas id="teaQR" style="width:100%"></canvas><p>同一 Wi-Fi 扫码，24 小时内有效。'+(result.allow?'新朋友可先加入内测。':'招募暂停，仅限已有账号。')+'</p>'+btn('返回','game()'))
 const c=$('#teaQR'),m=result.matrix;c.width=c.height=(m.length+8)*10
 const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='black'
 m.forEach((row,y)=>row.forEach((v,x)=>{if(v)ctx.fillRect((x+4)*10,(y+4)*10,10,10)}));return
 }
 gamesList=result.items;save()
 modal('晚安搭子',row(btn('＋ 发起对局','createGame()','on')+btn('输入邀请码','joinGame()'))+'<p>双方仅分享昵称和每日达标状态。按自报记录计算，补记与修正不计分。奶茶由好友自愿约定，无支付。胜者获 50 月光，合作达标双方各获 50 月光与星灯。</p>'+gamesList.map((g,i)=>{
 const score=(name,n,xs)=>row('<b>'+esc(name)+'</b><strong>'+n+'</strong>')+'<div class="track">'+xs.map(x=>'<span class="'+(x==='✓'?'win':'')+'">'+x+'</span>').join('')+'</div>'
 return '<section class="duel"><small>'+(g.coop?'☾ 合作':'🧋 奶茶')+' · '+g.days+' 天 · '+g.status+'</small><h2>'+esc(g.title)+'</h2>'+(g.code?row('<strong>'+g.code+'</strong>'+btn('邀请二维码',"game('qr',{id:"+g.id+"})")):g.start&&g.status!=='提前结束'?'<small>'+g.start+' 开始 · '+(g.coop?'合计 '+Math.ceil(g.days*10/7)+' 晚达标':'达标多者胜')+'</small>'+score('我',g.score,g.mine)+score(g.friend,g.peer,g.other)+'<details><summary>我的目标</summary>'+g.targets.map((x,i)=>plus(g.start,i)+'　'+x).join('<br>')+'<p>允许浮动 '+g.margin+' 分钟'+(g.rule==='fast'?' · 有事项时办完 5 分钟内确认':'')+'</p></details>':'')+(g.result?'<h2>'+g.result+'</h2>'+row(btn('保存纪念卡','souvenir('+i+')')+btn('再来一局','createGame('+i+')')):['进行中','等待加入'].includes(g.status)?btn('结束对局','leaveGame('+g.id+')'):'')+'</section>'
 }).join(''))
}
function joinGame(code=''){modal('加入对局','<p>从明晚开始。好友可见你的昵称与达标情况。请确认对方和约定规则后加入。</p><input name="code" required pattern="[0-9]{6}" inputmode="numeric" maxlength="6" placeholder="六位邀请码" value="'+esc(code)+'">',f=>game('accept',f.code),'确认加入')}
function leaveGame(id){if(confirm('确定结束这场对局？'))game('leave',{id})}
function createGame(i){
 const g=gamesList[i]||{}
 const opts=(key,values)=>'<select name="'+key+'">'+Object.entries(values).map(([k,v])=>'<option value="'+k+'" '+(String(g[key])===k?'selected':'')+'>'+v+'</option>').join('')+'</select>'
 modal('发起对局','<input name="title" required maxlength="24" value="'+esc(g.title||'这周早点睡')+'"><label>玩法'+opts('coop',{false:'奶茶对局',true:'合作达标'})+'</label><label>天数'+opts('days',{3:3,7:7,14:14,21:21})+'</label><label>目标'+opts('rule',{own:'各自计划',same:'统一时间',fast:'办完后 5 分钟'})+'</label><label>统一时间<input type="time" name="time" required value="'+(g.time||'23:00')+'"></label><label>浮动分钟'+opts('margin',{0:0,5:5,15:15})+'</label><small>接受后次日开始。合作 7 天合计达标 10 晚，其他周期按比例向上取整。无事项时按计划判断，次日 06:00 结算。</small>',f=>game('create',{...f,days:+f.days,margin:+f.margin,coop:f.coop==='true'}),'生成邀请')
 if(!g.days)dlg.querySelector('[name=days]').value=7
}
function souvenir(i){
 const g=gamesList[i],c=document.createElement('canvas');c.width=900;c.height=1080
 const ctx=c.getContext('2d')
 ctx.fillStyle='#e6f3ec';ctx.fillRect(0,0,900,1080)
 ctx.fillStyle='#193f36';ctx.textAlign='center'
 ;['☾   Dusk',g.title,g.score+'  :  '+g.peer,g.result,g.start+'  ·  '+g.days+' 晚','晚安搭子   /   '+g.friend].forEach((line,i)=>{ctx.font=[44,56,130,68,32,36][i]+'px sans-serif';ctx.fillText(line,450,160+i*155,790)})
 const a=document.createElement('a');a.download='晚安搭子.png';a.href=c.toDataURL();a.click()
}
Object.assign(window,{game,joinGame,createGame,leaveGame,souvenir,preferences,pickStyle})
let filter=-1
function planned(d){return s.items.filter(x=>(x.repeat?d>=x.date:x.date===d)&&(filter<0||x.cat===filter))}
function pendingItem(x){return !x.repeat&&!s.checks[x.date+'_'+x.id]}
function pool(){
 modal('事项池',btn('＋ 新建未排期事项',"addItem(false,'')")+s.items.filter(pendingItem).sort((a,b)=>a.date.localeCompare(b.date)).map(x=>row('<span>'+esc(x.name)+'<br><small>'+(x.date||'未排期')+'</small></span>'+btn('安排日期','reschedule('+x.id+')'))).join(''))
}
function reschedule(id){
 modal('安排日期','<input type="date" min="'+s.today+'" name="date" required value="'+(selected>=s.today?selected:s.today)+'"><div class="choices">'+[s.today,plus(s.today,1),''].map((d,i)=>'<button type="button" onclick="scheduleMove('+id+',\''+d+'\')">'+['今晚','明天','移回事项池'][i]+'</button>').join('')+'</div>',f=>scheduleMove(id,f.date))
}
function scheduleMove(id,date){save('move',{id,date})}
function monthGrid(first){
 const start=monday(full?first:selected)
 let cells=''
 for(let i=0;i<(full?42:7);i++){
 const d=plus(start,i),x=byDate(d)
 if(full&&i>=28&&i%7===0&&d.slice(0,7)!==first.slice(0,7))break
 if(full&&d.slice(0,7)!==first.slice(0,7)){cells+='<div></div>';continue}
 const cats=[...new Set((x?.tasks||[]).map(t=>t.cat).filter(k=>filter<0||filter===k))]
 const lines=planned(d).map(item=>'<span data-item="'+item.id+'" draggable="'+pendingItem(item)+'" style="--tag:'+(s.cats[item.cat]?.color||'#91b7a9')+'">'+(s.checks[d+'_'+item.id]?'<s>'+esc(item.name)+'</s>':esc(item.name))+'</span>').concat(cats.map(j=>'<span style="--tag:'+s.cats[j].color+'">'+esc(s.cats[j].name)+'</span>'))
 cells+='<button data-day="'+d+'" aria-label="'+d+'" class="cell '+(d===selected?'chosen ':'')+(d===s.today?'today':'')+'" onclick="choose(\''+d+'\')"><b>'+Number(d.slice(-2))+'</b>'+lines.slice(0,2).join('')+(lines.length>2?'<small>+'+(lines.length-2)+'</small>':'')+(x?.end?'<small>'+(hit(x)?'✓':'')+clock(x.end)+'</small>':'')+'</button>'
 }
 return '<div class="grid">'+cells+'</div>'
}
function dateGrid(){
 const first=selected.slice(0,7)+'-01',next=plus(first,32).slice(0,7)+'-01'
 return '<article id="cal">'+row('<input aria-label="选择年月" type="month" value="'+first.slice(0,7)+'" onchange="if(this.value)choose(this.value+\'-01\')"><div>'+btn('‹','move(-1)')+btn('今天','today()')+btn('›','move(1)')+'</div>')+row('<div>'+btn('月','viewMonth(true)',full?'on':'')+btn('周','viewMonth(false)',full?'':'on')+'</div><select aria-label="筛选分类" onchange="filterBy(+this.value)"><option value="-1">全部分类</option>'+options(filter)+'</select>'+btn('事项池','pool()'))+'<div class="grid weekdays">'+[...'一二三四五六日'].map(x=>'<small>周'+x+'</small>').join('')+'</div><div class="months">'+monthGrid(first)+(full?'<h2>'+next.slice(0,7)+'</h2>'+monthGrid(next):'')+'</div></article>'
}
function dayTasks(){
 return (selected>=s.today?btn('＋ 安排事项',"addItem(false,'"+selected+"')"):'')+planned(selected).map(x=>row(esc(x.name)+(pendingItem(x)?btn('改期','reschedule('+x.id+')'):' ✓'))).join('')
}
document.addEventListener('dragstart',e=>{if(e.target.dataset.item)e.dataTransfer.setData('text/plain',e.target.dataset.item)})
document.addEventListener('dragover',e=>{if(e.target.closest('[data-day]'))e.preventDefault()})
document.addEventListener('drop',e=>{
 const d=e.target.closest('[data-day]')?.dataset.day,id=+e.dataTransfer.getData('text/plain')
 if(!d)return
 e.preventDefault()
 if(d>=s.today&&s.items.some(x=>x.id===id&&pendingItem(x)))scheduleMove(id,d)
})
Object.assign(window,{pool,reschedule,scheduleMove,viewMonth(v){full=v;render()},filterBy(v){filter=v;render()}})
await save()
if(s&&/^#duel=\d{6}(?:\.[a-f0-9]{40})?$/.test(location.hash)){joinGame(location.hash.slice(6,12));history.replaceState(null,'','/')}
if(desktop&&s&&location.hash==='#beta'){go(2);dashboard()}
if(desktop&&s&&location.hash==='#phone'){go(2);phoneQR()}
setInterval(tick,1000);setInterval(()=>save(),15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)save()})


