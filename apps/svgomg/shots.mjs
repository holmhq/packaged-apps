// Listing screenshot, with a made-up shop sign: node scripts/try.mjs svgomg --stay, then run this.
import { at, visitor, browser } from '../../scripts/browser.mjs'

const rays = Array.from({ length: 16 }, (_, i) => `<path id="ray-${i}" inkscape:label="Ray ${i}" transform="rotate(${(i * 22.5).toFixed(6)} 260.000000 250.000000)" style="fill:#f59e0b;fill-opacity:1;stroke:none" d="M 252.000000,60.000000 L 268.000000,60.000000 L 263.000000,110.000000 L 257.000000,110.000000 Z" />`).join('\n    ')
const loaf = (x, y, tilt) => `<g transform="translate(${x}.000000 ${y}.000000) rotate(${tilt}.000000)">
      <ellipse cx="0.000000" cy="0.000000" rx="78.000000" ry="34.000000" style="fill:#d97706;stroke:#92400e;stroke-width:5.000000" />
      ${[-36, 0, 36].map((dx) => `<path d="M ${dx - 10}.000000,-14.000000 C ${dx}.000000,-6.000000 ${dx + 4}.000000,6.000000 ${dx + 6}.000000,16.000000" style="fill:none;stroke:#fde68a;stroke-width:6.000000;stroke-linecap:round" />`).join('\n      ')}
    </g>`
const sign = `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!-- Shop sign, third draft -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="520" height="520" viewBox="0 0 520 520">
  <metadata>Corner Bakery. Drawn for the new shop front. Not final.</metadata>
  <g inkscape:groupmode="layer" inkscape:label="Sun" id="layer-sun">
    ${rays}
  </g>
  <circle cx="260.000000" cy="250.000000" r="128.000000" style="fill:#fffbeb;stroke:#b45309;stroke-width:8.000000" />
  <g inkscape:groupmode="layer" inkscape:label="Bread" id="layer-bread">
    ${loaf(260, 225, -18)}
    ${loaf(260, 285, 12)}
  </g>
  <text x="260.000000" y="490.000000" style="font-family:Georgia,serif;font-size:52.000000px;font-weight:bold;text-anchor:middle;fill:#7c2d12">Corner Bakery</text>
</svg>`

const page = await visitor('svgomg')
await page.goto(at('svgomg'))
await page.locator('.load-file-input').setInputFiles({ name: 'corner-bakery.svg', mimeType: 'image/svg+xml', buffer: Buffer.from(sign) })
await page.waitForTimeout(7000)
await page.screenshot({ path: new URL('listing/sign.png', import.meta.url).pathname })
await browser.close()
