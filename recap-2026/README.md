# Deeper Life Bible Church: 2026 recap video

`deeper-life-2026-recap.mp4` is 1920x1080, 2 min 10 s, with music. Facts are listed in `SOURCES.md`.

To change it, edit the text in `src/index.html` (full-colour scenes) or the `stops` list in `src/film.js` (map), then in `src/`:

    npm i d3-geo esbuild playwright && PATH=node_modules/.bin:$PATH sh build.sh
    python3 music.py score.wav            # needs numpy
    node render.js film silent.mp4
    ffmpeg -i silent.mp4 -i score.wav -c:v copy -c:a aac -b:a 256k -movflags +faststart ../deeper-life-2026-recap.mp4
