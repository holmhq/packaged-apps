#!/usr/bin/env node
// Start packaging an app: node scripts/new.mjs <name> <owner/repo> [--tag <tag>]
// Looks up the newest release, its commit, licence and build, and writes apps/<name>/ with the
// parts only you can fill in marked TODO.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { LICENSES, at, releases, versionOf } from './recipes.mjs'

const [app, slug] = process.argv.slice(2), wanted = process.argv.includes('--tag') && process.argv[process.argv.indexOf('--tag') + 1]
const stop = (why) => { console.error(why); process.exit(1) }
if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(app || '') || !/^[\w.-]+\/[\w.-]+$/.test(slug || '')) stop('usage: node scripts/new.mjs <name> <owner/repo> [--tag <tag>]')
if (existsSync(at('apps', app))) stop(`apps/${app} already exists`)

const token = process.env.GITHUB_TOKEN
const github = async (path) => { const r = await fetch(`https://api.github.com/repos/${slug}${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} }); if (r.status === 403) stop('GitHub is limiting anonymous requests. Set GITHUB_TOKEN, or try again in an hour.'); return r.ok ? r.json() : null }
const info = await github('')
if (!info) stop(`github.com/${slug} was not found`)
const license = (await github('/license'))?.license?.spdx_id || 'unknown'
if (!LICENSES.includes(license)) stop(`${slug} is licensed ${license}. This repository takes permissive licences only: ${LICENSES.join(', ')}.`)

const repo = info.html_url, all = releases(repo), pick = wanted ? all.find((r) => r.tag === wanted) : all[0]
if (!pick) stop(wanted ? `no release tag ${wanted}` : 'no numbered release tags found; packages need a fixed release')
const raw = async (file) => { const r = await fetch(`https://raw.githubusercontent.com/${slug}/${pick.commit}/${file}`); return r.ok ? r.text() : null }
const [pkg, npmLock, pnpmLock, yarnLock] = await Promise.all(['package.json', 'package-lock.json', 'pnpm-lock.yaml', 'yarn.lock'].map(raw)), manifest = pkg ? JSON.parse(pkg) : {}
const manager = (manifest.packageManager || '').split('+')[0]
const install = pnpmLock ? `npx --yes ${manager || 'pnpm@10'} install --frozen-lockfile --ignore-scripts` : yarnLock ? `npx --yes ${manager || 'yarn@1.22.22'} install --frozen-lockfile --ignore-scripts` : npmLock ? 'npm ci --ignore-scripts --no-audit --no-fund' : 'TODO: install the locked dependencies'
const files = ((await github(`/releases/tags/${encodeURIComponent(pick.tag)}`))?.assets || []).filter((a) => /\.zip$/i.test(a.name))

const ahead = await fetch(`https://raw.githubusercontent.com/${slug}/${info.default_branch}/package.json`).then((r) => (r.ok ? r.json() : {})).then((p) => p.version).catch(() => null)

const dir = at('apps', app), title = info.name.slice(0, 32)
mkdirSync(join(dir, 'test'), { recursive: true }); mkdirSync(join(dir, 'listing'))
const write = (file, value) => writeFileSync(join(dir, file), typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n')
write('recipe.json', {
  app, version: `${versionOf(pick.tag)}-holm.1`, title: `TODO: the app's name, as upstream writes it (${title})`, description: `TODO: one sentence a stranger understands. (${info.description || ''})`, themeColor: 'TODO: a colour from the app, like #303f9f',
  upstream: { name: info.name, maker: 'TODO: the person or organization behind it', repo, tag: pick.tag, commit: pick.commit, license },
  changes: 'TODO: what this package changes, or "None to the app."',
  build: { node: '22', env: {}, run: [install, manifest.scripts?.build ? `npm run build` : 'TODO: the build command'] },
  copy: [{ from: 'TODO: the build output folder', to: 'web', skip: [] }],
})
write('README.md', `# ${title}\n\nTODO: what works on Holm, and anything a person should know before installing it.\n`)
write('listing/listing.json', { subtitle: 'TODO: a few words', category: 'TODO: Productivity, Design, Developer tools, Data, Security or Business', description: 'TODO: two or three plain sentences. The first is what a store shows in a list.', access: 'TODO: who can use it. Does it have accounts, and what can a stranger with the address do?', whatsNew: 'First package.', screenshots: [] })
write('test/works.mjs', `import { at, visitor, until, finish } from '../../../scripts/browser.mjs'

// TODO: do the one thing people install this app for, and check the result.
const page = await visitor('${app}')
await page.goto(at('${app}'))
await until(() => page.getByText('TODO').isVisible(), 'TODO: what this proves')
await finish()
`)
console.log(`apps/${app} is ready to fill in.

  Release   ${pick.tag} at ${pick.commit.slice(0, 12)}, ${license}
  Scripts   ${Object.entries(manifest.scripts || {}).filter(([k]) => /build|generate|export/.test(k)).map(([k, v]) => `${k}: ${v}`).join('\n            ') || 'none found'}
  Node      ${manifest.engines?.node || 'not stated'}${files.length ? `
  Release files, which can save you the build (see "Use a finished release" in the guide):
${files.map((f) => `            ${f.browser_download_url}  ${(f.size / 1e6).toFixed(0)} MB  ${f.digest || ''}`).join('\n')}` : ''}${ahead && /^\d/.test(ahead) && ahead !== versionOf(pick.tag) && !wanted ? `
  Note      upstream's main branch says ${ahead}, but its newest release tag is ${pick.tag}. Packages use tagged releases.` : ''}

Next: read docs/packaging.md, then run: node scripts/build.mjs ${app} --fetch
That puts the source in work/${app}, where you can find what each TODO needs.`)
