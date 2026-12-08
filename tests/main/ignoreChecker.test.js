// US-0428: new project files are checked against .gitignore by one long-running `git check-ignore --stdin` per project,
// answers cached per path; when that process dies, each path falls back to its own git process, so a check never throws.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { promises as fs } from 'node:fs';
import path from 'node:path';

const cp = vi.hoisted(() => ({ dead: false, spawned: 0 }));
vi.mock('node:child_process', async (importOriginal) => {
  const real = await importOriginal();
  // a git process that dies at its first question, as when git is killed or crashes
  const deadChild = () => {
    const child = new EventEmitter();
    child.stdout = Object.assign(new EventEmitter(), { setEncoding() {} });
    child.stdin = Object.assign(new EventEmitter(), { write: () => setTimeout(() => child.emit('close', 1)) });
    child.kill = () => {};
    return child;
  };
  return {
    ...real,
    spawn: (...args) => {
      cp.spawned++;
      return cp.dead ? deadChild() : real.spawn(...args);
    }
  };
});
const { createIgnoreChecker } = await import('../../src/main/watcher.js');

const root = path.resolve(__dirname, '../.tmp/ignore-checker');
let checker;
beforeAll(async () => {
  await fs.rm(root, { recursive: true, force: true });
  await fs.mkdir(root, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: root });
  await fs.writeFile(path.join(root, '.gitignore'), '*.log\n!keep.log\nbuild/\n');
});
afterEach(() => {
  checker?.close();
  cp.dead = false;
  cp.spawned = 0;
  vi.restoreAllMocks();
});

describe('createIgnoreChecker (US-0428)', () => {
  it('answers from one git process: ignored, not ignored, and a negated pattern', async () => {
    checker = createIgnoreChecker(root);
    expect(await checker.ignores('debug.log')).toBe(true);
    expect(await checker.ignores('build/out.js')).toBe(true);
    expect(await checker.ignores('src/app.js')).toBe(false);
    expect(await checker.ignores('keep.log')).toBe(false); // `!keep.log` un-ignores it
    expect(cp.spawned).toBe(1);
  });

  it('caches each answer, so a path asked again needs no git at all', async () => {
    checker = createIgnoreChecker(root);
    await checker.ignores('a.log');
    checker.close(); // a closed checker answers false for anything new ...
    expect(await checker.ignores('a.log')).toBe(true); // ... but still knows what it was told
    expect(await checker.ignores('b.log')).toBe(false);
  });

  it('falls back to one git process per path when the long-running one dies, with the right answers', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    cp.dead = true;
    checker = createIgnoreChecker(root);
    expect(await checker.ignores('crash.log')).toBe(true); // the question it left unanswered, asked per file
    expect(await checker.ignores('src/x.js')).toBe(false); // within 10 s no restart: per file straight away
    expect(cp.spawned).toBe(1);
    expect(console.warn).toHaveBeenCalled();
  });
});
