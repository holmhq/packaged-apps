// The few firebase calls Excalidraw makes, kept on the app's own server.
// Everything arrives here already encrypted; the key never leaves the browser's address bar.
const PART = 700 * 1024; // a Holm node accepts 1 MiB per request by default

const api = async (path: string, init?: RequestInit) => {
  const response = await fetch(path, init);
  if (!response.ok && response.status !== 404 && response.status !== 409) throw new Error(`${path.split("?")[0]} answered ${response.status}`);
  return response;
};
const post = (path: string, body: unknown) =>
  api(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

const upload = async (bytes: Uint8Array) => {
  const token = crypto.randomUUID().replaceAll("-", "");
  const parts = Math.max(1, Math.ceil(bytes.length / PART));
  for (let n = 0; n < parts; n++) {
    await api(`/api/live/part/${token}/${n}`, { method: "PUT", body: bytes.slice(n * PART, (n + 1) * PART) });
  }
  return { token, parts };
};

const download = async ({ token, parts }: { token: string; parts: number }) => {
  const pieces = await Promise.all(
    Array.from({ length: parts }, async (_, n) => {
      const response = await api(`/api/live/part/${token}/${n}`);
      if (!response.ok) throw new Error("A saved piece is missing");
      return new Uint8Array(await response.arrayBuffer());
    }),
  );
  const out = new Uint8Array(pieces.reduce((sum, piece) => sum + piece.length, 0));
  let at = 0;
  for (const piece of pieces) {
    out.set(piece, at);
    at += piece.length;
  }
  return out;
};

export class Bytes {
  constructor(private bytes: Uint8Array) {}
  static fromUint8Array(bytes: Uint8Array) {
    return new Bytes(bytes);
  }
  toUint8Array() {
    return this.bytes;
  }
}

// firebase/app
export const initializeApp = (_config: unknown) => ({});

// firebase/firestore: one encrypted scene per room, changed only by the version that read it.
export const getFirestore = (_app: unknown) => ({});
export const doc = (_store: unknown, _collection: string, room: string) => ({ room });
type Ref = { room: string };

const read = async ({ room }: Ref) => {
  const response = await api(`/api/live/scene?room=${room}`);
  const saved = response.ok ? await response.json() : null;
  if (!saved) return { rev: 0, exists: () => false, data: () => undefined };
  const bytes = await download(saved);
  const data = { sceneVersion: saved.version, iv: new Bytes(bytes.slice(0, 12)), ciphertext: new Bytes(bytes.slice(12)) };
  return { rev: saved.rev as number, exists: () => true, data: () => data };
};
export const getDoc = read;

export const runTransaction = async <T>(_store: unknown, work: (tx: any) => Promise<T>): Promise<T> => {
  for (let attempt = 0; attempt < 6; attempt++) {
    let rev = 0;
    let staged: { ref: Ref; data: any } | null = null;
    const stage = (ref: Ref, data: any) => {
      staged = { ref, data };
    };
    const result = await work({
      get: async (ref: Ref) => {
        const snapshot = await read(ref);
        rev = snapshot.rev;
        return snapshot;
      },
      set: stage,
      update: stage,
    });
    if (!staged) return result;
    const { ref, data } = staged as { ref: Ref; data: any };
    const iv = data.iv.toUint8Array();
    const ciphertext = data.ciphertext.toUint8Array();
    const bytes = new Uint8Array(12 + ciphertext.length);
    bytes.set(iv, 0);
    bytes.set(ciphertext, 12);
    const response = await post("/api/live/scene", { room: ref.room, rev, version: data.sceneVersion, ...(await upload(bytes)) });
    if (response.ok) return result;
    await new Promise((resolve) => setTimeout(resolve, 100 + Math.random() * 300));
  }
  throw new Error("Someone else kept saving this drawing. Try again.");
};

// firebase/storage: pictures inside a drawing.
export const getStorage = (_app: unknown) => ({});
export const ref = (_storage: unknown, path: string) => ({ path: path.replace(/^\//, "") });
export const uploadBytes = async ({ path }: { path: string }, bytes: Uint8Array, _options?: unknown) => {
  await post("/api/live/file", { path, ...(await upload(bytes)) });
};
export const fetchFile = async (prefix: string, id: string) => {
  const response = await api(`/api/live/file?path=${encodeURIComponent(`${prefix.replace(/^\//, "")}/${id}`)}`);
  return response.ok ? new Response(await download(await response.json())) : new Response(null, { status: 404 });
};
