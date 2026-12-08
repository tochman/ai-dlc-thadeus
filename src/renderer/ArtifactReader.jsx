import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { t } from '../shared/i18n.js';
import { useEditor } from './editor/EditorContext.jsx';
import Tooltip from './Tooltip.jsx';
import { lazyView } from './LazyView.jsx';

// US-0082 Step 6a: the markdown libraries load on first use. A one-line inline view shows its plain text meanwhile.
const Markdown = lazyView(() => import('./Markdown.jsx'));
const InlineMarkdown = lazyView(
  () => import('./Markdown.jsx'),
  'default',
  ({ children }) => children
);

const bridge = window.bridge;
const errorText = (err) => String(err?.message ?? err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '');

function prettyJson(text) {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text; // half-written or invalid JSON is shown as-is
  }
}

// Raw HTML in artifacts is never rendered: react-markdown escapes it unless rehype-raw is added (FR6.4).
// Links never navigate the app window (main blocks navigation): a web link opens in the OS browser through main's
// window-open handler, any other link is shown as plain text.
const markdownComponents = {
  a: ({ children, href }) =>
    /^https?:\/\//.test(href ?? '') ? (
      <a className="md-link" href={href} target="_blank" rel="noreferrer">
        {children}
      </a>
    ) : (
      <Tooltip text={href} focusable>
        <span className="md-link">{children}</span>
      </Tooltip>
    ),
  img: ({ alt }) => <span className="muted">{t('intents.files.image', { alt: alt ?? '' })}</span>
};

/**
 * Markdown without raw HTML, pretty JSON, or plain text. Also used for files read from git (RefreshPanel).
 * `html="text"` (US-0506 u1 K7, agent text): raw HTML is shown as escaped text instead of being dropped, so a
 * `<script>` in an agent's question is visible as text (AC1.1.3). It is never parsed into elements either way.
 */
// US-0506 u3 D11: inline mode keeps only inline elements; a paragraph, heading, list, quote or code block is unwrapped
// to its text, so a one-line view (the latest-message strip) adds no block element. Same components, raw HTML skipped.
const INLINE = ['strong', 'em', 'del', 'code', 'a', 'img'];

export function FileContent({ rel, content, html = 'skip', inline = false }) {
  if (inline)
    return (
      <span className="markdown markdown-inline">
        <InlineMarkdown components={markdownComponents} allowedElements={INLINE} unwrapDisallowed skipHtml>
          {content}
        </InlineMarkdown>
      </span>
    );
  return rel.endsWith('.md') ? (
    <div className="markdown">
      <Markdown components={markdownComponents} skipHtml={html !== 'text'}>
        {content}
      </Markdown>
    </div>
  ) : (
    <pre className="code-block">{rel.endsWith('.json') ? prettyJson(content) : content}</pre>
  );
}

/**
 * One file with its actions. `editable={false}` hides "Redigera" and `html="text"` shows raw HTML as text
 * (US-1402 NFR3.2, NFR5.2: a Spec Kit file is never saved from the app, and a `<script>` in it is only text).
 */
export function FileView({ projectId, rel, editable = true, html = 'skip' }) {
  const { t } = useTranslation();
  const editor = useEditor(); // "Redigera" opens the file in the app's editor (EPIC-10 US-1001)
  const [content, setContent] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setContent(null);
    setError(null);
    bridge
      .readFile(projectId, rel)
      .then((text) => !cancelled && setContent(text))
      .catch((err) => !cancelled && setError(errorText(err)));
    return () => {
      cancelled = true;
    };
  }, [projectId, rel]);

  async function act(fn) {
    try {
      setError(null);
      await fn(projectId, rel);
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <div className="file-view">
      <div className="file-actions">
        <code className="file-path">{rel}</code>
        {editor && editable && (
          <button className="btn btn-accent" onClick={() => editor.open(rel)} data-testid="artifact-reader-edit">
            {t('common.edit')}
          </button>
        )}
        <button className="btn" onClick={() => act(bridge.revealInFinder)} data-testid="artifact-reader-reveal">
          {bridge.platform === 'darwin' ? t('common.revealFinder') : t('common.revealFiles')}
        </button>
        <button className="btn btn-quiet" onClick={() => act(bridge.openInEditor)} data-testid="artifact-reader-open-editor">
          {t('common.openInEditor')}
        </button>
      </div>
      {error && (
        <p className="banner banner-error" role="alert">
          {error}
        </p>
      )}
      {content == null && !error && <p className="muted">{t('common.reading')}</p>}
      {content != null && <FileContent rel={rel} content={content} html={html} />}
    </div>
  );
}

export default function ArtifactReader({ projectId, groups, selected, onSelect, editable = true }) {
  const { t } = useTranslation();
  if (groups.length === 0) return <p className="muted">{t('intents.files.none')}</p>;
  return (
    <div className="artifact-reader" data-testid="artifact-reader">
      <nav className="file-tree" aria-label={t('intents.files.label')}>
        {groups.map((g) => (
          <section key={g.dir}>
            <h4 className="file-group">{g.dir}</h4>
            <ul>
              {g.files.map((f) => (
                <li key={f.rel}>
                  <button
                    className={`link ${selected === f.rel ? 'is-selected' : ''}`}
                    aria-current={selected === f.rel}
                    onClick={() => onSelect(f.rel)}
                    data-testid="artifact-reader-file"
                  >
                    {f.name}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
      {selected ? <FileView projectId={projectId} rel={selected} editable={editable} /> : <p className="muted">{t('intents.files.pick')}</p>}
    </div>
  );
}
