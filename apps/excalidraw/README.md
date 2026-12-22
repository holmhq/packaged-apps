# Excalidraw

[Excalidraw](https://github.com/excalidraw/excalidraw) by the Excalidraw project, MIT licensed.

**Works on Holm:** drawing, live rooms with cursors, rooms that are saved after everyone leaves, share links, and pictures in both. Everything shared is encrypted in the browser, and the key stays in the link.

**Good to know**

- Anyone who can reach the app can start a room, and anyone with a room's link can join it, as on excalidraw.com.
- Text-to-diagram AI is off, because it sends your text to Excalidraw's own service.
- When two people draw at the same instant, one side can show a shape's last step up to 20 seconds late. That is how Excalidraw syncs.
- A share link holds a drawing of up to about 1 MB compressed, not counting pictures. Raising the node's `runtime.request_body_max_bytes` raises that.

**How it's done:** `build/store.ts` stands in for Firebase and `build/live.ts` for Socket.IO. `node apps/excalidraw/load.mjs` measures a busy room on the test node.
