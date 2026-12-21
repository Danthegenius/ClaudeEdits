// Bundles intro.js (with three.js) into site/intro.js.
// Usage: node intro-src/build.mjs <dir containing node_modules with three + esbuild>
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';
const here = path.dirname(fileURLToPath(import.meta.url));
const mods = path.resolve(process.argv[2] || here, 'node_modules');
const require = createRequire(path.join(mods, 'x.js'));
const esbuild = require('esbuild');
await esbuild.build({
  entryPoints: [path.join(here, 'intro.js')],
  outfile: path.join(here, '..', 'site', 'intro.js'),
  bundle: true, minify: true, format: 'iife', globalName: 'FEIntro',
  target: ['es2018'], nodePaths: [mods], legalComments: 'none',
});
console.log('built site/intro.js');
