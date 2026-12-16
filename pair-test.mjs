process.env.DUSK_LAN_IP='192.168.1.2'
const {accounts}=await import('./accounts.mjs')
import {DatabaseSync} from 'node:sqlite'
import QR from 'qrcode-terminal/vendor/QRCode/index.js'

import assert from 'node:assert/strict'

const old=QR.prototype.addData
let code
QR.prototype.addData=function(x){code=x.split('#pair=')[1];old.call(this,x)}
const db=new DatabaseSync(':memory:')
db.exec('CREATE TABLE events(uid INTEGER)')
const auth=accounts(db)
const local={socket:{localAddress:'127.0.0.1'},headers:{}},mobile={socket:{localAddress:'192.168.1.2'},headers:{}}
function call(req,act,f){return auth(req,{setHeader(k,v){req.headers.cookie=v.split(';')[0]}},x=>x,act,f)}
const creds={name:'demo',password:'example-123456'}
assert.equal(call(local,'register',creds),200)
assert.equal(call(mobile,'login',creds),403)
assert.equal(call(local,'qr'),200)
assert.equal(call(mobile,'pair',code),200)
assert.equal(call(mobile,'pair',code),403)
assert.equal(call(local).id,call(mobile).id)
assert.equal(call(local,'revoke'),200)
assert.equal(call(mobile),undefined)
console.log('pair OK')
