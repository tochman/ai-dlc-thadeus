// US-1501 FR1, FR1.1, FR2.1, NFR1: every recorded hook fixture, through the real store and adapters into a real journal
// on a temp folder. Only whitelisted keys reach the file, and no prompt, message or other free text from a payload.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { promises as fs, readdirSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createAgentEventStore } from '../../src/main/agentEvents.js';
import { adapters } from '../../src/main/agentAdapters.js';
import { createJournal, JOURNAL_DIR } from '../../src/main/journal.js';

const FIX = path.resolve(__dirname, '../fixtures/agent-events');
const KINDS = ['question', 'permission', 'reply', 'activity', 'session', 'status', 'notify', 'answered', 'usage'];
const ALLOWED = new Set(['sessionId', 'harness', 'atMs', 'name', 'tool', 'toolId', 'agentId', 'agentType', 'ref', 'reason', 'error', 'final', 'intentId']);
ALLOWED.add('turn').add('command').add('git');
ALLOWED.add('harnessSessionId'); // US-0092: Claude Code's own session id, an opaque id, not prose
const SECRET = 'please refactor the billing module secretly';

let root, listeners, store, journal, seq;
const emit = (sessionId, kind, body) =>
  listeners.forEach((fn) => fn({ sessionId, version: 'v1', kind, body, file: `1700000000-${++seq}`, arrivedAtMs: Date.now(), seq }));

/** Every string in a payload that holds a space: prose, never an identifier. */
function prose(value, out = []) {
  if (typeof value === 'string' && /\s/.test(value.trim())) out.push(value);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) prose(v, out);
  return out;
}

async function lines() {
  const dir = path.join(root, JOURNAL_DIR);
  const names = (await fs.readdir(dir)).filter((n) => n.endsWith('.jsonl'));
  const texts = await Promise.all(names.map((n) => fs.readFile(path.join(dir, n), 'utf8')));
  const text = texts.join('');
  const rows = text.trim().split('\n');
  return { names, text, parsed: rows.map((l) => JSON.parse(l)) };
}

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'thadeus-jp-'));
  seq = 0;
  listeners = [];
  const channel = {
    onRawEvent: (fn) => listeners.push(fn),
    onRefusedReply: () => {},
    isLive: () => true,
    ptyOf: () => 'pty-1',
    writeAnswer: vi.fn(async () => {}),
    answerState: vi.fn(async () => ({ folder: true, waiting: true, answerPresent: false, nack: false })),
    retract: vi.fn(async () => false)
  };
  const pty = { write: vi.fn(), tapOutput: () => () => {} };
  store = createAgentEventStore({ channel, adapters, pty, timing: { stamp: vi.fn() }, log: () => {}, settings: () => ({}) });
  const exec = vi.fn(async () => {
    throw new Error('no git here');
  });
  journal = createJournal({ root, exec, log: { warn: vi.fn() }, flushMs: 60000 });
  store.onEvent((ev) => journal.record(ev));
  store.startSession({ sessionId: 'c1', projectId: 'p1', tabId: 'agent:claude', harness: 'claude', waitSeconds: 595, intentId: '261203-x' });
  store.startSession({ sessionId: 'o1', projectId: 'p1', tabId: 'agent:opencode', harness: 'opencode', waitSeconds: 595 });
});
afterEach(async () => {
  journal.close();
  store.dispose();
  await fs.rm(root, { recursive: true, force: true });
});

describe('journal privacy (FR1, NFR1)', () => {
  it('every fixture through every kind writes only whitelisted keys and none of its prose', async () => {
    const texts = [];
    for (const [harness, sessionId] of [
      ['claude', 'c1'],
      ['opencode', 'o1']
    ]) {
      for (const name of readdirSync(path.join(FIX, harness)).filter((n) => n.endsWith('.json'))) {
        const body = readFileSync(path.join(FIX, harness, name));
        texts.push(...prose(JSON.parse(body.toString('utf8'))));
        for (const kind of KINDS) emit(sessionId, kind, body);
      }
    }
    await journal.flushAll();
    const { names, text, parsed } = await lines();
    expect(names.sort()).toEqual(['claude-c1.jsonl', 'opencode-o1.jsonl']);
    expect(parsed.length).toBeGreaterThan(10);
    for (const line of parsed) for (const key of Object.keys(line)) expect(ALLOWED.has(key), key).toBe(true);
    expect(texts.length).toBeGreaterThan(10);
    for (const t of texts) expect(text.includes(t), t).toBe(false);
  });

  it('a prompt with a slash command keeps the first word only; the rest of the prompt is never written (FR2.1)', async () => {
    emit('c1', 'activity', Buffer.from(JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: `/speckit-plan ${SECRET}` })));
    emit('c1', 'activity', Buffer.from(JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: SECRET })));
    await journal.flushAll();
    const { text, parsed } = await lines();
    expect(parsed.map((l) => [l.name, l.turn, l.command])).toEqual([
      ['prompt', 1, '/speckit-plan'],
      ['prompt', 2, undefined]
    ]);
    expect(parsed[0]).toMatchObject({ sessionId: 'c1', harness: 'claude', intentId: '261203-x', git: null });
    expect(text).not.toContain('billing');
  });

  it('an event of an unknown session reaches no journal', async () => {
    emit('nobody', 'activity', Buffer.from(JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: SECRET })));
    await journal.flushAll();
    await expect(fs.readdir(path.join(root, JOURNAL_DIR))).rejects.toMatchObject({ code: 'ENOENT' });
  });
});
