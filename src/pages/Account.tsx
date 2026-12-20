import { forgetPublicProfile, savePublicProfile } from '../lib/publicProfile';
import { LoadError, SkTable, SkeletonRegion } from '../components/Skeleton';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { addDoc, collection, doc, getDoc, getDocs, setDoc, serverTimestamp, where, query } from 'firebase/firestore';
import { firebase, modeInfo } from '../lib/firebase';
import { useApp } from '../lib/auth';
import { Avatar } from '../components/Avatar';
import { prepareProfilePicture } from '../lib/profilePicture';
import { achievementStatus, courseSummaries, lessonsCompleted, recentActivity } from '../lib/dashboardData';
import { getXpTotal, streakForProgress } from '../lib/gamification';
import { issuedDate, loadMyCertificates, type Certificate } from '../lib/certificates';

type Tab = 'overview' | 'edit' | 'notifications' | 'settings';
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'edit', label: 'Edit profile' },
  { id: 'notifications', label: 'Notifications' },
  { id: 'settings', label: 'Settings' },
];
const when = (at: number) => new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

export function Account() {
  const app = useApp();
  const nav = useNavigate();
  const [accountStatus, setAccountStatus] = useState<Record<string, unknown>>({});
  const [appealText, setAppealText] = useState('');
  const [appeals, setAppeals] = useState<Array<Record<string, unknown>>>([]);
  const [notifications, setNotifications] = useState<Array<Record<string, unknown>>>([]);
  const [notifState, setNotifState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [notifTry, setNotifTry] = useState(0);
  const [message, setMessage] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [profilePicture, setProfilePicture] = useState<string | null>(null);
  const [pictureDirty, setPictureDirty] = useState(false);
  const [emailAnnouncements, setEmailAnnouncements] = useState(true);
  const pictureInput = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<Tab>('overview');
  const [xp, setXp] = useState<number | null>(null);
  const [certs, setCerts] = useState<{ state: 'loading' | 'na' | 'error' | 'ok'; list: Certificate[] }>({ state: 'na', list: [] });
  const [certTry, setCertTry] = useState(0);
  const progress = app.progress;
  const summaries = useMemo(() => courseSummaries(progress), [progress]);
  const recent = useMemo(() => recentActivity(progress, 6), [progress]);
  const badges = useMemo(() => achievementStatus(progress), [progress]);
  const streak = useMemo(() => streakForProgress(progress), [progress]);
  const uid = app.user?.uid;
  const restricted = app.user?.restricted;

  useEffect(() => {
    let live = true;
    if (!uid || restricted || modeInfo.mode !== 'firebase') { setXp(null); return () => { live = false; }; }
    void getXpTotal(uid).then((t) => { if (live) setXp(t); }).catch(() => { if (live) setXp(null); });
    return () => { live = false; };
  }, [uid, restricted]);

  useEffect(() => {
    let live = true;
    if (!uid || restricted || modeInfo.mode !== 'firebase') { setCerts({ state: 'na', list: [] }); return () => { live = false; }; }
    setCerts({ state: 'loading', list: [] });
    loadMyCertificates(uid).then((list) => { if (live) setCerts({ state: 'ok', list }); }).catch(() => { if (live) setCerts({ state: 'error', list: [] }); });
    return () => { live = false; };
  }, [uid, restricted, certTry]);

  useEffect(() => {
    if (!app.user || modeInfo.mode !== 'firebase') return;
    void getDoc(doc(firebase().db, 'users', app.user.uid)).then((snap) => {
      const data = snap.data() ?? {};
      setAccountStatus(data);
      setUsername(typeof data.username === 'string' ? data.username : '');
      setBio(typeof data.bio === 'string' ? data.bio : '');
      setPhotoUrl(typeof data.photoUrl === 'string' ? data.photoUrl : '');
      setProfilePicture(typeof data.profilePictureDataUrl === 'string' ? data.profilePictureDataUrl : null);
      setEmailAnnouncements((data.notificationPreferences as { emailAnnouncements?: boolean } | undefined)?.emailAnnouncements !== false);
    });
    void getDocs(query(collection(firebase().db, 'appeals'), where('uid', '==', app.user.uid)))
      .then((snap) => setAppeals(snap.docs.map((item) => ({ id: item.id, ...item.data() } as Record<string, unknown>))))
      .catch(() => undefined);
    void getDocs(collection(firebase().db, `notifications/${app.user.uid}/items`)).then((snap) => { setNotifications(snap.docs.map((item) => ({ id: item.id, ...item.data() }))); setNotifState('ok'); }).catch(() => setNotifState('error'));
  }, [app.user, notifTry]);

  const modeBox = (
    <aside className={`note ${app.mode.mode === 'firebase' ? 'tip' : 'version'}`}>
      <span className="lab">{app.mode.mode === 'firebase' ? 'Cloud account' : 'Local mode'}</span>
      <p>
        {app.mode.mode === 'firebase'
          ? 'Your account and progress are stored securely in Firebase, so they follow you to any device.'
          : `${app.mode.reason} Local accounts are for trying the app; they are not secure storage and they do not sync between devices.`}
      </p>
    </aside>
  );

  const saveProfile = () => {
    if (!app.user) return;
    if (modeInfo.mode !== 'firebase') {
      setMessage('Profile picture upload requires your Firebase cloud account.');
      return;
    }
    setSavingProfile(true);
    setMessage('');
    void setDoc(doc(firebase().db, 'users', app.user.uid), {
      username: username.trim().slice(0, 30),
      bio: bio.trim().slice(0, 500),
      photoUrl: photoUrl.trim().slice(0, 500),
      ...(pictureDirty ? { profilePictureDataUrl: profilePicture } : {}),
      notificationPreferences: { emailAnnouncements, securityNotifications: true },
      updatedAt: Date.now(),
    }, { merge: true })
      .then(async () => {
        await savePublicProfile(app.user!.uid, app.user!.name, profilePicture).catch(() => undefined);
        forgetPublicProfile(app.user!.uid);
        if (pictureDirty) app.updateProfilePicture(profilePicture);
        setPictureDirty(false);
        setMessage('Profile preferences saved.');
      })
      .catch((err) => setMessage(err instanceof Error ? err.message : 'Profile could not be saved.'))
      .finally(() => setSavingProfile(false));
  };

  if (app.user) {
    const user = app.user;
    const isCloud = app.mode.mode === 'firebase';
    const created = isCloud ? firebase().auth.currentUser?.metadata.creationTime : undefined;
    const memberSince = created ? new Date(created).toLocaleDateString(undefined, { year: 'numeric', month: 'long' }) : null;
    const enrolled = summaries.filter((c) => c.started);
    const done = lessonsCompleted(summaries);
    const totalLessons = summaries.reduce((n, c) => n + c.total, 0);
    const earned = badges.filter((b) => b.earnedAt);
    const tabs = restricted ? TABS.filter((t) => t.id === 'settings' || t.id === 'notifications') : TABS;
    const active: Tab = tabs.some((t) => t.id === tab) ? tab : tabs[0].id;
    const selectTab = (id: Tab) => { setTab(id); };

    return (
      <div className="pf">
        <section className="pf-head" aria-labelledby="pf-name">
          <div className="pf-banner" aria-hidden="true" />
          <div className="pf-head-body">
            <Avatar name={user.name} picture={profilePicture} large />
            <div className="pf-id">
              <h1 id="pf-name">{user.name}</h1>
              {username && <p className="pf-handle">@{username}</p>}
              <p className="pf-email">{user.email}</p>
              <ul className="pf-chips" aria-label="Account details">
                <li>{isCloud ? 'Cloud account' : 'Local account'}</li>
                {memberSince && <li>Member since {memberSince}</li>}
                {xp !== null && <li>{xp} XP</li>}
                {streak > 0 && <li>{streak}-day streak</li>}
              </ul>
            </div>
            <div className="pf-head-actions">
              {!restricted && <button type="button" className="btn alt small" onClick={() => selectTab('edit')}>Edit profile</button>}
              {!restricted && isCloud && <Link className="btn alt small" to={`/profile/${user.uid}`}>Public view</Link>}
            </div>
          </div>
          {bio && !restricted && <p className="pf-bio">{bio}</p>}
        </section>

        {(accountStatus.accountStatus === 'suspended' || accountStatus.accountStatus === 'disabled') && (
          <section className="card" role="alert">
            <h2>Account {String(accountStatus.accountStatus)}</h2>
            <p>{String(accountStatus.suspensionReason || 'Your account has a platform restriction.')}</p>
            {typeof accountStatus.suspensionUntil === 'string' && <p className="muted small">Restriction until {new Date(accountStatus.suspensionUntil).toLocaleString()}</p>}
          </section>
        )}

        <div className="pf-tabs" role="tablist" aria-label="Profile sections">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" id={`pf-tab-${t.id}`} aria-selected={active === t.id} aria-controls={`pf-panel-${t.id}`} tabIndex={active === t.id ? 0 : -1} className={active === t.id ? 'on' : ''} onClick={() => selectTab(t.id)}>
              {t.label}{t.id === 'notifications' && notifications.length > 0 ? <span className="pf-count">{notifications.length}</span> : null}
            </button>
          ))}
        </div>

        {message && <p className="card pf-message" role="status">{message}</p>}

        {active === 'overview' && !restricted && (
          <div className="pf-panel" role="tabpanel" id="pf-panel-overview" aria-labelledby="pf-tab-overview">
            <div className="pf-stats">
              <div className="pf-stat"><span>Courses</span><strong>{enrolled.length}<small> / {summaries.length}</small></strong><em>enrolled</em></div>
              <div className="pf-stat"><span>Lessons</span><strong>{done}<small> / {totalLessons}</small></strong><em>completed</em></div>
              <div className="pf-stat"><span>Achievements</span><strong>{earned.length}<small> / {badges.length}</small></strong><em>earned</em></div>
              <div className="pf-stat"><span>Certificates</span><strong>{certs.state === 'ok' ? certs.list.length : '–'}</strong><em>{certs.state === 'ok' ? 'issued' : 'cloud account'}</em></div>
            </div>

            <div className="pf-grid">
              <section className="card pf-card">
                <header><h2>My courses</h2><Link to="/progress">Full progress</Link></header>
                {enrolled.length === 0 ? (
                  <p className="pf-empty">You haven't started a course yet. <Link to="/courses">Browse courses</Link></p>
                ) : (
                  <ul className="pf-courses">
                    {enrolled.map((c) => (
                      <li key={c.id}>
                        <Link to={c.path}><span>{c.name}</span><span className="muted small">{c.done}/{c.total} lessons{c.complete ? ' · complete' : ''}</span></Link>
                        <div className="pf-bar" role="progressbar" aria-label={`${c.name} progress`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={c.percent}><i style={{ width: `${c.percent}%` }} /></div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="card pf-card">
                <header><h2>Recent activity</h2></header>
                {recent.length === 0 ? (
                  <p className="pf-empty">Your lessons, quizzes and projects will appear here as you learn.</p>
                ) : (
                  <ul className="pf-activity">
                    {recent.map((a) => (
                      <li key={a.id}><Link to={a.to}><strong>{a.text}</strong><span className="muted small">{a.detail}</span></Link><time className="muted small">{when(a.at)}</time></li>
                    ))}
                  </ul>
                )}
              </section>

              <section className="card pf-card">
                <header><h2>Certificates</h2><Link to="/certificates">View all</Link></header>
                {certs.state === 'loading' && <SkeletonRegion label="Loading certificates" onRetry={() => setCertTry((n) => n + 1)}><SkTable rows={2} /></SkeletonRegion>}
                {certs.state === 'error' && <LoadError message="Certificates could not be loaded." onRetry={() => setCertTry((n) => n + 1)} />}
                {certs.state === 'na' && <p className="pf-empty">Certificates are issued to cloud accounts.</p>}
                {certs.state === 'ok' && certs.list.length === 0 && <p className="pf-empty">No certificates yet. Finish every lesson, quiz and project in a course to become eligible. <Link to="/certificates">See progress</Link></p>}
                {certs.state === 'ok' && certs.list.length > 0 && (
                  <ul className="pf-certs">
                    {certs.list.map((c) => <li key={c.id}><strong>{c.courseName}</strong><span className="muted small">{c.revoked ? 'Revoked' : `Issued ${issuedDate(c.issuedAt)}`}</span></li>)}
                  </ul>
                )}
              </section>

              <section className="card pf-card">
                <header><h2>Achievements</h2><Link to="/progress">View all</Link></header>
                <ul className="pf-badges">
                  {badges.slice(0, 8).map((b) => <li key={b.id} className={b.earnedAt ? 'on' : ''} title={b.description}><span aria-hidden="true">{b.earnedAt ? '★' : '☆'}</span>{b.title}<em className="sr">{b.earnedAt ? ' earned' : ' locked'}</em></li>)}
                </ul>
              </section>
            </div>
          </div>
        )}

        {active === 'edit' && !restricted && (
          <section className="card pf-panel pf-form" role="tabpanel" id="pf-panel-edit" aria-labelledby="pf-tab-edit">
            <h2>Edit profile</h2>
            <div className="profile-picture-editor">
              <Avatar name={user.name} picture={profilePicture} large />
              <div>
                <p><strong>Profile picture</strong></p>
                <p className="muted small">JPEG, PNG, or WebP. Resized to at most 256 × 256 pixels and compressed below 100 KB.</p>
                <input
                  ref={pictureInput}
                  id="profile-picture-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr"
                  onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = '';
                    if (!file) return;
                    setMessage('');
                    void prepareProfilePicture(file).then((dataUrl) => {
                      setProfilePicture(dataUrl);
                      setPictureDirty(true);
                    }).catch((error: unknown) => {
                      setMessage(error instanceof Error ? error.message : 'The picture could not be prepared.');
                    });
                  }}
                />
                <div className="btns">
                  <button type="button" className="btn alt small" onClick={() => pictureInput.current?.click()}>Choose picture</button>
                  {profilePicture && <button type="button" className="linkish" onClick={() => { setProfilePicture(null); setPictureDirty(true); }}>Remove picture</button>}
                </div>
              </div>
            </div>
            <div className="pf-fields">
              <div className="field"><label htmlFor="profile-username">Username</label><input id="profile-username" maxLength={30} value={username} onChange={(event) => setUsername(event.target.value)} /></div>
              <div className="field"><label htmlFor="profile-photo">Profile picture URL</label><input id="profile-photo" type="url" maxLength={500} value={photoUrl} onChange={(event) => setPhotoUrl(event.target.value)} /></div>
              <div className="field wide"><label htmlFor="profile-bio">Biography</label><textarea id="profile-bio" rows={4} maxLength={500} value={bio} onChange={(event) => setBio(event.target.value)} /><span className="muted small">{bio.length}/500</span></div>
            </div>
            <div className="btns"><button type="button" className="btn" disabled={savingProfile} onClick={saveProfile}>{savingProfile ? 'Saving…' : 'Save profile'}</button></div>
          </section>
        )}

        {active === 'notifications' && (
          <section className="card pf-panel" role="tabpanel" id="pf-panel-notifications" aria-labelledby="pf-tab-notifications">
            <h2>Notifications</h2>
            {isCloud && notifState === 'loading' && <SkeletonRegion label="Loading notifications" onRetry={() => setNotifTry((n) => n + 1)}><SkTable rows={2} /></SkeletonRegion>}
            {notifState === 'error' && <LoadError message="Notifications could not be loaded." onRetry={() => { setNotifState('loading'); setNotifTry((n) => n + 1); }} />}
            {notifState === 'ok' && notifications.length === 0 && <p className="pf-empty">You're all caught up.</p>}
            {!isCloud && <p className="pf-empty">Notifications are available with a cloud account.</p>}
            {notifications.length > 0 && <ul className="plain">{notifications.map((notification) => <li key={String(notification.id)}><strong>{String(notification.title)}</strong><span className="muted small">{String(notification.body)}</span></li>)}</ul>}
          </section>
        )}

        {active === 'settings' && (
          <div className="pf-panel pf-settings" role="tabpanel" id="pf-panel-settings" aria-labelledby="pf-tab-settings">
            <section className="card pf-card">
              <h2>Account</h2>
              <dl className="facts">
                <div><dt>Name</dt><dd>{user.name}</dd></div>
                <div><dt>Email</dt><dd>{user.email}</dd></div>
                {memberSince && <div><dt>Member since</dt><dd>{memberSince}</dd></div>}
                <div><dt>Storage</dt><dd>{isCloud ? 'Cloud (Firebase)' : 'This browser only'}</dd></div>
              </dl>
              <div className="btns">
                {!restricted && <Link className="btn alt small" to="/progress">My progress</Link>}
                {!restricted && <Link className="btn alt small" to="/certificates">My certificates</Link>}
                <button type="button" className="btn small" onClick={() => void app.signOut().then(() => nav('/dashboard'))}>Sign out</button>
              </div>
            </section>
            {!restricted && <section className="card pf-card">
              <h2>Preferences</h2>
              <label className="pf-check"><input type="checkbox" checked={emailAnnouncements} onChange={(event) => setEmailAnnouncements(event.target.checked)} /> Receive optional announcement emails</label>
              <p className="muted small">Security messages about your account are always sent.</p>
              <div className="btns"><button type="button" className="btn small" disabled={savingProfile} onClick={saveProfile}>{savingProfile ? 'Saving…' : 'Save preferences'}</button></div>
            </section>}
            {accountStatus.accountStatus === 'suspended' && (
              <form className="card pf-card" onSubmit={(event: FormEvent) => {
                event.preventDefault();
                void addDoc(collection(firebase().db, 'appeals'), {
                  uid: app.user?.uid,
                  explanation: appealText.trim().slice(0, 3000),
                  status: 'Pending',
                  submittedAt: serverTimestamp(),
                })
                  .then(() => { setAppealText(''); setMessage('Appeal submitted.'); })
                  .catch((err) => setMessage(err instanceof Error ? err.message : 'Appeal could not be submitted.'));
              }}>
                <h2>Appeal this suspension</h2>
                <div className="field"><label htmlFor="appeal-text">Explain why the suspension should be reconsidered</label><textarea id="appeal-text" rows={5} maxLength={3000} value={appealText} onChange={(event) => setAppealText(event.target.value)} /></div>
                <button type="submit" className="btn yellow">Submit appeal</button>
              </form>
            )}
            {appeals.length > 0 && (
              <section className="card pf-card">
                <h2>Your appeals</h2>
                <ul className="plain">{appeals.map((appeal) => <li key={String(appeal.id)}><strong>{String(appeal.status)}</strong><span className="muted small">{String(appeal.explanation)}</span></li>)}</ul>
              </section>
            )}
            {modeBox}
          </div>
        )}
      </div>
    );
  }

  return <Navigate to="/auth" replace />;
}
