#!/usr/bin/env node
// Which apps have a newer upstream release: node scripts/update.mjs
// Move one to it:                            node scripts/update.mjs <app>
// Then run node scripts/try.mjs <app>. A replacement that no longer fits stops the build.
import { readFileSync, writeFileSync } from 'node:fs'
import { apps, at, recipe, releases, versionOf } from './recipes.mjs'

const only = process.argv[2]
for (const app of only ? [only] : apps()) {
  const { upstream } = recipe(app), newest = releases(upstream.repo)[0]
  if (newest.tag === upstream.tag) { console.log(`${app}: ${upstream.tag} is the newest`); continue }
  if (!only) { console.log(`${app}: ${upstream.tag} -> ${newest.tag}`); continue }
  const file = at('apps', app, 'recipe.json')
  const text = readFileSync(file, 'utf8').replace(/"version": "[^"]+"/, `"version": "${versionOf(newest.tag)}-holm.1"`).replace(upstream.commit, newest.commit).replaceAll(upstream.tag, newest.tag)
  writeFileSync(file, text)
  console.log(`${app}: ${upstream.tag} -> ${newest.tag}. Say what changed in listing/listing.json.${upstream.file ? `\nThis one uses a release file: put its new address and SHA-256 in upstream.file (${upstream.repo}/releases/tag/${newest.tag}).` : ''}`)
}
