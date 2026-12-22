# Faith & Ernest — wedding memories

Static site. Publish this `site/` folder (Netlify: base directory `site`, no build command).

- `data.js` — list of photos per chapter (generated), plus `videos` and `guests` (empty for now)
- `audio/song.mp3` — background song; the music button only appears once this file exists
- `video/` — compressed clips (add entries to `videos` in data.js)

## Cinematic opening

`intro.js` is the 3D opening: a well of photos, the camera sinks down it, then a few memories float forward with captions. It loads only after "Tap to begin" and is skipped on phones without WebGL or with reduced motion turned on. "Skip intro" is always available.

It is built from `intro-src/intro.js` with three.js bundled in:

    npm i three esbuild        # in any folder
    node intro-src/build.mjs <that folder>

## Wishes and hearts

Guests can leave a wish (section "Wishes for the Couple") and send a heart to any photo or video
(tap the heart, or double-tap a photo in the full-screen viewer). Both are saved by two small Netlify
Functions in `netlify/functions/` using Netlify Blobs, so they only work on the Netlify site, not in
a plain file preview. Nothing to set up beyond connecting the repo to Netlify.

Removing a wish: in Netlify, go to Site configuration → Environment variables, add `ADMIN_KEY` with a
long secret phrase of your own, and redeploy. Then open `https://<your-site>/?admin=<that phrase>` once on
your phone; every wish shows a "Remove" button on that phone from then on.
