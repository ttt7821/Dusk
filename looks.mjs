function validPhoto(b){
 if(!b||b.length<30||b.readUInt16BE(0)!==0xffd8||b.readUInt16BE(b.length-2)!==0xffd9)return false
 for(let p=2;p+9<b.length;){
 if(b[p]!==255)return false
 const marker=b[p+1],len=b.readUInt16BE(p+2)
 if(len<2||p+2+len>b.length)return false
 if(marker===192||marker===194)return b.readUInt16BE(p+7)===1280&&[720,853,960].includes(b.readUInt16BE(p+5))
 p+=len+2
 }
 return false
}
const limits={skin:7,font:3,size:3,light:2,clockType:2,motion:1,buzz:1,hidden:1}
const imageKeys=['day','night']
function valid(k,v){
 if(Object.hasOwn(limits,k))return Number.isInteger(v)&&v>=0&&v<=limits[k]
 if(k==='greeting')return typeof v==='string'&&v.length<=50
 return imageKeys.includes(k)&&v&&Number.isInteger(v.source)&&v.source>=0&&v.source<=8&&['16/9','4/3','3/2'].includes(v.ratio)&&Number.isInteger(v.radius)&&v.radius>=0&&v.radius<=48&&Number.isInteger(v.brightness)&&v.brightness>=40&&v.brightness<=130&&Object.keys(v).length===4
}
export function looks(db){
 db.exec("CREATE TABLE IF NOT EXISTS looks(uid INTEGER PRIMARY KEY,version INTEGER DEFAULT 0,settings TEXT DEFAULT '{}',day BLOB,night BLOB)")
 function read(uid){
 const row=db.prepare('SELECT version,settings FROM looks WHERE uid=?').get(uid)
 return row?{version:row.version,...JSON.parse(row.settings)}:{version:0}
 }
 async function handle(uid,req,res,send){
 const slot=req.url.slice(6)
 if(req.method==='GET'&&imageKeys.includes(slot)){
 const data=db.prepare('SELECT '+slot+' AS photo FROM looks WHERE uid=?').get(uid)?.photo
 if(!data)return send(404,{})
 res.writeHead(200,{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff'})
 return res.end(data)
 }
 if(req.method!=='POST'||req.url!=='/look'||req.headers['content-type']!=='application/json')return send(400,{})
 let length=0,chunks=[]
 for await(const b of req){length+=b.length;if(length>2200000)return send(413,{});chunks.push(b)}
 const {version,changes,image}=JSON.parse(Buffer.concat(chunks).toString())
 const current=read(uid)
 if(current.version!==version)return send(409,current)
 if(!changes||typeof changes!=='object'||Array.isArray(changes)||JSON.stringify(changes).length>1200||!Object.entries(changes).every(([k,v])=>valid(k,v)))return send(400,{})
 const slots=imageKeys.filter(k=>changes[k])
 if(slots.length>1)return send(400,{})
 const k=slots[0],photo=image?Buffer.from(image,'base64'):null
 if(changes[k]?.source===8){
 if(!validPhoto(photo))return send(400,{})
 }else if(photo)return send(400,{})
 delete current.version
 const sql='INSERT INTO looks(uid,version,settings'+(k?','+k:'')+') VALUES(?,?,?'+(k?',?':'')+') ON CONFLICT(uid) DO UPDATE SET version=excluded.version,settings=excluded.settings'+(k?','+k+'=excluded.'+k:'')
 db.prepare(sql).run(uid,version+1,JSON.stringify({...current,...changes}),...(k?[photo]:[]))
 send(200,read(uid))
 }
 return {read,handle}
}
