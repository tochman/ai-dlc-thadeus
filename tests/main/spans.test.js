import { describe, it, expect } from 'vitest';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { mergeAudits } from '../../src/main/parsers/audit.js';
import { categoryOf } from '../../src/main/parsers/audit.js';
import { buildSpans, timeShare, stateAt } from '../../src/main/parsers/spans.js';

describe('spans', () => {
  it('builds spans', async () => {
    const text = await fs.readFile(path.resolve(__dirname, '../fixtures/audit/spans/basic.md'), 'utf8');
    const events = mergeAudits([{ source: 'basic.md', text }]).map((e) => ({ ...e, category: categoryOf(e.event) }));
    const spans = buildSpans(events);
    expect(spans.some((s) => s.kind === 'intent')).toBe(true);
    expect(spans.some((s) => s.kind === 'stage' && s.name === 'code-generation')).toBe(true);
    expect(spans.some((s) => s.kind === 'agent')).toBe(true);
  });
  it('timeShare sums', () => {
    const span = { startMs: 0, endMs: 100 };
    expect(timeShare(span)[0].ms).toBe(100);
  });
  it('stateAt', async () => {
    const text = await fs.readFile(path.resolve(__dirname, '../fixtures/audit/spans/basic.md'), 'utf8');
    const events = mergeAudits([{ source: 'basic.md', text }]).map((e) => ({ ...e, category: categoryOf(e.event) }));
    const t = Date.parse('2026-11-14T02:01:30Z');
    const st = stateAt(events, t);
    expect(st['code-generation']).toBe('in-progress');
  });
  it('unknown events do not throw', () => {
    expect(() => buildSpans([{ event: 'FOO', fields: {}, timeMs: 1 }])).not.toThrow();
    expect(() => buildSpans([{ event: 'BAR', fields: {} }])).not.toThrow();
  });
});
