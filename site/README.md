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
