# Deeper Life Bible Church: 2026 recap film

`deeper-life-2026-recap.mp4` is 1920x1080, 5 min 22 s, with preaching from fourteen messages of the year. Facts and clip sources are in `SOURCES.md`.

The story: Uyo says "Calendar does not change life." The film asks "So what does?" and lets the year's messages answer.

To change it, edit the order, clips, captions and timings in `src/footage.py`, places and dates in `src/film.js`, or the full-colour scenes in `src/index.html`. Then in `src/`:

    npm i d3-geo esbuild playwright @fontsource/covered-by-your-grace @fontsource/vt323
    pip install numpy bpy
    python3 footage.py x                       # fetches and cuts the clips into ../work
    node vcr/tex.js                            # tape label and display
    mkdir vcr/f && python3 vcr/scene.py -- 0-157 8 67 $PWD/vcr/f
    ffmpeg -start_number 0 -i vcr/f/%04d.png -vf scale=1920:1080:flags=lanczos -q:v 2 -start_number 1 ../work/vcr/%04d.jpg
    PATH=node_modules/.bin:$PATH sh build.sh
    python3 music.py mix.wav ../work
    SECS=322.48 node render.js film silent.mp4
    ffmpeg -i silent.mp4 -i mix.wav -c:v copy -c:a aac -b:a 192k -movflags +faststart ../deeper-life-2026-recap.mp4

## Vertical cut

`deeper-life-2026-reel.mp4` (72 seconds, 1080x1920) uses `src/reel.html`, `reel.js` and `reel.json`. Render it with `PAGE=reel.html SIZE=1080x1920 SECS=72.48 node render.js film out.mp4`, and make its sound with `python music.py out.wav work_folder reel.json`.

## Full vertical version

`deeper-life-2026-recap-vertical.mp4` (1080x1920) is the whole film with the same timing and sound. The page switches to its tall layout when the window is taller than it is wide: `src/tall.css` holds the layout, and `src/tall-paths.json` holds the crop that follows the preacher in each clip (made by `tall-paths.py` from face positions). The tape intro is rendered separately with `TALL=1 python3 vcr/scene.py -- 0-157 10 66 folder`, scaled to 1080x1920 as `work/vcr-tall/0001.jpg` onwards. Then `SIZE=1080x1920 SECS=322.48 node render.js film silent.mp4`, joined to the same `mix.wav`.
