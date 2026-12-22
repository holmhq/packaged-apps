import { at, visitor, ok, until, finish } from './lib.mjs'

const scene = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('excalidraw') || '[]').filter((e) => !e.isDeleted).length)
const colours = (page) => page.evaluate(() => { const c = document.querySelector('canvas.static'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 120 && d[i + 3] > 0) n++; return n })
const box = async (page, x, y) => { await page.keyboard.press('r'); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 90, y + 60, { steps: 5 }); await page.mouse.up(); await page.keyboard.press('Escape') }
const open = async (page, url) => { await page.goto(url); await page.waitForSelector('canvas.interactive') }

const a = await visitor('excalidraw')
await open(a, at('excalidraw'))
await box(a, 500, 300)
await until(() => scene(a), 'draws a box')

// A live room between two people.
await a.click('.collab-button')
await a.getByRole('button', { name: 'Start session' }).click()
await until(() => a.url().includes('#room='), 'starts a live room')
const room = a.url()
await a.mouse.click(60, 400)
const b = await visitor('excalidraw')
await open(b, room)
await until(async () => await colours(b) > 200, 'a second person sees the drawing')
await until(async () => (await a.locator('.CollabButton-collaborators').innerText()) === '2', 'each sees that someone else is there')
const before = await colours(a)
await box(b, 800, 480)
await until(async () => await colours(a) > before + 100, 'the first person sees the second one draw, live')

// Three quick edits at once still arrive on both sides.
await Promise.all([box(a, 250, 500), box(b, 950, 250)])
await a.mouse.move(640, 700); await b.mouse.move(640, 700)
await until(async () => Math.abs(await colours(a) - await colours(b)) < 40, 'both sides end with the same drawing after drawing at once')

// Everyone leaves; the room is still there.
const roomId = room.match(/#room=([a-f0-9]+)/)[1]
const version = async () => (await (await b.request.get(at('excalidraw', `/api/live/scene?room=${roomId}`))).json()).version || 0
const early = await version()
await until(async () => await version() > early, 'the room is saved while people draw (upstream does this every 20 seconds)', 30_000)
const pixels = await colours(b)
await a.context().close(); await b.context().close()
const c = await visitor('excalidraw')
await open(c, room)
await until(async () => Math.abs(await colours(c) - pixels) < 400, 'the room is saved after everyone leaves', 20_000)

await finish()
