// Shared by the app tests: real browsers against a real node, and no calls to anywhere else.
import { chromium } from 'playwright-core'
import { existsSync, readFileSync } from 'node:fs'

const PORT = process.env.PORT || 8493
export const at = (app, path = '/') => `http://${app}.holm.localhost:${PORT}${path}`
export const people = () => JSON.parse(readFileSync(new URL('../.node/people.json', import.meta.url)))
export const browser = await chromium.launch({
  executablePath: [process.env.CHROMIUM, '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => p && existsSync(p)),
  args: ['--host-resolver-rules=MAP *.holm.localhost 127.0.0.1'],
})
const outside = new Set(), errors = []
let passed = 0

export async function visitor(app, session) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] })
  if (session) await context.addCookies([{ name: 'holm_session', value: session, url: at(app) }])
  context.on('request', (request) => { const { protocol, hostname } = new URL(request.url()); if (/^(http|ws)/.test(protocol) && !hostname.endsWith('holm.localhost')) outside.add(request.url()) })
  const page = await context.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  page.setDefaultTimeout(20_000)
  return page
}
export const ok = (value, what) => { if (!value) throw new Error(`FAILED: ${what}`); passed++; console.log(`  ok  ${what}`) }
export async function until(check, what, ms = 15_000) {
  const end = Date.now() + ms
  let last
  while (Date.now() < end) { try { if (last = await check()) return ok(last, what) } catch (error) { last = error.message } await new Promise((r) => setTimeout(r, 150)) }
  throw new Error(`FAILED: ${what} (last: ${JSON.stringify(last)})`)
}
export async function finish() {
  ok(!outside.size, `no calls to other servers${outside.size ? ': ' + [...outside].join(' ') : ''}`)
  ok(!errors.length, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`)
  await browser.close()
  console.log(`${passed} checks passed`)
}
