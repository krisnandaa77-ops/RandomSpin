# Spin Random Winner

Doorprize app for Cellular World events: an admin panel to prepare an event and a full-screen stage to draw the winners. React and Vite, no UI framework. The panel follows `design.md`. How to use it is in `guide book/`.

## Two builds

| | Local | Online |
| --- | --- | --- |
| Address | spin-random-winner.vercel.app | spinthewinner.site |
| Build | `npm run build` → `dist` | `npm run build:online` → `dist-online` |
| Data | in the browser | MySQL, through `server/api` (PHP 8) |
| Sharing with operators | no | yes |

`CLOUD` in `src/cloud/config.js` tells the two apart. `npm run dev` runs the local one.

## Online version

- `server/api/index.php` is the only entry point; `server/.htaccess` sends `/api` and `/media` to it.
- The web root holds the contents of `dist-online` plus `server/`. `npm run deploy:online` builds and uploads both; it reads the FTP login from a file outside this repository.
- Where FTP is blocked, the hosting can pull the same files from the `hostinger` branch, which `.github/workflows/hostinger.yml` refreshes after every push to `main`.
- Database credentials and uploads live **next to** the web root (`spin-config.php`, `spin-media/`), so a deploy never touches them. They never belong in this repository.
- `src/cloud/sync.js` sends changes entry by entry, keeps unsent ones in localStorage, and asks for news every two seconds. Only one screen can hold the turn to draw.
