// Builds the game into docs/: the whole game, PixiJS included, as one module file.
// One file means no import map, no bare module specifiers, no module graph a
// long-lived cache can mix, and no query strings on module URLs.
import { build, transform } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

rmSync('docs', { recursive: true, force: true });
mkdirSync('docs/src', { recursive: true });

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

const bundled = await build({
  entryPoints: ['src/main.ts'],
  alias: { PX: process.cwd() + '/node_modules/pixi.js/lib' },
  plugins: [leaveOut],
  bundle: true,
  format: 'esm',
  target: 'es2020',
  legalComments: 'none',
  treeShaking: true,
  minifySyntax: true, // also drops the HS_DEV-only test hook from the release build
  define: { HS_DEV: process.env.HS_DEV ? 'true' : 'false' },
  write: false,
});
const readable = bundled.outputFiles[0].text;
if (/^\s*(import|export)[^;\n]*from\s*['"]pixi\.js['"]/m.test(readable))
  throw new Error('bare pixi.js specifier survived the bundle');
if (!process.env.HS_DEV && /__hs|HS_DEV|dev-only|test rig/.test(readable))
  throw new Error('test hook text made it into the release build');

// the page loads the minified copy (fast start). The readable copy is for the source zip.
const pixiVersion = JSON.parse(readFileSync('node_modules/pixi.js/package.json', 'utf8')).version;
const credit = `/*! PixiJS v${pixiVersion} - MIT License - https://pixijs.com */\n`;
const small = await transform(readable, { minify: true, target: 'es2020', legalComments: 'none' });
writeFileSync('docs/src/main.js', credit + small.code);
writeFileSync('docs/src/main.readable.js', credit + readable);

cpSync('public', 'docs', { recursive: true });
const html = readFileSync('index.html', 'utf8').replace(
  '<script type="module" src="/src/main.ts"></script>',
  '<script type="module" src="./src/main.js"></script>',
);
writeFileSync('docs/index.html', html);
