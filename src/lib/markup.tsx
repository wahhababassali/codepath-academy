import { Fragment, type ReactNode } from 'react';
import type { Lang } from '../types';

// Lesson text supports two inline marks: `code` and **bold**. Nothing else is interpreted, and
// nothing is ever inserted as raw HTML.

const KEYWORDS = new Set(
  'public private protected static final void class new return if else switch case default break continue for while do import package extends implements interface this super try catch finally throw throws true false null int double char boolean long float short byte var record enum abstract instanceof synchronized volatile sealed permits yield'.split(' '),
);
const TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("""[\s\S]*?"""|"(?:[^"\\\n]|\\.)*")|('(?:[^'\\\n]|\\.)')|(\b\d[\d_]*(?:\.\d+)?[LlFfDd]?\b)|(@?[A-Za-z_]\w*)|([\s\S])/g;

const PY_KEYWORDS = new Set(['False', 'None', 'True', 'and', 'as', 'assert', 'async', 'await', 'break', 'class', 'continue', 'def', 'del', 'elif', 'else', 'except', 'finally', 'for', 'from', 'global', 'if', 'import', 'in', 'is', 'lambda', 'nonlocal', 'not', 'or', 'pass', 'raise', 'return', 'try', 'while', 'with', 'yield', 'match', 'case']);
const PY_BUILTINS = new Set(['print', 'input', 'len', 'range', 'int', 'float', 'str', 'bool', 'list', 'dict', 'set', 'tuple', 'sum', 'min', 'max', 'abs', 'round', 'sorted', 'enumerate', 'zip', 'map', 'filter', 'open', 'type', 'isinstance', 'self']);
const PY_TOKEN = /(#[^\n]*)|(\"\"\"[\s\S]*?\"\"\"|'''[\s\S]*?'''|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|(@?[A-Za-z_]\w*)|([\s\S])/g;

function HighlightPython({ code }: { code: string }): ReactNode {
  const out: ReactNode[] = [];
  let i = 0;
  let plain = '';
  const flush = () => { if (plain) { out.push(plain); plain = ''; } };
  for (const m of code.matchAll(PY_TOKEN)) {
    const [text, com, str, num, word] = m;
    if (com) { flush(); out.push(<span key={i++} className="tk-com">{text}</span>); }
    else if (str) { flush(); out.push(<span key={i++} className="tk-str">{text}</span>); }
    else if (num) { flush(); out.push(<span key={i++} className="tk-num">{text}</span>); }
    else if (word) {
      if (word.startsWith('@')) { flush(); out.push(<span key={i++} className="tk-ann">{text}</span>); }
      else if (PY_KEYWORDS.has(word)) { flush(); out.push(<span key={i++} className="tk-kw">{text}</span>); }
      else if (PY_BUILTINS.has(word)) { flush(); out.push(<span key={i++} className="tk-type">{text}</span>); }
      else plain += text;
    } else plain += text;
  }
  flush();
  return <>{out}</>;
}

const JS_KEYWORDS = new Set(['break', 'case', 'catch', 'class', 'const', 'continue', 'debugger', 'default', 'delete', 'do', 'else', 'export', 'extends', 'finally', 'for', 'function', 'if', 'import', 'in', 'instanceof', 'let', 'new', 'of', 'return', 'static', 'super', 'switch', 'this', 'throw', 'try', 'typeof', 'var', 'void', 'while', 'with', 'yield', 'async', 'await', 'get', 'set', 'true', 'false', 'null', 'undefined', 'NaN', 'Infinity']);
const JS_BUILTINS = new Set(['console', 'Math', 'Number', 'String', 'Boolean', 'Array', 'Object', 'JSON', 'Date', 'Promise', 'Map', 'Set', 'WeakMap', 'WeakSet', 'Symbol', 'RegExp', 'Error', 'TypeError', 'RangeError', 'parseInt', 'parseFloat', 'isNaN', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'prompt', 'document', 'window', 'require', 'process', 'BigInt', 'Intl', 'globalThis']);
const JS_TOKEN = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\[\s\S])*`)|(\b0[xX][\da-fA-F_]+n?\b|\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?n?\b)|([A-Za-z_$][\w$]*)|([\s\S])/g;
const OTHER_TOKEN = /(--[^\n]*|\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|(\b\d[\d_]*(?:\.\d+)?(?:[eE][+-]?\d+)?\b)|([A-Za-z_$][\w$]*)|([\s\S])/g;
const OTHER_KEYWORDS: Partial<Record<Lang, Set<string>>> = {
  cpp: new Set('alignas auto bool break case catch char class const constexpr continue default delete do double else enum explicit extern false float for friend if inline int long namespace new nullptr operator private protected public return short signed sizeof static struct switch template this throw true try typedef typename union unsigned using virtual void volatile while string vector cout cin endl'.split(' ')),
  csharp: new Set('abstract as async await base bool break byte case catch char checked class const continue decimal default delegate do double else enum event explicit extern false finally fixed float for foreach goto if implicit in int interface internal is lock long namespace new null object operator out override params private protected public readonly ref return sbyte sealed short sizeof stackalloc static string struct switch this throw true try typeof uint ulong unchecked unsafe ushort using virtual void volatile while var'.split(' ')),
  kotlin: new Set('as break class continue do else false for fun if in interface is null object package private protected public return super this throw true try typealias typeof val var when while suspend'.split(' ')),
  go: new Set('break case chan const continue default defer else fallthrough false for func go goto if import interface map package range return select struct switch true type var'.split(' ')),
  mysql: new Set('ADD ALL ALTER AND AS ASC BETWEEN BY CASE CHANGE COLUMN CONSTRAINT CREATE CROSS DATABASE DEFAULT DELETE DESC DISTINCT DROP ELSE END EXISTS FOREIGN FROM FULL JOIN GROUP HAVING IN INDEX INNER INSERT INTO IS KEY LEFT LIKE LIMIT NOT NULL OFFSET ON OR ORDER OUTER PRIMARY REFERENCES RIGHT SELECT SET TABLE THEN UNION UNIQUE UPDATE VALUES WHEN WHERE'.split(' ')),
};

function HighlightOther({ code, lang }: { code: string; lang: Lang }): ReactNode {
  const keywords = OTHER_KEYWORDS[lang] ?? new Set<string>();
  const out: ReactNode[] = [];
  let i = 0;
  let plain = '';
  const flush = () => { if (plain) { out.push(plain); plain = ''; } };
  for (const match of code.matchAll(OTHER_TOKEN)) {
    const [text, comment, string, number, word] = match;
    if (comment) { flush(); out.push(<span key={i++} className="tk-com">{text}</span>); }
    else if (string) { flush(); out.push(<span key={i++} className="tk-str">{text}</span>); }
    else if (number) { flush(); out.push(<span key={i++} className="tk-num">{text}</span>); }
    else if (word && keywords.has(lang === 'mysql' ? word.toUpperCase() : word)) {
      flush();
      out.push(<span key={i++} className="tk-kw">{text}</span>);
    } else plain += text;
  }
  flush();
  return <>{out}</>;
}

function HighlightJs({ code }: { code: string }): ReactNode {
  const out: ReactNode[] = [];
  let i = 0;
  let plain = '';
  const flush = () => { if (plain) { out.push(plain); plain = ''; } };
  for (const m of code.matchAll(JS_TOKEN)) {
    const [text, com, str, num, word] = m;
    if (com) { flush(); out.push(<span key={i++} className="tk-com">{text}</span>); }
    else if (str) { flush(); out.push(<span key={i++} className="tk-str">{text}</span>); }
    else if (num) { flush(); out.push(<span key={i++} className="tk-num">{text}</span>); }
    else if (word) {
      if (JS_KEYWORDS.has(word)) { flush(); out.push(<span key={i++} className="tk-kw">{text}</span>); }
      else if (JS_BUILTINS.has(word)) { flush(); out.push(<span key={i++} className="tk-type">{text}</span>); }
      else plain += text;
    } else plain += text;
  }
  flush();
  return <>{out}</>;
}

export function Highlight({ code, lang = 'java' }: { code: string; lang?: Lang }): ReactNode {
  if (lang === 'python') return <HighlightPython code={code} />;
  if (lang === 'javascript') return <HighlightJs code={code} />;
  if (lang !== 'java') return <HighlightOther code={code} lang={lang} />;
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
