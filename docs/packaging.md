# Package an app for Holm

This is the whole job, start to finish. It is written so that a coding agent can follow it alone, and so that a person can check the work.

A package is a **recipe**: which upstream release to fetch, how to build it, and the small Holm server that sits beside it. You never edit upstream's source. That is what keeps updates to a one-line change.

## 1. Check that it fits

Holm runs JavaScript request handlers beside static files, with storage, sign-in, live updates and AI built in. It does not run containers, Go, Python or long-lived processes. So look at what upstream's *server* does:

| Upstream | What to do | Example here |
| --- | --- | --- |
| Runs in the browser, no server | Copy its build, minus analytics | `svgomg`, `cyberchef` |
| Runs in the browser, but saves or syncs through a hosted service | Swap that service's library at build time | `excalidraw` |
| Can be embedded and controlled with messages | Put a small app of your own around it | `drawio` |
| Has a small server, under about 30 routes | Rewrite the server as `api/main.js` | none yet |
| Is mostly a server | Not a fit. Say so and stop. | |

It also needs:

- **A permissive licence:** MIT, Apache-2.0, BSD, ISC or similar. `new.mjs` refuses others. Check for folders under a different licence too, such as an `ee/` folder.
- **A numbered release** to pin.
- **To be useful without the parts you can't bring.** If the good half needs upstream's paid service, pick another app.

## 2. Start

Get the repository without its tags. Each tag holds a finished app, and together they are large:

```sh
git clone --no-tags https://github.com/holmhq/packaged-apps && cd packaged-apps
```

```sh
node scripts/new.mjs svgomg jakearchibald/svgomg
node scripts/build.mjs svgomg --fetch      # puts upstream's source in work/svgomg
```

The first command finds the newest release, its commit and its licence, guesses the build, and writes `apps/svgomg/` with `TODO` wherever it needs you. Read the source before you fill those in: you need to know where the build ends up, what it loads from elsewhere, and what its server does.

```text
apps/<name>/
  recipe.json        what to fetch, how to build it, what to copy
  overlay/           files laid over the build: api/main.js, holm.json, pages of your own
  build/             files added to upstream's folder before its build (optional)
  test/*.mjs         what the app must do, in a real browser
  listing/           words and screenshots for a store
  README.md          what works on Holm, and what a person should know first
```

You need Node 22 or newer, git, and the [`holm`](https://holmhq.com) command. Chrome or Chromium is used if you have it; otherwise run `npx playwright-core install chromium`.

## 3. Write the recipe

```jsonc
{
  "app": "svgomg",                     // the folder name, and the name people install
  "version": "1.16.0-holm.1",          // upstream's version, then our revision of the package
  "title": "SVGOMG",                   // 32 characters at most, no tagline
  "description": "…",                  // one sentence a stranger understands
  "themeColor": "#…",
  "upstream": { "name", "maker", "repo", "tag", "commit", "license" },
  "changes": "…",                      // honest and specific: this is shown to people
  "build": {
    "node": "22",                      // the Node version CI uses
    "add": { "build/x.ts": "src/x.ts" },  // from your build/ folder into upstream's
    "env": { "VITE_API_URL": "/api" },
    "run": ["npm ci --ignore-scripts", "npm run build"]   // from upstream's root
  },
  "copy": [{ "from": "dist", "to": "web", "skip": ["robots.txt"] }],
  "forbid": ["analytics.example.com"]  // the build stops if these remain in the result
}
```

- Install from upstream's lockfile, with install scripts off unless the build truly needs them.
- Only `web/` is public. `api/` is private. `LICENSE`, `README.md` and `holm.json`'s name and version are written for you.
- Leave out source maps (automatic), sitemaps, and files that only make sense on upstream's own site.

**Change the result, not the source.** To take out analytics or fix an address, add a script to `build/`, copy it in with `add`, and run it after upstream's build. Editing built files is fine; editing upstream's source is not. `scripts/change.mjs` makes each change insist on exactly one match, so a new release that moves something stops the build. `apps/svgomg/build/holm.mjs` is a short example. `add` can copy `recipe.json` in too, if the build needs the package's version.

**Use a finished release.** If upstream publishes a built zip, skip the build: add `"file": { "url", "sha256" }` and `"sparse": ["/LICENSE"]` to `upstream`, and copy from `release`. See `apps/cyberchef/recipe.json`.

**Fetch less.** For a huge repository, `upstream.sparse` lists the paths to fetch. See `apps/drawio/recipe.json`.

## 4. Give it a server, if it needs one

`overlay/api/main.js` answers every request that isn't a file in `web/`:

```js
export default {
  async fetch(request, env) {
    const url = new URL(request.url), me = env.holm.auth.getMember()   // null when signed out
    if (url.pathname === '/api/notes' && request.method === 'POST') {
      if (!me) return Response.json({ error: 'Sign in first' }, { status: 401 })
      const id = env.holm.app.ds.insert('notes', { owner: me.id, text: (await request.json()).text })
      return Response.json({ id })
    }
    return env.holm.web.fetch(request)
  },
}
```

Storage calls are synchronous. The full reference is at <https://holmhq.com/llms-full.txt>; read sections 9 to 12 before writing a server.

**Swap a hosted service.** Write a small file that exports the functions upstream imports, and point the import at it with a build alias. Upstream's code never knows. `apps/excalidraw/build/` does this for Firebase and Socket.IO:

- `holm.vite.config.mts` wraps upstream's own config and adds the aliases.
- Where text must change, `swap()` insists on exactly one match, so a new upstream release stops the build instead of slipping through.
- `store.ts` keeps documents and files; `live.ts` sends live updates.

**Wrap an embeddable app.** Put upstream in a subfolder of `web/`, open it in a frame, and talk to it with its own messages. `apps/drawio/` adds sign-in, saving, sharing and live editing this way.

**Live updates.** Browsers listen on `/_ws`; they send with a normal `POST`, and the server calls `env.holm.realtime.broadcast(channel, data)`. For signed-in people use a `private:` channel and `realtime.grant`. Expect dropped connections: on reconnect, ask the server what was missed.

**Two people saving at once.** Give each save a number, accept it only if it follows the last one, and do that inside `ds.transaction`.

## 5. Test what people install it for

Tests run in a real browser against a real Holm node. Do the main thing a person came to do and check the *result*, not that a page loaded. If people share something, use two of them:

```js
import { at, visitor, people, until, finish } from '../../../scripts/browser.mjs'

const [asha, ben] = people('notes')
const a = await visitor('notes', asha.session), b = await visitor('notes', ben.session)
await a.goto(at('notes')); await a.getByRole('button', { name: 'New note' }).click()
await b.goto(a.url())
await until(() => b.getByText('Hello').isVisible(), 'a teammate sees the note')
await finish()
```

`finish()` fails the test if the page had an error, **or if the app called any other server by itself**. People host their own apps to keep their data home, so analytics, font CDNs and hosted AI all have to go. Links a person clicks may lead anywhere.

Run everything with one command, the same one CI uses:

```sh
node scripts/try.mjs svgomg              # fetch, build, install, test
node scripts/try.mjs svgomg --assemble   # after changing only the overlay: seconds, not minutes
node scripts/try.mjs svgomg --stay       # leave it running, to look at it yourself
```

The test node is thrown away afterwards. It accepts Holm's usage licence for you, so read that first: `holm license show`.

## 6. Finish

1. Fill in `listing/listing.json`. In `access`, say who can use the app: Holm gives sign-in only to apps that ask for it, so many packaged apps are open to anyone with the address. Add at least one PNG screenshot, 1280 × 800, with made-up data. `apps/*/shots.mjs` show how to take one with a script.
2. Add a store icon, `listing/symbol.svg`. Use a plain picture of what the app does, not upstream's logo, which is often a trademark. A filled icon from [Material Design Icons](https://icon-sets.iconify.design/mdi/) works well:
   ```sh
   curl -fsS https://api.iconify.design/mdi/draw.svg -o work/icon.svg
   mkdir -p work/icon && echo '{}' > work/icon/holm.json
   holm app identity symbol work/icon.svg work/icon --force && cp work/icon/holm.symbol.svg apps/<name>/listing/symbol.svg
   ```
3. Write the app's `README.md`: what works, what doesn't, and who can see what.
4. Run `node scripts/check.mjs <name>`. It names anything missing.
5. Open a pull request with only `apps/<name>/` in it. Don't touch `index.json` or the README's app list; both are written when the app is released.

## Traps we have already hit

| What you see | Why | What to do |
| --- | --- | --- |
| Blank app, or an empty preview, and the console mentions Content Security Policy | Holm's default policy blocks workers from `blob:` addresses and frames from `data:` addresses | Set your own policy in `overlay/holm.json`. Start from `apps/svgomg`, which allows no other server, and add only what the app needs, such as `worker-src 'self' blob:` |
| People keep seeing the old version after an update | Upstream's service worker caches by its own version, so our next revision looks the same to it | Put the package's version in the cache name, as `apps/svgomg` does, or leave the service worker out |
| The page jumps to `https://` and fails on the test node | Upstream forces HTTPS | Take that out after the build; the node's owner decides |
| `over … characters and Holm allows 100,000` | Holm limits the total length of public file addresses, not only the number of files | `skip` files, or serve some from `api/`, as `apps/drawio` does with its icons |
| Saving something large answers 413 | A request may be 1 MiB unless the node's owner raises it | Send it in parts, as `apps/excalidraw/build/store.ts` does |
| An address answers 400 | Holm refuses `%2F`, `%5C` and `%2E` in a path | Put such values in the query string |
| Fonts look wrong, or `finish()` names a CDN | Upstream loads fonts from elsewhere, often only in production builds | Copy the fonts into `web/` and change the address at build time |
| `upstream is not at the pinned commit` | An annotated tag has an ID of its own | Use the commit `new.mjs` or `check.mjs` prints |
| Two people opening a new document can't see each other's changes | Each browser made its own blank document | Start everyone from the same first version |
| A test passes on its own and fails now and then | Often a real bug | Print both sides and find out before you raise the time limit |

## Update an app

```sh
node scripts/update.mjs                  # what has a newer release
node scripts/update.mjs excalidraw       # move the recipe to it
node scripts/try.mjs excalidraw
```

To change a package without a new upstream release, raise the number after `-holm.`. A released version never changes.
