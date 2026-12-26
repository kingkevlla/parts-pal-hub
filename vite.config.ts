import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  // Use relative paths for Electron compatibility
  base: mode === 'production' ? './' : '/',
  server: {
    host: "::",
    port: 8080,
    headers: {
      // Helpful for OPFS in dev (harmless if not isolated). Note: not applied
      // on hosted lovable.app — AccessHandlePoolVFS does not require isolation.
      "Cross-Origin-Opener-Policy": "same-origin",
    },
  },
  optimizeDeps: {
    // wa-sqlite ships wasm + worker-style modules that break dep pre-bundling.
    exclude: ["wa-sqlite"],
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      strategies: "generateSW",
      filename: "sw.js",
      registerType: "autoUpdate",
      injectRegister: null,
      manifest: false,
      devOptions: { enabled: false },
      workbox: {
        // Cache every lazy page and SQLite WASM, not private API responses.
        globPatterns: ["**/*.{js,css,html,wasm,woff,woff2}"],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        navigateFallback: null,
        runtimeCaching: [
          {
            urlPattern: ({ request, url, sameOrigin }) =>
              request.mode === "navigate" && sameOrigin &&
              !/^\/~oauth(?:\/|$)/.test(url.pathname),
            handler: "NetworkFirst",
            options: {
              cacheName: "cashier-pages",
              networkTimeoutSeconds: 3,
              cacheableResponse: { statuses: [200] },
              precacheFallback: { fallbackURL: "index.html" },
            },
          },
          {
            urlPattern: ({ url, sameOrigin }) => sameOrigin &&
              /\/assets\/[^/]+-[a-zA-Z0-9_-]{8,}\.(?:js|css|wasm|woff2?)$/.test(url.pathname),
            handler: "CacheFirst",
            options: {
              cacheName: "cashier-assets",
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 250, maxAgeSeconds: 30 * 24 * 60 * 60 },
            },
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
}));
