import { createContext, useContext, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/auth';
import type { Block, Example, Exercise, Lang } from '../types';
import { Inline } from '../lib/markup';
import { CodeBlock, CodeLang, NumberedCode } from './CodeBlock';
import { RunnableEditor } from './RunnableEditor';
import { LANG } from '../lib/langs';

/** The step player provides this so "Open in editor" loads the code into its docked editor instead of leaving the lesson. */
export const EditorBridge = createContext<((code: string, stdin: string, title: string) => void) | null>(null);

export function BlockView({ b }: { b: Block }) {
  switch (b.type) {
    case 'p': return <p><Inline text={b.text} /></p>;
    case 'list': {
      const items = b.items.map((it, i) => <li key={i}><Inline text={it} /></li>);
      return b.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
    }
    case 'code': return <figure className="captioned"><CodeBlock code={b.code} />{b.caption && <figcaption className="caption">{b.caption}</figcaption>}</figure>;
    case 'note': {
      const label = b.kind === 'tip' ? 'Tip' : b.kind === 'warning' ? 'Watch out' : 'Version';
      const icon = b.kind === 'tip' ? 'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z' : b.kind === 'warning' ? 'M12 3l10 18H2zM12 10v5M12 18h.01' : 'M12 22a10 10 0 1 1 0-20 10 10 0 0 1 0 20zM12 8h.01M11 12h1v5h1';
      return <aside className={`note ${b.kind}`}><svg className="note-ico" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={icon} /></svg><div><span className="lab">{label}</span><p><Inline text={b.text} /></p></div></aside>;
    }
    case 'table':
      return (
        <div className="tablewrap" tabIndex={0} role="region" aria-label="Reference table">
          <table>
            <thead><tr>{b.head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
            <tbody>{b.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><Inline text={c} /></td>)}</tr>)}</tbody>
          </table>
        </div>
      );
  }
}

export function ExampleView({ ex, bare }: { ex: Example; bare?: boolean }) {
  const nav = useNavigate();
  const bridge = useContext(EditorBridge);
  const lang = useContext(CodeLang);
  const [notes, setNotes] = useState(false);
  const [expected, setExpected] = useState(false);
  const Code = ex.lineByLine ? NumberedCode : CodeBlock;
  return (
    <article className={bare ? 'example' : 'example card'} aria-labelledby={`ex-${ex.id}`}>
      {bare ? <span id={`ex-${ex.id}`} hidden>{ex.title}</span> : <h3 id={`ex-${ex.id}`}>{ex.title}</h3>}
      <p><Inline text={ex.description} /></p>
      <Code code={ex.code}>
        {ex.runnable && (
          <button type="button" className="mini" onClick={() => (bridge ? bridge(ex.code, ex.stdin ?? '', ex.title) : nav('/editor', { state: { code: ex.code, stdin: ex.stdin ?? '', title: ex.title, lang } }))}>{bridge ? 'Try it' : 'Open in editor'}</button>
        )}
      </Code>
      {ex.runnable ? (
        <>
          <button type="button" className="linkish" onClick={() => setExpected((v) => !v)} aria-expanded={expected}>{expected ? 'Hide expected output' : 'Show expected output'}</button>
          {expected && (
            <div className="out static">
              <div className="lab">Expected output <i>{LANG[lang].checkedWith}</i></div>
              {ex.stdin && <p className="stdin-note">Program input: {ex.stdin.trim().split('\n').join(' ⏎ ')}</p>}
              <pre>{ex.expectedOutput}</pre>
            </div>
          )}
        </>
      ) : (
        <aside className="note version"><span className="lab">Needs setup</span><p><Inline text={ex.requires ?? 'This example needs extra setup.'} /></p>
          {ex.verifiedLocally && ex.expectedOutput && (
            <div className="out static"><div className="lab">Output when run on your computer <i>{LANG[lang].checkedWith}</i></div><pre>{ex.expectedOutput}</pre></div>
          )}
        </aside>
      )}
      {ex.lineByLine && (
        <>
          <button type="button" className="linkish" onClick={() => setNotes((v) => !v)} aria-expanded={notes}>{notes ? 'Hide line-by-line explanation' : 'Show line-by-line explanation'}</button>
          {notes && (
            <ol className="lines">
              {ex.lineByLine.map((n, i) => <li key={i}><span className="range">Line {n.lines}</span><span><Inline text={n.text} /></span></li>)}
            </ol>
          )}
        </>
      )}
    </article>
  );
}

export function ExerciseView({ ex, index, courseId, topicId, bare }: { ex: Exercise; index: number; courseId: Lang; topicId: string; bare?: boolean }) {
  const { completeExercise } = useApp();
  const [hint, setHint] = useState(false);
  const [solution, setSolution] = useState(false);
  const [done, setDone] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const recordCompletion = async (awardXp: boolean) => {
    if (saving || done) return;
    setSaving(true);
    try {
      const saved = await completeExercise(courseId, topicId, ex.id, awardXp);
      if (!saved) {
        setSaveError('Your completion could not be saved. Please try again.');
        return;
      }
      setDone(true);
    } catch (error) {
      const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
        ? error.code
        : 'unknown';
      if (import.meta.env.DEV) console.warn(`Exercise completion save failed (${code})`);
      setSaveError('Your completion could not be saved. Please try again.');
      return;
    } finally {
      setSaving(false);
    }
  };
  return (
    <article className={bare ? 'exercise' : 'exercise card'} aria-labelledby={`exr-${ex.id}`}>
      {bare ? <p id={`exr-${ex.id}`}>{done && <span className="chip good">Solved</span>}</p> : <h3 id={`exr-${ex.id}`}>Exercise {index + 1}: {ex.title} {done && <span className="chip good">Solved</span>}</h3>}
      <p><Inline text={ex.prompt} /></p>
      {ex.interactive === false ? (
        <>
          <CodeBlock code={ex.starterCode} title="Starter code — complete and run locally" />
          <aside className="note version"><span className="lab">Self-assessed practice</span><p>Complete this task in your local development environment, then mark it complete. This practical task is not run or verified by CodePath Academy.</p></aside>
          <button type="button" className="btn alt" disabled={done || saving} onClick={() => { setSaveError(''); void recordCompletion(false); }}>{saving ? 'Saving…' : done ? 'Marked complete' : 'Mark self-assessed task complete'}</button>
        </>
      ) : (
        <RunnableEditor initialCode={ex.starterCode} initialStdin={ex.stdin} expectedOutput={ex.expectedOutput} label={`Code for exercise ${index + 1}`} onPass={() => { void recordCompletion(true); }} />
      )}
      {saveError && <p className="small bad-text" role="alert">{saveError}</p>}
      <div className="btns">
        <button type="button" className="mini dark" onClick={() => setHint((v) => !v)} aria-expanded={hint}>{hint ? 'Hide hint' : 'Show hint'}</button>
        <button type="button" className="mini dark" onClick={() => setSolution((v) => !v)} aria-expanded={solution}>{solution ? 'Hide solution' : 'Show solution'}</button>
      </div>
      {hint && <aside className="note tip"><span className="lab">Hint</span><p><Inline text={ex.hint} /></p></aside>}
      {solution && <CodeBlock code={ex.solution} title="Solution" />}
    </article>
  );
}

