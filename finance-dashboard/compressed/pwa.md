# compressed/pwa.md
Config: client/vite.config.js (vite-plugin-pwa, registerType:'autoUpdate'), manifest.webmanifest auto-generated at build
Icons: client/public/{icon-192,icon-512,icon-maskable-512,apple-touch-icon}.png — placeholder monogram, generated via a dependency-free Node script (no image tool on this machine), swap before public launch
start_url: /dashboard (not /) — installed icon implies returning logged-in user; ProtectedRoute handles expired-session redirect to /login
Critical: NO runtimeCaching for /api/* — only app shell (JS/CSS/fonts/icons) precached via default globPatterns. Financial data must always be network-fresh.
Verify locally: dev mode (npm run dev) does NOT generate SW/manifest — use preview_start {name:"preview"} (added to .claude/launch.json, serves production build on :4173)
