import { defineConfig } from "vite";
import { resolve } from "node:path";
import { serveOfflineData } from "./scripts/serve-offline-data";

export default defineConfig({
  cacheDir: ".cache/vite",
  plugins: [serveOfflineData(resolve("data/ready"))],
  server: {
    port: 5174,
    strictPort: true,
  },
});
