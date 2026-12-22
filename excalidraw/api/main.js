// The server Excalidraw needs: share links, saved rooms, pictures and live updates.
// Drawings arrive encrypted. The key stays in the link, so this server cannot read them.
const PART_LIMIT = 800 * 1024, MAX_PARTS = 24, SEEN_MS = 40_000;
const ID = /^[a-f0-9]{32}$/, ROOM = /^[a-f0-9]{20}$/, FOLLOW = /^follow@[a-f0-9]{32}$/;
const FILE = /^files\/(rooms|shareLinks)\/[A-Za-z0-9_-]{1,64}\/[A-Za-z0-9_-]{1,80}$/;
const bad = (error = "Bad request", status = 400) => Response.json({ error }, { status });
const channel = (room) => `room-${room.replace("@", "-")}`;

export default {
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname, method = request.method;
    const { kv, ds, s3 } = env.holm.app, live = env.holm.realtime;

    // Share links: one encrypted drawing, read back by its id.
    if (path === "/api/v2/post/" && method === "POST") {
      const data = await request.arrayBuffer();
      if (!data.byteLength) return bad();
      const id = crypto.randomUUID().replaceAll("-", "");
      s3.put(`links/${id}`, data, "application/octet-stream");
      return Response.json({ id });
    }
    const link = path.match(/^\/api\/v2\/([a-f0-9]{32})$/)?.[1];
    if (link && method === "GET") return bytes(s3.get(`links/${link}`));

    // Larger things travel in parts, because a node takes 1 MiB per request by default.
    const part = path.match(/^\/api\/live\/part\/([a-f0-9]{32})\/(\d{1,2})$/);
    if (part && +part[2] < MAX_PARTS) {
      const key = `parts/${part[1]}/${+part[2]}`;
      if (method === "GET") return bytes(s3.get(key));
      if (method === "PUT") {
        const data = await request.arrayBuffer();
        if (!data.byteLength || data.byteLength > PART_LIMIT) return bad("Too large", 413);
        if (s3.get(key)) return bad("Already saved", 409);
        s3.put(key, data, "application/octet-stream");
        return Response.json({ ok: true });
      }
    }
    const whole = ({ token, parts }) => ID.test(token) && Number.isInteger(parts) && parts > 0 && parts <= MAX_PARTS && !!s3.get(`parts/${token}/${parts - 1}`);

    if (path === "/api/live/scene" && method === "GET") {
      const saved = ds.findOne("scenes", { room: url.searchParams.get("room") || "" });
      return saved ? Response.json({ rev: saved.rev, version: saved.version, token: saved.token, parts: saved.parts }) : bad("Not found", 404);
    }
    if (path === "/api/live/file" && method === "GET") {
      const saved = ds.findOne("files", { path: url.searchParams.get("path") || "" });
      return saved ? Response.json({ token: saved.token, parts: saved.parts }) : bad("Not found", 404);
    }
    if (!path.startsWith("/api/live/") || method !== "POST") return path.startsWith("/api/") ? bad("Not found", 404) : env.holm.web.fetch(request);

    let body;
    try { body = JSON.parse(await request.text()); } catch { return bad(); }

    if (path === "/api/live/scene") {
      if (!ROOM.test(body.room) || !Number.isInteger(body.rev) || !whole(body)) return bad();
      const next = { room: body.room, rev: body.rev + 1, version: Number(body.version) || 0, token: body.token, parts: body.parts };
      const before = ds.transaction((tx) => {
        const saved = tx.findOne("scenes", { room: body.room });
        if ((saved?.rev || 0) !== body.rev) return false;
        if (saved) tx.update("scenes", { id: saved.id }, { $set: next });
        else tx.insert("scenes", next);
        return saved || true;
      });
      const stale = before === false ? body : before === true ? null : before;
      for (let n = 0; stale && n < stale.parts; n++) s3.delete(`parts/${stale.token}/${n}`);
      return before === false ? bad("Changed meanwhile", 409) : Response.json({ rev: next.rev });
    }
    if (path === "/api/live/file") {
      if (!FILE.test(body.path) || !whole(body)) return bad();
      if (!ds.findOne("files", { path: body.path })) ds.insert("files", { path: body.path, token: body.token, parts: body.parts });
      return Response.json({ ok: true });
    }

    // Live rooms. Who is here is a short-lived note each browser renews.
    if (path === "/api/live/send") {
      if (!(ROOM.test(body.room) || FOLLOW.test(body.room)) || !ID.test(body.from) || typeof body.d !== "string") return bad();
      const { from, d, iv, m, n, of } = body;
      live.broadcast(channel(body.room), { t: "data", from, d, iv, ...(m ? { m, n, of } : {}) });
      return Response.json({ ok: true });
    }
    if (!ROOM.test(body.room) || !ID.test(body.id)) return bad();
    const here = `here:${body.room}:`;
    const names = (prefix) => kv.list(prefix).map((item) => (typeof item === "string" ? item : item.key).slice(prefix.length)).sort();
    if (path === "/api/live/join" || path === "/api/live/here") {
      kv.set(here + body.id, 1, SEEN_MS);
      const ids = names(here);
      if (path.endsWith("join")) live.broadcast(channel(body.room), { t: "people", ids, joined: body.id });
      return Response.json({ ids });
    }
    if (path === "/api/live/leave") {
      kv.delete(here + body.id);
      live.broadcast(channel(body.room), { t: "people", ids: names(here) });
      return Response.json({ ok: true });
    }
    if (path === "/api/live/follow" && ID.test(body.target)) {
      const prefix = `follow:${body.target}:`;
      if (body.on) kv.set(prefix + body.id, 1, 3_600_000); else kv.delete(prefix + body.id);
      const present = names(here);
      live.broadcast(channel(body.room), { t: "followers", target: body.target, ids: names(prefix).filter((id) => present.includes(id)) });
      return Response.json({ ok: true });
    }
    return bad("Not found", 404);
  },
};

function bytes(file) {
  return file
    ? new Response(file.data, { headers: { "Content-Type": "application/octet-stream", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=31536000, immutable" } })
    : bad("Not found", 404);
}
