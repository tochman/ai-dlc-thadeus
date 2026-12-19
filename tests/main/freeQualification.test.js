// US-1510 FR2.1–FR2.5, FR1.1, FR1.2: whether a free session was meaningful project work, and which paths count as project
// work. One case per rule; the predicate is pure, so no journal, no git and no prompt text is involved.
import { describe, expect, it } from 'vitest';
import { isProjectFilePath, qualifiesFreeSession, turnDidProjectWork } from '../../src/shared/freeQualification.js';

// Each turn carries its own facts: changed paths, commits and writesProject.
const free = (facts = {}) => ({ kind: 'free', paths: [], commits: [], writesProject: false, ...facts });
const framework = (facts = {}) => ({ ...free(facts), kind: 'aidlc' });
const freeTurn = free();
const session = (extra = {}) => ({ turns: [free({ paths: extra.changedFiles ?? [], commits: extra.commits ?? [] })] });

describe('isProjectFilePath (US-1510 FR2.2, FR2.3)', () => {
  it('counts a file inside the project root', () => {
    expect(isProjectFilePath('src/main/freeSessions.js')).toBe(true);
    expect(isProjectFilePath('docs/features/epic-15-free-flight.md')).toBe(true);
    expect(isProjectFilePath('package.json')).toBe(true);
    expect(isProjectFilePath('./src/a.js')).toBe(true);
  });

  it('never counts the app record and log folders, or build and dependency output (FR2.2)', () => {
    const paths = [
      'aidlc/spaces/default/memory/org.md',
      '.thadeus/journal/claude-s1.jsonl',
      'node_modules/vitest/index.js',
      'out/main/index.js',
      'dist/THADEUS-0.3.0.dmg',
      'coverage/lcov.info'
    ];
    expect(paths.filter(isProjectFilePath)).toEqual([]);
  });

  it('never counts a path that leaves the project root (FR2.3)', () => {
    const paths = ['/Users/someone/elsewhere/a.js', 'C:\\Users\\someone\\a.js', '../other/a.js', 'src/../../other/a.js', '', null];
    expect(paths.filter(isProjectFilePath)).toEqual([]);
  });
});

describe('qualifiesFreeSession (US-1510 FR2.1–FR2.5)', () => {
  it('does not qualify a session with no commit and no changed file: tool calls alone are incidental (FR2.4)', () => {
    expect(qualifiesFreeSession(session())).toBe(false);
    expect(qualifiesFreeSession({ turns: [freeTurn, freeTurn] })).toBe(false);
  });

  it('qualifies a session that made a commit (FR2.1)', () => {
    expect(qualifiesFreeSession(session({ commits: [{ hash: 'c1', subject: 'feat: a', time: 1 }] }))).toBe(true);
  });

  it('qualifies a session that changed a project file (FR2.1)', () => {
    expect(qualifiesFreeSession(session({ changedFiles: ['src/a.js'] }))).toBe(true);
  });

  it('does not qualify a session that only changed the app record, a log folder or build output (FR2.2)', () => {
    const changedFiles = [
      'aidlc/spaces/default/intents/x/aidlc-state.md',
      '.thadeus/tokens/x.json',
      'node_modules/x/i.js',
      'out/main/i.js',
      'dist/a.dmg',
      'coverage/lcov.info'
    ];
    expect(qualifiesFreeSession(session({ changedFiles }))).toBe(false);
  });

  it('does not qualify a session that only wrote outside the project root, and made no commit (FR2.3)', () => {
    expect(qualifiesFreeSession(session({ changedFiles: ['/Users/someone/elsewhere/a.js', '../other/b.js'] }))).toBe(false);
  });

  it('qualifies a session whose turns are all free and that changed a project file', () => {
    expect(qualifiesFreeSession({ turns: [freeTurn, free({ paths: ['src/a.js'] })] })).toBe(true);
  });
});

describe('project work per turn and the mostly-free rule (US-0098 FR1.1, FR1.2)', () => {
  it('FR1.1: a free turn counts when it changed a project file, made a commit, or ran a shell command that writes', () => {
    expect(turnDidProjectWork(free({ paths: ['src/a.js'] }))).toBe(true);
    expect(turnDidProjectWork(free({ commits: [{ hash: 'c1' }] }))).toBe(true);
    expect(turnDidProjectWork(free({ writesProject: true }))).toBe(true);
    expect(turnDidProjectWork(free({ paths: ['aidlc/x.md', '.thadeus/y.json'] }))).toBe(false);
    expect(qualifiesFreeSession({ turns: [free({ writesProject: true })] })).toBe(true); // an install, no file and no commit
  });

  it('FR1.1: a session of questions, reads and read-only commands does not show', () => {
    expect(qualifiesFreeSession({ turns: [free(), free(), free()] })).toBe(false);
  });

  it('FR1.2: a mixed session shows when more than half of its changed files and commits came from free turns', () => {
    const mostlyFree = [free({ paths: ['src/a.js', 'src/b.js'], commits: [{ hash: 'c1' }] }), framework({ paths: ['src/c.js'], commits: [{ hash: 'c2' }] })];
    expect(qualifiesFreeSession({ turns: mostlyFree })).toBe(true);
    const half = [free({ paths: ['src/a.js'] }), framework({ paths: ['src/c.js'] })];
    expect(qualifiesFreeSession({ turns: half })).toBe(false);
    const mostlyFramework = [free({ writesProject: true }), framework({ paths: ['src/c.js', 'src/d.js'] })];
    expect(qualifiesFreeSession({ turns: mostlyFramework })).toBe(false);
  });

  it('FR1.2: a framework turn no longer refuses the session by itself; one with no free project work still does not show', () => {
    expect(qualifiesFreeSession({ turns: [free({ paths: ['src/a.js'] }), { ...framework(), kind: 'speckit' }] })).toBe(true);
    expect(qualifiesFreeSession({ turns: [free(), framework({ paths: ['src/a.js'] })] })).toBe(false);
  });
});
