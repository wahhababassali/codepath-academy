import { Fragment, type ReactNode } from 'react';

// Lesson text supports two inline marks: `code` and **bold**. Nothing else is interpreted, and
// nothing is ever inserted as raw HTML.

const KEYWORDS = new Set(
  'public private protected static final void class new return if else switch case default break continue for while do import package extends implements interface this super try catch finally throw throws true false null int double char boolean long float short byte var record enum abstract instanceof synchronized volatile sealed permits yield'.split(' '),
);
const TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("""[\s\S]*?"""|"(?:[^"\\\n]|\\.)*")|('(?:[^'\\\n]|\\.)')|(\b\d[\d_]*(?:\.\d+)?[LlFfDd]?\b)|(@?[A-Za-z_]\w*)|([\s\S])/g;

export function Highlight({ code }: { code: string }): ReactNode {
  const out: ReactNode[] = [];
  let i = 0;
  let plain = '';
  const flush = () => {
    if (plain) {
      out.push(plain);
      plain = '';
    }
  };
  for (const m of code.matchAll(TOKEN)) {
    const [text, com, str, chr, num, word] = m;
    if (com) { flush(); out.push(<span key={i++} className="tk-com">{text}</span>); }
    else if (str || chr) { flush(); out.push(<span key={i++} className="tk-str">{text}</span>); }
    else if (num) { flush(); out.push(<span key={i++} className="tk-num">{text}</span>); }
    else if (word) {
      if (word.startsWith('@')) { flush(); out.push(<span key={i++} className="tk-ann">{text}</span>); }
      else if (KEYWORDS.has(word)) { flush(); out.push(<span key={i++} className="tk-kw">{text}</span>); }
      else if (/^[A-Z]/.test(word)) { flush(); out.push(<span key={i++} className="tk-type">{text}</span>); }
      else plain += text;
    } else plain += text;
  }
  flush();
  return <>{out}</>;
}

export function Inline({ text }: { text: string }): ReactNode {
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith('`') && part.endsWith('`') && part.length > 2) return <code key={i}>{part.slice(1, -1)}</code>;
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>;
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

export function plainText(text: string): string {
  return text.replace(/`([^`]+)`/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1');
}
