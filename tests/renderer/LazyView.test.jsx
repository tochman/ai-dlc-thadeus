// US-0082 FR1.2, FR2: a view loads the first time it is opened, with a loading strip and a retryable error.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { lazyView } from '../../src/renderer/LazyView.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** A loader whose promise the test settles: `resolve(module)` or `reject(error)`. */
function controlled() {
  const calls = [];
  const loader = vi.fn(
    () =>
      new Promise((resolve, reject) => {
        calls.push({ resolve, reject });
      })
  );
  return { loader, calls };
}

const Hello = ({ who }) => <p data-testid="hello">Hej {who}</p>;

describe('lazyView', () => {
  it('shows the loading strip while the view loads, then the view (FR2.1)', async () => {
    const { loader, calls } = controlled();
    const View = lazyView(loader);
    render(<View who="Kirk" />);
    expect(screen.getByTestId('view-loading').textContent).toContain('Laddar vyn');
    calls[0].resolve({ default: Hello });
    expect((await screen.findByTestId('hello')).textContent).toContain('Hej Kirk');
    expect(screen.queryByTestId('view-loading')).toBeNull();
  });

  it('does not load the view again when it is opened a second time (FR1.2)', async () => {
    const { loader, calls } = controlled();
    const View = lazyView(loader);
    const first = render(<View who="a" />);
    calls[0].resolve({ default: Hello });
    await screen.findByTestId('hello');
    first.unmount();
    render(<View who="b" />);
    expect((await screen.findByTestId('hello')).textContent).toContain('Hej b');
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('picks a named export when asked (FR1.1, IntentVelocity)', async () => {
    const { loader, calls } = controlled();
    const View = lazyView(loader, 'Named');
    render(<View who="Spock" />);
    calls[0].resolve({ default: () => <p>fel</p>, Named: Hello });
    expect((await screen.findByTestId('hello')).textContent).toContain('Hej Spock');
  });

  it('shows an error with Try again when the view fails to load (FR2.2)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { loader, calls } = controlled();
    const View = lazyView(loader);
    render(<View who="x" />);
    calls[0].reject(new Error('chunk gone'));
    const error = await screen.findByTestId('view-load-error');
    expect(error.textContent).toContain('Vyn kunde inte laddas');
    expect(screen.getByRole('button', { name: 'Försök igen' })).toBeTruthy();
  });

  it('loads the view again on Try again, and shows it when that succeeds (FR2.2)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { loader, calls } = controlled();
    const View = lazyView(loader);
    render(<View who="Uhura" />);
    calls[0].reject(new Error('offline'));
    fireEvent.click(await screen.findByRole('button', { name: 'Försök igen' }));
    expect(loader).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('view-loading')).toBeTruthy();
    calls[1].resolve({ default: Hello });
    expect((await screen.findByTestId('hello')).textContent).toContain('Hej Uhura');
    expect(screen.queryByTestId('view-load-error')).toBeNull();
  });

  it('shows a given fallback with the props while loading and after a failure (inline use)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { loader, calls } = controlled();
    const View = lazyView(loader, 'default', ({ who }) => <span data-testid="plain">{who}</span>);
    render(<View who="Sulu" />);
    expect(screen.getByTestId('plain').textContent).toBe('Sulu');
    expect(screen.queryByTestId('view-loading')).toBeNull();
    calls[0].reject(new Error('gone'));
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.getByTestId('plain').textContent).toBe('Sulu');
    expect(screen.queryByTestId('view-load-error')).toBeNull();
  });

  it('keeps the rest of the app rendered when a view fails (FR2.2)', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { loader, calls } = controlled();
    const View = lazyView(loader);
    render(
      <main>
        <nav data-testid="sibling">Bryggan</nav>
        <View />
      </main>
    );
    calls[0].reject(new Error('boom'));
    await screen.findByTestId('view-load-error');
    expect(screen.getByTestId('sibling').textContent).toContain('Bryggan');
  });
});
