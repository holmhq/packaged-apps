<p align="center"><img src="docs/img/hero.png" alt="Open-source apps, ready to run: Excalidraw and draw.io running on Holm" width="100%"></p>

<h1 align="center">Packaged apps for Holm</h1>

<p align="center">Install an open-source app on your own server with one command.<br>Your team uses it, and your data stays with you.</p>

<p align="center"><a href="#install-one">Install one</a> · <a href="#apps">Apps</a> · <a href="#package-an-app-you-like">Package an app</a> · <a href="docs/packaging.md">The guide</a> · <a href="https://holmhq.com">What is Holm?</a></p>

---

[Holm](https://holmhq.com) is one small program that runs all your apps on a server you own. This repository holds well-known open-source apps, made ready for it. We don't fork them: each one is upstream's own release, with a small Holm server beside it.

## Install one

```sh
holm @<your-node> app install github.com/holmhq/packaged-apps/excalidraw \
  --host draw.example.com
```

Nothing is built on your server. Each app here is already built and tested, so `holm` downloads the finished files, checks them against the published checksum and sends them to your node. Holm brings the web server, database, sign-in and live updates, so there are no containers to run.

You need a Holm node, and a domain that points to it (`draw.example.com` above). New to Holm? [Set up a node](https://holmhq.com) first, or ask your coding agent to do it.

## Apps

<!-- apps -->
<table>
<tr>
<td width="50%" valign="top"><a href="apps/drawio/"><img src="apps/drawio/listing/editor.png" alt="A network map open in the draw.io editor, with the diagram's name and a Copy link button above it"></a>
<h3>Diagrams</h3>
Team diagrams with the draw.io editor: saved on your own server and edited together, live.<br><br>
<code>drawio</code> · by <a href="https://github.com/jgraph/drawio">JGraph</a> · Apache-2.0 · <a href="apps/drawio/">good to know</a></td>
<td width="50%" valign="top"><a href="apps/excalidraw/"><img src="apps/excalidraw/listing/room.png" alt="Three people planning a launch on one Excalidraw whiteboard, with their cursors showing"></a>
<h3>Excalidraw</h3>
The Excalidraw whiteboard with live rooms and share links kept on your own server.<br><br>
<code>excalidraw</code> · by <a href="https://github.com/excalidraw/excalidraw">Excalidraw</a> · MIT · <a href="apps/excalidraw/">good to know</a></td>
</tr>
<tr>
<td width="50%" valign="top"><a href="apps/cyberchef/"><img src="apps/cyberchef/listing/recipe.png" alt="A CyberChef recipe that decodes Base64 and formats the JSON inside"></a>
<h3>CyberChef</h3>
The toolbox for decoding, decrypting and inspecting data. Everything runs in your browser.<br><br>
<code>cyberchef</code> · by <a href="https://github.com/gchq/CyberChef">GCHQ</a> · Apache-2.0 · <a href="apps/cyberchef/">good to know</a></td>
<td width="50%" valign="top"><a href="apps/svgomg/"><img src="apps/svgomg/listing/sign.png" alt="A bakery sign in SVGOMG, with its size before and after and the list of settings"></a>
<h3>SVGOMG</h3>
Make SVG files smaller, and see the result as you change the settings. Everything runs in your browser.<br><br>
<code>svgomg</code> · by <a href="https://github.com/jakearchibald/svgomg">Jake Archibald</a> · MIT · <a href="apps/svgomg/">good to know</a></td>
</tr>
<tr>
<td width="50%" valign="top"><br><h3>Yours next?</h3>
Is there an app your team can't do without? <a href="#package-an-app-you-like">Package it</a>, or <a href="https://github.com/holmhq/packaged-apps/issues/new?template=app-request.yml">ask for it</a>.</td>
</tr>
</table>
<!-- /apps -->

Every app here:

- **Is upstream's own code.** We pin a release and never edit its source.
- **Calls nobody by itself.** No analytics, font servers or hosted AI. A test fails if one does.
- **Is used before it ships.** Each release is built from scratch, installed on a fresh node and used in a real browser, by two people at once where the app is shared.

## Package an app you like

Give this to your coding agent:

> Package **[app]** from **github.com/[owner]/[repo]** for Holm. Run `git clone --no-tags https://github.com/holmhq/packaged-apps`, follow docs/packaging.md, and show me the result before opening a pull request.

The [guide](docs/packaging.md) covers the whole job, for agents and people alike. One command starts a package and another builds, installs and tests it:

```sh
node scripts/new.mjs omni-tools iib0011/omni-tools
node scripts/try.mjs omni-tools
```

### Good ones to start with

All are permissively licensed. Nobody has tried these yet, so the work is a guess from how each one is built.

| App | What it's for | Likely work |
| --- | --- | --- |
| [OmniTools](https://github.com/iib0011/omni-tools) | Everyday file, text and image tools | Runs in the browser |
| [Mermaid Live Editor](https://github.com/mermaid-js/mermaid-live-editor) | Diagrams from text | Runs in the browser |
| [JupyterLite](https://github.com/jupyterlite/jupyterlite) | Data notebooks | Runs in the browser |
| [Actual Budget](https://github.com/actualbudget/actual) | Budgeting | Needs a small sync server |
| [Kutt](https://github.com/thedevs-network/kutt) | Short links on your own domain | Needs its server rewritten |
| [Umami](https://github.com/umami-software/umami) | Website analytics | Needs its server rewritten |

See [CONTRIBUTING.md](CONTRIBUTING.md) for what we take and how a package gets published.

## How it fits together

```text
apps/<name>/recipe.json  ─►  build upstream's pinned release
apps/<name>/overlay/     ─►  add the Holm server and settings
                         ─►  install on a fresh node, use it in a browser
                         ─►  publish as the tag <name>/v<version>
```

- Each tag holds one finished app, so installing one never downloads the others.
- [`index.json`](index.json) lists the current version of every app, its checksum, who made the original, and its screenshots. A store can be built from that file alone.

## Licence

The recipes and Holm parts are [MIT](LICENSE). Every app keeps its own licence, included in its package. These are independent packages, not made or endorsed by the projects they come from, and names and logos belong to their owners. The store icons in `listing/` are from [Material Design Icons](https://github.com/Templarian/MaterialDesign) (Apache-2.0), not upstream's logos. Report security problems [privately](SECURITY.md).
