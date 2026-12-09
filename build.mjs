// Builds the game into docs/: the game's own modules compiled one-to-one from src/,
// plus a single bundled copy of PixiJS in docs/lib/.
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { build, transform } from 'esbuild';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

rmSync('docs', { recursive: true, force: true });
execSync('npx tsc -p tsconfig.build.json', { stdio: 'inherit' });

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

// dev-only blocks in main.ts stay in the local test build (HS_DEV=1) and are cut from the release build
if (!process.env.HS_DEV) {
  const mainJs = readFileSync('docs/src/main.js', 'utf8');
  const cut = mainJs.replace(/\n[ \t]*\/\/ @dev-only\n[\s\S]*?\n[ \t]*\/\/ @end-dev-only(?=\n)/, '');
  if (cut === mainJs) throw new Error('dev-only block not found');
  writeFileSync('docs/src/main.js', cut);
}

cpSync('public', 'docs', { recursive: true });
// every game module is listed up front so the browser fetches them all at once
const modules = readdirSync('docs/src').filter((f) => f.endsWith('.js'));
// stamp every game module URL with a build hash. itch serves game files with a
// month-long cache, so without this a new upload can run a mix of old and new
// files out of the cache, and a mismatch used to mean a splash stuck forever.
const stamp = createHash('sha1')
  .update(JSON.stringify(modules.map((f) => [f, readFileSync('docs/src/' + f, 'utf8')])))
  .digest('hex')
  .slice(0, 8);
for (const f of modules) {
  const p = 'docs/src/' + f;
  const js = readFileSync(p, 'utf8');
  writeFileSync(p, js.replace(/(from\s+['"]\.\/[^'"]+)\.js(['"])/g, `$1.js?v=${stamp}$2`));
}
const preloads = modules.map((f) => `<link rel="modulepreload" href="./src/${f}?v=${stamp}">`).join('\n');
const html = readFileSync('index.html', 'utf8').replace(
  '<script type="module" src="/src/main.ts"></script>',
  `<link rel="modulepreload" href="./lib/${minName}">\n${preloads}\n<script type="importmap">{ "imports": { "pixi.js": "./lib/${minName}" } }</script>\n<script type="module" src="./src/main.js?v=${stamp}"></script>`,
);
writeFileSync('docs/index.html', html);
