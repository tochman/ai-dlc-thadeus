// US-1412: Spec Kit view modules stay unevaluated until their lazy view is opened.
import { describe, expect, it, vi } from 'vitest';

const evaluated = vi.hoisted(() => ({ shell: 0, choice: 0, rules: 0, framework: 0 }));

vi.mock('../../src/renderer/SpeckitShell.jsx', () => {
  evaluated.shell += 1;
  return { default: () => null };
});
vi.mock('../../src/renderer/FrameworkChoice.jsx', () => {
  evaluated.choice += 1;
  return { default: () => null };
});
vi.mock('../../src/renderer/SpeckitRules.jsx', () => {
  evaluated.rules += 1;
  return { default: () => null };
});
vi.mock('../../src/renderer/FrameworkSection.jsx', () => {
  evaluated.framework += 1;
  return { default: () => null };
});

await import('../../src/renderer/ProjectView.jsx');

describe('ProjectView lazy Spec Kit imports', () => {
  it('does not evaluate Spec Kit view modules when ProjectView is imported', () => {
    expect(evaluated).toEqual({ shell: 0, choice: 0, rules: 0, framework: 0 });
  });
});
