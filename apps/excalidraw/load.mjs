// How a full Excalidraw room feels: PEOPLE browsers' worth of traffic for 20 seconds, at the
// rate the package sends it. Prints how long a pointer move takes to reach everyone.
const PEOPLE = +process.env.PEOPLE || 25, PORT = process.env.PORT || 8493, HOST = `excalidraw.holm.localhost:${PORT}`
const base = `http://127.0.0.1:${PORT}`, hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('')
const { request } = await import('node:http'), room = hex(10), late = [], sent = new Map(), gap = Math.max(60, 15 * PEOPLE)
const post = (path, body) => new Promise((done) => { const r = request(base + path, { method: 'POST', headers: { host: HOST, 'content-type': 'application/json' } }, (s) => { s.resume(); s.on('end', () => done(s.statusCode)) }); r.on('error', () => done(0)); r.end(JSON.stringify(body)) })
let bad = 0, posts = 0
const people = await Promise.all(Array.from({ length: PEOPLE }, () => new Promise((done) => {
  const id = hex(16), ws = new WebSocket(`ws://${HOST}/_ws`, { headers: { origin: `http://${HOST}` } })
  ws.addEventListener('open', () => ws.send(JSON.stringify({ type: 'subscribe', channel: `room-${room}` })))
  ws.addEventListener('message', ({ data }) => { for (const line of String(data).split('\n')) { if (!line) continue; const m = JSON.parse(line); if (m.type === 'subscribed') done({ id, ws }); if (m.data?.t === 'data' && m.data.from !== id) late.push(performance.now() - sent.get(m.data.d)) } })
})))
for (const { id } of people) await post('/api/live/join', { room, id })
const end = performance.now() + 20_000
await Promise.all(people.map(async ({ id }) => { while (performance.now() < end) { const d = hex(150); sent.set(d, performance.now()); posts++; if (await post('/api/live/send', { room, from: id, d, iv: hex(8) }) !== 200) bad++; await new Promise((r) => setTimeout(r, gap)) } }))
await new Promise((r) => setTimeout(r, 500))
late.sort((a, b) => a - b)
const at = (p) => late[Math.floor(late.length * p)].toFixed(0)
console.log(`${PEOPLE} people, ${posts} moves (${(posts / 20).toFixed(0)}/s), ${bad} failed; delivered ${late.length} of ${posts * (PEOPLE - 1)}; median ${at(.5)} ms, 95% ${at(.95)} ms, worst ${at(.9999)} ms`)
people.forEach(({ ws }) => ws.close())
if (bad || late.length < posts * (PEOPLE - 1) * 0.999) process.exit(1)
