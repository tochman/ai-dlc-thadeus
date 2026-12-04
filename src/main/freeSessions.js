// US-1503: free flight. Reads the session journal (US-1501) back, one file per session, and keeps the session titles
// in `.thadeus/sessions.json`.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { writeAtomic } from './fileWrite.js';
import { JOURNAL_DIR } from './journal.js';
import { commitsBetween } from './git.js';
import { matchPull } from './teamActivity.js';
import { classifyTurns } from '../shared/turnKind.js';

const TITLES_FILE = '.thadeus/sessions.json';
const KEY = /^[a-z]+-[\w.-]+$/;
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/**
 * US-1503 FR1.3: every `<harness>-<sessionId>.jsonl` in the journal as `{key, harness, sessionId, lines}`, sorted by key.
 * An unreadable file or a broken line is skipped with a log line; the rest still show. No journal gives [].
 */
export async function readJournals(root) {
  const dir = path.join(root, JOURNAL_DIR);
  let names;
  try {
    names = await fs.readdir(dir);
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn(`[free flight] journal unreadable: ${err.message}`);
    return [];
  }
  const out = [];
  for (const name of names.filter((n) => n.endsWith('.jsonl')).sort()) {
    const key = name.slice(0, -'.jsonl'.length);
    if (!KEY.test(key) || key.includes('..')) continue;
    let text;
    try {
      text = await fs.readFile(path.join(dir, name), 'utf8');
    } catch (err) {
      console.warn(`[free flight] skipped ${name}: ${err.message}`);
      continue;
    }
    const cut = key.indexOf('-');
    out.push({ key, harness: key.slice(0, cut), sessionId: key.slice(cut + 1), lines: parseLines(text, name) });
  }
  return out;
}

/** The journal objects of one file's text; a broken line is skipped with a log line. */
function parseLines(text, name) {
  const lines = [];
  for (const raw of text.split('\n')) {
    if (!raw) continue;
    try {
      const line = JSON.parse(raw);
      if (isObject(line)) lines.push(line);
    } catch {
      console.warn(`[free flight] skipped a broken line in ${name}`);
    }
  }
  return lines;
}

/** US-1503 FR5: the saved titles `{[key]: title}`; a missing or broken file gives {}. */
export async function readTitles(root) {
  try {
    const titles = JSON.parse(await fs.readFile(path.join(root, TITLES_FILE), 'utf8'));
    return isObject(titles) ? Object.fromEntries(Object.entries(titles).filter(([, v]) => typeof v === 'string')) : {};
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn(`[free flight] ${TITLES_FILE} unreadable, no titles: ${err.message}`);
    return {};
  }
}

/** US-1503 FR5: saves a session's title (trimmed); an empty one removes it. A bad key or a non-string title throws. */
export async function writeTitle(root, key, title) {
  if (typeof key !== 'string' || !KEY.test(key) || key.includes('..')) throw new Error(`bad session key: ${key}`);
  if (typeof title !== 'string') throw new Error('a title is text');
  // ponytail: read-modify-write without a lock; two renames at the same instant keep one. Queue per root if that bites.
  const titles = await readTitles(root);
  const text = title.trim().slice(0, 200);
  if (text) titles[key] = text;
  else delete titles[key];
  await fs.mkdir(path.join(root, '.thadeus'), { recursive: true });
  await writeAtomic(path.join(root, TITLES_FILE), JSON.stringify(titles, null, 2) + '\n');
}

/**
 * US-1503 FR4.1: whether the last turn in one session's journal is free, so its turn end goes to the free token log.
 * No journal for the session gives false.
 */
export async function lastTurnFree(root, harness, sessionId, { activeIntent, activeFeature } = {}) {
  const name = `${harness}-${sessionId}.jsonl`;
  if (!KEY.test(name.slice(0, -'.jsonl'.length)) || name.includes('..')) return false;
  let text;
  try {
    text = await fs.readFile(path.join(root, JOURNAL_DIR, name), 'utf8');
  } catch (err) {
    if (err.code !== 'ENOENT') console.warn(`[free flight] ${name} unreadable: ${err.message}`);
    return false;
  }
  return classifyTurns(parseLines(text, name), { sessionId, activeIntent, activeFeature }).at(-1)?.kind === 'free';
}

const pad = (n) => String(n).padStart(2, '0');
const stamp = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/**
 * US-1503 FR1.1, FR2.2, FR3.1, FR4.1, FR5: the journal's sessions that have at least one free turn, as
 * `{key, harness, sessionId, title, startMs, branch, turns, files, commits, cost}`. `turns` is classifyTurns' result;
 * `files` the paths touched, first touch first; `commits` those between the first and last HEAD, each with its matched
 * pull request or null; `cost` the session's `free-<key>` token total in dollars, or null.
 */
export async function listFreeSessions(root, { auditTurns, activeIntent, activeFeature, pulls, titles = {}, costs = {}, exec } = {}) {
  const out = [];
  for (const { key, harness, sessionId, lines } of await readJournals(root)) {
    const turns = classifyTurns(lines, { sessionId, auditTurns, activeIntent, activeFeature });
    if (!turns.some((t) => t.kind === 'free')) continue;
    const heads = lines.map((l) => l.git?.head).filter(Boolean);
    const branch = lines.find((l) => l.git?.branch)?.git.branch ?? null;
    const startMs = lines.find((l) => Number.isFinite(l.atMs))?.atMs ?? null;
    const commits = (await commitsBetween(root, heads[0], heads.at(-1), { exec })).map((c) => ({
      ...c,
      pull: matchPull(pulls, c.subject.match(/US-\d+/gi) ?? [])
    }));
    out.push({
      key,
      harness,
      sessionId,
      title: titles[key] ?? (startMs === null ? key : branch ? `${stamp(startMs)} · ${branch}` : stamp(startMs)),
      startMs,
      branch,
      turns,
      files: [...new Set(lines.map((l) => l.path).filter((p) => typeof p === 'string'))],
      commits,
      cost: costs[`free-${key}`]?.usd ?? null
    });
  }
  return out;
}
