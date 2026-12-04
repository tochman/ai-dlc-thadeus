// US-1503 NFR3: a folder with neither framework is opened in the built app, Neither is picked at the first-open choice,
// and the Free flight view shows. The tools are stand-ins, so no real agent starts (as speckitLayout does).
import { _electron as electron, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import { standInTools } from './standInTools.js';

let tmp;
let app;

test.afterEach(async () => {
  await app?.close().catch(() => {});
  app = null;
  await fs.rm(tmp, { recursive: true, force: true });
});

test('US-1503: a plain folder, with Neither picked, opens on the Free flight view', async () => {
  tmp = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'thadeus-e2e-freeflight-')));
  const project = path.join(tmp, 'project');
  await fs.cp(path.resolve('tests/fixtures/plain-folder'), project, { recursive: true });
  execFileSync('git', ['init', '-q'], { cwd: project });
  const settings = { openProjects: [project], activeProject: project, language: 'en', updates: { lastCheckMs: Date.now() }, toolPaths: standInTools(tmp) };
  await fs.mkdir(path.join(tmp, 'userData'), { recursive: true });
  await fs.writeFile(path.join(tmp, 'userData/settings.json'), JSON.stringify(settings));
  app = await electron.launch({ args: [path.resolve('out/main/index.js')], env: { ...process.env, THADEUS_E2E_USER_DATA: path.join(tmp, 'userData') } });
  const page = await app.firstWindow();

  await page.getByTestId('framework-choice-option-none').click();
  await page.getByTestId('framework-choice-confirm').click();
  await expect(page.getByTestId('free-flight-view')).toBeVisible();
  await expect(page.getByText('No session with free turns yet.')).toBeVisible();
});
