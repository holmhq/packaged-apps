// Runs after SVGOMG's own build and changes four things in the result. Upstream's files are never
// edited. Each change must match exactly once, so a new release that moves something stops the
// build instead of slipping through.
import { readFileSync } from 'node:fs'
import { change } from '../../scripts/change.mjs'

change('build/index.html', [
  // No Google Analytics. The page still calls ga() once, so leave a stand-in that does nothing.
  ['window.ga=window.ga||function(){(ga.q=ga.q||[]).push(arguments)},ga.l=+new Date,ga("create","UA-58850134-1","auto"),ga("send","pageview"),', 'window.ga=function(){},'],
  [',addEventListener("load",function(){var o=document.createElement("script");o.src="https://www.google-analytics.com/analytics.js",document.head.appendChild(o)})', ''],
  // A Holm node may serve plain HTTP, where a jump to https:// leads nowhere.
  ['location.port&&"80"!==location.port||"https:"===location.protocol||(location.protocol="https:"),', ''],
  // Link previews use this app's own card, not a picture from upstream's site.
  ['<meta content=https://jakearchibald.github.io/svgomg/imgs/icon.png property=og:image>', ''],
])

// Browsers keep the app for offline use under its version. Use the package's version, or a new
// revision of the package would never reach people who have opened the app before.
const { version, upstream } = JSON.parse(readFileSync('holm.recipe.json', 'utf8')), theirs = upstream.tag.replace(/^v/, '')
change('build/sw.js', [[`="${theirs}"`, `="${version}"`], [`svgomg-static-${theirs}`, `svgomg-static-${version}`]])
