// The part of socket.io-client that Excalidraw uses, over Holm's realtime channels.
// Listening is a WebSocket; sending is a small POST that the server passes on.
type Listener = (...args: any[]) => void;
type Wire = { t: string; from?: string; ids?: string[]; target?: string; joined?: string; m?: string; n?: number; of?: number; d?: string; iv?: string };

const CHUNK = 250_000;
const POINTER_GAP = 15; // ms per person present, so a full room sends no more than a small one
const HEARTBEAT = 15_000;

const encode = (buffer: ArrayBuffer | Uint8Array) => {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  let text = "";
  for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(text);
};
const decode = (text: string) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));

class HolmSocket {
  id = crypto.randomUUID().replaceAll("-", "");
  private listeners = new Map<string, Set<Listener>>();
  private ws: WebSocket | null = null;
  private room = "";
  private people: string[] = [];
  private following = "";
  private closed = false;
  private started = false;
  private retry = 0;
  private timer = 0;
  private queue: Promise<unknown> = Promise.resolve();
  private waiting = new Map<string, () => Promise<unknown>>();
  private volatileBusy = false;
  private pieces = new Map<string, string[]>();
  private leave = () => navigator.sendBeacon("/api/live/leave", JSON.stringify({ room: this.room, id: this.id }));

  constructor() {
    window.addEventListener("pagehide", this.leave);
    setTimeout(() => this.connect(), 0);
  }

  on(event: string, listener: Listener) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(listener);
    return this;
  }
  once(event: string, listener: Listener) {
    const wrapped = (...args: any[]) => {
      this.listeners.get(event)?.delete(wrapped);
      listener(...args);
    };
    (wrapped as any).original = listener;
    return this.on(event, wrapped);
  }
  off(event: string, listener?: Listener) {
    if (!listener) this.listeners.delete(event);
    else this.listeners.get(event)?.forEach((item) => (item === listener || (item as any).original === listener) && this.listeners.get(event)!.delete(item));
    return this;
  }
  private fire(event: string, ...args: any[]) {
    [...(this.listeners.get(event) || [])].forEach((listener) => listener(...args));
  }

  emit(event: string, ...args: any[]) {
    if (event === "join-room") {
      this.room = args[0];
      this.listen(this.room);
    } else if (event === "server-broadcast") {
      const [room, data, iv] = args;
      this.queue = this.queue.then(() => this.send(room, data, iv)).catch(() => {});
    } else if (event === "server-volatile-broadcast") {
      const [room, data, iv] = args;
      // Only the newest pointer position matters, so older unsent ones are dropped.
      this.waiting.set(room, () => this.send(room, data, iv));
      this.flushVolatile();
    } else if (event === "user-follow") {
      const target = args[0].userToFollow.socketId;
      const on = args[0].action === "FOLLOW";
      if (this.following && this.following !== target) this.unlisten(`follow@${this.following}`);
      this.following = on ? target : "";
      on ? this.listen(`follow@${target}`) : this.unlisten(`follow@${target}`);
      this.post("follow", { room: this.room, id: this.id, target, on });
    }
    return this;
  }

  private async flushVolatile() {
    if (this.volatileBusy) return;
    this.volatileBusy = true;
    while (this.waiting.size && !this.closed) {
      const jobs = [...this.waiting.values()];
      this.waiting.clear();
      await Promise.all(jobs.map((job) => job().catch(() => {})));
      await new Promise((resolve) => setTimeout(resolve, Math.max(60, POINTER_GAP * this.people.length)));
    }
    this.volatileBusy = false;
  }

  private async send(room: string, data: ArrayBuffer, iv: Uint8Array) {
    const text = encode(data);
    const of = Math.max(1, Math.ceil(text.length / CHUNK));
    const m = of > 1 ? crypto.randomUUID() : undefined;
    for (let n = 0; n < of; n++) {
      await this.post("send", { room, from: this.id, d: text.slice(n * CHUNK, (n + 1) * CHUNK), iv: encode(iv), ...(m ? { m, n, of } : {}) });
    }
  }

  private async post(action: string, body: unknown) {
    const response = await fetch(`/api/live/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    if (!response.ok) throw new Error(`${action} answered ${response.status}`);
    return response.json();
  }

  private channel = (room: string) => `room-${room.replace("@", "-")}`;
  private wire(message: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(message));
  }
  private listen(room: string) {
    this.wire({ type: "subscribe", channel: this.channel(room) });
  }
  private unlisten(room: string) {
    this.wire({ type: "unsubscribe", channel: this.channel(room) });
  }

  private connect() {
    if (this.closed) return;
    const ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/_ws`);
    this.ws = ws;
    ws.onopen = () => {
      this.retry = 0;
      if (this.started) {
        this.listen(this.room);
        if (this.following) this.listen(`follow@${this.following}`);
      } else {
        this.started = true;
        this.fire("init-room");
      }
    };
    ws.onmessage = (event) => {
      for (const line of String(event.data).split("\n")) if (line) this.receive(JSON.parse(line));
    };
    ws.onclose = () => {
      clearInterval(this.timer);
      if (this.closed) return;
      if (!this.started) this.fire("connect_error", new Error("Live updates are unavailable"));
      setTimeout(() => this.connect(), Math.min(10_000, 500 * 2 ** this.retry++));
    };
  }

  private async receive(message: any) {
    if (message.type === "ping") this.wire({ type: "pong" });
    if (message.type === "subscribed" && message.channel === this.channel(this.room)) {
      const again = this.people.length > 0;
      const { ids } = await this.post("join", { room: this.room, id: this.id });
      this.setPeople(ids);
      if (ids.length === 1 && !again) this.fire("first-in-room");
      if (again) this.fire("new-user", this.id); // after a dropped connection, send our whole drawing again
      clearInterval(this.timer);
      this.timer = window.setInterval(async () => this.setPeople((await this.post("here", { room: this.room, id: this.id })).ids), HEARTBEAT);
    }
    if (message.type !== "message") return;
    const data = message.data as Wire;
    if (data.t === "people") {
      this.setPeople(data.ids!);
      if (data.joined && data.joined !== this.id) this.fire("new-user", data.joined);
    }
    if (data.t === "followers" && data.target === this.id) this.fire("user-follow-room-change", data.ids);
    if (data.t === "data" && data.from !== this.id) {
      let text = data.d!;
      if (data.m) {
        const held = this.pieces.get(data.m) || [];
        held[data.n!] = text;
        this.pieces.set(data.m, held);
        if (held.filter(Boolean).length < data.of!) return;
        this.pieces.delete(data.m);
        text = held.join("");
      }
      this.fire("client-broadcast", decode(text).buffer, decode(data.iv!));
    }
  }

  private setPeople(ids: string[]) {
    if (!ids.includes(this.id)) ids = [...ids, this.id];
    if (ids.join() === this.people.join()) return;
    this.people = ids;
    this.fire("room-user-change", ids);
  }

  close() {
    this.closed = true;
    clearInterval(this.timer);
    window.removeEventListener("pagehide", this.leave);
    if (this.room) this.leave();
    this.ws?.close();
  }
}

export default (_url: string, _options?: unknown) => new HolmSocket();
