# DLDR'26 intro
"Domain Expansion: Gathering of Saintly Intellectuals" (1080x1920, 30fps, 344 frames).

- `track.py`: hand landmarks for take IMG_5483 (needs `mediapipe==0.10.21`, Python 3.12) -> `hands.json`
- `intro.py render <worker> <workers>`: renders the frames
- `audio.py`: synthesises the sound design (`sfx.wav`)

Scripts expect a working folder holding `work/` (these files plus `bod.ttf`, Bodoni Moda 800),
`f83/` (IMG_5483 frames at 1080x1920) and `ph/d2`, `ph/d3` (Day 2 and Day 3 photos).
Footage and photos are not stored here because this repository is public.
