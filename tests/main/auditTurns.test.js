// US-1508 FR1.1, FR1.2, NFR1: audit turns gathered from every intent's audit shards, cached per file.
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAuditTurns } from '../../src/main/auditTurns.js';

const block = (event, timestamp, session) =>
  ['## Event', `**Timestamp**: ${timestamp}`, `**Event**: ${event}`, ...(session ? [`**Session**: ${session}`] : []), ''].join('\n');

let root;
const shard = (intent, name = 'mac.md') => path.join(root, 'aidlc', 'spaces', 'default', 'intents', intent, 'audit', name);

async function write(file, blocks) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file, blocks.join('\n---\n\n'));
}

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'audit-turns-'));
});
afterEach(async () => {
  vi.restoreAllMocks();
  await fs.rm(root, { recursive: true, force: true });
});

describe('createAuditTurns', () => {
  it('FR1.1: gives every HUMAN_TURN and HOST_TURN with a Session from every intent, other events and rows without Session left out', async () => {
    await write(shard('i-1'), [
      block('HUMAN_TURN', '2026-12-06T10:00:00.000Z', 's1'),
      block('STAGE_STARTED', '2026-12-06T10:00:01.000Z', 's1'),
      block('HUMAN_TURN', '2026-12-06T10:00:02.000Z')
    ]);
    await write(shard('i-2'), [block('HOST_TURN', '2026-12-06T11:00:00.000Z', 's2')]);
    const got = await createAuditTurns().read(root, 'default');
    expect(got.sort((a, b) => a.atMs - b.atMs)).toEqual([
      { session: 's1', atMs: Date.parse('2026-12-06T10:00:00.000Z'), intent: 'i-1', stage: null },
      { session: 's2', atMs: Date.parse('2026-12-06T11:00:00.000Z'), intent: 'i-2', stage: null }
    ]);
  });

  it('US-0089 AC1: a turn carries the Stage last seen earlier in its shard; with none before it, null', async () => {
    const staged = (event, timestamp, session, stage) => `${block(event, timestamp, session)}**Stage**: ${stage}\n`;
    await write(shard('i-1'), [
      block('HUMAN_TURN', '2026-12-06T10:00:00.000Z', 's1'),
      staged('STAGE_STARTED', '2026-12-06T10:00:01.000Z', null, 'requirements-analysis'),
      block('HUMAN_TURN', '2026-12-06T10:00:02.000Z', 's1')
    ]);
    const got = (await createAuditTurns().read(root, 'default')).sort((a, b) => a.atMs - b.atMs);
    expect(got.map((t) => t.stage)).toEqual([null, 'requirements-analysis']);
  });

  it('FR1.2, NFR1: a second read with no change does not reread; a grown file is reread', async () => {
    await write(shard('i-1'), [block('HUMAN_TURN', '2026-12-06T10:00:00.000Z', 's1')]);
    const readFile = vi.fn((file, enc) => fs.readFile(file, enc));
    const audits = createAuditTurns({ readFile });
    await audits.read(root, 'default');
    expect(await audits.read(root, 'default')).toHaveLength(1);
    expect(readFile).toHaveBeenCalledTimes(1);
    await fs.appendFile(shard('i-1'), `\n---\n\n${block('HUMAN_TURN', '2026-12-06T10:05:00.000Z', 's1')}`);
    expect(await audits.read(root, 'default')).toHaveLength(2);
    expect(readFile).toHaveBeenCalledTimes(2);
  });

  it('FR1.2: drops the turns of a file that disappeared', async () => {
    await write(shard('i-1'), [block('HUMAN_TURN', '2026-12-06T10:00:00.000Z', 's1')]);
    const audits = createAuditTurns();
    expect(await audits.read(root, 'default')).toHaveLength(1);
    await fs.rm(shard('i-1'));
    expect(await audits.read(root, 'default')).toEqual([]);
  });

  it('FR1.2: a missing intents folder, no space, or an unreadable file gives [] without throwing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(await createAuditTurns().read(root, 'default')).toEqual([]);
    expect(await createAuditTurns().read(root, null)).toEqual([]);
    await write(shard('i-1'), [block('HUMAN_TURN', '2026-12-06T10:00:00.000Z', 's1')]);
    const readFile = vi.fn(async () => {
      throw new Error('EACCES');
    });
    expect(await createAuditTurns({ readFile }).read(root, 'default')).toEqual([]);
    expect(console.warn).toHaveBeenCalled();
  });
});
