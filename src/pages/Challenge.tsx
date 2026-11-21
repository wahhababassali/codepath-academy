import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { LEVELS } from '../content/curriculum';
import { CodeRace, QuizRace } from '../components/Races';
import { LivePanel } from './Live';
import { liveSupported } from '../lib/liveStore';
import {
  codeChoices, decide, decodeResult, decodeSpec, encodeResult, encodeSpec, findCode, formatMs, loadChallenges,
  newChallengeId, questionPool, saveChallenges, scopeLabel, specTitle,
  type ChallengeEntry, type ChallengeResult, type ChallengeSpec,
} from '../lib/challenge';
import '../challenge.css';
import { PageHero } from '../components/PageHero';

const linkFor = (param: 'c' | 'r', code: string) => `${location.href.split('#')[0]}#/challenge?${param}=${code}`;

async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState<'' | 'ok' | 'no'>('');
  return (
    <div className="copyrow">
      <label>{label}
        <input readOnly value={value} onFocus={(e) => e.currentTarget.select()} />
      </label>
      <button type="button" className="btn alt small" onClick={async () => { setDone((await copy(value)) ? 'ok' : 'no'); setTimeout(() => setDone(''), 2000); }}>
        {done === 'ok' ? 'Copied' : done === 'no' ? 'Select and copy' : 'Copy'}
      </button>
    </div>
  );
}

/** The offline way to play: you swap codes with a friend by hand. Works without any server. */
export function OfflineChallenge() {
  const { user } = useApp();
  const [params, setParams] = useSearchParams();
  const [list, setListState] = useState<ChallengeEntry[]>(() => loadChallenges());
  const [openId, setOpenId] = useState<string | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);
  const [name, setName] = useState(() => user?.name ?? '');
  const [note, setNote] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);

  const setList = (next: ChallengeEntry[]) => { setListState(next); saveChallenges(next); };
  const update = (id: string, patch: Partial<ChallengeEntry>) => setList(list.map((e) => (e.spec.id === id ? { ...e, ...patch } : e)));
  const playerName = name.trim() || 'Player';
  const entry = list.find((e) => e.spec.id === openId) ?? null;

  // Links: ?c= opens a challenge from a friend, ?r= delivers a friend's result.
  const handled = useRef('');
  useEffect(() => {
    const c = params.get('c');
    const r = params.get('r');
    const sig = `${c}|${r}`;
    if (sig === handled.current || (!c && !r)) return;
    handled.current = sig;
    if (c) {
      const spec = decodeSpec(c);
      if (!spec) setNote({ tone: 'bad', text: 'That challenge link is not valid. Ask your friend to send it again.' });
      else acceptSpec(spec);
    } else if (r) importResult(r);
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  function acceptSpec(spec: ChallengeSpec) {
    const current = loadChallenges();
    const have = current.find((e) => e.spec.id === spec.id);
    if (have) { setOpenId(spec.id); return; }
    if (spec.kind === 'quiz' && questionPool(spec.scope).length !== spec.pool) {
      setNote({ tone: 'bad', text: 'Your copy of the site has a different set of questions than your friend’s, so the match would not be fair. Both of you need the same version.' });
      return;
    }
    if (spec.kind === 'code' && !findCode(spec.ex)) {
      setNote({ tone: 'bad', text: 'This site version does not have that coding exercise, so the match cannot start.' });
      return;
    }
    const next = [{ spec, role: 'guest' as const }, ...current];
    setList(next);
    setOpenId(spec.id);
  }

  function importResult(text: string) {
    const res = decodeResult(text);
    if (!res) { setNote({ tone: 'bad', text: 'That does not look like a result code. It starts with CR1-.' }); return false; }
    const current = loadChallenges();
    const target = current.find((e) => e.spec.id === res.cid);
    if (!target) { setNote({ tone: 'bad', text: 'This result belongs to a challenge that is not on this device. Open the challenge on the device where you created it.' }); return false; }
    if (target.mine && res.name === target.mine.name && res.ms === target.mine.ms && res.score === target.mine.score && !target.theirs) {
      /* identical to my own result: most likely pasted by mistake */
      setNote({ tone: 'bad', text: 'That is your own result code. Paste the one your friend sent you.' });
      return false;
    }
    const next = current.map((e) => (e.spec.id === res.cid ? { ...e, theirs: res } : e));
    setList(next);
    setOpenId(res.cid);
    setNote({ tone: 'ok', text: `${res.name}’s result is in.` });
    return true;
  }

  function finish(spec: ChallengeSpec, score: number, total: number, ms: number) {
    const mine: ChallengeResult = { cid: spec.id, name: playerName, score, total, ms, kind: spec.kind };
    setList(loadChallenges().map((e) => (e.spec.id === spec.id ? { ...e, mine } : e)));
    setPlaying(null);
    setOpenId(spec.id);
  }

  if (playing && entry && entry.spec.id === playing) {
    return entry.spec.kind === 'quiz'
      ? <QuizRace key={entry.spec.id} spec={entry.spec} onDone={(s, t, ms) => finish(entry.spec, s, t, ms)} onLeave={() => setPlaying(null)} />
      : <CodeRace key={entry.spec.id} spec={entry.spec} onDone={(s, ms) => finish(entry.spec, s, 1, ms)} onLeave={() => setPlaying(null)} />;
  }

  if (entry) {
    return (
      <Detail
        entry={entry} list={list} name={name} setName={setName} playerName={playerName}
        onBack={() => { setOpenId(null); setNote(null); }}
        onPlay={() => setPlaying(entry.spec.id)}
        onImport={importResult}
        onRematch={() => { setOpenId(null); }}
        onDelete={() => { setList(list.filter((e) => e.spec.id !== entry.spec.id)); setOpenId(null); }}
        note={note}
        update={update}
      />
    );
  }

  return <Lobby list={list} name={name} setName={setName} note={note} setNote={setNote}
    onCreate={(spec) => { setList([{ spec, role: 'host' }, ...list]); setOpenId(spec.id); setNote(null); }}
    onJoin={(text) => {
      const spec = decodeSpec(text);
      if (!spec) { setNote({ tone: 'bad', text: 'That is not a challenge code or link. A challenge code starts with CP1-.' }); return; }
      setNote(null);
      acceptSpec(spec);
    }}
    onOpen={(id) => { setOpenId(id); setNote(null); }} />;
}

// ---------------------------------------------------------------------------------------------

function Lobby({ list, name, setName, note, setNote, onCreate, onJoin, onOpen }: {
  list: ChallengeEntry[]; name: string; setName: (v: string) => void;
  note: { tone: 'ok' | 'bad'; text: string } | null; setNote: (n: null) => void;
  onCreate: (s: ChallengeSpec) => void; onJoin: (text: string) => void; onOpen: (id: string) => void;
}) {
  const choices = useMemo(() => codeChoices(), []);
  const [kind, setKind] = useState<'quiz' | 'code'>('quiz');
  const [scope, setScope] = useState('all');
  const [n, setN] = useState(10);
  const [ex, setEx] = useState(choices[0]?.ref ?? '');
  const [code, setCode] = useState('');
  const poolSize = questionPool(scope).length;
  const count = Math.min(n, poolSize);

  const create = () => {
    const spec: ChallengeSpec = {
      v: 1, id: newChallengeId(), kind, host: name.trim() || 'Player',
      seed: (Math.random() * 2 ** 31) >>> 0, n: kind === 'quiz' ? count : 1,
      scope: kind === 'quiz' ? scope : 'all', ex: kind === 'code' ? ex : '', pool: questionPool(kind === 'quiz' ? scope : 'all').length, at: Date.now(),
    };
    onCreate(spec);
  };

  return (
    <>
      <p className="eyebrow">Compete</p>
      <PageHero art="trophy" eyebrow="Compete" title="Challenge a friend" lede="Create a match, send your friend the link or code, and both of you play the same questions. When you are both done, swap result codes to see who won." />

      <aside className="note tip ch-honest">
        <span className="lab">How this works</span>
        <p>This site has no server for live matches, so a match is played one after the other, not at the same time. You each play on your own device and then send each other a short result code. Results are not checked by a server, so it runs on trust between friends. Your friend needs the same version of this site (or the same HTML file) so that the questions are identical.</p>
      </aside>

      {note && <p className={`ch-note ${note.tone}`} role="status">{note.text}</p>}

      <div className="ch-grid">
        <section className="card" aria-labelledby="mk-h">
          <h2 id="mk-h">Create a match</h2>
          <div className="field">
            <label htmlFor="ch-name">Your name (your friend will see it)</label>
            <input id="ch-name" value={name} maxLength={24} placeholder="Player" onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="seg" role="radiogroup" aria-label="Match type">
            <button type="button" role="radio" aria-checked={kind === 'quiz'} className={kind === 'quiz' ? 'on' : ''} onClick={() => setKind('quiz')}>Quiz race</button>
            <button type="button" role="radio" aria-checked={kind === 'code'} className={kind === 'code' ? 'on' : ''} onClick={() => setKind('code')}>Code challenge</button>
          </div>
          {kind === 'quiz' ? (
            <>
              <div className="field">
                <label htmlFor="ch-scope">Topics</label>
                <select id="ch-scope" value={scope} onChange={(e) => setScope(e.target.value)}>
                  <option value="all">All topics</option>
                  {LEVELS.map((l) => <option key={l.level} value={`L${l.level}`}>{`Level ${l.level}: ${l.title}`}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="ch-n">Number of questions</label>
                <select id="ch-n" value={n} onChange={(e) => setN(Number(e.target.value))}>
                  {[5, 10, 15, 20].map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              </div>
              <p className="muted small">Most correct answers wins. If you tie, the faster player wins.</p>
            </>
          ) : (
            <>
              <div className="field">
                <label htmlFor="ch-ex">Exercise</label>
                <select id="ch-ex" value={ex} onChange={(e) => setEx(e.target.value)}>
                  {choices.map((c) => <option key={c.ref} value={c.ref}>{c.label}</option>)}
                </select>
              </div>
              <p className="muted small">Both of you write a Java program that prints the expected output. It runs on a real compiler. The first correct solution by time wins; a solution that works beats one that does not.</p>
            </>
          )}
          <button type="button" className="btn yellow" onClick={create} disabled={kind === 'quiz' ? count < 1 : !ex}>Create match</button>
        </section>

        <section className="card" aria-labelledby="jn-h">
          <h2 id="jn-h">Join a friend’s match</h2>
          <div className="field">
            <label htmlFor="ch-join">Paste the challenge link or code</label>
            <textarea id="ch-join" rows={3} value={code} placeholder="CP1-…" onChange={(e) => setCode(e.target.value)} />
          </div>
          <div className="btns">
            <button type="button" className="btn" onClick={() => onJoin(code)} disabled={!code.trim()}>Open challenge</button>
            {note && <button type="button" className="btn alt small" onClick={() => setNote(null)}>Dismiss message</button>}
          </div>
          <p className="muted small">Tip: if your friend sent a link, just open it and the match appears here.</p>
        </section>
      </div>

      <h2 className="section-h">Your matches</h2>
      {list.length === 0 ? <p className="empty">No matches yet. Create one above and send it to a friend.</p> : (
        <ul className="ch-list">
          {list.map((e) => {
            const v = e.mine && e.theirs ? decide(e.mine, e.theirs) : null;
            return (
              <li key={e.spec.id}>
                <button type="button" onClick={() => onOpen(e.spec.id)}>
                  <span className="ch-title">{specTitle(e.spec)}</span>
                  <span className="muted small">{e.role === 'host' ? 'You created it' : `From ${e.spec.host}`} · {new Date(e.spec.at).toLocaleDateString()}</span>
                  <span className={`chip ${v === 'mine' ? 'good' : v === 'theirs' ? 'warn' : ''}`}>
                    {v === 'mine' ? 'You won' : v === 'theirs' ? 'You lost' : v === 'tie' ? 'Tie' : e.mine ? 'Waiting for friend’s result' : 'Not played yet'}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------------------------

function Detail({ entry, name, setName, playerName, onBack, onPlay, onImport, onDelete, note, update }: {
  entry: ChallengeEntry; list: ChallengeEntry[]; name: string; setName: (v: string) => void; playerName: string;
  onBack: () => void; onPlay: () => void; onImport: (t: string) => boolean; onRematch: () => void; onDelete: () => void;
  note: { tone: 'ok' | 'bad'; text: string } | null; update: (id: string, p: Partial<ChallengeEntry>) => void;
}) {
  const { spec, mine, theirs } = entry;
  const [paste, setPaste] = useState('');
  const verdict = mine && theirs ? decide(mine, theirs) : null;
  const specCode = encodeSpec(spec);
  void update;

  return (
    <>
      <button type="button" className="back linkbtn" onClick={onBack}>← All matches</button>
      <p className="eyebrow">{entry.role === 'host' ? 'Your match' : `Match from ${spec.host}`}</p>
      <h1>{specTitle(spec)}</h1>

      {note && <p className={`ch-note ${note.tone}`} role="status">{note.text}</p>}

      {!mine && (
        <section className="card ch-play" aria-labelledby="pl-h">
          <h2 id="pl-h">{entry.role === 'host' ? 'Ready to play?' : `${spec.host} challenged you`}</h2>
          {spec.kind === 'quiz'
            ? <p>{spec.n} questions on <strong>{scopeLabel(spec.scope)}</strong>. Answers are not shown until the end, so nobody gets a hint. The clock starts when you press the button.</p>
            : <p>Write a Java program that prints the expected output. The clock starts when you press the button and stops on your first correct run.</p>}
          <div className="field">
            <label htmlFor="ch-name2">Your name</label>
            <input id="ch-name2" value={name} maxLength={24} placeholder="Player" onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="btns">
            <button type="button" className="btn yellow" onClick={onPlay}>Start the match as {playerName}</button>
          </div>
        </section>
      )}

      {entry.role === 'host' && (
        <section className="card" aria-labelledby="inv-h">
          <h2 id="inv-h">Invite your friend</h2>
          <p className="muted small">Send either one. They open the link, or paste the code on the Challenges page.</p>
          <CopyRow label="Challenge link" value={linkFor('c', specCode)} />
          <CopyRow label="Challenge code" value={specCode} />
        </section>
      )}

      {mine && (
        <section className="card" aria-labelledby="res-h">
          <h2 id="res-h">Your result</h2>
          <ResultBox r={mine} />
          <p className="muted small">Send this to {entry.role === 'host' ? 'your friend' : spec.host} so they can compare:</p>
          <CopyRow label="Your result link" value={linkFor('r', encodeResult(mine))} />
          <CopyRow label="Your result code" value={encodeResult(mine)} />
        </section>
      )}

      {mine && !theirs && (
        <section className="card" aria-labelledby="th-h">
          <h2 id="th-h">Add {entry.role === 'host' ? 'your friend’s' : `${spec.host}’s`} result</h2>
          <div className="field">
            <label htmlFor="ch-paste">Paste their result link or code</label>
            <textarea id="ch-paste" rows={3} value={paste} placeholder="CR1-…" onChange={(e) => setPaste(e.target.value)} />
          </div>
          <button type="button" className="btn" disabled={!paste.trim()} onClick={() => { if (onImport(paste)) setPaste(''); }}>Compare results</button>
        </section>
      )}

      {mine && theirs && verdict && (
        <section className={`card ch-verdict ${verdict}`} aria-labelledby="vd-h" aria-live="polite">
          <p className="eyebrow">Final result</p>
          <h2 id="vd-h">{verdict === 'mine' ? `You win! 🏆` : verdict === 'theirs' ? `${theirs.name} wins` : 'It is a tie'}</h2>
          <div className="vs">
            <ResultBox r={mine} highlight={verdict === 'mine'} title={`${mine.name} (you)`} />
            <span className="vs-mid" aria-hidden="true">VS</span>
            <ResultBox r={theirs} highlight={verdict === 'theirs'} title={theirs.name} />
          </div>
          <p className="muted small">{mine.score === theirs.score ? 'Same score, so the time decided it.' : 'The higher score decided it.'}</p>
          <div className="btns"><button type="button" className="btn yellow" onClick={onBack}>Play another match</button></div>
        </section>
      )}

      <p><button type="button" className="mini dark" onClick={onDelete}>Remove this match from my list</button></p>
    </>
  );
}

function ResultBox({ r, title, highlight }: { r: ChallengeResult; title?: string; highlight?: boolean }) {
  return (
    <div className={`resbox ${highlight ? 'win' : ''}`}>
      <b>{title ?? r.name}</b>
      <span className="big">{r.kind === 'quiz' ? `${r.score}/${r.total}` : r.score > 0 ? 'Solved' : 'Not solved'}</span>
      <span className="muted small">Time {formatMs(r.ms)}</span>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------

/** The Challenges page: live scheduled matches (cloud accounts) and the offline code-swap way to play. */
export function Challenge() {
  const [params] = useSearchParams();
  const wantsCodes = Boolean(params.get('c') || params.get('r'));
  const [tab, setTab] = useState<'live' | 'codes'>(wantsCodes || !liveSupported ? 'codes' : 'live');
  const roomParam = params.get('room');
  useEffect(() => { if (roomParam) setTab('live'); }, [roomParam]);

  if (!liveSupported) {
    return (
      <>
        <aside className="note version ch-honest">
          <span className="lab">Live matches need cloud accounts</span>
          <p>Scheduling a match that several people play at the same time needs the online database, which is switched off in this version (local mode). You can still challenge a friend below by swapping codes. To turn live matches on, run the full app with your Firebase settings.</p>
        </aside>
        <OfflineChallenge />
      </>
    );
  }
  return (
    <>
      <div className="seg ch-tabs" role="tablist" aria-label="Challenge type">
        <button type="button" role="tab" aria-selected={tab === 'live'} className={tab === 'live' ? 'on' : ''} onClick={() => setTab('live')}>Live match</button>
        <button type="button" role="tab" aria-selected={tab === 'codes'} className={tab === 'codes' ? 'on' : ''} onClick={() => setTab('codes')}>Play by codes</button>
      </div>
      {tab === 'live' ? <LivePanel /> : <OfflineChallenge />}
    </>
  );
}
