import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { formatCountdown, type Invite } from '../lib/live';
import { identityOverride, liveBackend as live, liveSupported } from '../lib/liveStore';
import '../live.css';

/** Shows match invites sent to this player, on every page. Renders nothing when live matches are off. */
export function InviteBanner() {
  const { user } = useApp();
  const nav = useNavigate();
  const me = identityOverride() ?? (user ? { uid: user.uid, name: user.name } : null);
  const uid = me?.uid;
  const name = me?.name;
  const [list, setList] = useState<Invite[]>([]);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!liveSupported || !uid) { setList([]); return; }
    // Being findable by friend code is what lets someone invite this player.
    void live.registerFriend(uid, name ?? 'Player').catch(() => undefined);
    return live.watchInvites(uid, setList, () => undefined);
  }, [uid, name]);

  useEffect(() => {
    if (list.length === 0) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [list.length]);

  if (!liveSupported || !uid || list.length === 0) return null;
  return (
    <>
      {list.slice(0, 3).map((inv) => {
        const left = inv.startAt - now;
        return (
          <div key={inv.roomId} className="banner good inv-banner" role="status">
            <span><strong>{inv.fromName}</strong> invited you to a match: {inv.title}. {left > 0 ? `Starts in ${formatCountdown(left)}.` : 'It has started.'}</span>
            <span className="btns">
              <button type="button" className="btn yellow small" onClick={() => { void live.dismissInvite(uid, inv.roomId).catch(() => undefined); nav(`/challenge?room=${inv.roomId}`); }}>Open match</button>
              <button type="button" className="linkish" onClick={() => void live.dismissInvite(uid, inv.roomId).catch(() => undefined)}>Dismiss</button>
            </span>
          </div>
        );
      })}
    </>
  );
}
