// US-1501 FR7.2, FR8: the Journal section in Configuration's project settings: share switch, retention days, a preview
// of the nested .gitignore change that only a confirm applies, and a status line.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

vi.mock('../../src/renderer/TerminalContext.jsx', () => ({ useTerminal: () => null }));
const { JournalSection } = await import('../../src/renderer/ProjectSettingsView.jsx');

let journal;
beforeEach(() => {
  journal = {
    getSetting: vi.fn(async () => ({ share: false, retentionDays: 90 })),
    preview: vi.fn(async (_id, share) => ({ file: '.thadeus/journal/.gitignore', change: share ? 'remove' : 'add' })),
    setSetting: vi.fn(async (_id, setting) => ({ ok: true, setting }))
  };
  window.bridge = { journal };
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const loaded = async () => {
  render(<JournalSection projectId="p1" />);
  await waitFor(() => expect(screen.getByTestId('project-journal-retention').value).toBe('90'));
};

describe('JournalSection (US-1501 FR8, FR7.2)', () => {
  it('shows the saved setting of this project', async () => {
    journal.getSetting.mockResolvedValueOnce({ share: true, retentionDays: 30 });
    render(<JournalSection projectId="p1" />);
    await waitFor(() => expect(screen.getByTestId('project-journal-retention').value).toBe('30'));
    expect(screen.getByTestId('project-journal-share').checked).toBe(true);
    expect(journal.getSetting).toHaveBeenCalledWith('p1');
  });

  it('turning sharing on shows the .gitignore change first and saves only on confirm (FR7.2)', async () => {
    await loaded();
    fireEvent.click(screen.getByTestId('project-journal-share'));
    fireEvent.click(screen.getByTestId('project-journal-save'));
    const preview = await screen.findByTestId('project-journal-preview');
    expect(preview.textContent).toContain('.thadeus/journal/.gitignore');
    expect(journal.preview).toHaveBeenCalledWith('p1', true);
    expect(journal.setSetting).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('project-journal-confirm'));
    await waitFor(() => expect(journal.setSetting).toHaveBeenCalledWith('p1', { share: true, retentionDays: 90 }));
    expect((await screen.findByTestId('project-journal-status')).textContent).toMatch(/Sparat/);
    expect(screen.queryByTestId('project-journal-preview')).toBeNull();
  });

  it('cancel in the preview saves nothing and closes it', async () => {
    await loaded();
    fireEvent.click(screen.getByTestId('project-journal-share'));
    fireEvent.click(screen.getByTestId('project-journal-save'));
    await screen.findByTestId('project-journal-preview');
    fireEvent.click(screen.getByTestId('project-journal-cancel'));
    expect(screen.queryByTestId('project-journal-preview')).toBeNull();
    expect(journal.setSetting).not.toHaveBeenCalled();
  });

  it('a change with no file change saves straight away', async () => {
    journal.preview.mockResolvedValueOnce({ file: '.thadeus/journal/.gitignore', change: null });
    await loaded();
    fireEvent.change(screen.getByTestId('project-journal-retention'), { target: { value: '14' } });
    fireEvent.click(screen.getByTestId('project-journal-save'));
    await waitFor(() => expect(journal.setSetting).toHaveBeenCalledWith('p1', { share: false, retentionDays: 14 }));
    expect(screen.queryByTestId('project-journal-preview')).toBeNull();
  });

  it('a retention that is not a whole number from 1 to 3650 days blocks saving', async () => {
    await loaded();
    for (const value of ['0', '2.5', '4000', '']) {
      fireEvent.change(screen.getByTestId('project-journal-retention'), { target: { value } });
      expect(screen.getByTestId('project-journal-save').disabled).toBe(true);
      expect(screen.getByTestId('project-journal-invalid')).toBeTruthy();
    }
  });

  it('a refused save shows its message in the status line', async () => {
    journal.preview.mockResolvedValueOnce({ file: '.thadeus/journal/.gitignore', change: null });
    journal.setSetting.mockResolvedValueOnce({ ok: false, error: { code: 'noProjectFile', message: 'Välj ett ramverk först.' } });
    await loaded();
    fireEvent.click(screen.getByTestId('project-journal-save'));
    const status = await screen.findByTestId('project-journal-status');
    expect(status.textContent).toBe('Välj ett ramverk först.');
    expect(status.getAttribute('role')).toBe('alert');
  });

  it('a failed load shows the error and keeps the defaults', async () => {
    journal.getSetting.mockRejectedValueOnce(new Error('disk gone'));
    render(<JournalSection projectId="p1" />);
    expect((await screen.findByTestId('project-journal-status')).textContent).toContain('disk gone');
    expect(screen.getByTestId('project-journal-share').checked).toBe(false);
    expect(screen.getByTestId('project-journal-retention').value).toBe('90');
  });
});
