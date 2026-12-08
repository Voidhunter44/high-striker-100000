// Builds the game into docs/: the game's own modules compiled one-to-one from src/,
// plus a single bundled copy of PixiJS in docs/lib/.
import { execSync } from 'node:child_process';
import { build, transform } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

rmSync('docs', { recursive: true, force: true });
execSync('npx tsc -p tsconfig.build.json', { stdio: 'inherit' });

mkdirSync('docs/lib', { recursive: true });
await build({
  stdin: { contents: "export { Application, Container, Culler, Graphics, Rectangle, Text, Texture, TilingSprite } from 'pixi.js';", resolveDir: process.cwd() },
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
const credit = '/*! PixiJS v' + JSON.parse(readFileSync('node_modules/pixi.js/package.json', 'utf8')).version + ' - MIT License - https://pixijs.com */\n';
const small = await transform(pixi, { minify: true, target: 'es2020', legalComments: 'none' });
writeFileSync('docs/lib/pixi.min.js', credit + small.code);

cpSync('public', 'docs', { recursive: true });
const html = readFileSync('index.html', 'utf8').replace(
  '<script type="module" src="/src/main.ts"></script>',
  '<link rel="modulepreload" href="./lib/pixi.min.js">\n<script type="importmap">{ "imports": { "pixi.js": "./lib/pixi.min.js" } }</script>\n<script type="module" src="./src/main.js"></script>',
);
writeFileSync('docs/index.html', html);
