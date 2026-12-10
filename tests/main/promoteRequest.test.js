// US-1506 FR1.2–FR1.5, FR2, NFR1: the request text a promoted free session places in the agent tab, and which frameworks are offered.
import { describe, expect, it } from 'vitest';
import { orderFrameworks, promoteText } from '../../src/shared/promoteRequest.js';

const paths = (n) => Array.from({ length: n }, (_, i) => `src/f${i}.js`);
const commits = (n) => Array.from({ length: n }, (_, i) => ({ hash: `abcdef${i}123456`, subject: `feat: step ${i}` }));

describe('promoteText (US-1506 FR1.2–FR1.5, NFR1)', () => {
  it('gives the /aidlc request with the quoted title, the paths and the commits as short hash and subject', () => {
    const text = promoteText({ framework: 'aidlc', harnessId: 'claude', title: 'Login fix', paths: paths(3), commits: commits(1) });
    expect(text).toBe(
      '/aidlc Promote this free session to a structured workflow: "Login fix". Changed files: "src/f0.js", "src/f1.js", "src/f2.js". Commits: "abcdef0 feat: step 0".'
    );
  });

  it("uses the harness's own AI-DLC command when one is given", () => {
    expect(promoteText({ framework: 'aidlc', command: '/aidlc-x', title: 'T', paths: [], commits: [] })).toBe(
      '/aidlc-x Promote this free session to a structured workflow: "T".'
    );
  });

  it("gives the harness's Spec Kit specify command with the same context", () => {
    const claude = promoteText({ framework: 'speckit', harnessId: 'claude', title: 'Login fix', paths: ['a.js'], commits: [] });
    expect(claude).toBe('/speckit-specify Promote this free session to a structured workflow: "Login fix". Changed files: "a.js".');
    expect(promoteText({ framework: 'speckit', harnessId: 'opencode', title: 'T', paths: [], commits: [] })).toMatch(/^\/speckit\.specify /);
  });

  it('keeps the first 20 paths and 10 commits and says how many were left out', () => {
    const text = promoteText({ framework: 'aidlc', title: 'T', paths: paths(25), commits: commits(12) });
    expect(text).toContain('"src/f19.js" and 5 more.');
    expect(text).not.toContain('src/f20.js');
    expect(text).toContain('"abcdef9 feat: step 9" and 2 more.');
    expect(text).not.toContain('step 10');
  });

  it('makes a title with a newline, a quote or a control character one safe quoted line', () => {
    const text = promoteText({ framework: 'aidlc', title: 'Fix "login"\nnow\u0007!', paths: ['a\nb.js'], commits: [{ hash: 'abc1234', subject: 'x\ty' }] });
    expect(['\n', '\t', '\u0007'].some((c) => text.includes(c))).toBe(false);
    expect(text).toContain('"Fix \\"login\\" now !"');
    expect(text).toContain('"a b.js"');
    expect(text).toContain('"abc1234 x y"');
  });

  it('reads no prompt text, only the title, paths and commit subjects (NFR1)', () => {
    const text = promoteText({ framework: 'aidlc', title: 'T', paths: [], commits: [], firstPrompt: 'secret', prompt: 'secret' });
    expect(text).not.toContain('secret');
  });

  it('gives null for an unknown framework or a harness without Spec Kit commands', () => {
    expect(promoteText({ framework: 'other', title: 'T' })).toBeNull();
    expect(promoteText({ framework: 'speckit', harnessId: 'cursor', title: 'T' })).toBeNull();
  });
});

describe('orderFrameworks (US-1506 FR2)', () => {
  const both = { aidlc: true, speckit: true };

  it('offers only the installed frameworks, and none when neither is installed', () => {
    expect(orderFrameworks({ found: { aidlc: false, speckit: true } })).toEqual(['speckit']);
    expect(orderFrameworks({ found: { aidlc: false, speckit: false } })).toEqual([]);
    expect(orderFrameworks({})).toEqual([]);
  });

  it('puts the chosen framework first', () => {
    expect(orderFrameworks({ found: both, chosen: 'speckit', newestAidlc: 9, newestSpeckit: 1 })).toEqual(['speckit', 'aidlc']);
  });

  it('otherwise puts the one with the newest intent or feature first', () => {
    expect(orderFrameworks({ found: both, chosen: 'none', newestAidlc: 1, newestSpeckit: 5 })).toEqual(['speckit', 'aidlc']);
    expect(orderFrameworks({ found: both, newestAidlc: 5, newestSpeckit: null })).toEqual(['aidlc', 'speckit']);
  });

  it('ignores a chosen framework that is not installed', () => {
    expect(orderFrameworks({ found: { aidlc: true, speckit: false }, chosen: 'speckit' })).toEqual(['aidlc']);
  });
});
