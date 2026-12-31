"""Crop windows for the full vertical film: per clip, a list of shots, each following the preacher or holding still.
usage: python tall-paths.py detections_folder   (one json of [frame, x, y] per clip)"""
import json
import os
import sys

import numpy as np
from scipy.ndimage import gaussian_filter1d, median_filter

DET = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(__file__))
FPS, ASPECT = 25, 1080 / 1130
TL = json.load(open(f'{HERE}/timeline.json'))
# clip: [first frame, top, height, centre x or None to follow him]. Heights stop above the broadcast banners.
SHOTS = {
    'uyo': [[1, 4, 646, None]],
    'ph': [[1, 8, 720, None], [345, 0, 930, 980]],
    'bori': [[1, 45, 735, None], [227, 40, 760, 960]],
    'ahoada': [[1, 10, 745, None], [36, 10, 745, None]],
    'thai': [[1, 180, 472, 500]],
    'ondo': [[1, 5, 635, None], [298, 5, 635, 900]],
    'easter': [[1, 40, 570, 1115]],
    'faithful': [[1, 8, 700, None], [36, 8, 700, 888], [51, 60, 900, 764], [166, 235, 560, 715]],
    'abuja': [[1, 60, 800, 1010]],
    'gboko': [[1, 10, 690, None], [94, 10, 690, None]],
    'otukpo': [[1, 10, 700, None], [13, 10, 700, 940], [73, 10, 700, None]],
    'ota': [[1, 10, 760, None]],
    'sekou': [[1, 20, 720, None], [37, 20, 720, None], [98, 0, 1060, 930], [287, 170, 900, 680]],
    'december': [[1, 15, 765, None], [183, 15, 765, None]],
}
LEFT = dict(gboko=440, bori=436)  # keeps the crop clear of a logo
out = {}
for e in TL:
    if e['kind'] != 'clip':
        continue
    k, n = e['id'], int(round(e['d'] * FPS)) + 2
    path = np.zeros(n)
    shots = SHOTS[k]
    for q, (a, top, h, cx) in enumerate(shots):
        b = shots[q + 1][0] if q + 1 < len(shots) else n + 1
        w = h * ASPECT
        if cx is None:
            d = np.array([p[:2] for p in json.load(open(f'{DET}/{k}.json')) if a <= p[0] < b], float)
            x = median_filter(d[:, 1], min(9, len(d)), mode='nearest')
            c = gaussian_filter1d(np.interp(np.arange(a, b), d[:, 0], x), 14, mode='nearest')
        else:
            c = np.full(b - a, float(cx))
        path[a - 1:b - 1] = np.clip(c - w / 2, LEFT.get(k, 0), 1920 - w)
    out[k] = dict(shots=[[a, y, h] for a, y, h, _ in shots], x=[round(float(v), 1) for v in path])
json.dump(out, open(f'{HERE}/tall-paths.json', 'w'), separators=(',', ':'))
