// US-0082 Step 6a (NFR1): the markdown libraries live in this module only, so they load the first time
// ArtifactReader's FileContent shows markdown, not at startup. Raw HTML is never parsed (US-0506 K7, FR6.4).
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

const plugins = [remarkGfm];

export default function Markdown({ children, ...rest }) {
  return (
    <ReactMarkdown remarkPlugins={plugins} {...rest}>
      {children}
    </ReactMarkdown>
  );
}
