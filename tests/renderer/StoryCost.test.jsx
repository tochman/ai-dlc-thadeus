// US-1303 FR6, FR6.3, NFR2, NFR3: a story, epic or release figure next to its status, and its detail.
// US-1306 FR1.3, FR5, FR6.1: the AI share beside it, and the line shown while it is off.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { AiShareDetail, AiShareOff, CostBadge, CostDetail } from '../../src/renderer/StoryCost.jsx';
import { rollUp } from '../../src/main/parsers/storyCost.js';
import { rollUp as rollUpAiShare } from '../../src/main/parsers/aiShare.js';
import { t } from '../../src/shared/i18n.js';

afterEach(cleanup);

const row = (name, usd, totalTokens) => ({ name, usd, totalTokens });
function cost(usd, { complete = true, rework = null } = {}) {
  const tokens = { input: 1000, output: 200, cacheWrite: 300, cacheRead: 5000 };
  return {
    total: { usd, tokens, totalTokens: 6500 },
    byStage: [row('code-generation', usd, 6500)],
    byAgent: [row('developer', usd, 6500)],
    byModel: [row('claude-opus-5-5', usd, 6500)],
    complete,
    rework
  };
}
const rework = { total: { usd: 1, tokens: 1000 }, share: 0.25, estimate: false, byStage: { 'code-generation': { usd: 1, tokens: 1000 } } };
const figureOf = (input, id = 'US-1303') => rollUp(input).stories[id];

describe('CostBadge (US-1303 FR6.1, FR6.3)', () => {
  it('shows the figure in dollars', () => {
    render(<CostBadge figure={figureOf({ delivered: { a: ['US-1303'] }, perIntent: { a: cost(4) } })} />);
    expect(screen.getByTestId('story-cost-badge').textContent).toBe('$4.00');
  });

  it('shows nothing without a figure (0 with no linked intent)', () => {
    const { container } = render(<CostBadge figure={undefined} />);
    expect(container.textContent).toBe('');
  });

  it('says a shared figure is shared with N stories, and marks an incomplete one', () => {
    render(<CostBadge figure={figureOf({ delivered: { a: ['US-1301', 'US-1302', 'US-1303'] }, perIntent: { a: cost(9, { complete: false }) } })} />);
    expect(screen.getByTestId('story-cost-badge').textContent).toBe('$3.00* · delad med 3 storys');
  });
});

describe('CostDetail (US-1303 FR6.2, FR6.3, FR4, NFR2)', () => {
  it('shows the total, the tokens and the rework share', () => {
    render(<CostDetail figure={figureOf({ delivered: { a: ['US-1303'] }, perIntent: { a: cost(4, { rework }) } })} />);
    const d = screen.getByTestId('story-cost-detail');
    expect(d.textContent).toMatch(/\$4\.00/);
    expect(d.textContent).toMatch(/input 1,0 k · output 200 · cache write 300 · cache read 5,0 k/);
    expect(screen.getByTestId('story-cost-rework').textContent).toBe('Omarbete: $1.00 · 25 % av kostnaden');
    expect(screen.queryByTestId('story-cost-incomplete')).toBeNull();
  });

  it('says a figure with an unpriced model is incomplete', () => {
    render(<CostDetail figure={figureOf({ delivered: { a: ['US-1303'] }, perIntent: { a: cost(4, { complete: false }) } })} />);
    expect(screen.getByTestId('story-cost-incomplete').textContent).toBe('Ofullständig: en modell saknar pris');
  });

  it('folds out the split by stage, agent and model, stage rows with their rework', () => {
    render(<CostDetail figure={figureOf({ delivered: { a: ['US-1303'] }, perIntent: { a: cost(4, { rework }) } })} />);
    expect(screen.queryByTestId('story-cost-split')).toBeNull();
    fireEvent.click(screen.getByTestId('story-cost-split-toggle'));
    const split = screen.getByTestId('story-cost-split');
    const stage = within(split).getByText('code-generation').closest('tr');
    expect(stage.textContent).toMatch(/\$4\.00.*\$1\.00/);
    expect(within(split).getByText('developer')).toBeTruthy();
    expect(within(split).getByText('opus-5-5')).toBeTruthy();
  });

  it('names its intents: shared, no cost recorded, rework not known', () => {
    const fig = figureOf({ delivered: { a: ['US-1303', 'US-1304'], b: ['US-1303'] }, perIntent: { a: cost(4, { rework }), b: null } });
    render(<CostDetail figure={fig} />);
    const rows = screen.getAllByTestId('story-cost-intent').map((el) => el.textContent);
    expect(rows).toEqual(['a · delad med 2 storys', 'b · ingen kostnad registrerad · omarbete okänt']);
  });
});

// US-1306 FR5, FR6.1: a story's AI share, its PR list, and the line shown while the setting is off.
const T = new Date(2026, 10, 10, 9).getTime();
const pr = (n, mergedAt, lines = {}, evidence = true) => ({
  sha: `s${n}`,
  pr: n,
  story: 'US-1306',
  mergedAt,
  subject: `feat(US-1306): del ${n} (#${n})`,
  evidence,
  estimate: true,
  basis: 'intent',
  agent: 0,
  hand: 0,
  mixed: 0,
  byTool: {},
  ...lines
});
const shareOf = (prs) => rollUpAiShare({ prs }).stories['US-1306'];

describe('AiShareDetail (US-1306 FR5, FR6.1)', () => {
  it('shows the share and the agent, hand and mixed lines', () => {
    render(<AiShareDetail figure={shareOf([pr(12, T, { agent: 60, hand: 30, mixed: 10 })])} />);
    expect(screen.getByTestId('ai-share-share').textContent).toBe(t('aiShare.share', { share: 60 }));
    expect(screen.getByTestId('ai-share-lines').textContent).toBe(t('aiShare.lines', { agent: 60, hand: 30, mixed: 10 }));
    expect(screen.getByTestId('ai-share-estimate').textContent).toBe(t('aiShare.method'));
  });

  it('counts the PRs without evidence apart and leaves them out of the share', () => {
    render(<AiShareDetail figure={shareOf([pr(12, T, { agent: 50, hand: 50 }), pr(13, T + 1, {}, false)])} />);
    expect(screen.getByTestId('ai-share-share').textContent).toBe(t('aiShare.share', { share: 50 }));
    expect(screen.getByTestId('ai-share-no-evidence').textContent).toBe(t('aiShare.noEvidence', { n: 1 }));
  });

  it('says there is no share when no PR has evidence', () => {
    render(<AiShareDetail figure={shareOf([pr(13, T, {}, false)])} />);
    expect(screen.getByTestId('ai-share-share').textContent).toBe(t('aiShare.noShare'));
  });

  it('lists the PRs newest first with their split, a PR without evidence marked as such', () => {
    render(<AiShareDetail figure={shareOf([pr(12, T, { agent: 60, hand: 40 }), pr(13, T + 1, {}, false)])} list />);
    const [first, second] = screen.getAllByTestId('ai-share-pr');
    expect(first.textContent).toContain('#13');
    expect(first.textContent).toContain(t('aiShare.prNoEvidence'));
    expect(second.textContent).toContain('#12');
    expect(second.textContent).toContain(t('aiShare.prLines', { agent: 60, hand: 40, mixed: 0 }));
  });

  it('shows no PR list without `list`, and nothing without a figure', () => {
    const { container } = render(<AiShareDetail figure={undefined} />);
    expect(container.textContent).toBe('');
    render(<AiShareDetail figure={shareOf([pr(12, T, { agent: 1 })])} />);
    expect(screen.queryByTestId('ai-share-pr')).toBeNull();
  });
});

describe('AiShareOff (US-1306 FR1.3)', () => {
  it('says the share is off and links to the setting', () => {
    const onOpenSettings = vi.fn();
    render(<AiShareOff onOpenSettings={onOpenSettings} />);
    expect(screen.getByTestId('ai-share-off').textContent).toContain(t('aiShare.off'));
    fireEvent.click(screen.getByTestId('ai-share-settings-link'));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });
});
