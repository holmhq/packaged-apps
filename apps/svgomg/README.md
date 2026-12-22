# SVGOMG

[SVGOMG](https://github.com/jakearchibald/svgomg) by Jake Archibald, MIT licensed. It puts a page around [SVGO](https://github.com/svg/svgo), the tool that makes SVG files smaller. Not made or endorsed by either project.

**Works on Holm:** all of it. Opening, dropping and pasting files, the preview, every setting, copying, downloading, and use without a connection.

**Good to know**

- Drawings stay in the browser. Nothing you open is sent to your server or anyone else's, and nothing is saved on the server. Your settings are remembered in your own browser.
- There are no accounts: anyone who can reach the address can use it.
- If an SVG links to pictures, fonts or styles on other sites, the preview leaves them out. They stay in the file you download. The original site does load them.
- Use without a connection needs an `https://` address. On plain HTTP everything else works.
- SVGO can change how an unusual drawing looks, and now and then its result is larger. Check the preview and the size before you replace the original.
- This is SVGOMG 1.16.0 with SVGO 3.0, its newest tagged release. The project's own site already runs 1.17.0 with SVGO 4, which has no release tag to pin yet, so results can differ a little from the ones there.

**How it's done:** `build/holm.mjs` runs after SVGOMG's own build. It takes out Google Analytics, the jump to HTTPS and the link to upstream's preview picture, and ties the offline copy to the package's version so that updates arrive. The content security policy in `overlay/holm.json` allows the preview, which Holm's usual policy blocks.
