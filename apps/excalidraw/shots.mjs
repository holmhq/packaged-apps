// Listing screenshot, with a made-up plan: node scripts/try.mjs excalidraw --stay, then run this.
import { at, visitor, browser } from '../../scripts/browser.mjs'

let n = 0
const base = (x, y, width, height, more) => ({ id: `s${++n}`, x, y, width, height, angle: 0, strokeColor: '#1e1e1e', backgroundColor: 'transparent', fillStyle: 'solid', strokeWidth: 2, strokeStyle: 'solid', roughness: 1, opacity: 100, groupIds: [], frameId: null, roundness: null, seed: n * 7919, version: 1, versionNonce: n, isDeleted: false, boundElements: [], updated: 1, link: null, locked: false, ...more })
const text = (x, y, value, size = 20, more = {}) => { const lines = value.split('\n'); return base(x, y, Math.max(...lines.map((l) => l.length)) * size * .52, lines.length * size * 1.25, { type: 'text', text: value, originalText: value, fontSize: size, fontFamily: 5, textAlign: 'left', verticalAlign: 'top', containerId: null, autoResize: true, lineHeight: 1.25, ...more }) }
const note = (x, y, colour, value) => [base(x, y, 190, 110, { type: 'rectangle', backgroundColor: colour, roundness: { type: 3 } }), text(x + 18, y + 24, value)]
const arrow = (x, y, dx, dy) => base(x, y, dx, dy, { type: 'arrow', points: [[0, 0], [dx / 2, dy / 2 - 14], [dx, dy]], roundness: { type: 2 }, startArrowhead: null, endArrowhead: 'arrow', startBinding: null, endBinding: null, lastCommittedPoint: null })
const elements = [
  text(40, 0, 'Spring menu launch', 36),
  ...note(40, 90, '#ffec99', 'Taste test\nwith the crew'), arrow(238, 145, 74, 0),
  ...note(320, 90, '#b2f2bb', 'Photos and\nprices'), arrow(518, 145, 74, 0),
  ...note(600, 90, '#a5d8ff', 'Print menus,\nupdate the site'), arrow(695, 208, -60, 84),
  base(440, 300, 250, 120, { type: 'ellipse', backgroundColor: '#ffc9c9' }), text(497, 336, 'Open day!\nMarch 21', 24),
  ...note(40, 300, '#d0bfff', 'Invite our\nregulars'), arrow(238, 355, 190, 4),
  text(52, 450, 'who calls the baker?', 20, { strokeColor: '#e03131' }),
]
const paste = (page) => page.evaluate((data) => { const d = new DataTransfer(); d.setData('text/plain', data); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true })) }, JSON.stringify({ type: 'excalidraw/clipboard', elements, files: {} }))

const page = await visitor('excalidraw')
await page.goto(at('excalidraw')); await page.waitForSelector('canvas.interactive')
await page.mouse.move(640, 420); await paste(page); await page.waitForTimeout(600); await page.keyboard.press('Escape')
await page.click('.collab-button'); await page.getByRole('button', { name: 'Start session' }).click(); await page.waitForTimeout(800)
const room = page.url(); await page.mouse.click(60, 400)
for (const [name, x, y] of [['Asha', 690, 300], ['Ben', 420, 560]]) {
  const guest = await visitor('excalidraw')
  await guest.addInitScript((username) => localStorage.setItem('excalidraw-collab', JSON.stringify({ username })), name)
  await guest.goto(room); await guest.waitForTimeout(1500); await guest.mouse.move(x - 40, y - 40); await guest.mouse.move(x, y, { steps: 6 })
}
await page.mouse.click(1150, 480); await page.waitForTimeout(1200)
await page.screenshot({ path: new URL('listing/room.png', import.meta.url).pathname })
await browser.close()
