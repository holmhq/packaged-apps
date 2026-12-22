import { at, visitor, until, finish } from '../../../scripts/browser.mjs'

const page = await visitor('cyberchef')
const output = async () => (await page.locator('#output-text .cm-content').innerText()).trim()
await page.goto(at('cyberchef', `/#recipe=To_Hex('None',0)&input=${encodeURIComponent(btoa('Holm'))}`))
await until(async () => await output() === '486f6c6d', 'turns text into hex', 40_000)
await page.goto('about:blank')
await page.goto(at('cyberchef', `/#recipe=SHA2('256',64,160)&input=${encodeURIComponent(btoa('Holm'))}`))
const { createHash } = await import('node:crypto')
await until(async () => await output() === createHash('sha256').update('Holm').digest('hex'), 'computes the right SHA-256', 40_000)
await finish()
