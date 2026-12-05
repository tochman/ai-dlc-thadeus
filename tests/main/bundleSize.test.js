// US-0082 FR3, NFR1: the main renderer bundle stays under 2 MB. Reads only file sizes in the build output.
import { describe, expect, it } from 'vitest';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const ASSETS = join(import.meta.dirname, '../../out/renderer/assets');
const LIMIT = 2 * 1024 * 1024;
const built = existsSync(ASSETS);

describe('main renderer bundle size', () => {
  // FR3.2: no build here (e.g. CI before electron-vite build), so there is nothing to measure.
  it.skipIf(!built)('index-*.js is under 2 MB (skipped when out/renderer/assets/ is missing; build with npx electron-vite build)', () => {
    const entries = readdirSync(ASSETS).filter((f) => /^index-.*\.js$/.test(f));
    expect(entries.length).toBeGreaterThan(0);
    for (const f of entries) {
      expect(statSync(join(ASSETS, f)).size, `${f} bytes`).toBeLessThan(LIMIT);
    }
  });
});
