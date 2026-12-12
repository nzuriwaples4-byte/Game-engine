import { readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

/** Every folder in examples/ with a main.ts is an example. */
export function findExamples(root = 'examples') {
  return readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(root, d.name, 'main.ts')))
    .map((d) => d.name);
}
