#!/usr/bin/env node
// Publish every tested app in dist/ whose version has no tag yet: node scripts/release.mjs [--push]
// Each release is a commit that holds only that app's finished folder, tagged <app>/v<version>,
// so installing one app never downloads the others. index.json on main then points at it.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname, push = process.argv.includes('--push')
const git = (args, env = {}) => execFileSync('git', args, { cwd: ROOT, maxBuffer: 64 << 20, env: { ...process.env, ...env } }).toString().trim()
const sha = (data) => createHash('sha256').update(data).digest()
const index = existsSync(join(ROOT, 'index.json')) ? JSON.parse(readFileSync(join(ROOT, 'index.json'))) : { schema: 1, repository: 'github.com/holmhq/packaged-apps', apps: [] }

for (const app of readdirSync(join(ROOT, 'dist')).sort()) {
  const dir = join(ROOT, 'dist', app), holm = JSON.parse(readFileSync(join(dir, 'holm.json'))), tag = `${app}/v${holm.version}`
  if (git(['tag', '-l', tag]) || (push && git(['ls-remote', '--tags', 'origin', tag]))) { console.log(`${tag} is already released`); continue }
  const temp = mkdtempSync(join(tmpdir(), 'release-')), env = { GIT_INDEX_FILE: join(temp, 'index'), GIT_WORK_TREE: dir }
  git(['add', '-A', '-f', '.'], { ...env, GIT_DIR: join(ROOT, '.git') })
  const inner = git(['write-tree'], env), tree = execFileSync('git', ['mktree'], { cwd: ROOT, input: `040000 tree ${inner}\t${app}\n` }).toString().trim()
  git(['tag', tag, git(['commit-tree', tree, '-m', `${holm.title} ${holm.version}`])])
  rmSync(temp, { recursive: true })
  // Go's dirhash Hash1, which Holm checks on install.
  const files = git(['ls-tree', '-r', '-z', '--name-only', inner]).split('\0').filter(Boolean).filter((f) => !f.split('/').some((p) => p.startsWith('.') || p === 'node_modules') && !f.endsWith('.log'))
  files.sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)))
  const h1 = 'h1:' + sha(files.map((f) => `${sha(readFileSync(join(dir, f))).toString('hex')}  ${f}\n`).join('')).toString('base64')
  const recipe = JSON.parse(readFileSync(join(ROOT, 'apps', app, 'recipe.json')))
  const entry = { name: app, path: app, version: holm.version, tag, h1, files: files.length, size: files.reduce((n, f) => n + statSync(join(dir, f)).size, 0), title: holm.title, description: holm.description, themeColor: holm.themeColor, upstream: { name: recipe.upstream.name, repo: recipe.upstream.repo, tag: recipe.upstream.tag, license: recipe.upstream.license } }
  index.apps = [...index.apps.filter((a) => a.name !== app), entry].sort((a, b) => a.name.localeCompare(b.name))
  if (push) git(['push', '-q', 'origin', `refs/tags/${tag}`])
  console.log(`${tag}  ${files.length} files  ${h1}`)
}
writeFileSync(join(ROOT, 'index.json'), JSON.stringify(index, null, 2) + '\n')
