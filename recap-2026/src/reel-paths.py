"""Turn face detections (one json of [frame, x, y] per clip) into smooth crop paths for the vertical cut.
usage: python reel-paths.py detections_folder work_folder"""
import json, os, sys
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d, median_filter

DET, WORK = sys.argv[1:3]
HERE = os.path.dirname(os.path.abspath(__file__))
N = dict(uyo=315, gboko=315, otukpo=191, ota=253, easter=253, december=565)
# top and height of each crop: tall enough for head and chest, above the broadcast banners
Y = dict(uyo=(4, 646), gboko=(10, 690), otukpo=(10, 700), ota=(10, 760), easter=(40, 570), december=(15, 765))
out = {}
for k, n in N.items():
    y, h = Y[k]
    w = h * 1080 / 1130
    if k == 'easter':
        c = np.full(n, 1115.0)
    else:
        d = np.array(json.load(open(f'{DET}/{k}.json')))
        a, b = int(d[0, 0]), int(d[-1, 0])
        t = [cv2.resize(cv2.imread(f'{WORK}/{k}/{i:04d}.jpg', 0), (96, 54)).astype(float) for i in range(a, b + 1)]
        df = np.array([abs(q - p).mean() for p, q in zip(t, t[1:])])
        cuts = [a + i + 1 for i in range(len(df)) if df[i] > 12 and df[i] > 4 * np.median(df[max(0, i - 8):i + 9])]
        print(k, 'cuts', cuts)
        c = np.zeros(n)
        e = [1] + cuts + [n + 1]
        for p, q in zip(e, e[1:]):
            m = d[(d[:, 0] >= p) & (d[:, 0] < q)]
            if len(m) == 0:
                c[p - 1:q - 1] = 960
                continue
            x = median_filter(m[:, 1].astype(float), min(7, len(m)), mode='nearest')
            c[p - 1:q - 1] = gaussian_filter1d(np.interp(np.arange(p, q), m[:, 0], x), 16, mode='nearest')
    x = np.clip(c - w / 2, 440 if k == 'gboko' else 0, 1920 - w)  # 440 clears Gboko's logo
    out[k] = dict(y=y, h=h, x=[round(float(v), 1) for v in x])
json.dump(out, open(f'{HERE}/reel-paths.json', 'w'), separators=(',', ':'))
