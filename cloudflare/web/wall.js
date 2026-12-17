import {room} from './room.js'
const names=['默认卧室','月下松林','日落海湾','山间来信','猫与窗台','午后咖啡','杏色剪影','纯色背景','我的相片']
const colors=['','#394360','#e09b79','#8aa494','#a1959d','#c09277','#d1a78c','#aec7c1']
const defaults={source:0,radius:28,brightness:100,ratio:'3/2'}
function landscape(i){
 const sky=colors[i],night=i===1,sea=i===2
 const art=i<=3?`<circle cx="385" cy="118" r="61" fill="#fff1c9"/>
 <path d="M0 188L145 107L232 173L291 153L460 225L600 154V400H0" fill="${night?'#596282':'#be947e'}"/>
 <path d="M0 202Q190 256 370 207T600 212V400H0" fill="${sea?'#708b99':'#526f68'}"/>
 ${sea?Array.from({length:17},(_,j)=>`<path d="M${335+26*Math.sin(j)} ${223+j*9}h${100-j*4}" stroke="#fdd699" stroke-width="3"/>`).join(''):`<path d="M0 209Q210 259 302 321T600 209V400H0" fill="#2d4c4b"/>${[62,100,130,165,213,489,551].map((x,j)=>`<path d="M${x} ${115+j%4*27}l-44 200h88Z" fill="#243d40"/>`).join('')}`}
 ${night?Array.from({length:30},(_,j)=>`<circle cx="${j*113%600}" cy="${j*37%123}" r="1.7" fill="ivory"/>`).join(''):''}`:
 i===4?`<rect x="108" y="28" width="384" height="265" rx="12" fill="#465272" stroke="#fff0d7" stroke-width="18"/><circle cx="386" cy="112" r="49" fill="#ffdfaf"/><path d="M300 30V298M110 161H490" stroke="#fff0d7" stroke-width="12"/><path fill="#403641" d="M194 301Q186 247 214 215L212 171L244 198L277 172L274 214Q307 244 299 299Z"/><path d="M285 292Q389 341 390 256" fill="none" stroke="#403641" stroke-width="20" stroke-linecap="round"/>`:
 i===5?`<ellipse cx="300" cy="266" rx="151" ry="38" fill="#ffe9ca"/><circle cx="406" cy="202" r="40" fill="none" stroke="ivory" stroke-width="17"/><path d="M182 157Q191 280 297 270Q400 278 409 157Z" fill="ivory"/><ellipse cx="296" cy="158" rx="111" ry="28" fill="#885438" stroke="#fff7e5" stroke-width="10"/><path d="M267 123q-28-27 0-69M322 110q-23-30 0-64" fill="none" stroke="#fff9" stroke-width="8"/>`:
 '<circle cx="315" cy="170" r="120" fill="#ede2bd"/><path d="M0 98Q240 390 600 160V400H0" fill="#a06854"/><path d="M0 361Q256 156 600 325V400H0" fill="#794b44"/>'
 return `<svg viewBox="0 0 600 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="t${i}" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset="1" stop-color="#ffe4c7"/></linearGradient></defs><rect width="600" height="400" fill="${i===7?sky:'url(#t'+i+')'}"/>${i===7?'':art}</svg>`
}
const slot=()=>document.body.classList.contains('dark')?'night':'day'
const visual=(s,k,o)=>o.source===0?room(s):o.source===8?'<img alt="我的首页图片" src="/look/'+k+'">':landscape(o.source)
const style=o=>'--ratio:'+o.ratio+';--bright:'+o.brightness+'%;--corner:'+o.radius+'px'
export function banner(s,off){
 if(s.look.hidden)return ''
 const k=slot(),o=s.look[k]||defaults
 return '<div class="banner '+(off?'asleep':'')+'" style="'+style(o)+'"><button class="picture" aria-label="更换首页图片" onclick="wall()">'+visual(s,k,o)+'</button><button class="pencil" aria-label="编辑首页图片" onclick="wall()">✎</button></div>'
}
export function editor(s,modal,save,toast,k=slot()){
 const o={...defaults,...s.look[k]},version=s.look.version
 let img,zoom=1,x=.5,y=.5,drag
 const range=(title,key,min,max,val)=>`<label>${title}<input type="range" name="${key}" min="${min}" max="${max}" value="${val}"></label>`
 modal('首页图片',`<div class="choices"><button type="button" id="day" class="${k==='day'?'on':''}">日间</button><button type="button" id="night" class="${k==='night'?'on':''}">夜间</button></div>
 <div class="banner" id="preview"></div><input id="file" type="file" accept="image/jpeg,image/png,image/webp" hidden>
 <div class="gallery">${names.map((n,i)=>`<button type="button" data-choice="${i}">${n}</button>`).join('')}</div>
 <div id="crop" hidden>拖动相片调整位置${range('缩放','zoom',100,350,100)}${range('水平','x',0,100,50)}${range('垂直','y',0,100,50)}</div>
 <label>图片比例<select name="ratio">${['16/9','4/3','3/2'].map(r=>'<option '+(r===o.ratio?'selected':'')+' value="'+r+'">'+r.replace('/',':')+'</option>').join('')}</select></label>
 ${range('亮度','brightness',40,130,o.brightness)}${range('圆角','radius',0,48,o.radius)}
 <label>问候语<input maxlength="50" placeholder="留空使用自动问候" name="greeting"></label>
 <label>隐藏首页图片<input type="checkbox" name="hide" ${s.look.hidden?'checked':''}></label>
 <small>日夜图片分别保存，随显示模式切换。更换会替换本时段的旧图。图片仅当前账号可读取，局域网传输未加密，请勿上传敏感照片。</small>`,async f=>{
 let data
 if(o.source===8&&img)data=canvas.toDataURL('image/jpeg',.84).split(',')[1]
 if(o.source===8&&!img&&s.look[k]?.source!==8)return toast('请先选择图片')
 const changes={hidden:+!!f.hide,greeting:f.greeting.trim()}
 if(o.source!==8||data)changes[k]=o
 if(await save(changes,data,version))document.querySelector('dialog').close()
 },'保存设置')
 const form=document.querySelector('dialog form'),view=form.querySelector('#preview'),file=form.querySelector('#file'),canvas=document.createElement('canvas')
 form.elements.greeting.value=s.look.greeting||''
 for(const key of ['day','night'])form.querySelector('#'+key).onclick=()=>{if(key!==k)editor(s,modal,save,toast,key)}
 function draw(){
 view.style.cssText=style(o)
 form.querySelector('#crop').hidden=o.source!==8
 form.querySelectorAll('[data-choice]').forEach(b=>b.classList.toggle('on',+b.dataset.choice===o.source))
 if(o.source!==8||!img){view.innerHTML=visual(s,k,o);return}
 if(canvas.parentNode!==view)view.replaceChildren(canvas)
 const [w,h]=o.ratio.split('/').map(Number)
 canvas.width=1280;canvas.height=Math.round(1280*h/w)
 const ctx=canvas.getContext('2d',{alpha:false}),scale=zoom*Math.max(canvas.width/img.width,canvas.height/img.height)
 const iw=img.width*scale,ih=img.height*scale
 ctx.fillStyle='#faf6ed';ctx.fillRect(0,0,canvas.width,canvas.height)
 ctx.drawImage(img,(canvas.width-iw)*x,(canvas.height-ih)*y,iw,ih)
 }
 async function decode(blob){
 if(!blob||blob.size>20971520||!['image/jpeg','image/png','image/webp'].includes(blob.type))return toast('请选择 20 MB 内的 JPG、PNG 或 WebP')
 try{
 const bitmap=await createImageBitmap(blob)
 if(!form.isConnected)return bitmap.close()
 img?.close();img=bitmap;o.source=8;draw()
 }catch{toast('无法读取图片，请换一张')}
 }
 file.onchange=()=>decode(file.files[0])
 form.querySelectorAll('[data-choice]').forEach(b=>b.onclick=()=>{const i=+b.dataset.choice;if(i===8)return file.click();o.source=i;draw()})
 form.oninput=e=>{
 const t=e.target
 if(['radius','brightness'].includes(t.name))o[t.name]=+t.value
 else if(t.name==='ratio')o.ratio=t.value
 else if(t.name==='zoom')zoom=t.value/100
 else if(t.name==='x')x=t.value/100
 else if(t.name==='y')y=t.value/100
 else return
 draw()
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,x,y]}
 canvas.onpointermove=e=>{
 if(!drag||!canvas.hasPointerCapture(e.pointerId))return
 const scale=zoom*Math.max(canvas.clientWidth/img.width,canvas.clientHeight/img.height)
 const clamp=v=>Math.max(0,Math.min(1,v))
 x=clamp(drag[2]-(e.clientX-drag[0])/Math.max(1,img.width*scale-canvas.clientWidth))
 y=clamp(drag[3]-(e.clientY-drag[1])/Math.max(1,img.height*scale-canvas.clientHeight))
 form.elements.x.value=x*100;form.elements.y.value=y*100;draw()
 }
 canvas.onlostpointercapture=()=>drag=null
 draw()
 if(o.source===8)fetch('/look/'+k).then(r=>r.blob()).then(decode).catch(()=>toast('相片读取失败'))
}
