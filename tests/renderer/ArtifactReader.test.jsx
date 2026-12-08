// US-0082 Step 6a (NFR1): the markdown libraries load the first time a markdown file is shown, not at startup.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { FileContent } from '../../src/renderer/ArtifactReader.jsx';

// US-0086: warm the module cache only. React.lazy still suspends on its first render (its import() promise is pending
// in that tick), so the loading strip in the first test still shows; the cold load under load no longer outruns findBy.
beforeAll(() => import('../../src/renderer/Markdown.jsx'));
afterEach(cleanup);

describe('FileContent with on-demand markdown', () => {
  it('shows the loading strip, then the rendered markdown', async () => {
    const { container } = render(<FileContent rel="a.md" content={'# Rubrik\n\n**fet** text'} />);
    expect(screen.getByTestId('view-loading')).toBeTruthy();
    expect((await screen.findByRole('heading', { name: 'Rubrik' })).tagName).toBe('H1');
    expect(container.querySelector('.markdown strong').textContent).toBe('fet');
    expect(screen.queryByTestId('view-loading')).toBeNull();
  });

  it('shows plain text, not a block strip, while an inline line loads', async () => {
    const { container } = render(<FileContent rel="x" content="**hej** där" inline />);
    expect(screen.queryByTestId('view-loading')).toBeNull();
    expect(container.textContent).toContain('hej');
    expect((await screen.findByText('hej')).tagName).toBe('STRONG');
    expect(container.querySelector('.markdown-inline p')).toBeNull();
  });

  it('shows JSON and plain text at once, without loading markdown', () => {
    render(<FileContent rel="a.json" content='{"a":1}' />);
    expect(screen.queryByTestId('view-loading')).toBeNull();
    expect(screen.getByText(/"a": 1/)).toBeTruthy();
  });

  it('still never renders raw HTML (FR6.4)', async () => {
    const { container } = render(<FileContent rel="a.md" content={'hej <b>x</b> **y**'} />);
    await screen.findByText('y');
    expect(container.querySelector('.markdown b')).toBeNull();
  });
});
