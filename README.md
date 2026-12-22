# Packaged apps for Holm

Popular open-source apps, ready to install on a [Holm](https://holmhq.com) node. Upstream source is never edited: each app here is a short recipe that builds a pinned release and puts a small Holm server beside it.

| App | What it is | Runs on Holm with | Upstream |
| --- | --- | --- | --- |
| `excalidraw` | Whiteboard | Live rooms, saved rooms and share links, all end-to-end encrypted | [Excalidraw](https://github.com/excalidraw/excalidraw), MIT |
| `drawio` | Diagrams | Sign-in, saving, sharing by link and live editing | [draw.io](https://github.com/jgraph/drawio), Apache-2.0 |
| `cyberchef` | Decode, decrypt and inspect data | Nothing extra: it all runs in the browser | [CyberChef](https://github.com/gchq/CyberChef), Apache-2.0 |

## Install

```sh
holm @<peer> app install github.com/holmhq/packaged-apps/excalidraw --host draw.example.com
```

While this repository is private, Holm's installer cannot read it.

`index.json` names the current version of each app and its checksum, which Holm checks.

## Good to know

- **Excalidraw** rooms are open to anyone with the link, as on excalidraw.com, and so is starting one. The text-to-diagram AI is off, because it sends text to Excalidraw's own service.
- When two people draw in Excalidraw at the same instant, one side can show a shape's last step up to 20 seconds late. That is how Excalidraw syncs, not something this package adds.
- **draw.io** diagrams can be opened and edited by anyone who can sign in to the app and has the link. One diagram can be up to about 900 KB compressed.
- Holm accepts 1 MiB per request unless its owner raises `runtime.request_body_max_bytes`. Pictures are split to fit; an Excalidraw share link for a very large drawing is not.
- No app calls any other server on its own. The tests fail if one does. Links a person clicks still go where they say.

These are independent packages, not made or endorsed by the upstream projects. Names and logos belong to their owners.

## How it works

- `apps/<name>/recipe.json` pins the upstream commit and says how to build it. `overlay/` is what Holm adds; `build/` holds replacements for hosted services.
- `node scripts/build.mjs <app>` writes a finished app to `dist/<app>`.
- `bash scripts/node.sh up`, then `deploy <app>` and `people <app>`, gives you a disposable node to try it on. `node tests/<app>.mjs` uses it in a real browser.
- On `main`, CI builds and tests every app, then publishes each new version as its own tag, `<app>/v<version>`. A tag holds only that app, so installing one never downloads the rest.

To update an app, change the tag, commit and version in its recipe. A build stops if something it replaces has moved upstream. To repackage the same release, raise the number after `-holm.`.

The recipes are MIT licensed. Each packaged app keeps its own licence.
