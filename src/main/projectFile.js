// US-1408 FR2: the project's framework, kept in the repository at `.thadeus/project.json` (contract C2), so every
// clone follows the same one. The bytes and the folder layout come from a cloned repository and are not trusted:
// symlinks and anything that is not a plain folder and a regular file are refused (NFR3.1), at most 64 KiB is read
// (NFR3.2) and only JSON.parse looks at the bytes (NFR3.3). Reading never writes (NFR3.6); writing is atomic (BR2.6).
// US-1503 FR7: the file may also hold `none`, a project run in free flight without a framework.
import { constants, promises as fs } from 'node:fs';
import path from 'node:path';
import { writeAtomic } from './fileWrite.js';
import { t } from '../shared/i18n.js';

export const PROJECT_FILE = '.thadeus/project.json';
export const FRAMEWORKS = ['aidlc', 'speckit'];
/** US-1503 FR7: what the file may hold. `none` (free flight) is a choice, not a framework with a folder or a setup. */
export const SAVED_FRAMEWORKS = [...FRAMEWORKS, 'none'];
const MAX_BYTES = 64 * 1024;

/** `lstat` of `abs`: null when it is missing, else whether it is the wanted kind and not a symlink. */
async function kindOf(abs, wantDir) {
  try {
    const st = await fs.lstat(abs);
    return !st.isSymbolicLink() && (wantDir ? st.isDirectory() : st.isFile());
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    return false;
  }
}

/** At most MAX_BYTES + 1 bytes, counted on what is read, not on the `lstat` size (NFR3.2). */
async function readCapped(abs) {
  const handle = await fs.open(abs, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    const buf = Buffer.alloc(MAX_BYTES + 1);
    let size = 0;
    while (size < buf.length) {
      const { bytesRead } = await handle.read(buf, size, buf.length - size, size);
      if (bytesRead === 0) break;
      size += bytesRead;
    }
    return size > MAX_BYTES ? null : buf.subarray(0, size);
  } finally {
    await handle.close();
  }
}

/** BR1.2's order, on a parsed value. A version above 1 wins before any other field, so a newer file is never "broken". */
function classify(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return 'invalid';
  const { version } = value;
  // 1e400 parses to Infinity: still a newer app's number, not a broken file.
  if (typeof version === 'number' && version > 1 && (Number.isInteger(version) || version === Infinity)) return 'unknownVersion';
  if (version !== 1 || !Object.hasOwn(value, 'framework')) return 'invalid';
  return SAVED_FRAMEWORKS.includes(value.framework) ? null : 'unknownFramework';
}

/** The read with the parsed value kept for every reason after the parse, which the write needs (BR2.3). */
async function inspect(root) {
  const dir = await kindOf(path.join(root, '.thadeus'), true);
  if (dir === null) return { reason: 'missing' };
  if (!dir) return { reason: 'unreadable' };
  const abs = path.join(root, PROJECT_FILE);
  const kind = await kindOf(abs, false);
  if (kind === null) return { reason: 'missing' };
  if (!kind) return { reason: 'unreadable' };
  let value;
  try {
    const bytes = await readCapped(abs);
    if (bytes === null) return { reason: 'unreadable' };
    value = JSON.parse(bytes.toString('utf8'));
  } catch {
    return { reason: 'unreadable' }; // a read error, bad JSON, or a RangeError from deep nesting
  }
  return { reason: classify(value), value };
}

/**
 * US-1408 FR2.2, FR2.3 (BR1.1, BR1.2): reads the project file of `root` (a value from openRoot).
 * @returns {Promise<{ok: true, value: object} | {ok: false, reason: 'missing'|'unreadable'|'invalid'|'unknownVersion'|'unknownFramework'}>}
 */
export async function readProjectFile(root) {
  const { reason, value } = await inspect(root);
  return reason ? { ok: false, reason } : { ok: true, value };
}

const refuse = (code, key, values) => ({ ok: false, error: { code, message: t(key, { file: PROJECT_FILE, ...values }) } });

/** Throws unless `.thadeus/` is a plain folder and the file, when there, a regular file (BR1.1, NFR3.1). */
async function assertPlain(root) {
  const dir = await kindOf(path.join(root, '.thadeus'), true);
  const file = await kindOf(path.join(root, PROJECT_FILE), false);
  if (dir !== true || file === false) throw new Error(t('projectFile.notPlain'));
}

/**
 * US-1408 FR2.1 (BR2.1–BR2.6): writes a framework the person confirmed (U4, U8) to `.thadeus/project.json` of `root`,
 * keeping the other keys of a readable file. Never throws; nothing is written when it fails. A message never shows a
 * value from the file (NFR1.1).
 * @returns {Promise<{ok: true, file: string, replaced: boolean} | {ok: false, error: {code: 'invalidFramework'|'newerVersion'|'writeFailed', message: string}}>}
 */
export async function writeProjectFile(root, framework) {
  if (!SAVED_FRAMEWORKS.includes(framework)) return refuse('invalidFramework', 'projectFile.errors.invalidFramework');
  const { reason, value } = await inspect(root);
  if (reason === 'unknownVersion') {
    if (!Number.isSafeInteger(value.version)) return refuse('newerVersion', 'projectFile.errors.newerVersionUnknown');
    return refuse('newerVersion', 'projectFile.errors.newerVersion', { version: String(value.version) });
  }
  const replaced = reason === 'unreadable' || reason === 'invalid';
  // Spread defines keys, so a `__proto__` key stays an own key and nothing reaches Object.prototype (BR2.3, NFR3.3).
  const next = replaced || reason === 'missing' ? { version: 1, framework } : { ...value, version: 1, framework };
  const dir = path.join(root, '.thadeus');
  try {
    if ((await kindOf(dir, true)) === null) await fs.mkdir(dir);
    await assertPlain(root);
    // ponytail: the recheck in `expect` closes the window up to the rename, not inside it; that needs openat-style
    // calls Node lacks, and on a person's own clone a racing attacker is unlikely.
    await writeAtomic(path.join(root, PROJECT_FILE), `${JSON.stringify(next, null, 2)}\n`, { expect: () => assertPlain(root) });
  } catch (err) {
    return refuse('writeFailed', 'projectFile.errors.writeFailed', { reason: err.code ?? err.message });
  }
  return { ok: true, file: PROJECT_FILE, replaced };
}

/** US-1501 FR7.1: the nested ignore file that keeps the journal out of git while sharing is off. */
export const JOURNAL_IGNORE = '.thadeus/journal/.gitignore';
const JOURNAL_DEFAULT = { share: false, retentionDays: 90 };
const validDays = (n) => Number.isInteger(n) && n >= 1 && n <= 3650;

/** US-1501 FR6, FR7: `{share, retentionDays}` from the project file; off and 90 days for anything missing or malformed. */
export async function readJournalSetting(root) {
  const { value } = await inspect(root);
  const j = value?.journal;
  if (!j || typeof j !== 'object') return { ...JOURNAL_DEFAULT };
  return {
    share: typeof j.share === 'boolean' ? j.share : JOURNAL_DEFAULT.share,
    retentionDays: validDays(j.retentionDays) ? j.retentionDays : JOURNAL_DEFAULT.retentionDays
  };
}

/** Throws unless `.thadeus/` and, when there, `.thadeus/journal/` are plain folders (NFR3.1). */
async function assertJournalPlain(root) {
  const journal = await kindOf(path.join(root, '.thadeus/journal'), true);
  if ((await kindOf(path.join(root, '.thadeus'), true)) !== true || journal === false) throw new Error(t('projectFile.notPlain'));
  return journal === true;
}

/** US-1501 FR7.1: off puts `*` in the nested ignore file, on removes it; the project's own `.gitignore` is never touched. */
async function applyJournalShare(root, share) {
  const abs = path.join(root, JOURNAL_IGNORE);
  const exists = await assertJournalPlain(root);
  if (share) {
    await fs.unlink(abs).catch((err) => {
      if (err.code !== 'ENOENT') throw err;
    });
    return;
  }
  if (!exists) await fs.mkdir(path.dirname(abs));
  if ((await kindOf(abs, false)) === true && (await fs.readFile(abs, 'utf8')) === '*\n') return;
  await writeAtomic(abs, '*\n', { expect: () => assertJournalPlain(root) });
}

/** US-1501 FR7.1: brings the nested ignore file in line with the saved setting; the journal calls it before its first write. */
export async function prepareJournal(root) {
  await applyJournalShare(root, (await readJournalSetting(root)).share);
}

/**
 * US-1501 FR7.2: the file change saving `share` would make, for the preview; changes nothing.
 * @returns {Promise<{file: string, change: 'add'|'remove'|null}>}
 */
export async function previewJournalShare(root, share) {
  const exists = (await kindOf(path.join(root, JOURNAL_IGNORE), false)) !== null;
  const change = share ? (exists ? 'remove' : null) : exists ? null : 'add';
  return { file: JOURNAL_IGNORE, change };
}

/**
 * US-1501 FR6, FR7, FR7.1: saves `{share, retentionDays}` under `journal` in the project file, keeping its other keys,
 * then adds or removes the nested ignore file. Never throws.
 * @returns {Promise<{ok: true, setting: object} | {ok: false, error: {code: 'invalidJournal'|'noProjectFile'|'newerVersion'|'writeFailed', message: string}}>}
 */
export async function writeJournalSetting(root, { share, retentionDays } = {}) {
  if (typeof share !== 'boolean' || !validDays(retentionDays)) return refuse('invalidJournal', 'projectFile.errors.invalidJournal');
  const { reason, value } = await inspect(root);
  if (reason === 'unknownVersion') return refuse('newerVersion', 'projectFile.errors.newerVersionUnknown');
  // ponytail: a journal key on a file without a framework would make the app call the project file unusable, so the
  // setting waits until a framework is saved. Write a bare `{version: 1, journal}` once classify accepts it.
  if (reason) return refuse('noProjectFile', 'projectFile.errors.noProjectFile');
  const setting = { share, retentionDays };
  try {
    await assertJournalPlain(root);
    await assertPlain(root);
    await writeAtomic(path.join(root, PROJECT_FILE), `${JSON.stringify({ ...value, journal: setting }, null, 2)}\n`, { expect: () => assertPlain(root) });
    await applyJournalShare(root, share);
  } catch (err) {
    return refuse('writeFailed', 'projectFile.errors.writeFailed', { reason: err.code ?? err.message });
  }
  return { ok: true, setting };
}
