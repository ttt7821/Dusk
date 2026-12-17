import { DurableObject } from 'cloudflare:workers'
import { createHash, randomBytes } from 'node:crypto'
import { active, date, plan } from '../web/model.mjs'
import { load, valid } from './events.mjs'
import { looks } from './looks.mjs'
import { games } from './tea.mjs'

const apiPaths = ['/api', '/account', '/look', '/look/day', '/look/night']
const noStore = { 'Cache-Control': 'no-store' }
const send = (status, data, headers) => Response.json(data, { status, headers: { ...noStore, ...headers } })
const digest = token => createHash('sha256').update(token).digest('hex')
const record = value => value && typeof value === 'object' && !Array.isArray(value)

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (!apiPaths.includes(url.pathname)) return env.ASSETS.fetch(request)
    if (request.headers.get('Sec-Fetch-Site') === 'cross-site'
      || (request.method === 'POST' && request.headers.get('Origin') !== url.origin)) return send(403, {})
    if (!env.DUSK_STORE) {
      console.error('The DUSK_STORE Durable Object binding is missing')
      return send(503, { code: 'DUSK_BINDING_MISSING' })
    }
    try {
      return await env.DUSK_STORE.getByName('dusk').fetch(request)
    } catch (error) {
      console.error(error)
      return send(503, { code: 'DUSK_STORAGE_UNAVAILABLE' })
    }
  },
}

async function readJson(request, limit) {
  const media = request.headers.get('Content-Type')?.split(';')[0].trim()
  if (media !== 'application/json' || !request.body) return send(400, {})
  const chunks = []
  const reader = request.body.getReader()
  let length = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      length += value.byteLength
      if (length > limit) {
        await reader.cancel()
        return send(413, {})
      }
      chunks.push(value)
    }
    const data = JSON.parse(await new Blob(chunks).text())
    return record(data) ? data : send(400, {})
  } catch {
    return send(400, {})
  }
}

export class DuskStore extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    const sql = ctx.storage.sql
    sql.exec(`
      CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,nick TEXT NOT NULL,avatar TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER NOT NULL,expires INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT,uid INTEGER NOT NULL,night TEXT NOT NULL,at INTEGER NOT NULL,type TEXT NOT NULL,value TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS events_uid_id ON events(uid,id);
    `)
    this.db = {
      exec: statement => sql.exec(statement).toArray(),
      prepare: statement => ({
        all: (...values) => sql.exec(statement, ...values).toArray(),
        get: (...values) => sql.exec(statement, ...values).toArray()[0],
        run: (...values) => {
          const cursor = sql.exec(statement, ...values)
          cursor.toArray()
          return { changes: cursor.rowsWritten }
        },
      }),
    }
    this.look = looks(this.db)
    this.game = games(this.db, uid => load(this.db, uid), callback => ctx.storage.transactionSync(callback))
  }

  state(user, now, status = 200, headers) {
    const data = load(this.db, user.id)
    return send(status, {
      ...data,
      look: this.look.read(user.id),
      account: { id: user.id, nick: user.nick, avatar: user.avatar },
      now, today: date(now), active: active(data, now),
    }, headers)
  }

  async fetch(request) {
    const path = new URL(request.url).pathname
    const { method } = request
    let body
    if (method === 'POST') {
      body = await readJson(request, path === '/look' ? 2200000 : 65536)
      if (body instanceof Response) return body
    } else if (method !== 'GET') return send(405, {})

    const db = this.db
    const now = Date.now()
    const cookie = request.headers.get('Cookie')?.match(/(?:^|; *)dusk=([a-f0-9]{64})(?:;|$)/)?.[1]
    const user = cookie && db.prepare(
      'SELECT users.* FROM users JOIN sessions ON users.id=sessions.uid WHERE token=? AND expires>?'
    ).get(digest(cookie), now)

    if (path === '/api' && method === 'GET') {
      if (user) return this.state(user, now)
      const token = randomBytes(32).toString('hex')
      const maxAge = 31536000
      const guest = this.ctx.storage.transactionSync(() => {
        const guest = db.prepare("INSERT INTO users(nick,avatar) VALUES('访客','☾') RETURNING id,nick,avatar").get()
        db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(digest(token), guest.id, now + maxAge * 1000)
        return guest
      })
      return this.state(guest, now, 200, { 'Set-Cookie': 'dusk='+token+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age='+maxAge })
    }
    if (!user) return send(401, {})
    if (path === '/look' && method === 'POST') return this.look.handle(user.id, body, send)
    if (method === 'GET' && (path === '/look/day' || path === '/look/night')) {
      const photo = this.look.photo(user.id, path.slice(6))
      return photo ? new Response(photo, {
        headers: { ...noStore, 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff' },
      }) : send(404, {})
    }
    if (method !== 'POST') return send(405, {})

    const { type, rev } = body
    let { value = '' } = body
    if (path === '/account') {
      if (type === 'game' && record(value)) return this.game(user.id, value.action, value.data, send)
      if (type === 'profile' && record(value) && typeof value.nick === 'string' && value.nick.trim()
        && value.nick.length <= 24 && typeof value.avatar === 'string' && value.avatar.length <= 10) {
        db.prepare('UPDATE users SET nick=?,avatar=? WHERE id=?').run(value.nick, value.avatar, user.id)
        return send(200, {})
      }
      return send(400, {})
    }
    if (path !== '/api') return send(405, {})
    const state = load(db, user.id)
    if (rev !== state.rev) return this.state(user, now, 409)
    if (type === 'correct' && !record(value)) return send(400, {})
    const night = type === 'correct' ? value.night : ['begin','delay','done','scroll','defer','close'].includes(type)
      ? active(state, now)?.night || date(now) : date(now)
    if (!value && value !== 0) value = ''
    try {
      if (!valid(state, type, value, night, now)) return send(400, {})
    } catch (error) {
      if (error instanceof TypeError || error instanceof RangeError) return send(400, {})
      throw error
    }
    if (['early','delay','done','scroll','defer','close','undo'].includes(type)) value = ''
    if (type === 'trigger') value = plan(state, night)
    db.prepare('INSERT INTO events(uid,night,at,type,value) VALUES(?,?,?,?,?)')
      .run(user.id, night, now, type, typeof value === 'object' ? JSON.stringify(value) : String(value))
    return this.state(user, now)
  }
}
