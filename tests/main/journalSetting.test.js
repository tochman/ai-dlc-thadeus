// US-1501 FR6, FR7, FR7.1, FR7.2: the journal setting in `.thadeus/project.json` and the nested `.gitignore`, on real temp folders.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openRoot } from '../../src/main/projectAccess.js';
import { JOURNAL_IGNORE, prepareJournal, previewJournalShare, readJournalSetting, writeJournalSetting } from '../../src/main/projectFile.js';

let root;
beforeEach(async () => {
  root = await openRoot(await fs.mkdtemp(path.join(os.tmpdir(), 'thadeus-js-')));
});
afterEach(() => fs.rm(root, { recursive: true, force: true }));

const file = (rel) => path.join(root, rel);
async function put(rel, text) {
  await fs.mkdir(path.dirname(file(rel)), { recursive: true });
  await fs.writeFile(file(rel), text);
}
const project = (value) => put('.thadeus/project.json', JSON.stringify(value));
const exists = (rel) =>
  fs.lstat(file(rel)).then(
    () => true,
    () => false
  );

describe('readJournalSetting (FR7)', () => {
  it('is off with 90 days when there is no file or no journal key', async () => {
    expect(await readJournalSetting(root)).toEqual({ share: false, retentionDays: 90 });
    await project({ version: 1, framework: 'aidlc' });
    expect(await readJournalSetting(root)).toEqual({ share: false, retentionDays: 90 });
  });

  it('reads a saved setting and falls back on a value of the wrong shape', async () => {
    await project({ version: 1, framework: 'aidlc', journal: { share: true, retentionDays: 30 } });
    expect(await readJournalSetting(root)).toEqual({ share: true, retentionDays: 30 });
    await project({ version: 1, framework: 'aidlc', journal: { share: 'yes', retentionDays: -4 } });
    expect(await readJournalSetting(root)).toEqual({ share: false, retentionDays: 90 });
  });
});

describe('writeJournalSetting (FR7.1, FR7.2)', () => {
  it('turning share on keeps the other keys and removes the nested .gitignore; off puts it back', async () => {
    await project({ version: 1, framework: 'speckit', team: { lead: 'x' } });
    await put('.gitignore', 'node_modules\n');
    await prepareJournal(root);
    expect(await fs.readFile(file(JOURNAL_IGNORE), 'utf8')).toBe('*\n');

    expect(await writeJournalSetting(root, { share: true, retentionDays: 14 })).toEqual({ ok: true, setting: { share: true, retentionDays: 14 } });
    expect(JSON.parse(await fs.readFile(file('.thadeus/project.json'), 'utf8'))).toEqual({
      version: 1,
      framework: 'speckit',
      team: { lead: 'x' },
      journal: { share: true, retentionDays: 14 }
    });
    expect(await exists(JOURNAL_IGNORE)).toBe(false);

    expect(await writeJournalSetting(root, { share: false, retentionDays: 14 })).toMatchObject({ ok: true });
    expect(await fs.readFile(file(JOURNAL_IGNORE), 'utf8')).toBe('*\n');
    expect(await fs.readFile(file('.gitignore'), 'utf8')).toBe('node_modules\n'); // the project's own file is never touched
  });

  it('US-1503 FR7.2: saves in a project with framework "none"', async () => {
    await project({ version: 1, framework: 'none' });
    expect(await writeJournalSetting(root, { share: true, retentionDays: 30 })).toEqual({ ok: true, setting: { share: true, retentionDays: 30 } });
    expect(JSON.parse(await fs.readFile(file('.thadeus/project.json'), 'utf8'))).toEqual({
      version: 1,
      framework: 'none',
      journal: { share: true, retentionDays: 30 }
    });
  });

  it('refuses a retention that is not a whole number of days from 1 to 3650, and writes nothing', async () => {
    await project({ version: 1, framework: 'aidlc' });
    const before = await fs.readFile(file('.thadeus/project.json'), 'utf8');
    for (const retentionDays of [0, 3651, 1.5, '30']) {
      expect(await writeJournalSetting(root, { share: false, retentionDays })).toMatchObject({ ok: false, error: { code: 'invalidJournal' } });
    }
    expect(await writeJournalSetting(root, { share: 'on', retentionDays: 30 })).toMatchObject({ ok: false, error: { code: 'invalidJournal' } });
    expect(await fs.readFile(file('.thadeus/project.json'), 'utf8')).toBe(before);
  });

  it('refuses without a saved framework, and a newer version, leaving the file as it was', async () => {
    expect(await writeJournalSetting(root, { share: true, retentionDays: 90 })).toMatchObject({ ok: false, error: { code: 'noProjectFile' } });
    expect(await exists('.thadeus/project.json')).toBe(false);
    const text = JSON.stringify({ version: 2, framework: 'aidlc' });
    await put('.thadeus/project.json', text);
    expect(await writeJournalSetting(root, { share: true, retentionDays: 90 })).toMatchObject({ ok: false, error: { code: 'newerVersion' } });
    expect(await fs.readFile(file('.thadeus/project.json'), 'utf8')).toBe(text);
  });

  it('refuses a symlinked journal folder and leaves its target alone', async () => {
    await project({ version: 1, framework: 'aidlc', journal: { share: true, retentionDays: 90 } });
    await fs.mkdir(file('elsewhere'));
    await fs.symlink(file('elsewhere'), file('.thadeus/journal'));
    expect(await writeJournalSetting(root, { share: false, retentionDays: 90 })).toMatchObject({ ok: false, error: { code: 'writeFailed' } });
    expect(await fs.readdir(file('elsewhere'))).toEqual([]);
  });
});

describe('previewJournalShare (FR7.2)', () => {
  it('names the file change and changes nothing', async () => {
    await project({ version: 1, framework: 'aidlc' });
    await prepareJournal(root);
    expect(await previewJournalShare(root, true)).toEqual({ file: JOURNAL_IGNORE, change: 'remove' });
    expect(await previewJournalShare(root, false)).toEqual({ file: JOURNAL_IGNORE, change: null });
    await fs.unlink(file(JOURNAL_IGNORE));
    expect(await previewJournalShare(root, false)).toEqual({ file: JOURNAL_IGNORE, change: 'add' });
    expect(await previewJournalShare(root, true)).toEqual({ file: JOURNAL_IGNORE, change: null });
    expect(await exists(JOURNAL_IGNORE)).toBe(false);
  });

  it('prepareJournal leaves a shared journal without the nested .gitignore', async () => {
    await project({ version: 1, framework: 'aidlc', journal: { share: true, retentionDays: 90 } });
    await prepareJournal(root);
    expect(await exists(JOURNAL_IGNORE)).toBe(false);
  });
});
