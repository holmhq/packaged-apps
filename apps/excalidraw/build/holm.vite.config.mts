// Wraps Excalidraw's own Vite config. Upstream files are never edited: the two hosted
// services become Holm versions through aliases, and each text change below must match
// exactly once, so an upstream change stops the build instead of slipping through.
import path from "path";
import { defineConfig, mergeConfig, type Plugin } from "vite";
import upstream from "./vite.config.mts";

const here = (file: string) => path.resolve(__dirname, file);

const swap = (code: string, from: string | RegExp, to: string, where: string) => {
  const count = typeof from === "string" ? code.split(from).length - 1 : (code.match(new RegExp(from, "g")) || []).length;
  if (count !== 1) throw new Error(`${where}: expected one match for ${from}, found ${count}`);
  return code.replace(from, () => to);
};

const holm = (): Plugin => ({
  name: "holm",
  enforce: "pre",
  transform(code, id) {
    if (id.endsWith("/excalidraw-app/data/firebase.ts")) {
      const files = swap(code, "await fetch(`${url}?alt=media`)", "await holmFetchFile(prefix, id)", id);
      return `import { fetchFile as holmFetchFile } from "../holm-store";\n${swap(files, /const url = `https:\/\/firebasestorage[^`]*`;/, "", id)}`;
    }
    if (id.endsWith("/excalidraw/fonts/ExcalidrawFontFace.ts")) {
      return swap(code, /ASSETS_FALLBACK_URL = `[^;]*;/, "ASSETS_FALLBACK_URL = `${location.origin}/`;", id);
    }
    if (id.endsWith("/excalidraw-app/index.html")) {
      const quiet = swap(code, /<!-- 100% privacy friendly analytics -->[\s\S]*<!-- end LEGACY GOOGLE ANALYTICS -->/, "", id);
      return quiet.replace(/<link rel="(preconnect|canonical)"[^>]*>/g, "").replace(/<meta[^>]*https:\/\/excalidraw\.com[^>]*>/g, "");
    }
    return null;
  },
});

// Runs after Excalidraw's own HTML and font steps.
const CDN = "https://excalidraw.nyc3.cdn.digitaloceanspaces.com/oss/";
const local = (): Plugin => ({
  name: "holm-local",
  enforce: "post",
  transform(code, id) {
    return id.includes("/excalidraw/fonts/fonts.css") && code.includes(CDN) ? code.replaceAll(CDN, "/") : null;
  },
  generateBundle(_, bundle) {
    for (const file of Object.values(bundle)) {
      if (file.type !== "asset" || !/\.(html|css)$/.test(file.fileName)) continue;
      file.source = String(file.source).replaceAll(CDN, "/");
    }
  },
});

export default defineConfig(async (env) => {
  const base = await (upstream as any)(env);
  // The type checker and the public sitemap belong to upstream's own release process.
  base.plugins = base.plugins.flat(3).filter((p: any) => p && !/checker|sitemap/i.test(p.name || ""));
  return mergeConfig(base, {
    resolve: {
      alias: [
        { find: /^socket\.io-client$/, replacement: here("holm-live.ts") },
        { find: /^firebase\/(app|firestore|storage)$/, replacement: here("holm-store.ts") },
      ],
    },
    build: { sourcemap: false },
    plugins: [holm(), local()],
  });
});
