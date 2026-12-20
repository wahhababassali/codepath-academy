import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { normalizeOutput, runCode, RunnerError, type RunLanguage } from '../lib/runner';
import { Outcome, type RunState } from './RunnableEditor';
import { LANG } from '../lib/langs';
import { Highlight } from '../lib/markup';
import '../workbench.css';

export interface Starter { key: string; label: string; code: string; stdin: string }
interface Tab { id: string; name: string; code: string; stdin: string }
interface Saved { tabs: Tab[]; active: string; dark: boolean }

const KEYS: Record<RunLanguage, string> = {
  java: 'cpa.workbench.v1',
  python: 'cpa.workbench.python.v1',
  javascript: 'cpa.workbench.javascript.v1',
  cpp: 'cpa.workbench.cpp.v1',
  mysql: 'cpa.workbench.mysql.v1',
  csharp: 'cpa.workbench.csharp.v1',
  kotlin: 'cpa.workbench.kotlin.v1',
  go: 'cpa.workbench.go.v1',
};
const BLANKS: Record<RunLanguage, string> = {
  java: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, Java!");
    }
}`,
  python: `name = input("What is your name? ")
print("Hello,", name)`,
  javascript: `const name = prompt("What is your name? ") ?? "friend";
console.log("Hello, " + name + "!");`,
  cpp: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello, C++!" << endl;
    return 0;
}`,
  mysql: `CREATE TABLE students (
    id INT PRIMARY KEY,
    name VARCHAR(100) NOT NULL
);

INSERT INTO students (id, name) VALUES (1, 'Ada');
SELECT id, name FROM students ORDER BY name;`,
  csharp: `using System;

class Program
{
    static void Main()
    {
        Console.WriteLine("Hello, C#!");
    }
}`,
  kotlin: `fun main() {
    println("Hello, Kotlin!")
}`,
  go: `package main

import "fmt"

func main() {
    fmt.Println("Hello, Go!")
}`,
};
const uid = () => Math.random().toString(36).slice(2, 8);

function load(KEY: string): Saved | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null') as Saved | null;
    if (v && Array.isArray(v.tabs) && v.tabs.length && v.tabs.every((t) => typeof t.code === 'string' && typeof t.name === 'string')) return v;
  } catch { /* storage may be blocked */ }
  return null;
}

export function Workbench({ starters, incoming, language = 'java' }: { starters: Starter[]; incoming?: Starter | null; language?: RunLanguage }) {
  const KEY = KEYS[language];
  const BLANK = BLANKS[language];
  const ext = LANG[language].ext;
  const mainName = LANG[language].mainFile;
  const initial = useMemo<Saved>(() => {
    const saved = load(KEY);
    const base: Saved = saved ?? { tabs: [{ id: uid(), name: mainName, code: BLANK, stdin: '' }], active: '', dark: true };
    if (incoming) {
      const t = { id: uid(), name: mainName, code: incoming.code, stdin: incoming.stdin };
      return { ...base, tabs: [...base.tabs, t], active: t.id };
    }
    return { ...base, active: base.tabs.some((t) => t.id === base.active) ? base.active : base.tabs[0].id };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [tabs, setTabs] = useState(initial.tabs);
  const [active, setActive] = useState(initial.active);
  const [dark, setDark] = useState(initial.dark);
  const [menu, setMenu] = useState(false);
  const [pane, setPane] = useState<'result' | 'input'>('result');
  const [state, setState] = useState<RunState>({ phase: 'idle' });
  const [saved, setSaved] = useState(false);
  const [renaming, setRenaming] = useState<string | null>(null);
  const runId = useRef(0);
  const gutter = useRef<HTMLDivElement>(null);
  const highlighted = useRef<HTMLPreElement>(null);
  const cur = tabs.find((t) => t.id === active) ?? tabs[0];

  // Persist quietly (debounced) so a refresh never loses work.
  useEffect(() => {
    const h = setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify({ tabs, active: cur.id, dark } satisfies Saved)); } catch { /* ignore */ }
    }, 400);
    return () => clearTimeout(h);
  }, [tabs, cur.id, dark]);

  const patch = (p: Partial<Tab>) => setTabs((ts) => ts.map((t) => (t.id === cur.id ? { ...t, ...p } : t)));
  const switchTo = (id: string) => { runId.current++; setState({ phase: 'idle' }); setActive(id); };
  const addTab = (s?: Starter) => {
    const n = tabs.length + 1;
    const t: Tab = { id: uid(), name: s ? `${s.label.replace(/[^\w ]/g, '').trim().slice(0, 18) || 'Program'}${ext}` : `Program${n}${ext}`, code: s?.code ?? BLANK, stdin: s?.stdin ?? '' };
    setTabs((ts) => [...ts, t]);
    switchTo(t.id);
    setMenu(false);
  };
  const closeTab = (id: string) => {
    if (tabs.length === 1) { setTabs([{ ...tabs[0], code: BLANK, stdin: '' }]); return; }
    const i = tabs.findIndex((t) => t.id === id);
    const rest = tabs.filter((t) => t.id !== id);
    setTabs(rest);
    if (id === cur.id) switchTo(rest[Math.max(0, i - 1)].id);
  };

  const run = async () => {
    if (language === 'mysql') {
      setState({ phase: 'service-error', message: 'A MySQL-compatible execution engine is not available in this app. Your query was not run.' });
      return;
    }
    const mine = ++runId.current;
    setState({ phase: 'running' });
    setPane('result');
    try {
      const outcome = await runCode(language, cur.code, cur.stdin);
      if (mine === runId.current) setState({ phase: 'done', outcome, matched: null });
    } catch (e) {
      if (mine === runId.current) setState({ phase: 'service-error', message: e instanceof RunnerError ? e.message : 'Something unexpected went wrong while running the code.' });
    }
  };
  void normalizeOutput;

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify({ tabs, active: cur.id, dark } satisfies Saved)); } catch { /* ignore */ }
    const url = URL.createObjectURL(new Blob([cur.code], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url; a.download = mainName;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
    setSaved(true);
    setTimeout(() => setSaved(false), 1600);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); void run(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); return; }
    if (e.key === 'Tab' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      const t = e.currentTarget, s = t.selectionStart;
      patch({ code: cur.code.slice(0, s) + '    ' + cur.code.slice(t.selectionEnd) });
      requestAnimationFrame(() => t.setSelectionRange(s + 4, s + 4));
    }
  };

  const lineCount = cur.code.split('\n').length;
  const running = state.phase === 'running';
  const executable = language !== 'mysql';
  const doneMsg = state.phase === 'done' ? (state.outcome.kind === 'ok' ? 'ok' : 'error') : state.phase === 'service-error' ? 'error' : '';

  return (
    <div className={`wb ${dark ? 'wb-dark' : 'wb-light'}`}>
      <div className="wb-bar" role="toolbar" aria-label="Editor toolbar">
        <Link className="wb-ic" to="/dashboard" aria-label="Back to dashboard" title="Dashboard">
          <svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" /></svg>
        </Link>
        <button type="button" className={`wb-ic ${menu ? 'on' : ''}`} onClick={() => setMenu((m) => !m)} aria-expanded={menu} aria-controls="wb-menu" aria-label="Examples menu" title="Examples">
          <svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
        </button>
        <button type="button" className="wb-ic" onClick={save} aria-label={`Save as ${mainName}`} title="Save (Ctrl+S)">
          {saved ? <svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10" /></svg> : <svg viewBox="0 0 24 24"><path d="M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6" /></svg>}
        </button>
        <button type="button" className="wb-ic" onClick={() => setDark((d) => !d)} aria-label={dark ? 'Switch editor to light theme' : 'Switch editor to dark theme'} title="Theme">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" /><path d="M12 3v18" fill="currentColor" /><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" /></svg>
        </button>
        <span className="wb-status" aria-live="polite">{saved ? 'Saved' : running ? 'Running…' : doneMsg === 'ok' ? 'Finished' : doneMsg === 'error' ? 'Needs a fix' : ''}</span>
        <button type="button" className="wb-run" onClick={() => void run()} disabled={!executable || running || !cur.code.trim()} title={!executable ? 'No MySQL runtime is configured' : undefined}>
          {!executable ? 'Run unavailable' : running ? 'Running…' : <>Run <span aria-hidden="true">❯</span></>}
        </button>
      </div>

      <div className="wb-tabs" role="tablist" aria-label="Open programs">
        {tabs.map((t) => (
          <div key={t.id} className={`wb-tab ${t.id === cur.id ? 'on' : ''}`}>
            {renaming === t.id ? (
              <input className="wb-rename" autoFocus defaultValue={t.name} aria-label="Tab name"
                onBlur={(e) => { setTabs((ts) => ts.map((x) => (x.id === t.id ? { ...x, name: e.target.value.trim() || x.name } : x))); setRenaming(null); }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }} />
            ) : (
              <button type="button" role="tab" aria-selected={t.id === cur.id} onClick={() => switchTo(t.id)} onDoubleClick={() => setRenaming(t.id)} title="Double-click to rename">{t.name}</button>
            )}
            <button type="button" className="wb-x" onClick={() => closeTab(t.id)} aria-label={`Close ${t.name}`}>×</button>
          </div>
        ))}
        <button type="button" className="wb-add" onClick={() => addTab()} aria-label="New program tab" title="New program">+</button>
      </div>

      <div className="wb-body">
        {menu && (
          <nav id="wb-menu" className="wb-menu" aria-label="Examples">
            <p>Open an example in a new tab</p>
            {starters.map((s) => <button type="button" key={s.key} onClick={() => addTab(s)}>{s.label}</button>)}
          </nav>
        )}
        <div className="wb-split">
          <div className="wb-code">
            <div className="wb-gutter" ref={gutter} aria-hidden="true">{Array.from({ length: lineCount }, (_, i) => <span key={i}>{i + 1}</span>)}</div>
            <pre ref={highlighted} aria-hidden="true" className="wb-highlight"><code><Highlight code={cur.code} lang={language} />{cur.code.endsWith('\n') ? ' ' : '\n'}</code></pre>
            <textarea
              className="wb-ta" value={cur.code} spellCheck={false} autoCapitalize="off" autoComplete="off" wrap="off"
              aria-label={`${LANG[language].name} code, ${cur.name}`}
              onChange={(e) => patch({ code: e.target.value })} onKeyDown={onKeyDown}
              onScroll={(e) => {
                if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
                if (highlighted.current) {
                  highlighted.current.scrollTop = e.currentTarget.scrollTop;
                  highlighted.current.scrollLeft = e.currentTarget.scrollLeft;
                }
              }}
            />
          </div>
          <div className="wb-result">
            <div className="wb-rtabs" role="tablist">
              <button type="button" role="tab" aria-selected={pane === 'result'} className={pane === 'result' ? 'on' : ''} onClick={() => setPane('result')}>Result</button>
              <button type="button" role="tab" aria-selected={pane === 'input'} className={pane === 'input' ? 'on' : ''} onClick={() => setPane('input')}>Input{cur.stdin ? ' •' : ''}</button>
              <span className="wb-hint">Ctrl+Enter runs · Ctrl+S saves</span>
            </div>
            {pane === 'input' ? (
              <div className="wb-input">
                <label htmlFor="wb-stdin">Program input: what the user types, one answer per line (for Scanner)</label>
                <textarea id="wb-stdin" value={cur.stdin} spellCheck={false} onChange={(e) => patch({ stdin: e.target.value })} />
              </div>
            ) : (
              <div className="wb-out" aria-live="polite">
                {state.phase === 'idle' && <p className="wb-empty">Click <b>Run ❯</b> to see the result here.</p>}
                {state.phase === 'running' && <p className="wb-empty">{LANG[language].running}</p>}
                {state.phase === 'service-error' && <div className="out err"><div className="lab">Could not run your code</div><pre>{state.message}</pre></div>}
                {state.phase === 'done' && <Outcome state={state} />}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
