// Listing screenshot, with a made-up network: node scripts/try.mjs drawio --stay, then run this.
import { at, visitor, people, browser } from '../../scripts/browser.mjs'

const box = (id, label, x, y, style = '', w = 140, h = 60) => `<mxCell id="${id}" value="${label}" style="rounded=1;whiteSpace=wrap;html=1;fontSize=14;${style}" vertex="1" parent="1"><mxGeometry x="${x}" y="${y}" width="${w}" height="${h}" as="geometry"/></mxCell>`
const line = (id, from, to) => `<mxCell id="${id}" style="edgeStyle=orthogonalEdgeStyle;rounded=1;html=1;strokeWidth=2;strokeColor=#64748b;" edge="1" parent="1" source="${from}" target="${to}"><mxGeometry relative="1" as="geometry"/></mxCell>`
const blue = 'fillColor=#dae8fc;strokeColor=#6c8ebf;', green = 'fillColor=#d5e8d4;strokeColor=#82b366;', amber = 'fillColor=#ffe6cc;strokeColor=#d79b00;'
const xml = `<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>${box('net', 'Internet', 290, 20, 'ellipse;shape=cloud;fillColor=#f5f5f5;strokeColor=#666666;', 160, 90)}${box('fw', 'Firewall', 300, 160, amber)}${box('sw', 'Main switch', 300, 280, blue)}${box('shop', 'Shop floor&lt;br&gt;12 tills', 60, 410, green)}${box('office', 'Office&lt;br&gt;8 desks', 300, 410, green)}${box('store', 'Stockroom&lt;br&gt;scanners', 540, 410, green)}${line('l1', 'net', 'fw')}${line('l2', 'fw', 'sw')}${line('l3', 'sw', 'shop')}${line('l4', 'sw', 'office')}${line('l5', 'sw', 'store')}</root></mxGraphModel>`

const page = await visitor('drawio', people('drawio')[0].session)
await page.goto(at('drawio')); await page.click('#new'); await page.waitForURL(/open\?id=/)
await page.waitForTimeout(5000); await page.fill('#title', 'Branch network'); await page.press('#title', 'Enter')
const editor = page.frames().find((f) => f.url().includes('/editor/'))
await editor.evaluate((text) => { const data = new DataTransfer(); data.setData('text/plain', text); const target = document.querySelector('.geDiagramContainer'), r = target.getBoundingClientRect(); target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, clientX: r.left + 60, clientY: r.top + 40, dataTransfer: data })) }, xml)
await page.waitForTimeout(1500); await page.keyboard.press('Escape'); await editor.locator('.geDiagramContainer').first().click({ position: { x: 780, y: 610 } }).catch(() => {})
await page.waitForTimeout(2500)
await page.screenshot({ path: new URL('listing/editor.png', import.meta.url).pathname })
await browser.close()
