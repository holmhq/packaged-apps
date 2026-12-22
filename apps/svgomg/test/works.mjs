import { at, visitor, ok, until, finish } from '../../../scripts/browser.mjs'
import { readFileSync } from 'node:fs'

// A small drawing with the clutter that editors leave behind.
const drawing = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!-- Created with an editor -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="200" height="100" viewBox="0 0 200 100">
  <metadata>Corner Bakery, draft 7</metadata>
  <g inkscape:label="Layer 1" id="layer1">
    <rect id="unused-id" x="10.000000" y="10.000000" width="80.000000" height="80.000000" style="fill:#ff0000;stroke:none" />
    <circle cx="150.00000" cy="50.000000" r="40.000000" fill="#0000ff" />
  </g>
</svg>`

const page = await visitor('svgomg')
// Until the result is ready, the Download button is a link to the page itself, so wait for it.
const open = async (name, text) => {
  await page.locator('.load-file-input').setInputFiles({ name, mimeType: 'image/svg+xml', buffer: Buffer.from(text) })
  await until(() => page.locator('a[title="Download"]').evaluate((a, name) => a.download === name && a.href.startsWith('blob:'), name), `makes ${name} smaller`)
}
const download = async () => {
  const [file] = await Promise.all([page.waitForEvent('download'), page.locator('a[title="Download"]').click()])
  return { name: file.suggestedFilename(), text: readFileSync(await file.path(), 'utf8') }
}
// Draws an SVG and reads a few points, to see that it still looks the same.
const colours = (text) => page.evaluate(async (svg) => {
  const image = new Image()
  image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`
  await image.decode()
  const canvas = Object.assign(document.createElement('canvas'), { width: 200, height: 100 }), c = canvas.getContext('2d')
  c.drawImage(image, 0, 0, 200, 100)
  return [[50, 50], [150, 50], [100, 5], [85, 85]].map(([x, y]) => [...c.getImageData(x, y, 1, 1).data].join())
}, text)

await page.goto(at('svgomg'))
await open('logo.svg', drawing)
await until(async () => /\d.*→.*\d/s.test(await page.locator('.results-container .results').innerText()), 'shows the size before and after')
const small = await download()
ok(small.name === 'logo.svg', 'the download keeps the file name')
ok(small.text.startsWith('<svg') && small.text.length < drawing.length / 2, `the file is much smaller (${drawing.length} to ${small.text.length} characters)`)
ok(!/metadata|inkscape|unused-id|<!--/.test(small.text), 'the clutter is gone')
const [before, after] = [await colours(drawing), await colours(small.text)]
ok(before.join(' ') === after.join(' ') && new Set(before).size === 3, 'the picture looks the same')
await until(() => page.frames().find((f) => f.url().startsWith('data:image/svg+xml'))?.evaluate(() => document.querySelector('path').getBBox().width > 0), 'the preview shows the picture')

await page.getByText('Markup', { exact: true }).click()
await until(async () => (await page.locator('.code-output').innerText()).includes('<svg'), 'shows the markup')
await page.getByText('Prettify markup').click()
let pretty
await until(async () => (pretty = (await download()).text).trim().split('\n').length > 2, 'a setting changes the result')

await until(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active), 'gets ready to work offline')
await page.context().setOffline(true)
await page.reload()
await until(() => page.locator('input[name="pretty"]').isChecked(), 'remembers settings, and opens without a connection')
await open('again.svg', drawing)
ok((await download()).text === pretty, 'gives the same result without a connection')
await finish()
