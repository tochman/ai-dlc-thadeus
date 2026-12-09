// US-0430 FR3.2: readOpencodeMessages queries opencode's database again only when the database or its WAL changed.
import { afterEach, describe, expect, it } from 'vitest';
import { mkdtempSync, rmSync, utimesSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { readOpencodeMessages } from '../../src/main/opencodeDb.js';

const data = (n) => JSON.stringify({ time: { completed: n }, agent: 'build', model: { id: 'm' }, cost: 0, tokens: { input: n } });

describe('readOpencodeMessages memo (US-0430 FR3.2)', () => {
  let dir;
  afterEach(() => dir && rmSync(dir, { recursive: true, force: true }));

  const makeDb = () => {
    dir = mkdtempSync(path.join(os.tmpdir(), 'oc-memo-'));
    const file = path.join(dir, 'opencode.db');
    const db = new DatabaseSync(file);
    db.exec('CREATE TABLE session_v2 (id TEXT, directory TEXT); CREATE TABLE session_message (session_id TEXT, type TEXT, data TEXT)');
    db.exec("INSERT INTO session_v2 VALUES ('s1', '/p')");
    db.prepare('INSERT INTO session_message VALUES (?, ?, ?)').run('s1', 'assistant', data(1));
    db.close();
    return file;
  };

  it('gives the same list while the file is unchanged, without querying again', async () => {
    const file = makeDb();
    const first = await readOpencodeMessages('/p', file);
    expect(first.map((m) => m.at)).toEqual([1]);
    expect(await readOpencodeMessages('/p', file)).toBe(first);
    expect(await readOpencodeMessages('/q', file)).toEqual([]); // another project is its own entry
  });

  it('queries again when the database changes', async () => {
    const file = makeDb();
    const first = await readOpencodeMessages('/p', file);
    const db = new DatabaseSync(file);
    db.prepare('INSERT INTO session_message VALUES (?, ?, ?)').run('s1', 'assistant', data(2));
    db.close();
    const later = new Date(Date.now() + 5000);
    utimesSync(file, later, later);
    const again = await readOpencodeMessages('/p', file);
    expect(again).not.toBe(first);
    expect(again.map((m) => m.at)).toEqual([1, 2]);
  });

  it('remembers no result for a missing database', async () => {
    expect(await readOpencodeMessages('/p', '/nowhere/opencode.db')).toEqual([]);
  });
});
