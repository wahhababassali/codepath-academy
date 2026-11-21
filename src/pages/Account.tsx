import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { PageHero } from '../components/PageHero';

export function Account() {
  const app = useApp();
  const nav = useNavigate();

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

  if (app.user) {
    return (
      <>
        <PageHero art="info" eyebrow="Account" title="Your account" />
        <section className="card">
          <p><span className="avatar big" aria-hidden="true">{app.user.name.charAt(0).toUpperCase()}</span></p>
          <dl className="facts">
            <div><dt>Name</dt><dd>{app.user.name}</dd></div>
            <div><dt>Email</dt><dd>{app.user.email}</dd></div>
            <div><dt>Storage</dt><dd>{app.mode.mode === 'firebase' ? 'Cloud (Firebase)' : 'This browser only'}</dd></div>
          </dl>
          <div className="btns">
            <Link className="btn alt" to="/progress">View my progress</Link>
            <button type="button" className="btn" onClick={() => void app.signOut().then(() => nav('/dashboard'))}>Sign out</button>
          </div>
        </section>
        {modeBox}
      </>
    );
  }

  return <Navigate to="/auth" replace />;
}
