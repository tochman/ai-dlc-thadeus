// US-1307 FR1–FR3, FR5: the Group by pills, the group rows and the Good patterns panel in Velocity, and the per-person setting.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { t } from '../../src/shared/i18n.js';

vi.mock('../../src/renderer/TerminalContext.jsx', () => ({ useTerminal: () => null }));
const { default: VelocityView } = await import('../../src/renderer/VelocityView.jsx');
const { default: ProjectSettingsView } = await import('../../src/renderer/ProjectSettingsView.jsx');

const VELOCITY = {
  intents: [],
  stories: [],
  releases: [],
  project: { finished: 0, running: 0, storiesDone: 0, avgActiveMs: null, week: [], month: [] },
  sources: { intents: 0, shards: 0, epicFiles: [], git: null, missing: [] }
};

const ANNA = { email: 'anna@x.se', name: 'Anna' };
const row = (dirName, usd, reworkUsd, machines, author, extra = {}) => ({
  dirName,
  scope: 'feature',
  finished: true,
  stories: [`US-${dirName}`],
  machines,
  author,
  usd,
  reworkUsd,
  models: ['claude-opus'],
  hints: 1,
  prs: [],
  ...extra
});
const ROWS = [row('a', 10, 1, ['mac'], ANNA), row('b', 4, 2, ['mac', 'linux'], null), row('c', 6, 0, ['linux'], ANNA, { scope: 'quick-fix' })];

async function renderView(insights, rulesOn = true) {
  window.bridge = {
    getVelocity: vi.fn(async () => VELOCITY),
    getTeamInsights: vi.fn(async () => insights),
    costRulesStatus: vi.fn(async () => ({ on: rulesOn, lines: {}, missing: {} }))
  };
  render(<VelocityView projectId="p1" space="default" />);
  return screen.findByTestId('velocity-group');
}

afterEach(() => {
  cleanup();
  delete window.bridge;
});

// The text the app's tooltip (US-0414) shows on keyboard focus, '' when the cell has none.
function focusTip(el) {
  fireEvent.focus(el);
  const text = screen.queryByRole('tooltip')?.textContent ?? '';
  fireEvent.blur(el);
  return text;
}

describe('estimated cost in Velocity (US-0090 AC3)', () => {
  it('marks an estimated cost and cost per story with ≈ and the estimate tip, and a confirmed cost with neither', async () => {
    await renderView({ rows: [row('a', 10, 1, ['mac'], ANNA), row('b', 4, 2, ['linux'], null, { estimated: true })], me: null, perPerson: false });
    const [team] = screen.getAllByTestId('velocity-group-row');
    expect(team.cells[2].textContent).toBe('≈$14.00');
    expect(focusTip(team.cells[2])).toBe(t('cost.estimate.tip'));
    expect(team.cells[4].textContent).toBe('≈$7.00');
    fireEvent.click(screen.getByTestId('velocity-group-machine'));
    const [linux, mac] = screen.getAllByTestId('velocity-group-row');
    expect(linux.cells[2].textContent).toBe('≈$4.00');
    expect(mac.cells[2].textContent).toBe('$10.00');
    expect(focusTip(mac.cells[2])).toBe('');
  });
});

describe('Team insights in Velocity (US-1307)', () => {
  it('shows Team, Machine and Me, and Person only when the setting is on (FR1, FR2)', async () => {
    await renderView({ rows: ROWS, me: 'anna@x.se', perPerson: false });
    expect(window.bridge.getTeamInsights).toHaveBeenCalledWith('p1', 'default');
    for (const by of ['team', 'machine', 'me']) expect(screen.getByTestId(`velocity-group-${by}`)).toBeTruthy();
    expect(screen.queryByTestId('velocity-group-person')).toBeNull();
    cleanup();
    await renderView({ rows: ROWS, me: null, perPerson: true });
    expect(screen.getByTestId('velocity-group-person')).toBeTruthy();
  });

  it('gives one row per group with the same figures, Team first (FR1.3)', async () => {
    await renderView({ rows: ROWS, me: 'anna@x.se', perPerson: true });
    const rows = () => screen.getAllByTestId('velocity-group-row');
    expect(rows()).toHaveLength(1);
    expect(rows()[0].textContent).toContain(t('velocity.group.team'));
    expect(screen.getByTestId('velocity-group-team').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByTestId('velocity-group-machine'));
    expect(rows().map((r) => r.cells[0].textContent)).toEqual(['linux', 'mac']);
    fireEvent.click(screen.getByTestId('velocity-group-person'));
    expect(rows().map((r) => r.cells[0].textContent)).toEqual(['Anna', t('velocity.group.notMerged')]);
  });

  it('says so when Me has no intents, and when the e-mail is unknown (FR2.1)', async () => {
    await renderView({ rows: ROWS, me: 'bo@x.se', perPerson: false });
    fireEvent.click(screen.getByTestId('velocity-group-me'));
    expect(screen.getByTestId('velocity-group-empty').textContent).toBe(t('velocity.group.noMine'));
    cleanup();
    await renderView({ rows: ROWS, me: null, perPerson: false });
    fireEvent.click(screen.getByTestId('velocity-group-me'));
    expect(screen.getByTestId('velocity-group-empty').textContent).toBe(t('velocity.group.noEmail'));
  });

  it('shows the models and scopes of the good intents and the rule pack state, never a person (FR3)', async () => {
    await renderView({ rows: ROWS, me: null, perPerson: true });
    const panel = await screen.findByTestId('velocity-patterns');
    expect(within(panel).getByTestId('velocity-patterns-models').textContent).toContain('opus');
    expect(within(panel).getByTestId('velocity-patterns-scopes').textContent).toMatch(/feature|quick-fix/);
    expect((await within(panel).findByTestId('velocity-patterns-rules')).textContent).toBe(t('velocity.patterns.rulesOn'));
    expect(panel.textContent).not.toContain('Anna');
  });

  it('says there is not enough data yet below three finished intents (FR3)', async () => {
    await renderView({ rows: ROWS.slice(0, 2), me: null, perPerson: false }, false);
    const panel = await screen.findByTestId('velocity-patterns');
    expect(within(panel).getByTestId('velocity-patterns-few').textContent).toBe(t('velocity.patterns.notEnough'));
    expect((await within(panel).findByTestId('velocity-patterns-rules')).textContent).toBe(t('velocity.patterns.rulesOff'));
  });
});

describe('The per-person setting (US-1307 FR2)', () => {
  it('is off by default, and turning it on saves teamPerPerson', async () => {
    const settings = { featureDocs: 'auto', featuresPath: 'docs/FEATURES.md' };
    window.bridge = { setProjectSettings: vi.fn(async (_id, partial) => ({ ...settings, ...partial })) };
    render(<ProjectSettingsView projectId="p1" settings={settings} />);
    const box = screen.getByTestId('project-settings-team-per-person');
    expect(box.checked).toBe(false);
    fireEvent.click(box);
    fireEvent.click(screen.getByTestId('project-settings-save'));
    await screen.findByTestId('project-settings-saved');
    expect(window.bridge.setProjectSettings).toHaveBeenCalledWith('p1', { ...settings, teamPerPerson: true });
  });
});
