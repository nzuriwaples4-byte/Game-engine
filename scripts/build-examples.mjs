// Builds every example into build/examples/<name>/ and a self-contained build/<name>.html.
import * as esbuild from 'esbuild';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { findExamples } from './examples.mjs';

const SCRIPT_TAG = '<script type="module" src="./main.js"></script>';

for (const name of findExamples()) {
  const result = await esbuild.build({
    entryPoints: [`examples/${name}/main.ts`],
    bundle: true,
    format: 'esm',
    minify: true,
    target: 'es2022',
    keepNames: true,
    write: false,
    legalComments: 'none',
  });
  const js = result.outputFiles[0].text;
  const html = readFileSync(`examples/${name}/index.html`, 'utf8');
  if (!html.includes(SCRIPT_TAG)) throw new Error(`examples/${name}/index.html must load ${SCRIPT_TAG}`);

  mkdirSync(`build/examples/${name}`, { recursive: true });
  writeFileSync(`build/examples/${name}/main.js`, js);
  copyFileSync(`examples/${name}/index.html`, `build/examples/${name}/index.html`);

  // One file with the script inlined: easy to share or drop on any static host.
  const inline = js.replace(/<\/script/gi, '<\\/script');
  writeFileSync(`build/${name}.html`, html.replace(SCRIPT_TAG, () => `<script type="module">${inline}</script>`));
  console.log(`built ${name}: ${(js.length / 1024).toFixed(1)} KiB -> build/${name}.html`);
}
copyFileSync('examples/index.html', 'build/examples/index.html');
