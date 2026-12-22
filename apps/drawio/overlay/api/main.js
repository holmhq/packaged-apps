// Diagrams: saved on this server, edited together.
// The editor sends small patches. Each gets the next number for its diagram, so every browser
// applies them in one order. A full copy is saved now and then, and older patches are dropped.
const LIMIT = 900 * 1024, INLINE = 200_000, ID = /^[a-f0-9]{32}$/;
const bad = (error, status = 400) => Response.json({ error }, { status });
const channel = (id) => `private:diagram-${id}`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname, method = request.method;
    // Holm caps the combined length of an app's public file addresses, and draw.io's shape
    // library goes over it. The Azure icons therefore live beside this file and are sent from here.
    const icon = path.match(/^\/editor\/img\/lib\/(azure2\/[\w/()., -]+\.svg)$/)?.[1];
    if (icon && env.holm.private.exists(`shapes/${icon}`)) {
      return new Response(env.holm.private.read(`shapes/${icon}`), { headers: { "Content-Type": "image/svg+xml", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'", "Cache-Control": "public, max-age=604800" } });
    }
    if (!path.startsWith("/api/")) return env.holm.web.fetch(request);
    const { auth, realtime } = env.holm, { ds, s3 } = env.holm.app, me = auth.getMember();
    if (path === "/api/me") {
      const back = url.searchParams.get("back") || "/";
      return Response.json(me ? { name: me.name || "You", picture: me.picture, account: auth.getAccountURL(back), logout: auth.getLogoutURL() } : { login: auth.getLoginURL(back.startsWith("/") && !back.startsWith("//") ? back : "/") });
    }
    if (!me) return bad("Sign in first", 401);
    const who = { id: me.id, name: me.name || "Someone" };

    // A person's list: diagrams they made, and ones they opened from a link.
    if (path === "/api/diagrams" && method === "GET") {
      const mine = ds.find("people", { member: me.id }, { limit: 500, order: "desc" }).map((row) => row.diagram);
      const rows = mine.length ? ds.find("diagrams", { key: { $in: mine } }, { limit: 500 }) : [];
      return Response.json(rows.map((d) => view(d, me)).sort((a, b) => b.changed - a.changed));
    }
    if (path === "/api/diagrams" && method === "POST") {
      const key = crypto.randomUUID().replaceAll("-", ""), title = name((await request.json()).title);
      ds.transaction((tx) => {
        tx.insert("diagrams", { key, title, owner: who, by: who.name, seq: 0, saved: 0, file: "", changed: Date.now() });
        tx.insert("people", { member: me.id, diagram: key });
      });
      return Response.json({ id: key });
    }

    const [, key, action = ""] = path.match(/^\/api\/diagrams\/([a-f0-9]{32})(?:\/(\w+))?$/) || [];
    const diagram = key && ds.findOne("diagrams", { key });
    if (!diagram) return bad("This diagram doesn't exist, or was deleted.", 404);

    // Anyone signed in who has the link can open and edit, like a shared document.
    if (!action && method === "GET") {
      if (!ds.findOne("people", { member: me.id, diagram: key })) ds.insert("people", { member: me.id, diagram: key });
      realtime.grant(me.id, channel(key), { ttlMs: 86_400_000 });
      return Response.json({ ...view(diagram, me), channel: channel(key), saved: diagram.saved, patches: since(ds, key, diagram.saved) });
    }
    if (action === "file" && method === "GET") {
      const file = diagram.file && s3.get(diagram.file);
      return new Response(file ? file.data : null, { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
    }
    if (action === "patches" && method === "GET") return Response.json(since(ds, key, Number(url.searchParams.get("after")) || 0));

    if (action === "patches" && method === "POST") {
      const { patch, from } = await request.json();
      const text = JSON.stringify(patch);
      if (!patch || !ID.test(from) || text.length > LIMIT) return bad("That change is too large to share", 413);
      const seq = ds.transaction((tx) => {
        const seq = tx.findOne("diagrams", { key }).seq + 1;
        tx.insert("patches", { diagram: key, seq, from, text });
        tx.update("diagrams", { id: diagram.id }, { $set: { seq, by: who.name, changed: Date.now() } });
        return seq;
      });
      // Big changes are fetched instead of broadcast.
      realtime.broadcast(channel(key), { seq, from, name: who.name, ...(text.length < INLINE ? { patch } : {}) });
      return Response.json({ seq });
    }
    // A full copy counts only if it includes every change so far.
    if (action === "file" && method === "PUT") {
      const seq = Number(url.searchParams.get("seq")), data = await request.arrayBuffer();
      if (!data.byteLength || data.byteLength > LIMIT) return bad("This diagram is too large to save", 413);
      if (seq !== diagram.seq || (seq === diagram.saved && seq > 0)) return Response.json({ kept: false });
      const file = `diagrams/${key}/${crypto.randomUUID()}`;
      s3.put(file, data, "application/octet-stream");
      const kept = ds.transaction((tx) => {
        const now = tx.findOne("diagrams", { key });
        if (!now || now.seq !== seq) return false;
        tx.update("diagrams", { id: now.id }, { $set: { file, saved: seq } });
        tx.delete("patches", { diagram: key, seq: { $lte: seq } });
        return true;
      });
      const stale = kept ? diagram.file : file;
      if (stale) s3.delete(stale);
      return Response.json({ kept });
    }
    if (action === "title" && method === "POST") {
      const title = name((await request.json()).title);
      ds.update("diagrams", { id: diagram.id }, { $set: { title } });
      realtime.broadcast(channel(key), { title });
      return Response.json({ title });
    }
    if (!action && method === "DELETE") {
      if (diagram.owner.id !== me.id) { ds.delete("people", { member: me.id, diagram: key }); return Response.json({ left: true }); }
      ds.transaction((tx) => { tx.delete("diagrams", { key }); tx.delete("patches", { diagram: key }); tx.delete("people", { diagram: key }); });
      if (diagram.file) s3.delete(diagram.file);
      return Response.json({ deleted: true });
    }
    return bad("Not found", 404);
  },
};

const name = (title) => String(title || "").trim().slice(0, 120) || "Untitled diagram";
const view = (d, me) => ({ id: d.key, title: d.title, owner: d.owner.name, mine: d.owner.id === me.id, by: d.by, changed: d.changed });
const since = (ds, diagram, after) => {
  const out = [];
  let cursor;
  do {
    const page = ds.find("patches", { diagram, seq: { $gt: after } }, { limit: 200, order: "asc", page: true, ...(cursor ? { cursor } : {}) });
    out.push(...page.rows);
    cursor = page.cursor;
  } while (cursor);
  return out.sort((a, b) => a.seq - b.seq).map(({ seq, from, text }) => ({ seq, from, patch: JSON.parse(text) }));
};
