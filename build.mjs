// Builds the game into docs/: the game's own modules compiled one-to-one from src/,
// plus a single bundled copy of PixiJS in docs/lib/.
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { build, transform } from 'esbuild';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

rmSync('docs', { recursive: true, force: true });
mkdirSync('docs/src', { recursive: true });
// the whole game is one module file: no module graph means a long-lived cache can
// never mix old and new game files, and no query strings on module URLs
await build({
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'esm',
  target: 'es2020',
  legalComments: 'none',
  treeShaking: true,
  minifySyntax: true, // also drops the HS_DEV-only test hook from the release build
  external: ['pixi.js'],
  define: { HS_DEV: process.env.HS_DEV ? 'true' : 'false' },
  outfile: 'docs/src/main.js',
});
if (!process.env.HS_DEV && /__hs|HS_DEV|dev-only|test rig/.test(readFileSync('docs/src/main.js', 'utf8')))
  throw new Error('test hook text made it into the release build');

mkdirSync('docs/lib', { recursive: true });
// Left out of the Pixi bundle: the WebGPU renderer (the game asks for WebGL), and the
// browser extras the game never touches (pointer events, accessibility, filters,
// spritesheets, DOM containers).
const stubs = [
  [/WebGPURenderer\.mjs$/, 'export class WebGPURenderer {}'],
  [/browserAll\.mjs$/, ''],
];
const leaveOut = {
  name: 'leave-out',
  setup(b) {
    b.onResolve({ filter: /.*/ }, (args) => {
      const i = stubs.findIndex(([re]) => re.test(args.path));
      return i < 0 ? undefined : { path: 'stub-' + i, namespace: 'stub' };
    });
    b.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => ({
      contents: stubs[Number(args.path.slice(5))][1],
      loader: 'js',
    }));
  },
};
await build({
  entryPoints: ['pixi-entry.js'],
  alias: { PX: process.cwd() + '/node_modules/pixi.js/lib' },
  plugins: [leaveOut],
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
const html = readFileSync('index.html', 'utf8').replace(
  '<script type="module" src="/src/main.ts"></script>',
  `<link rel="modulepreload" href="./lib/${minName}">\n<script type="importmap">{ "imports": { "pixi.js": "./lib/${minName}" } }</script>\n<script type="module" src="./src/main.js"></script>`,
);
writeFileSync('docs/index.html', html);
