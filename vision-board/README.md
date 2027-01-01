# Vision board

A private, passcode-protected website.

- `public/` is the page; `public/store.js` connects it to the API.
- `worker/index.js` is a Cloudflare Worker (`intentionality-and-grace`) with a D1 database (`vision-board`, tables in `worker/schema.sql`) bound as `DB`. It needs the `nodejs_compat` flag.
- `board.webdoclabs.cv` is a custom domain on the Cloudflare Pages project `vision-board-webdoclabs`, which only forwards to the Worker through a service binding (`BOARD`). DNS is at hola.cv: CNAME `board` to `vision-board-webdoclabs.pages.dev`.
- Worker secrets: `BOARD_PASSCODE`, `SESSION_SECRET`. Changing the passcode signs every device out.
- To update the page, set a temporary `DEPLOY_KEY` secret, `PUT` each file in `public/` to `/api/files/<name>` with `Authorization: Bearer <key>`, then delete the secret.

Goals, notes and photos live only in the database, never in this repository.
