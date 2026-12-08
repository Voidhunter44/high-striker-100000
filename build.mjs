// Builds the game into docs/: the game's own modules compiled one-to-one from src/,
// plus a single bundled copy of PixiJS in docs/lib/.
import { execSync } from 'node:child_process';
import { build, transform } from 'esbuild';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

rmSync('docs', { recursive: true, force: true });
execSync('npx tsc -p tsconfig.build.json', { stdio: 'inherit' });

mkdirSync('docs/lib', { recursive: true });
// The game picks WebGL, so the WebGPU renderer is swapped for an empty stub.
const skipWebGPU = {
  name: 'skip-webgpu',
  setup(b) {
    b.onResolve({ filter: /WebGPURenderer\.mjs$/ }, () => ({ path: 'webgpu-stub', namespace: 'stub' }));
    b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({ contents: 'export class WebGPURenderer {}', loader: 'js' }));
  },
};
await build({
  entryPoints: ['pixi-entry.js'],
  alias: { PX: process.cwd() + '/node_modules/pixi.js/lib' },
  plugins: [skipWebGPU],
  bundle: true,
  format: 'esm',
  target: 'es2020',
  legalComments: 'none',
  treeShaking: true,
  outfile: 'docs/lib/pixi.js',
});
// drop the library's own note-to-self lines
let pixi = readFileSync('docs/lib/pixi.js', 'utf8');
pixi = pixi.replace(/\n[ \t]*(\/\/|\*) ?[^\n]*\b(TODO|FIXME|XXX|HACK)\b[^\n]*(?=\n)/g, '');
pixi = pixi.replace(/\\n[ \t]*\/\/ (TODO|FIXME|XXX|HACK)[^\\\n]*/g, '');
pixi = pixi.replace(/\/\* @__PURE__ \*\/ ?/g, '');
writeFileSync('docs/lib/pixi.js', pixi);

// the minified copy of the library is what the page loads (fast start). The readable copy stays beside it.
const pixiVersion = JSON.parse(readFileSync('node_modules/pixi.js/package.json', 'utf8')).version;
const minName = `pixi-${pixiVersion}.min.js`; // the version in the name is what lets it be cached for a year
const credit = `/*! PixiJS v${pixiVersion} - MIT License - https://pixijs.com */\n`;
const small = await transform(pixi, { minify: true, target: 'es2020', legalComments: 'none' });
writeFileSync('docs/lib/' + minName, credit + small.code);

cpSync('public', 'docs', { recursive: true });
// every game module is listed up front so the browser fetches them all at once
const modules = readdirSync('docs/src').filter((f) => f.endsWith('.js'));
const preloads = modules.map((f) => `<link rel="modulepreload" href="./src/${f}">`).join('\n');
const html = readFileSync('index.html', 'utf8').replace(
  '<script type="module" src="/src/main.ts"></script>',
  `<link rel="modulepreload" href="./lib/${minName}">\n${preloads}\n<script type="importmap">{ "imports": { "pixi.js": "./lib/${minName}" } }</script>\n<script type="module" src="./src/main.js"></script>`,
);
writeFileSync('docs/index.html', html);
