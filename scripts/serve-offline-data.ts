import type { Plugin } from "vite";
import { createReadStream, existsSync, statSync } from "node:fs";
import { extname, join, normalize, resolve, sep } from "node:path";

const MIME: Record<string, string> = {
  ".json": "application/json; charset=utf-8",
  ".geojson": "application/geo+json; charset=utf-8",
};

export function serveOfflineData(readyDir: string): Plugin {
  const root = resolve(readyDir);
  return {
    name: "serve-offline-data",
    configureServer(server) {
      server.middlewares.use("/offline-data", (req, res, next) => {
        let url = req.url?.split("?")[0] ?? "";
        if (url.startsWith("/offline-data")) url = url.slice("/offline-data".length);
        const relative = decodeURIComponent(url.replace(/^\/+/, ""));
        const target = normalize(join(root, relative));
        if (!target.startsWith(root + sep) && target !== root) {
          res.statusCode = 403;
          res.end("Forbidden");
          return;
        }
        if (!existsSync(target) || statSync(target).isDirectory()) {
          next();
          return;
        }
        res.setHeader("Content-Type", MIME[extname(target)] ?? "application/octet-stream");
        createReadStream(target).pipe(res);
      });
    },
  };
}
