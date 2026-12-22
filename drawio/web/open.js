// Connects the untouched draw.io editor to this server through its embed messages.
// Everyone must start a new diagram from the same page, or one person's patches won't fit another's.
const BLANK = '<mxfile><diagram id="page-1" name="Page-1"><mxGraphModel grid="1" page="1"><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel></diagram></mxfile>';
const $ = (id) => document.getElementById(id);
const id = new URLSearchParams(location.search).get("id") || "";
const self = crypto.randomUUID().replaceAll("-", "");
const editor = $("editor"), status = (text) => { $("status").textContent = text; };
const base = `/api/diagrams/${id}`;
const api = async (path, options) => {
  const r = await fetch(path, options);
  if (!r.ok) throw Object.assign(new Error((await r.json().catch(() => ({}))).error || "The server didn't answer"), { status: r.status });
  return r.json();
};
const stop = (text) => { editor.hidden = true; $("problem").hidden = false; $("problem").textContent = text; };

const me = await api(`/api/me?back=${encodeURIComponent(location.pathname + location.search)}`);
if (me.login) location.replace(me.login);
else start().catch((error) => stop(error.message));

async function start() {
  const diagram = await api(base);
  let seq = diagram.saved;   // the last numbered change this editor has
  let pending = [];          // our changes the server hasn't numbered yet
  let sending = false, ready = false, saveTimer = 0, retry = 0, xml = BLANK, dirty = false, asked = 0;
  const held = new Map();    // changes that arrived early

  const title = (text) => { $("title").value = text; document.title = `${text} · Diagrams`; };
  title(diagram.title);
  $("title").disabled = false;
  $("title").onchange = () => api(`${base}/title`, { method: "POST", body: JSON.stringify({ title: $("title").value }) }).then((r) => title(r.title));
  $("share").onclick = async () => { await navigator.clipboard.writeText(location.href); $("share").textContent = "Link copied"; setTimeout(() => { $("share").textContent = "Copy link"; }, 1600); };

  const tell = (message) => editor.contentWindow.postMessage(JSON.stringify(message), location.origin);
  const apply = (patch) => tell({ action: "patch", patch });

  // Numbered changes are applied in order. Ours that are still waiting go back on top, so
  // every browser ends up with the same result.
  const take = ({ seq: n, from, patch }) => {
    if (n <= seq) return;
    held.set(n, { from, patch });
    while (held.has(seq + 1)) {
      const next = held.get(seq + 1);
      if (next.from !== self && !next.patch) return catchUp();
      held.delete(++seq);
      if (next.from === self) pending.shift();
      else { apply(next.patch); pending.forEach(apply); }
    }
    if (held.size) catchUp();
  };
  let catching = false;
  const catchUp = async () => {
    if (catching) return;
    catching = true;
    try { const missed = await api(`${base}/patches?after=${seq}`); held.clear(); missed.forEach(take); }
    catch (error) { if (error.status === 404) stop(error.message); }
    finally { catching = false; }
  };

  const send = async () => {
    if (sending) return;
    sending = true;
    let wait = 500;
    while (pending.length) {
      const patch = pending[0];
      try {
        const { seq: n } = await api(`${base}/patches`, { method: "POST", body: JSON.stringify({ patch, from: self }) });
        wait = 500;
        if (n > seq) take({ seq: n, from: self });
        while (pending[0] === patch) await new Promise((r) => setTimeout(r, 30)); // earlier changes are still arriving
      } catch (error) {
        if (error.status === 404 || error.status === 413) return stop(error.message);
        status("Offline. Your changes are kept in this tab.");
        await new Promise((r) => setTimeout(r, wait = Math.min(wait * 2, 10000)));
      }
    }
    sending = false;
    dirty = true;
    status("Saved");
    later();
  };

  // Once things are quiet, save a full copy so the next person opens it faster.
  const later = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => {
    if (!dirty || pending.length) return;
    asked = seq;
    tell({ action: "export", format: "xml" });
  }, 1500 + Math.random() * 1000); };
  const save = async (text) => {
    const at = asked; // the copy holds exactly the changes we had when we asked for it
    if (pending.length || at !== seq) return later();
    const body = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
    if (pending.length || at !== seq) return later();
    dirty = false;
    await api(`${base}/file?seq=${at}`, { method: "PUT", body }).catch((error) => status(error.message));
  };

  const listen = () => {
    const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/_ws`);
    ws.onopen = () => ws.send(JSON.stringify({ type: "subscribe", channel: diagram.channel }));
    ws.onmessage = ({ data }) => data.split("\n").filter(Boolean).map((line) => JSON.parse(line)).forEach((m) => {
      if (m.type === "ping") ws.send('{"type":"pong"}');
      if (m.type === "subscribed") { retry = 0; catchUp(); }
      if (m.type !== "message" || m.channel !== diagram.channel) return;
      if (m.data.title) title(m.data.title);
      if (m.data.seq) { take(m.data); if (m.data.from !== self) status(`${m.data.name} is editing`); }
    });
    ws.onclose = () => setTimeout(async () => { await api(base).catch(() => {}); listen(); }, Math.min(10000, 500 * 2 ** retry++));
  };

  addEventListener("message", (event) => {
    if (event.source !== editor.contentWindow || event.origin !== location.origin) return;
    let m;
    try { m = JSON.parse(event.data); } catch { return; }
    if (m.event === "init") {
      tell({ action: "load", xml, autosave: 1, diffSync: { patchOnly: true }, title: diagram.title, modified: 0 });
    } else if (m.event === "load" && !ready) {
      ready = true;
      diagram.patches.forEach(take);
      listen();
      status("");
    } else if (m.event === "autosave" && m.patch) {
      pending.push(m.patch);
      status("Saving…");
      send();
    } else if (m.event === "export" && m.xml) save(m.xml);
  });
  addEventListener("beforeunload", (event) => { if (pending.length) event.preventDefault(); });

  const file = await fetch(`${base}/file`);
  if (!file.ok) throw new Error("The saved diagram couldn't be read");
  const bytes = await file.arrayBuffer();
  if (bytes.byteLength) xml = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
  status("Opening…");
  const dark = matchMedia("(prefers-color-scheme: dark)").matches ? 1 : 0;
  editor.src = `/editor/index.html?embed=1&proto=json&stealth=1&spin=1&libraries=1&noSaveBtn=1&noExitBtn=1&saveAndExit=0&pages=1&dark=${dark}`;
}
