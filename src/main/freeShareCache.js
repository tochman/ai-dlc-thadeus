// US-1506 NFR2, FR4.1 (loop-backs 1 and 2): the free share's turns per journal, kept in memory per project root so a
// journal is read and classified again only when its size or modified time changes. With an `indexDir` (the list's
// own `free-flight` folder in the app's user data, never the repository) the entries are also saved, one file per
// root, so the first load after a restart reads no unchanged journal.
// ponytail: a cached session keeps the context and `now` of its last read (an unchanged file's turns do not move).
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { JOURNAL_DIR } from './journal.js';
import { readSessionLines } from './freeSessions.js';
import { writeAtomic } from './fileWrite.js';
import { turnsOfSession } from '../shared/freeShare.js';

const INDEX_VERSION = 1;
const caches = new Map(); // root -> Map(key -> {size, mtimeMs, turns})

// `share-` keeps it apart from the list's own `<hash>.json` index in the same folder.
const indexFile = (indexDir, root) => path.join(indexDir, `share-${createHash('sha1').update(root).digest('hex')}.json`);
const validEntry = (e) => e && typeof e === 'object' && Number.isInteger(e.size) && Number.isFinite(e.mtimeMs) && Array.isArray(e.turns);

/** US-1506 NFR2: a root's cache, from memory, else from its saved index. A missing, broken or other-version index gives an empty cache. */
async function cacheOf(root, indexDir) {
  let cache = caches.get(root);
  if (cache) return cache;
  cache = new Map();
  if (indexDir) {
    try {
      const saved = JSON.parse(await fs.readFile(indexFile(indexDir, root), 'utf8'));
      if (saved?.version === INDEX_VERSION && saved.files && typeof saved.files === 'object')
        for (const [key, e] of Object.entries(saved.files)) if (validEntry(e)) cache.set(key, e);
    } catch (err) {
      if (err.code !== 'ENOENT') console.warn(`[free flight] share index unreadable, reading the journals: ${err.message}`);
    }
  }
  caches.set(root, cache);
  return cache;
}

/** US-1506 NFR2: writes a root's cache as its index. A failure is logged; the turns stand. */
async function saveIndex(root, indexDir, cache) {
  try {
    await fs.mkdir(indexDir, { recursive: true });
    await writeAtomic(indexFile(indexDir, root), JSON.stringify({ version: INDEX_VERSION, files: Object.fromEntries(cache) }));
  } catch (err) {
    console.warn(`[free flight] share index not saved: ${err.message}`);
  }
}

/**
 * US-1506 NFR2: every listed journal's turns (`{key, sessionId}` as readJournals gives them), from the cache when the
 * file is unchanged. A journal that cannot be read gives no turns, is logged and is not cached; a journal no longer
 * listed is dropped from the cache. With `indexDir` a changed cache is saved.
 */
export async function cachedTurns(root, journals, context, now, { indexDir } = {}) {
  const cache = await cacheOf(root, indexDir);
  const listed = new Set();
  const turns = [];
  let changed = false;
  for (const { key, sessionId } of journals) {
    listed.add(key);
    try {
      const st = await fs.stat(path.join(root, JOURNAL_DIR, `${key}.jsonl`));
      let entry = cache.get(key);
      if (!entry || entry.size !== st.size || entry.mtimeMs !== st.mtimeMs) {
        const lines = await readSessionLines(root, key);
        entry = { size: st.size, mtimeMs: st.mtimeMs, turns: turnsOfSession(lines, { ...context, sessionId }, now) };
        cache.set(key, entry);
        changed = true;
      }
      turns.push(...entry.turns);
    } catch (err) {
      changed = cache.delete(key) || changed;
      console.warn(`[free flight] share skipped ${key}: ${err.message}`);
    }
  }
  for (const key of [...cache.keys()])
    if (!listed.has(key)) {
      cache.delete(key);
      changed = true;
    }
  if (changed && indexDir) await saveIndex(root, indexDir, cache);
  return turns;
}
