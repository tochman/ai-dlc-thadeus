// US-0058 FR1, NFR1: opencode's assistant messages for one project, read from its own database (read only). opencode 2
// runs plugins in a shared server process, so this is the one place that sees every opencode session.
import { statSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const OPENCODE_DB = path.join(os.homedir(), '.local', 'share', 'opencode', 'opencode.db');

/** US-0430 FR3.2: the database's and its WAL's size and mtime as one string, null when the database is missing. */
const MESSAGES = new Map();
function fileStamp(file) {
  const st = (f) => statSync(f, { throwIfNoEntry: false });
  const db = st(file);
  if (!db) return null;
  const wal = st(`${file}-wal`);
  return `${db.size}:${db.mtimeMs}:${wal?.size ?? '-'}:${wal?.mtimeMs ?? '-'}`;
}

const SQL = `SELECT json_extract(m.data, '$.time.completed') AS at, json_extract(m.data, '$.agent') AS agent,
  json_extract(m.data, '$.model.id') AS model, json_extract(m.data, '$.cost') AS cost, json_extract(m.data, '$.tokens') AS tokens
  FROM session_message m JOIN session_v2 s ON s.id = m.session_id
  WHERE m.type = 'assistant' AND (s.directory = ? OR s.directory LIKE ? ESCAPE '\\') AND at IS NOT NULL ORDER BY at`;
const ACTIVITY_SESSIONS_SQL = `SELECT id, directory, parent_id, agent FROM session_v2
  WHERE directory = ? OR directory LIKE ? ESCAPE '\\'`;
const ACTIVITY_PARTS_SQL = `SELECT p.id, p.session_id, json_extract(p.data, '$.type') AS type, p.data FROM part p
  JOIN session_v2 s ON s.id = p.session_id
  WHERE json_extract(p.data, '$.type') = 'tool' AND (s.directory = ? OR s.directory LIKE ? ESCAPE '\\')`;
const ACTIVITY_MESSAGES_SQL = `SELECT m.id, m.session_id, m.data FROM session_message m
  JOIN session_v2 s ON s.id = m.session_id
  WHERE m.type = 'assistant' AND (s.directory = ? OR s.directory LIKE ? ESCAPE '\\')`;

/**
 * Messages of sessions started in `root` or a folder under it, oldest first. A missing database, a changed schema or
 * any other error gives [] and a warning; the views never break on it.
 * US-0430 FR3.2: the list is kept per database and project and handed back while the database and its WAL keep their
 * size and mtime, so an unchanged database is neither opened nor queried (the Cost view asked for it on every switch).
 * ponytail: the whole list is read again on a change; keep the last `at` and read only newer rows if it shows.
 * @returns {Promise<{at: number, agent: string, model: string, cost: number, tokens: object}[]>}
 */
export async function readOpencodeMessages(root, file = OPENCODE_DB) {
  const stamp = fileStamp(file);
  const key = `${file}\0${root}`;
  if (stamp && MESSAGES.get(key)?.stamp === stamp) return MESSAGES.get(key).list;
  let db;
  try {
    const { DatabaseSync } = await import('node:sqlite');
    db = new DatabaseSync(file, { readOnly: true });
    const under = `${root.replace(/[\\%_]/g, '\\$&')}/%`;
    const list = db
      .prepare(SQL)
      .all(root, under)
      .map((r) => ({ at: r.at, agent: r.agent ?? 'main', model: r.model ?? 'unknown', cost: Number(r.cost) || 0, tokens: JSON.parse(r.tokens ?? '{}') }));
    if (stamp) MESSAGES.set(key, { stamp, list });
    return list;
  } catch (err) {
    if (!/unable to open/i.test(err.message)) console.warn('Kunde inte läsa opencodes databas:', err.message);
    return [];
  } finally {
    db?.close();
  }
}

/** US-0058 FR1, FR3: tool part records and session ownership for a project, read only; never return non-tool parts. */
export async function readOpencodeActivityRecords(root, file = OPENCODE_DB) {
  let db;
  try {
    const { DatabaseSync } = await import('node:sqlite');
    db = new DatabaseSync(file, { readOnly: true });
    const under = `${root.replace(/[\\%_]/g, '\\$&')}/%`;
    return {
      sessions: db.prepare(ACTIVITY_SESSIONS_SQL).all(root, under),
      parts: db.prepare(ACTIVITY_PARTS_SQL).all(root, under),
      messages: db.prepare(ACTIVITY_MESSAGES_SQL).all(root, under)
    };
  } catch (err) {
    if (!/unable to open/i.test(err.message)) console.warn('Kunde inte läsa opencodes aktivitet:', err.message);
    return { sessions: [], parts: [], messages: [] };
  } finally {
    db?.close();
  }
}

const BACKFILL_SESSIONS_SQL = `SELECT s.id, s.parent_id, s.agent, s.time_created, s.time_updated,
  (SELECT count(*) FROM session_message m WHERE m.session_id = s.id) AS messages
  FROM session_v2 s WHERE s.directory = ? OR s.directory LIKE ? ESCAPE '\\'`;

/**
 * US-1504 FR7.2, NFR3: the sessions of a project for the transcript backfill, `{id, parent_id, agent, time_created,
 * time_updated, messages}`, with a message count instead of their contents. A missing database or any error gives [].
 */
export async function readOpencodeSessions(root, file = OPENCODE_DB) {
  let db;
  try {
    const { DatabaseSync } = await import('node:sqlite');
    db = new DatabaseSync(file, { readOnly: true });
    return db.prepare(BACKFILL_SESSIONS_SQL).all(root, `${root.replace(/[\\%_]/g, '\\$&')}/%`);
  } catch (err) {
    if (!/unable to open/i.test(err.message)) console.warn('[backfill] could not read the opencode sessions:', err.message);
    return [];
  } finally {
    db?.close();
  }
}

/** US-1504 FR7.2, FR5.1: every message row `{session_id, type, data}` of the given sessions, in order; an error throws. */
export async function readOpencodeSessionRows(ids, file = OPENCODE_DB) {
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const sql = `SELECT session_id, type, data FROM session_message WHERE session_id IN (${ids.map(() => '?').join(',')}) ORDER BY seq`;
    return db.prepare(sql).all(...ids);
  } finally {
    db.close();
  }
}
