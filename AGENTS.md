# Project architecture

- Offline page loading uses vite-plugin-pwa generateSW, registered only through src/lib/offlinePages.ts on published top-level web pages; preview/dev must never retain the app worker, to avoid stale previews.
- Page caching stores the app shell and bundled assets only; shop data stays in the existing SQLite store, to keep page loading separate from sale synchronization.