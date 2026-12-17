import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'

// Exercise the Worker HTTP handler with SQLite and a stand-in for the Workers runtime.
const hook = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'cloudflare:workers') {
      return { url: 'data:text/javascript,export class DurableObject {constructor(ctx){this.ctx=ctx}}', shortCircuit: true }
    }
    return nextResolve(specifier, context)
  },
})
const { default: worker, DuskStore } = await import('./src/worker.mjs')
hook.deregister()

test('guest state persists, accounts are isolated, and a friend can accept an invitation', async () => {
  const db = new DatabaseSync(':memory:')
  const storage = {
    sql: {
      exec(statement, ...values) {
        if (!values.length && /^\s*CREATE /i.test(statement)) {
          db.exec(statement)
          return { toArray: () => [] }
        }
        const query = db.prepare(statement)
        if (query.columns().length) return { toArray: () => query.all(...values) }
        const { changes } = query.run(...values)
        assert.equal(values.length, (statement.match(/\?/g) || []).length)
        return { rowsWritten: changes, toArray: () => [] }
      },
    },
    transactionSync(callback) {
      db.exec('BEGIN')
      try {
        const result = callback()
        db.exec('COMMIT')
        return result
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
  }
  let instance = new DuskStore({ storage }, {})
  const env = {
    ASSETS: { fetch: () => new Response('asset') },
    DUSK_STORE: { getByName: name => {
      assert.equal(name, 'dusk')
      return instance
    } },
  }
  const origin = 'https://dusk.example'
  const get = (path, cookie) => worker.fetch(new Request(origin+path, { headers: cookie ? { Cookie: cookie } : {} }), env)
  const post = (path, cookie, data, requestOrigin = origin) => worker.fetch(new Request(origin+path, {
    method: 'POST',
    headers: { Origin: requestOrigin, Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  }), env)
  const visitor = async () => {
    const response = await get('/api')
    assert.equal(response.status, 200)
    const header = response.headers.get('set-cookie')
    assert.match(header, /Secure; HttpOnly; SameSite=Lax/)
    return { cookie: header.split(';')[0], state: await response.json() }
  }
  const first = await visitor()
  const second = await visitor()
  assert.notEqual(first.state.account.id, second.state.account.id)
  assert.equal(await (await get('/')).text(), 'asset')
  const task = { type:'list', value:{ name:'读十页书', later:false, repeat:false }, rev:first.state.rev }
  assert.equal((await post('/api', first.cookie, task, 'https://example.net')).status, 403)
  assert.equal((await post('/api', '', task)).status, 401)
  assert.equal((await post('/api', first.cookie, task)).status, 200)
  assert.equal((await post('/api', first.cookie, task)).status, 409)
  assert.equal((await post('/api', first.cookie, {type:'schedule',value:null,rev:1})).status, 400)
  assert.equal((await post('/account', first.cookie, {type:'profile',value:{nick:'月夜',avatar:'☾'}})).status, 200)
  assert.equal((await post('/look', first.cookie, {version:0,changes:{greeting:'晚上好'}})).status, 200)
  instance = new DuskStore({ storage }, {})
  const state = await (await get('/api', first.cookie)).json()
  assert.equal(state.items[0].name, '读十页书')
  assert.equal(state.account.nick, '月夜')
  assert.equal(state.look.greeting, '晚上好')
  assert.deepEqual((await (await get('/api', second.cookie)).json()).items, [])
  const play = (cookie, action, data) => post('/account', cookie, {type:'game',value:{action,data}})
  const response = await play(first.cookie, 'create', {title:'试着早点睡',days:3,rule:'own',time:'23:00',margin:5,coop:true})
  assert.equal(response.status, 200)
  const [{ code }] = (await response.json()).items
  assert.match(code, /^\d{6}\.[a-f0-9]{40}$/)
  assert.equal((await play(second.cookie, 'accept', code.slice(0, 6))).status, 400)
  const joined = await play(second.cookie, 'accept', code)
  assert.equal(joined.status, 200)
  assert.equal((await joined.json()).items[0].friend, '月夜')
  db.close()
})
