import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { LEVELS } from '../content/curriculum';
import { codeChoices, formatMs, questionPool, specTitle, type ChallengeSpec } from '../lib/challenge';
import {
  allFinished, canJoin, formatCountdown, friendCodeFor, makeIcs, makeRoomCode, normalizeCode, normalizeFriendCode, phaseOf, prettyCode, rankPlayers, roomLink,
  startFromPreset, START_PRESETS, toLocalInput, winners, type MyRoom, type PlayerDoc, type RoomDoc,
} from '../lib/live';
import { identityOverride, liveBackend as live } from '../lib/liveStore';
import { CodeRace, QuizRace } from '../components/Races';
import '../challenge.css';
import '../live.css';

function friendly(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  if (code.includes('permission-denied')) return 'The database refused this. In the Firebase console, open Firestore > Rules, paste in the latest firestore.rules from the project and press Publish.';
  if (code.includes('unavailable') || code.includes('network')) return 'Could not reach the database. Check your internet connection and try again.';
  return (e as Error)?.message || 'Something went wrong. Try again.';
}

function useIdentity(): { uid: string; name: string } | null {
  const { user } = useApp();
  return identityOverride() ?? (user ? { uid: user.uid, name: user.name } : null);
}

async function copy(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

function CopyRow({ label, value }: { label: string; value: string }) {
  const [done, setDone] = useState<'' | 'ok' | 'no'>('');
  return (
    <div className="copyrow">
      <label>{label}<input readOnly value={value} onFocus={(e) => e.currentTarget.select()} /></label>
      <button type="button" className="btn alt small" onClick={async () => { setDone((await copy(value)) ? 'ok' : 'no'); setTimeout(() => setDone(''), 2000); }}>
        {done === 'ok' ? 'Copied' : done === 'no' ? 'Select and copy' : 'Copy'}
      </button>
    </div>
  );
}

const when = (ms: number) => new Date(ms).toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export function LivePanel() {
  const [params, setParams] = useSearchParams();
  const code = normalizeCode(params.get('room') ?? '');
  if (params.get('room') && !code) {
    return (
      <>
        <h1>Live match</h1>
        <p className="ch-note bad" role="alert">That match code is not valid. A code has 8 letters and numbers, like K7M2-QX9P.</p>
        <button type="button" className="btn" onClick={() => setParams({}, { replace: true })}>Back</button>
      </>
    );
  }
  if (code) return <Room key={code} id={code} onLeave={() => setParams({}, { replace: true })} />;
  return <Home onOpen={(id) => setParams({ room: id })} />;
}

// ---------------------------------------------------------------------------------------------

function Home({ onOpen }: { onOpen: (id: string) => void }) {
  const me = useIdentity();
  const choices = useMemo(() => codeChoices(), []);
  const [name, setName] = useState(me?.name ?? '');
  const [kind, setKind] = useState<'quiz' | 'code'>('quiz');
  const [scope, setScope] = useState('all');
  const [n, setN] = useState(10);
  const [ex, setEx] = useState(choices[0]?.ref ?? '');
  const [preset, setPreset] = useState('10');
  const [custom, setCustom] = useState(() => toLocalInput(Date.now() + 3600_000));
  const [max, setMax] = useState(4);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [joinText, setJoinText] = useState('');
  const [rooms, setRooms] = useState<MyRoom[] | null>(null);

  useEffect(() => {
    if (!me) return;
    void live.registerFriend(me.uid, me.name).catch(() => undefined);
    let dead = false;
    live.myRooms(me.uid).then((r) => { if (!dead) setRooms(r); }).catch(() => { if (!dead) setRooms([]); });
    return () => { dead = true; };
  }, [me?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!me) return null;
  const poolSize = questionPool(scope).length;

  const create = async () => {
    setErr('');
    const startAt = startFromPreset(preset, live.now(), custom);
    if (startAt === null) { setErr('Pick a valid start date and time.'); return; }
    if (startAt < live.now() - 60_000) { setErr('That start time has already passed.'); return; }
    const id = makeRoomCode();
    const host = (name.trim() || me.name).slice(0, 40);
    const count = Math.min(n, poolSize);
    const spec: ChallengeSpec = {
      v: 1, id, kind, host, seed: (Math.random() * 2 ** 31) >>> 0, n: kind === 'quiz' ? count : 1,
      scope: kind === 'quiz' ? scope : 'all', ex: kind === 'code' ? ex : '',
      pool: questionPool(kind === 'quiz' ? scope : 'all').length, at: Date.now(),
    };
    setBusy(true);
    try {
      await live.createRoom({ id, spec, hostUid: me.uid, hostName: host, title: specTitle(spec), startAt, maxPlayers: max, state: 'lobby' });
      onOpen(id);
    } catch (e) { setErr(friendly(e)); } finally { setBusy(false); }
  };

  const join = () => {
    const c = normalizeCode(joinText);
    if (!c) { setErr('That is not a match code or link. A code has 8 letters and numbers.'); return; }
    setErr('');
    onOpen(c);
  };

  return (
    <>
      <p className="eyebrow">Live match</p>
      <h1>Schedule a match with friends</h1>
      <p className="lede">Pick the questions and a start time, then share the code. Everyone who joins plays the same questions at the same time, and the scoreboard updates live.</p>
      {err && <p className="ch-note bad" role="alert">{err}</p>}

      <div className="ch-grid">
        <section className="card" aria-labelledby="lv-mk">
          <h2 id="lv-mk">Create a match</h2>
          <div className="field"><label htmlFor="lv-name">Your name (players will see it)</label><input id="lv-name" value={name} maxLength={24} placeholder={me.name} onChange={(e) => setName(e.target.value)} /></div>
          <div className="seg" role="radiogroup" aria-label="Match type">
            <button type="button" role="radio" aria-checked={kind === 'quiz'} className={kind === 'quiz' ? 'on' : ''} onClick={() => setKind('quiz')}>Quiz race</button>
            <button type="button" role="radio" aria-checked={kind === 'code'} className={kind === 'code' ? 'on' : ''} onClick={() => setKind('code')}>Code challenge</button>
          </div>
          {kind === 'quiz' ? (
            <>
              <div className="field"><label htmlFor="lv-scope">Topics</label>
                <select id="lv-scope" value={scope} onChange={(e) => setScope(e.target.value)}>
                  <option value="all">All topics</option>
                  {LEVELS.map((l) => <option key={l.level} value={`L${l.level}`}>{`Level ${l.level}: ${l.title}`}</option>)}
                </select></div>
              <div className="field"><label htmlFor="lv-n">Number of questions</label>
                <select id="lv-n" value={n} onChange={(e) => setN(Number(e.target.value))}>{[5, 10, 15, 20].map((v) => <option key={v} value={v}>{v}</option>)}</select></div>
            </>
          ) : (
            <div className="field"><label htmlFor="lv-ex">Exercise</label>
              <select id="lv-ex" value={ex} onChange={(e) => setEx(e.target.value)}>{choices.map((c) => <option key={c.ref} value={c.ref}>{c.label}</option>)}</select></div>
          )}
          <div className="field"><label htmlFor="lv-start">Start</label>
            <select id="lv-start" value={preset} onChange={(e) => setPreset(e.target.value)}>{START_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></div>
          {preset === 'custom' && (
            <div className="field"><label htmlFor="lv-when">Date and time (your time zone)</label><input id="lv-when" type="datetime-local" value={custom} onChange={(e) => setCustom(e.target.value)} /></div>
          )}
          <div className="field"><label htmlFor="lv-max">Most players</label>
            <select id="lv-max" value={max} onChange={(e) => setMax(Number(e.target.value))}>{[2, 3, 4, 5, 6, 8, 10].map((v) => <option key={v} value={v}>{v} players</option>)}</select></div>
          <button type="button" className="btn yellow" disabled={busy || (kind === 'quiz' ? poolSize < 1 : !ex)} onClick={() => void create()}>{busy ? 'Creating…' : 'Create match'}</button>
        </section>

        <section className="card" aria-labelledby="lv-jn">
          <h2 id="lv-jn">Join with a code</h2>
          <div className="field"><label htmlFor="lv-code">Match code or link</label>
            <input id="lv-code" value={joinText} placeholder="K7M2-QX9P" autoCapitalize="characters" onChange={(e) => setJoinText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') join(); }} /></div>
          <button type="button" className="btn" disabled={!joinText.trim()} onClick={join}>Find match</button>
          <p className="muted small">Your friend sends you the code or link after creating a match. You can join any time before the host ends it.</p>
          <hr className="lv-hr" />
          <h3>Your friend code</h3>
          <p className="muted small">Give this to a friend so they can send you match invites. Invites appear at the top of every page while you are signed in.</p>
          <CopyRow label="Friend code" value={prettyCode(friendCodeFor(me.uid))} />
        </section>
      </div>

      <h2 className="section-h">Your matches</h2>
      {rooms === null ? <p className="muted">Loading…</p> : rooms.length === 0 ? <p className="empty">No live matches yet. Create one above, or join with a code.</p> : (
        <ul className="ch-list">
          {rooms.map((r) => (
            <li key={r.id}><button type="button" onClick={() => onOpen(r.id)}>
              <span className="ch-title">{r.title}</span>
              <span className="muted small">{r.role === 'host' ? 'You host it' : 'You joined'} · {when(r.startAt)} · code {prettyCode(r.id)}</span>
            </button></li>
          ))}
        </ul>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------------------------

function Room({ id, onLeave }: { id: string; onLeave: () => void }) {
  const me = useIdentity();
  const [room, setRoom] = useState<RoomDoc | null | undefined>(undefined);
  const [players, setPlayers] = useState<PlayerDoc[]>([]);
  const [err, setErr] = useState('');
  const [now, setNow] = useState(() => live.now());
  const [name, setName] = useState(me?.name ?? '');
  const [busy, setBusy] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [friendText, setFriendText] = useState('');
  const [inviteNote, setInviteNote] = useState<{ tone: 'ok' | 'bad'; text: string } | null>(null);
  const [resched, setResched] = useState('10');
  const [reschedAt, setReschedAt] = useState(() => toLocalInput(Date.now() + 3600_000));
  const started = useRef(false);

  useEffect(() => {
    const a = live.watchRoom(id, setRoom, (e) => { setErr(friendly(e)); setRoom(null); });
    const b = live.watchPlayers(id, setPlayers, (e) => setErr(friendly(e)));
    const t = setInterval(() => setNow(live.now()), 500);
    return () => { a(); b(); clearInterval(t); };
  }, [id]);

  const mine = me ? players.find((p) => p.uid === me.uid) : undefined;
  // The questions must not be rebuilt every time a score changes, so keep one stable copy of the spec.
  const sp = room?.spec;
  const spec = useMemo(() => sp, [sp?.id, sp?.seed, sp?.n, sp?.scope, sp?.ex, sp?.kind]); // eslint-disable-line react-hooks/exhaustive-deps
  const phase = room ? phaseOf(room, now) : 'lobby';

  // When the match starts, everyone who has joined is taken straight into the questions.
  useEffect(() => {
    if (room && mine && !mine.finished && !submitted && phase === 'live' && !started.current) { started.current = true; setPlaying(true); }
  }, [room, mine, phase, submitted]);

  if (!me) return null;
  if (room === undefined) return <p className="loading" role="status">Opening the match…</p>;
  if (room === null) {
    return (
      <>
        <h1>Match not found</h1>
        {err ? <p className="ch-note bad" role="alert">{err}</p> : <p className="ch-note bad" role="alert">There is no match with the code {prettyCode(id)}. Check the code with the host.</p>}
        <button type="button" className="btn" onClick={onLeave}>Back to matches</button>
      </>
    );
  }

  const isHost = room.hostUid === me.uid;
  const link = roomLink(id);
  const ended = phase === 'ended';
  const ranked = rankPlayers(players, phase === 'live' || ended, ended);
  const done = allFinished(players);
  const check = canJoin(room, players, me.uid);

  const act = async (fn: () => Promise<void>) => { setErr(''); setBusy(true); try { await fn(); } catch (e) { setErr(friendly(e)); } finally { setBusy(false); } };

  const sendFriendInvite = async () => {
    const code = normalizeFriendCode(friendText);
    if (!code) { setInviteNote({ tone: 'bad', text: 'A friend code has 8 letters and numbers, like ABCD-2345.' }); return; }
    if (code === friendCodeFor(me.uid)) { setInviteNote({ tone: 'bad', text: 'That is your own friend code.' }); return; }
    setBusy(true);
    setInviteNote(null);
    try {
      const f = await live.findFriend(code);
      if (!f) { setInviteNote({ tone: 'bad', text: 'No player has that friend code yet. Ask them to open this site once while signed in, then check the code.' }); return; }
      await live.sendInvite(f.uid, { roomId: id, fromUid: me.uid, fromName: room.hostName, title: room.title, startAt: room.startAt, kind: room.spec.kind, at: Date.now() });
      setInviteNote({ tone: 'ok', text: `Invite sent to ${f.name}.` });
      setFriendText('');
    } catch (e) { setInviteNote({ tone: 'bad', text: friendly(e) }); } finally { setBusy(false); }
  };

  const downloadIcs = () => {
    const url = URL.createObjectURL(new Blob([makeIcs(room, link)], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url; a.download = `codepath-match-${id}.ics`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 500);
  };

  // ---- playing ----
  if (playing && mine && !mine.finished && !ended && spec) {
    const finishWith = (correct: number, total: number, ms: number) => {
      setSubmitted(true);
      setPlaying(false);
      live.finish(id, me.uid, { answered: total, correct, total, ms }).catch((e) => { setErr(friendly(e)); setSubmitted(false); started.current = false; });
    };
    return (
      <>
        <p className="eyebrow">{room.title} · live</p>
        {err && <p className="ch-note bad" role="alert">{err}</p>}
        {spec.kind === 'quiz'
          ? <QuizRace spec={spec} onProgress={(a, c) => void live.progress(id, me.uid, a, c).catch(() => undefined)} onDone={(s, t, ms) => finishWith(s, t, ms)} />
          : <CodeRace spec={spec} onDone={(s, ms) => finishWith(s, 1, ms)} />}
        <Board ranked={ranked} meUid={me.uid} hostUid={room.hostUid} total={room.spec.kind === 'quiz' ? room.spec.n : 1} compact />
      </>
    );
  }

  const win = winners(ranked);
  const total = room.spec.kind === 'quiz' ? room.spec.n : 1;

  return (
    <>
      <button type="button" className="back linkbtn" onClick={onLeave}>← All matches</button>
      <p className="eyebrow">Live match · hosted by {room.hostName}</p>
      <h1>{room.title}</h1>
      {err && <p className="ch-note bad" role="alert">{err}</p>}

      <section className={`card lv-clock ${phase}`} aria-live="polite">
        {phase === 'lobby' && <><p className="lv-small">Starts {when(room.startAt)}</p><p className="lv-big" aria-label="Time until the start">{formatCountdown(room.startAt - now)}</p></>}
        {phase === 'countdown' && <><p className="lv-small">Get ready</p><p className="lv-big go">{Math.max(1, Math.ceil((room.startAt - now) / 1000))}</p></>}
        {phase === 'live' && !ended && <><p className="lv-small">The match is on</p><p className="lv-big go">Go!</p></>}
        {ended && <><p className="lv-small">This match has ended</p><p className="lv-big">{win.length ? `${win.map((w) => w.name).join(' and ')} won` : 'No winner'}</p></>}
        {!ended && done && <p className="lv-small">Everyone has finished.</p>}
      </section>

      {!mine && !ended && (
        <section className="card" aria-labelledby="lv-join-h">
          <h2 id="lv-join-h">Join this match</h2>
          <p className="muted small">{players.length} of {room.maxPlayers} players have joined.</p>
          {check.ok ? (
            <>
              <div className="field"><label htmlFor="lv-jname">Your name</label><input id="lv-jname" value={name} maxLength={24} placeholder={me.name} onChange={(e) => setName(e.target.value)} /></div>
              <div className="btns"><button type="button" className="btn yellow" disabled={busy} onClick={() => void act(() => live.join(room, me.uid, (name.trim() || me.name).slice(0, 40)))}>{busy ? 'Joining…' : phase === 'live' ? 'Join and play now' : 'Join the match'}</button></div>
            </>
          ) : <p className="ch-note bad" role="alert">{check.reason}</p>}
        </section>
      )}

      {mine && !ended && phase !== 'live' && (
        <section className="card" aria-live="polite">
          <p><strong>You are in.</strong> Keep this page open: the questions appear on their own when the countdown ends.</p>
          <div className="btns"><button type="button" className="btn alt small" disabled={busy} onClick={() => void act(async () => { await live.leave(id, me.uid); })}>Leave this match</button></div>
        </section>
      )}

      {mine && !mine.finished && !submitted && phase === 'live' && !ended && !playing && (
        <section className="card"><p>The match is on.</p><div className="btns"><button type="button" className="btn yellow" onClick={() => { started.current = true; setPlaying(true); }}>Start playing</button></div></section>
      )}

      <Board ranked={ranked} meUid={me.uid} hostUid={room.hostUid} total={total} />

      {ended && !mine && <p className="muted small">You did not take part in this match.</p>}
      {(mine?.finished || submitted) && !ended && !done && !mine?.finished && <p className="muted">Saving your result…</p>}
      {mine?.finished && !ended && !done && <p className="muted">You finished: {mine.score}/{mine.total} in {formatMs(mine.ms)}. Waiting for the others…</p>}

      {!ended && (
        <section className="card" aria-labelledby="lv-inv">
          <h2 id="lv-inv">Invite players</h2>
          <CopyRow label="Match code" value={prettyCode(id)} />
          <CopyRow label="Match link" value={link} />
          <div className="btns"><button type="button" className="btn alt small" onClick={downloadIcs}>Add to my calendar</button></div>
          {isHost && (
            <div className="lv-friend">
              <label htmlFor="lv-fc">Or send an invite straight to a friend, using their friend code</label>
              <div className="copyrow">
                <input id="lv-fc" value={friendText} placeholder="ABCD-2345" autoCapitalize="characters" onChange={(e) => setFriendText(e.target.value)} />
                <button type="button" className="btn small" disabled={busy || !friendText.trim()} onClick={() => void sendFriendInvite()}>Send invite</button>
              </div>
              {inviteNote && <p className={`ch-note ${inviteNote.tone}`} role="status">{inviteNote.text}</p>}
            </div>
          )}
          <p className="muted small">Players need an account on this site. A friend you invite by code sees it at the top of the site while they are signed in. Otherwise, send them the code or link and the time.</p>
        </section>
      )}

      {isHost && !ended && (
        <section className="card" aria-labelledby="lv-host">
          <h2 id="lv-host">Host controls</h2>
          <div className="btns">
            {phase !== 'live' && <button type="button" className="btn yellow small" disabled={busy} onClick={() => void act(() => live.setStart(id, live.now() + 6000))}>Start now</button>}
            <button type="button" className="btn alt small" disabled={busy} onClick={() => void act(() => live.endRoom(id))}>{done ? 'Close the match' : 'End the match for everyone'}</button>
          </div>
          {phase !== 'live' && (
            <div className="lv-resched">
              <label htmlFor="lv-rs">Change the start time</label>
              <select id="lv-rs" value={resched} onChange={(e) => setResched(e.target.value)}>{START_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select>
              {resched === 'custom' && <input type="datetime-local" aria-label="New date and time" value={reschedAt} onChange={(e) => setReschedAt(e.target.value)} />}
              <button type="button" className="btn alt small" disabled={busy} onClick={() => { const t = startFromPreset(resched, live.now(), reschedAt); if (t !== null) void act(() => live.setStart(id, t)); }}>Update</button>
            </div>
          )}
        </section>
      )}

      {ended && <div className="btns"><button type="button" className="btn yellow" onClick={onLeave}>Schedule another match</button></div>}
    </>
  );
}

function Board({ ranked, meUid, hostUid, total, compact }: { ranked: ReturnType<typeof rankPlayers>; meUid: string; hostUid: string; total: number; compact?: boolean }) {
  if (ranked.length === 0) return <section className="card"><h2>Players</h2><p className="empty">Nobody has joined yet.</p></section>;
  const medal = (r: number | null) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : r ? `${r}` : '');
  return (
    <section className={`card lv-board ${compact ? 'compact' : ''}`} aria-labelledby="lv-bd">
      <h2 id="lv-bd">Scoreboard</h2>
      <ol>
        {ranked.map((p) => (
          <li key={p.uid} className={p.uid === meUid ? 'me' : ''}>
            <span className="lv-rank" aria-label={p.rank ? `Place ${p.rank}` : 'Not finished'}>{medal(p.rank)}</span>
            <span className="lv-who"><strong>{p.name}{p.uid === meUid ? ' (you)' : ''}</strong>{p.uid === hostUid && <i className="chip">Host</i>}</span>
            <span className="lv-bar" role="img" aria-label={`${p.answered} of ${total} answered`}><i style={{ width: `${Math.min(100, (100 * (p.finished ? total : p.answered)) / total)}%` }} /></span>
            <span className="lv-stat">
              {p.status === 'finished' ? `${p.score}/${p.total} · ${formatMs(p.ms)}` : p.status === 'dnf' ? 'Did not finish' : p.status === 'playing' ? `Playing ${p.answered}/${total}` : 'Waiting'}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
