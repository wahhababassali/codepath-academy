import { useEffect, useState } from 'react';
import { SkProfile, SkeletonRegion } from '../components/Skeleton';
import { useParams } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { firebase, modeInfo } from '../lib/firebase';
import { getXpTotal } from '../lib/gamification';
import { PageHero } from '../components/PageHero';
import { Avatar } from '../components/Avatar';

export function Profile() {
  const { uid } = useParams();
  const [profile, setProfile] = useState<Record<string, unknown> | null>(null);
  const [missing, setMissing] = useState(false);
  const [xp, setXp] = useState(0);
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    if (!uid || modeInfo.mode !== 'firebase') {
      setMissing(true);
      return;
    }
    let cancelled = false;
    const { db } = firebase();
    void Promise.all([
      getDoc(doc(db, 'users', uid)),
      getDoc(doc(db, 'users', uid, 'streakState', 'current')),
      getXpTotal(uid),
    ]).then(([profileSnap, streakSnap, total]) => {
      if (cancelled) return;
      setProfile(profileSnap.exists() ? profileSnap.data() : null);
      setMissing(!profileSnap.exists());
      setStreak(streakSnap.exists() && Number.isInteger(streakSnap.data().count) ? streakSnap.data().count : 0);
      setXp(total);
    }).catch((error: unknown) => {
      if (cancelled) return;
      const code = typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string'
        ? error.code
        : 'unknown';
      if (import.meta.env.DEV) console.error(`Profile data load failed (${code})`);
      setProfile(null);
      setMissing(true);
    });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  if (missing) return <><PageHero art="info" eyebrow="Student profile" title="Profile unavailable" /><p className="card empty">This profile could not be found or is not public.</p></>;
  if (!profile) return <SkeletonRegion label="Loading profile"><SkProfile /></SkeletonRegion>;
  return (
    <>
      <PageHero art="info" eyebrow="Student profile" title={String(profile.displayName || profile.username || 'CodePath student')} />
      <section className="card">
        <p><Avatar name={String(profile.displayName || profile.username || 'CodePath student')} picture={
          typeof profile.profilePictureDataUrl === 'string' ? profile.profilePictureDataUrl
            : typeof profile.photoUrl === 'string' ? profile.photoUrl : null
        } large /></p>
        {typeof profile.username === 'string' && <p><strong>@{profile.username}</strong></p>}
        {typeof profile.bio === 'string' && profile.bio && <p>{profile.bio}</p>}
        <p className="muted small">New student XP awards are paused until completion can be validated by a trusted service. Existing XP history remains available.</p>
        <dl className="facts">
          <div><dt>Learning XP</dt><dd>{xp}</dd></div>
          <div><dt>Learning streak</dt><dd>{streak} days</dd></div>
        </dl>
      </section>
    </>
  );
}
