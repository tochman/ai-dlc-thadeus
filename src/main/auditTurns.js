// US-1508 FR1.1, FR1.2, NFR1: the audit HUMAN_TURN and HOST_TURN rows of every intent in a space, for classifyTurns.
// Kept in memory per shard; a shard is read again only when its size or modification time changed.
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseAudit } from './parsers/audit.js';

const TURN_EVENTS = new Set(['HUMAN_TURN', 'HOST_TURN']);

/** The `.md` entries of a folder, or [] when it is missing. */
async function listMd(dir) {
  const names = await fs.readdir(dir).catch(() => []);
  return names.filter((n) => n.endsWith('.md'));
}

/** Every audit shard path under `aidlc/spaces/<space>/intents/*\/audit/`, with its intent. */
async function shardPaths(root, space) {
  const intentsDir = path.join(root, 'aidlc', 'spaces', space, 'intents');
  const intents = await fs.readdir(intentsDir, { withFileTypes: true }).catch(() => []);
  const perIntent = await Promise.all(
    intents
      .filter((d) => d.isDirectory())
      .map(async (d) => {
        const dir = path.join(intentsDir, d.name, 'audit');
        return (await listMd(dir)).map((n) => ({ file: path.join(dir, n), intent: d.name }));
      })
  );
  return perIntent.flat();
}

// US-0089 AC1: each turn carries the `**Stage**` last seen earlier in its shard (HUMAN_TURN rows have none), else null.
function turnsOf(text, intent) {
  let stage = null;
  const out = [];
  for (const e of parseAudit(text, intent)) {
    if (e.fields.Stage?.trim()) stage = e.fields.Stage.trim();
    if (!TURN_EVENTS.has(e.event) || !e.fields.Session) continue;
    const atMs = Date.parse(e.timestamp ?? '');
    if (Number.isFinite(atMs)) out.push({ session: e.fields.Session.trim(), atMs, intent, stage });
  }
  return out;
}

/**
 * US-1508 FR1.1, FR1.2: a reader of audit turns, cached per shard file.
 * `read(root, space)` gives `{session, atMs, intent, stage}[]`; it never throws (a missing or unreadable file gives no turns).
 * @param {{readFile?: typeof fs.readFile}} [deps]
 */
export function createAuditTurns({ readFile = fs.readFile } = {}) {
  // ponytail: one cache for every root and space; its ceiling is one entry per audit shard the app has seen.
  const cache = new Map();
  return {
    async read(root, space) {
      if (!root || !space) return [];
      const shards = await shardPaths(root, space);
      const seen = new Set();
      const lists = await Promise.all(
        shards.map(async ({ file, intent }) => {
          seen.add(file);
          try {
            const { size, mtimeMs } = await fs.stat(file);
            const hit = cache.get(file);
            if (hit && hit.size === size && hit.mtimeMs === mtimeMs) return hit.turns;
            const turns = turnsOf(await readFile(file, 'utf8'), intent);
            cache.set(file, { size, mtimeMs, turns });
            return turns;
          } catch (err) {
            console.warn(`[audit turns] ${file} not read: ${err.message}`);
            cache.delete(file);
            return [];
          }
        })
      );
      const prefix = path.join(root, 'aidlc', 'spaces', space, 'intents') + path.sep;
      for (const file of cache.keys()) if (file.startsWith(prefix) && !seen.has(file)) cache.delete(file);
      return lists.flat();
    }
  };
}
