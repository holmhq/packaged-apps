import { at, visitor, until, finish } from '../../../scripts/browser.mjs'

const colours = (page) => page.evaluate(() => { const c = document.querySelector('canvas.static'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 120 && d[i + 3] > 0) n++; return n })
const open = async (page, url) => { await page.goto(url); await page.waitForSelector('canvas.interactive') }

// Share link with a picture inside.
const d = await visitor('excalidraw')
await open(d, at('excalidraw'))
await d.evaluate(async () => {
  const canvas = Object.assign(document.createElement('canvas'), { width: 700, height: 700 }), x = canvas.getContext('2d'), pixels = x.createImageData(700, 700)
  for (let i = 0; i < pixels.data.length; i += 65536) crypto.getRandomValues(pixels.data.subarray(i, i + 65536))
  for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] = 255
  x.putImageData(pixels, 0, 0)
  const file = new File([await new Promise((r) => canvas.toBlob(r, 'image/png'))], 'noise.png', { type: 'image/png' }), data = new DataTransfer()
  data.items.add(file)
  document.querySelector('.excalidraw').dispatchEvent(new DragEvent('drop', { bubbles: true, clientX: 640, clientY: 400, dataTransfer: data }))
})
await until(() => d.evaluate(() => JSON.parse(localStorage.getItem('excalidraw') || '[]').some((e) => e.type === 'image' && !e.isDeleted)), 'takes a picture of over 1 MB')
await d.click('.collab-button')
await d.getByRole('button', { name: 'Export to Link' }).click()
const link = d.locator('input[value*="#json="]')
await link.waitFor()
const e = await visitor('excalidraw')
const files = []
e.on('response', (r) => { if (r.url().includes('/api/live/part/')) files.push(r.status()) })
await open(e, await link.inputValue())
await until(async () => files.length > 1 && files.every((s) => s === 200) && await colours(e) > 5000, 'a share link opens elsewhere with its picture')
await finish()
