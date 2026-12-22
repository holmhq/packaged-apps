const $ = (id) => document.getElementById(id);
const api = async (path, options) => { const r = await fetch(path, options); if (!r.ok) throw new Error((await r.json()).error); return r.json(); };
const me = await api("/api/me?back=/");
if (me.login) {
  $("hello").hidden = false;
  $("login").href = me.login;
} else {
  $("home").hidden = false;
  const account = Object.assign(document.createElement("a"), { href: me.account, textContent: me.name });
  const out = Object.assign(document.createElement("button"), { textContent: "Sign out" });
  out.onclick = async () => { await fetch(me.logout, { method: "POST", headers: { accept: "application/json" } }); location.reload(); };
  $("who").append(account, out);
  $("new").onclick = async () => { location.href = `/open?id=${(await api("/api/diagrams", { method: "POST", body: JSON.stringify({}) })).id}`; };
  show();
}

async function show() {
  const rows = await api("/api/diagrams");
  $("empty").hidden = rows.length > 0;
  $("list").replaceChildren(...rows.map((d) => {
    const li = document.createElement("li"), a = document.createElement("a"), b = document.createElement("button");
    a.href = `/open?id=${d.id}`;
    a.append(Object.assign(document.createElement("strong"), { textContent: d.title }), Object.assign(document.createElement("small"), { textContent: `${ago(d.changed)}, by ${d.by}` }));
    b.textContent = d.mine ? "Delete" : "Remove";
    b.setAttribute("aria-label", `${b.textContent} ${d.title}`);
    b.onclick = async () => { if (confirm(d.mine ? `Delete "${d.title}"? Everyone with the link loses it.` : `Remove "${d.title}" from your list? The link still works.`)) { await api(`/api/diagrams/${d.id}`, { method: "DELETE" }); show(); } };
    li.append(a, b);
    return li;
  }));
}

function ago(time) {
  const minutes = Math.round((time - Date.now()) / 60000), f = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  if (minutes > -1) return "Just now";
  const text = minutes > -60 ? f.format(minutes, "minute") : minutes > -1440 ? f.format(Math.round(minutes / 60), "hour") : f.format(Math.round(minutes / 1440), "day");
  return text[0].toUpperCase() + text.slice(1);
}
