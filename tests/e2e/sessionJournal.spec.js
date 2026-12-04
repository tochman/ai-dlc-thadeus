// US-0075 (US-1501 FR1–FR3, NFR1): the session journal in the built app. A stand-in agent sends two prompts and two
// replies through the real hook script (`.thadeus/hooks/dialog.sh`), as Claude Code's hooks would; the journal then
// holds turns 1 and 2 with git state at each edge, the second prompt's slash command, and none of the prompt text.
// Its own user data folder and project copy, as signIn.spec.js.
import { _electron as electron, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { existsSync, promises as fs, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';

const SECRET = 'PINEAPPLE-42';
const HOOK = path.resolve('.thadeus/hooks/dialog.sh');
const hook = (kind, payload) => `printf '%s' '${JSON.stringify(payload)}' | sh '${HOOK}' ${kind}`;
// With no argument it is the agent tab's CLI: two turns through the hook script, then it waits. The event files are
// named by whole seconds, so each step waits a little over one.
const AGENT = [
  '#!/bin/sh',
  '[ "$1" = --version ] && echo 1.0.0 && exit',
  '[ $# -gt 0 ] && exit 1',
  'sleep 2',
  hook('prompt', { hook_event_name: 'UserPromptSubmit', prompt: `explain ${SECRET}` }),
  'sleep 1.2',
  hook('reply', { hook_event_name: 'Stop', last_assistant_message: 'ok' }),
  'sleep 1.2',
  hook('prompt', { hook_event_name: 'UserPromptSubmit', prompt: `/review ${SECRET} again` }),
  'sleep 1.2',
  hook('reply', { hook_event_name: 'Stop', last_assistant_message: 'ok' }),
  'printf done',
  'exec cat',
  ''
].join('\n');

let tmp;
let app;

test.afterEach(async () => {
  await app?.close();
  if (tmp) await fs.rm(tmp, { recursive: true, force: true });
});

test('two prompts make a journal with turns 1 and 2, git state and no prompt text', async () => {
  tmp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'thadeus-e2e-journal-')));
  const root = path.join(tmp, 'project');
  await fs.cp(path.resolve('tests/fixtures/project'), root, { recursive: true });
  await fs.mkdir(path.join(root, '.thadeus'));
  writeFileSync(path.join(root, '.thadeus/project.json'), JSON.stringify({ version: 1, framework: 'aidlc' }));
  // The app opens a channel session only when the hooks are current: copy this repo's own, which the app keeps current.
  await fs.mkdir(path.join(root, '.claude'), { recursive: true });
  await fs.mkdir(path.join(root, '.thadeus/hooks'), { recursive: true });
  await fs.copyFile(path.resolve('.claude/settings.json'), path.join(root, '.claude/settings.json'));
  await fs.copyFile(HOOK, path.join(root, '.thadeus/hooks/dialog.sh'));
  const git = (...args) => execFileSync('git', ['-c', 'user.name=e2e', '-c', 'user.email=e2e@example.com', ...args], { cwd: root, encoding: 'utf8' });
  git('init', '-q', '-b', 'main');
  git('add', '-A');
  git('commit', '-q', '-m', 'fixture');
  const head = git('rev-parse', 'HEAD').trim();

  const claude = path.join(tmp, 'stand-in claude'); // a space: the path is quoted wherever it is used
  writeFileSync(claude, AGENT, { mode: 0o755 });
  const nowhere = path.join(tmp, 'no-tool');
  const userData = path.join(tmp, 'userData');
  await fs.mkdir(userData);
  writeFileSync(
    path.join(userData, 'settings.json'),
    JSON.stringify({
      openProjects: [root],
      activeProject: root,
      language: 'en',
      updates: { lastCheckMs: Date.now() },
      toolPaths: { aidlc: nowhere, opencode: nowhere, gh: nowhere, glab: nowhere, specify: nowhere, claude }
    })
  );
  app = await electron.launch({ args: [path.resolve('out/main/index.js')], env: { ...process.env, THADEUS_E2E_USER_DATA: userData } });
  await app.firstWindow();

  const dir = path.join(root, '.thadeus/journal');
  const lines = () => {
    if (!existsSync(dir)) return [];
    const files = readdirSync(dir).filter((n) => n.endsWith('.jsonl'));
    return files.length === 1 ? readFileSync(path.join(dir, files[0]), 'utf8').trim().split('\n').map(JSON.parse) : [];
  };
  // Both turns ended: the second end is flushed at once.
  await expect.poll(() => lines().filter((l) => l.turn === 2 && l.git && l.name === 'stop').length, { timeout: 30_000 }).toBe(1);

  const files = readdirSync(dir).filter((n) => n.endsWith('.jsonl')); // beside the share setting's .gitignore
  expect(files).toHaveLength(1);
  expect(files[0]).toMatch(/^claude-[\w-]+\.jsonl$/);
  const all = lines();
  for (const turn of [1, 2]) {
    const edges = all.filter((l) => l.turn === turn && l.git);
    expect(edges.map((l) => l.name)).toEqual(['prompt', 'stop']);
    for (const l of edges) expect(l.git).toEqual({ head, branch: 'main', dirty: expect.any(Boolean) });
  }
  expect(all.find((l) => l.turn === 1 && l.name === 'prompt').command).toBeUndefined();
  expect(all.find((l) => l.turn === 2 && l.name === 'prompt').command).toBe('/review');
  for (const l of all) expect(l.harness).toBe('claude');
  expect(readFileSync(path.join(dir, files[0]), 'utf8')).not.toContain(SECRET);
});
