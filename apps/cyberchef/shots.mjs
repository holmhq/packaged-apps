// Listing screenshot, with a made-up token: node scripts/try.mjs cyberchef --stay, then run this.
import { at, visitor, browser } from '../../scripts/browser.mjs'

const input = btoa(btoa(JSON.stringify({ user: 'asha', shop: 'Corner Bakery', role: 'manager', issued: '2027-03-21T09:00:00Z' })))
const page = await visitor('cyberchef')
await page.goto(`${process.env.SHOT_URL || at('cyberchef')}#recipe=From_Base64('A-Za-z0-9%2B/%3D',true,false)JSON_Beautify('%20%20%20%20',false,true)&input=${encodeURIComponent(input)}`)
await page.waitForTimeout(8000)
await page.screenshot({ path: new URL('listing/recipe.png', import.meta.url).pathname })
await browser.close()
