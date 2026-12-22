# Diagrams, with the draw.io editor

[draw.io](https://github.com/jgraph/drawio) by JGraph, Apache-2.0 licensed. draw.io is their trademark; this package is not made or endorsed by them. The icon sets and stencils may not be used in Atlassian products or its marketplace.

**Works on Holm:** sign-in, a list of your diagrams, saving as you draw, sharing by link, and several people editing one diagram at once.

**Good to know**

- Anyone who can sign in to the app *and* has a diagram's link can open and edit it. Only its owner can delete it.
- One diagram can be up to about 900 KB compressed, pictures included.
- If two people change the same shape at the same instant, the later change wins, on every screen.
- The template gallery is left out, and so is exporting through draw.io's servers. Export to PNG, SVG and XML happens in the browser.

**How it's done:** the editor's files are untouched, in `web/editor/`. `overlay/web/open.js` talks to it through draw.io's own embed messages, and `overlay/api/main.js` keeps the changes in order.
