// Serves the examples with on-the-fly bundling: http://localhost:8000
import * as esbuild from 'esbuild';
import { findExamples } from './examples.mjs';

const port = Number(process.env.PORT ?? 8000);
const examples = findExamples();
const ctx = await esbuild.context({
  entryPoints: Object.fromEntries(examples.map((name) => [`${name}/main`, `examples/${name}/main.ts`])),
  bundle: true,
  format: 'esm',
  sourcemap: true,
  target: 'es2022',
  keepNames: true,
  outdir: 'examples',
  logLevel: 'info',
});
const { hosts } = await ctx.serve({ servedir: 'examples', port });
console.log(`\nKiln examples: ${examples.map((e) => `http://${hosts[0] ?? 'localhost'}:${port}/${e}/`).join('  ')}\n`);
