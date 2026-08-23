import { defineConfig } from "vite";

export default defineConfig({
  cacheDir: ".cache/vite",
  server: {
    port: 5174,
    strictPort: true,
  },
});
