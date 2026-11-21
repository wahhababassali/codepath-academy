import { useState } from 'react';
import { Highlight } from '../lib/markup';

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copy = () => {
    const done = (s: 'copied' | 'failed') => {
      setState(s);
      setTimeout(() => setState('idle'), 1800);
    };
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => done('copied'), () => done('failed'));
    else done('failed');
  };
  return (
    <button type="button" className="mini" onClick={copy}>
      {state === 'copied' ? 'Copied' : state === 'failed' ? 'Select and copy' : label}
    </button>
  );
}

export function CodeBlock({ code, title, children }: { code: string; title?: string; children?: React.ReactNode }) {
  return (
    <figure className="code">
      <figcaption className="code-top">
        <span className="file">{title ?? 'Java'}</span>
        <span className="tools">
          {children}
          <CopyButton text={code} />
        </span>
      </figcaption>
      <pre tabIndex={0}>
        <code><Highlight code={code} /></code>
      </pre>
    </figure>
  );
}

/** Code with a 1-based line gutter, used for examples that have line-by-line notes. */
export function NumberedCode({ code, title, children }: { code: string; title?: string; children?: React.ReactNode }) {
  const lines = code.split('\n');
  return (
    <figure className="code">
      <figcaption className="code-top">
        <span className="file">{title ?? 'Main.java'}</span>
        <span className="tools">
          {children}
          <CopyButton text={code} />
        </span>
      </figcaption>
      <pre tabIndex={0} className="numbered">
        <code>
          {lines.map((l, i) => (
            <span className="ln" key={i} data-n={i + 1}><Highlight code={l} />{'\n'}</span>
          ))}
        </code>
      </pre>
    </figure>
  );
}
