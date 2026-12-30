#!/bin/sh
# needs: npm i d3-geo esbuild (NODE_PATH pointing at them if installed elsewhere)
esbuild film.js --bundle --minify --charset=utf8 --log-level=warning --outfile=film.bundle.js
