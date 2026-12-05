// US-0082 FR1, FR2: a view whose code loads the first time it is opened, with an LCARS loading strip in its place
// and an error with Try again when the load fails. The rest of the app keeps working.
import { Component, Suspense, lazy, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Bar, Pill } from './Lcars.jsx';

function Loading() {
  const { t } = useTranslation();
  return (
    <div className="lazy-view-loading" aria-busy="true" data-testid="view-loading">
      <Bar
        segs={[
          ['steel', 3],
          ['slate', 1],
          ['slate', 1]
        ]}
      />
      <p className="muted">{t('lazyView.loading')}</p>
    </div>
  );
}

function LoadError({ onRetry }) {
  const { t } = useTranslation();
  return (
    <div className="lazy-view-error" role="alert" data-testid="view-load-error">
      <p>{t('lazyView.failed')}</p>
      <Pill tone="alert" onClick={onRetry}>
        {t('lazyView.retry')}
      </Pill>
    </div>
  );
}

/** US-0082 FR2.2: catches the failed load of one view only, so siblings stay rendered. */
class LoadBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    console.error('[lazyView] view failed to load', error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return this.props.failed ?? <LoadError onRetry={this.props.onRetry} />;
  }
}

/**
 * US-0082 FR1.1, FR1.2, FR2: `lazyView(() => import('./X.jsx'), pick?)` returns a component that loads X on first
 * render and reuses the loaded code after that. `pick` names an export other than `default`.
 * `Fallback` (optional) renders with the same props while loading and after a failed load, in place of the LCARS
 * strip and error; for inline text, where a block strip does not fit. The failure is still logged.
 * Try again builds a fresh `React.lazy`, because a failed one keeps its rejection.
 */
export function lazyView(loader, pick = 'default', Fallback) {
  const make = () => lazy(() => loader().then((m) => ({ default: m[pick] })));
  let View = make();
  return function LazyView(props) {
    const [attempt, setAttempt] = useState(0);
    const retry = () => {
      View = make();
      setAttempt((n) => n + 1);
    };
    return (
      <LoadBoundary key={attempt} onRetry={retry} failed={Fallback && <Fallback {...props} />}>
        <Suspense fallback={Fallback ? <Fallback {...props} /> : <Loading />}>
          <View {...props} />
        </Suspense>
      </LoadBoundary>
    );
  };
}
