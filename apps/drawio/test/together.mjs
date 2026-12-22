import { at, visitor, people, ok, until, finish } from '../../../scripts/browser.mjs'

const [asha, ben, chioma] = people('drawio'), name = `Network map ${Date.now()}`
const editor = (page) => page.frames().find((f) => f.url().includes('/editor/'))
const ready = (page) => until(() => editor(page)?.locator('.geDiagramContainer').first().isVisible().then(async (v) => v && await page.locator('#status').textContent() === ''), 'the editor opens', 40_000)
// Adds a shape by pasting its XML, the way a person pastes from another diagram.
const add = (page, label, x, y) => editor(page).evaluate(([label, x, y]) => {
  const xml = `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/><mxCell id="${label}" value="${label}" style="rounded=1;" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="120" height="60" as="geometry"/></mxCell></root></mxGraphModel>`
  const data = new DataTransfer(); data.setData('text/plain', xml)
  const target = document.querySelector('.geDiagramContainer'), at = target.getBoundingClientRect()
  target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, clientX: at.left + x + 60, clientY: at.top + y + 60, dataTransfer: data }))
}, [label, x, y])
const labels = async (page) => (await editor(page).locator('.geDiagramContainer').first().innerText()).split(/\s+/).filter((t) => /^[A-Z]{2,}\d*$/.test(t)).sort().join(' ')

const guest = await visitor('drawio')
await guest.goto(at('drawio'))
await until(() => guest.locator('#login').isVisible(), 'asks a stranger to sign in')
ok((await guest.request.get(at('drawio', '/api/diagrams'))).status() === 401, 'keeps the list from a stranger')

const a = await visitor('drawio', asha.session)
await a.goto(at('drawio'))
await a.click('#new')
await a.waitForURL(/open\?id=/)
await ready(a)
await add(a, 'ALPHA', 120, 120)
await until(async () => await labels(a) === 'ALPHA' && await a.locator('#status').textContent() === 'Saved', 'a shape is saved')
await a.fill('#title', name); await a.press('#title', 'Enter')

const b = await visitor('drawio', ben.session)
await b.goto(a.url())
await ready(b)
await until(async () => await labels(b) === 'ALPHA', 'a teammate opens the link and sees it')
await add(b, 'BRAVO', 360, 120)
await until(async () => await labels(a) === 'ALPHA BRAVO', 'the first person sees the teammate add a shape, live')

// Both edit at the same moment, several times.
await Promise.all(['ONE', 'TWO', 'THREE'].flatMap((label, i) => [add(a, `A${label}`, 100, 220 + i * 80), add(b, `B${label}`, 400, 220 + i * 80)]))
await until(async () => { const x = await labels(a); return x === await labels(b) && x.split(' ').length === 8 && x }, 'both end with the same eight shapes')
await new Promise((r) => setTimeout(r, 4000))
const c = await visitor('drawio', chioma.session)
await c.goto(a.url())
await ready(c)
await until(async () => (await labels(c)).split(' ').length === 8, 'someone opening it later gets everything')
const saved = await (await c.request.get(at('drawio', `/api/diagrams/${new URL(a.url()).searchParams.get('id')}`))).json()
ok(saved.saved > 0 && saved.patches.length === 0 && saved.title === name, 'a full copy was saved and old patches cleared')

await b.goto(at('drawio'))
await until(async () => (await b.locator('#list').innerText()).includes(name), 'it appears in the teammate\'s list')
b.on('dialog', (d) => d.accept()); a.on('dialog', (d) => d.accept())
await b.getByRole('button', { name: `Remove ${name}` }).click()
await until(async () => !(await b.locator('#list').innerText()).includes(name), 'a teammate can take it off their list')
await a.goto(at('drawio'))
await until(async () => (await a.locator('#list').innerText()).includes(name), 'and it stays on the owner\'s')
await a.getByRole('button', { name: `Delete ${name}` }).click()
await until(async () => !(await a.locator('#list').innerText()).includes(name), 'the owner can delete it')
ok((await c.request.get(at('drawio', `/api/diagrams/${saved.id}`))).status() === 404, 'then it is gone for everyone')
await finish()
