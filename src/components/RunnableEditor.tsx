import { useContext, useEffect, useId, useRef, useState } from 'react';
import { CodeLang } from './CodeBlock';
import { LANG } from '../lib/langs';
import { normalizeOutput, runCode, RunnerError, type RunOutcome } from '../lib/runner';

export type RunState =
  | { phase: 'idle' }
  | { phase: 'running' }
  | { phase: 'done'; outcome: RunOutcome; matched: boolean | null }
  | { phase: 'service-error'; message: string };

interface Props {
  initialCode: string;
  initialStdin?: string;
  /** When given, the program output is compared with this text after each run. */
  expectedOutput?: string;
  /** Called once when the output matches `expectedOutput`. */
  onPass?: () => void;
  label?: string;
  rows?: number;
  /** Show the stdin box even if the code has no Scanner yet. */
  showStdin?: boolean;
  /** Bump this to load fresh code from outside (for example choosing an example). */
  resetKey?: string | number;
}

export function RunnableEditor({ initialCode, initialStdin = '', expectedOutput, onPass, label, rows, showStdin, resetKey }: Props) {
  const id = useId();
  const lang = useContext(CodeLang);
  const fieldLabel = label ?? LANG[lang].codeLabel;
  const [code, setCode] = useState(initialCode);
  const [stdin, setStdin] = useState(initialStdin);
  const [state, setState] = useState<RunState>({ phase: 'idle' });
  const passed = useRef(false);
  const runId = useRef(0);

  // Load new starter code when the caller changes it.
  useEffect(() => {
    setCode(initialCode);
    setStdin(initialStdin);
    setState({ phase: 'idle' });
    passed.current = false;
    runId.current += 1;
  }, [initialCode, initialStdin, resetKey]);

  const lines = Math.max(rows ?? 0, Math.min(26, code.split('\n').length + 1), 8);
  const needsStdin = showStdin || LANG[lang].readsInput.test(code);

  const run = async () => {
    const mine = ++runId.current;
    setState({ phase: 'running' });
    try {
      const outcome = await runCode(lang, code, stdin);
      if (mine !== runId.current) return;
      let matched: boolean | null = null;
      if (expectedOutput !== undefined && outcome.kind === 'ok') {
        matched = normalizeOutput(outcome.stdout) === normalizeOutput(expectedOutput);
        if (matched && !passed.current) {
          passed.current = true;
          onPass?.();
        }
      } else if (expectedOutput !== undefined) matched = false;
      setState({ phase: 'done', outcome, matched });
    } catch (e) {
      if (mine !== runId.current) return;
      setState({ phase: 'service-error', message: e instanceof RunnerError ? e.message : 'Something unexpected went wrong while running the code.' });
    }
  };

  const reset = () => {
    setCode(initialCode);
    setStdin(initialStdin);
    setState({ phase: 'idle' });
    runId.current += 1;
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      void run();
      return;
    }
    // Tab indents. Press Escape first, then Tab, to move focus out of the editor.
    if (e.key === 'Tab' && !e.shiftKey && !e.altKey && !e.ctrlKey && !e.metaKey && !escaped.current) {
      e.preventDefault();
      const t = e.currentTarget;
      const s = t.selectionStart;
      const next = code.slice(0, s) + '    ' + code.slice(t.selectionEnd);
      setCode(next);
      requestAnimationFrame(() => t.setSelectionRange(s + 4, s + 4));
    }
    escaped.current = e.key === 'Escape';
  };
  const escaped = useRef(false);

  const running = state.phase === 'running';

  return (
    <div className="editor-box">
      <label className="sr" htmlFor={`${id}-code`}>{fieldLabel}</label>
      <textarea
        id={`${id}-code`}
        className="editor"
        value={code}
        rows={lines}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        wrap="off"
        onChange={(e) => setCode(e.target.value)}
        onKeyDown={onKeyDown}
      />
      {needsStdin && (
        <div className="stdin">
          <label htmlFor={`${id}-in`}>Program input (what the user types, one answer per line)</label>
          <textarea id={`${id}-in`} rows={2} value={stdin} spellCheck={false} onChange={(e) => setStdin(e.target.value)} />
        </div>
      )}
      <div className="run">
        <button type="button" className="runbtn" onClick={() => void run()} disabled={running || !code.trim()}>
          <svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 1l9 5-9 5z" /></svg>
          {running ? 'Running…' : 'Run'}
        </button>
        <button type="button" className="mini" onClick={reset}>Reset</button>
        <span className="hint">Ctrl+Enter runs · Tab indents · Esc then Tab leaves the editor</span>
      </div>
      <div aria-live="polite">
        {state.phase === 'running' && <div className="out"><div className="lab">{LANG[lang].running}</div></div>}
        {state.phase === 'service-error' && (
          <div className="out err">
            <div className="lab">Could not run your code</div>
            <pre>{state.message}</pre>
          </div>
        )}
        {state.phase === 'done' && <Outcome state={state} expected={expectedOutput} />}
      </div>
    </div>
  );
}

export function Outcome({ state, expected }: { state: Extract<RunState, { phase: 'done' }>; expected?: string }) {
  const { outcome, matched } = state;
  return (
    <>
      {outcome.kind === 'compile-error' && (
        <div className="out err">
          <div className="lab">Compilation error <i>{outcome.compiler}</i></div>
          <pre>{outcome.message}</pre>
        </div>
      )}
      {outcome.kind === 'runtime-error' && (
        <div className="out err">
          <div className="lab">Runtime error (exit code {outcome.exitCode}) <i>{outcome.compiler}</i></div>
          {outcome.stdout && <pre>{outcome.stdout}</pre>}
          <pre className="stderr">{outcome.stderr}</pre>
        </div>
      )}
      {outcome.kind === 'ok' && (
        <div className="out">
          <div className="lab">Output <i>{outcome.compiler}</i></div>
          <pre>{outcome.stdout === '' ? '(the program printed nothing)' : outcome.stdout}</pre>
          {outcome.stderr && <pre className="stderr">{outcome.stderr}</pre>}
        </div>
      )}
      {matched !== null && expected !== undefined && (
        <div className={`check ${matched ? 'pass' : 'fail'}`}>
          <strong>{matched ? 'Correct: your output matches the expected output.' : 'Not yet: your output does not match the expected output.'}</strong>
          {!matched && (
            <div className="cmp">
              <div><span>Expected</span><pre>{expected}</pre></div>
              <div><span>Yours</span><pre>{outcome.kind === 'ok' ? outcome.stdout || '(nothing)' : '(the program did not finish)'}</pre></div>
            </div>
          )}
        </div>
      )}
    </>
  );
}
