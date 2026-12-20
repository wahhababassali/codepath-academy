import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { collection, getDocs, updateDoc, doc, serverTimestamp, addDoc } from 'firebase/firestore';
import { Award, Bell, ChevronRight, Download, ExternalLink, Flag, History, LayoutDashboard, LifeBuoy, Megaphone, RefreshCw, Scale, Search, ShieldCheck, Users } from 'lucide-react';
import { SkTable, SkeletonRegion } from '../components/Skeleton';
import { firebase, modeInfo } from '../lib/firebase';
import { issueRemote } from '../lib/certificateApi';
import { LANG, LANG_IDS } from '../lib/langs';
import heroGif from '../assets/dash-hero.gif';
import heroPoster from '../assets/dash-hero-poster.jpg';
import type { Lang } from '../types';

type Section = 'overview' | 'students' | 'community' | 'certificates' | 'announcements' | 'support' | 'appeals' | 'activity';
type Row = Record<string, unknown>;

const SECTIONS: { id: Section; label: string; title: string; unit: string; Icon: typeof Users }[] = [
  { id: 'overview', label: 'Overview', title: 'Overview', unit: 'platform at a glance', Icon: LayoutDashboard },
  { id: 'students', label: 'Students', title: 'Students', unit: 'accounts', Icon: Users },
  { id: 'community', label: 'Reports', title: 'Reports', unit: 'community reports', Icon: Flag },
  { id: 'certificates', label: 'Certificates', title: 'Certificates', unit: 'certificates', Icon: Award },
  { id: 'announcements', label: 'Announcements', title: 'Announcements', unit: 'announcements', Icon: Megaphone },
  { id: 'support', label: 'Support', title: 'Support', unit: 'requests', Icon: LifeBuoy },
  { id: 'appeals', label: 'Appeals', title: 'Appeals', unit: 'appeals', Icon: Scale },
  { id: 'activity', label: 'Activity log', title: 'Activity', unit: 'owner actions', Icon: History },
];

const COLLECTIONS: Record<Exclude<Section, 'overview'>, string> = {
  students: 'users',
  community: 'communityReports',
  certificates: 'certificates',
  announcements: 'announcements',
  support: 'supportRequests',
  appeals: 'appeals',
  activity: 'adminActivityLogs',
};

const HIDDEN_KEYS = new Set(['password', 'hash', 'salt', 'picture', 'photo', 'avatar', 'thumb', 'bio']);
const STATUS_KEYS = new Set(['status', 'accountStatus', 'revoked', 'pinned']);
const PAGE_SIZE = 10;

/* ------------------------------------------------------------------ helpers */
const isTimestamp = (v: unknown): v is { toDate: () => Date } => typeof v === 'object' && v !== null && typeof (v as { toDate?: unknown }).toDate === 'function';

function prettyKey(key: string): string {
  return key.replace(/([A-Z])/g, ' $1').replace(/[_-]+/g, ' ').replace(/^./, (c) => c.toUpperCase()).trim();
}

function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (isTimestamp(value)) return value.toDate().toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'object') return Array.isArray(value) ? `${value.length} item${value.length === 1 ? '' : 's'}` : '…';
  const text = String(value);
  return text.length > 90 ? `${text.slice(0, 90)}…` : text;
}

function millis(value: unknown): number {
  return isTimestamp(value) ? value.toDate().getTime() : 0;
}

function badgeTone(key: string, value: unknown): 'good' | 'warn' | 'bad' | 'info' {
  const v = String(value).toLowerCase();
  if (key === 'revoked') return value === true ? 'bad' : 'good';
  if (/(active|resolved|reversed|issued|approved)/.test(v)) return 'good';
  if (/(disabled|rejected|revoked|banned)/.test(v)) return 'bad';
  if (/(pending|warned|suspended|progress|open|new)/.test(v)) return 'warn';
  return 'info';
}

function Badge({ field, value }: { field: string; value: unknown }) {
  if (field === 'revoked') return <span className={`ow-badge ${badgeTone(field, value)}`}>{value === true ? 'Revoked' : 'Valid'}</span>;
  if (field === 'pinned') return <span className="ow-badge info">{value === true ? 'Pinned' : 'Not pinned'}</span>;
  return <span className={`ow-badge ${badgeTone(field, value)}`}>{formatValue(value)}</span>;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? '?').toUpperCase() + (parts[1]?.[0] ?? '').toUpperCase();
}

function studentName(row: Row): string {
  return String(row.displayName || row.username || (typeof row.email === 'string' ? row.email.split('@')[0] : '') || 'Student');
}

const statusOf = (row: Row, key = 'status') => String(row[key] ?? '').toLowerCase();

type Tab = { id: string; label: string; test: (row: Row) => boolean };

function tabsFor(section: Section): Tab[] {
  const all: Tab = { id: 'all', label: 'All', test: () => true };
  switch (section) {
    case 'students': return [all,
      { id: 'active', label: 'Active', test: (r) => !statusOf(r, 'accountStatus') || statusOf(r, 'accountStatus') === 'active' },
      { id: 'warned', label: 'Warned', test: (r) => statusOf(r, 'accountStatus') === 'warned' },
      { id: 'suspended', label: 'Suspended', test: (r) => statusOf(r, 'accountStatus') === 'suspended' },
      { id: 'disabled', label: 'Disabled', test: (r) => statusOf(r, 'accountStatus') === 'disabled' }];
    case 'community': return [all,
      { id: 'pending', label: 'Pending', test: (r) => statusOf(r) === 'pending' },
      { id: 'done', label: 'Handled', test: (r) => statusOf(r) !== 'pending' }];
    case 'certificates': return [all,
      { id: 'valid', label: 'Valid', test: (r) => r.revoked !== true },
      { id: 'revoked', label: 'Revoked', test: (r) => r.revoked === true }];
    case 'support': return [all,
      { id: 'open', label: 'Open', test: (r) => !/(progress|resolved|rejected)/.test(statusOf(r)) },
      { id: 'progress', label: 'In progress', test: (r) => /progress/.test(statusOf(r)) },
      { id: 'resolved', label: 'Resolved', test: (r) => /(resolved|rejected)/.test(statusOf(r)) }];
    case 'appeals': return [all,
      { id: 'pending', label: 'Pending', test: (r) => !statusOf(r).startsWith('resolved') },
      { id: 'resolved', label: 'Resolved', test: (r) => statusOf(r).startsWith('resolved') }];
    default: return [];
  }
}

/* ------------------------------------------------------------------ page */
export function Owner() {
  const [authorized, setAuthorized] = useState<boolean | null>(null);
  const [section, setSection] = useState<Section>('overview');
  const [counts, setCounts] = useState({ students: 0, certificates: 0, reports: 0, support: 0 });
  const [recentStudents, setRecentStudents] = useState<Row[]>([]);
  const [recentLogs, setRecentLogs] = useState<Row[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState('');
  const [sectionLoading, setSectionLoading] = useState(true);
  const [loadedFor, setLoadedFor] = useState('');
  const firstLoad = sectionLoading && loadedFor !== section; // refreshes after an action keep the table on screen
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState('all');
  const [page, setPage] = useState(1);
  const [announcementTitle, setAnnouncementTitle] = useState('');
  const [announcementMessage, setAnnouncementMessage] = useState('');
  const [students, setStudents] = useState<{ uid: string; label: string; name: string }[]>([]);
  const [certStudent, setCertStudent] = useState('');
  const [certCourse, setCertCourse] = useState<Lang>(LANG_IDS[0]);
  const [certBusy, setCertBusy] = useState(false);
  const [certMsg, setCertMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [groupName, setGroupName] = useState('');
  const [groupDescription, setGroupDescription] = useState('');
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (modeInfo.mode !== 'firebase') {
      setAuthorized(false);
      return;
    }
    const current = firebase().auth.currentUser;
    if (!current) { setAuthorized(false); return; }
    current.getIdTokenResult(true).then((token) => setAuthorized(token.claims.owner === true), () => setAuthorized(false));
  }, []);

  useEffect(() => {
    if (authorized !== true) return;
    void loadSection();
  }, [authorized, section]);

  useEffect(() => { setTab('all'); setPage(1); }, [section]);
  useEffect(() => { setPage(1); }, [tab, search]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [toast]);

  const loadSection = async () => {
    setError('');
    setSectionLoading(true);
    try {
      const { db } = firebase();
      if (section === 'overview') {
        const [users, certificates, reports, support, logs] = await Promise.all([
          getDocs(collection(db, 'users')),
          getDocs(collection(db, 'certificates')),
          getDocs(collection(db, 'communityReports')),
          getDocs(collection(db, 'supportRequests')),
          getDocs(collection(db, 'adminActivityLogs')),
        ]);
        setCounts({ students: users.size, certificates: certificates.size, reports: reports.docs.filter((d) => d.data().status === 'pending').length, support: support.docs.filter((d) => d.data().status !== 'Resolved').length });
        setRecentStudents(users.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => millis((b as Row).createdAt) - millis((a as Row).createdAt)).slice(0, 8));
        setRecentLogs(logs.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => millis((b as Row).at) - millis((a as Row).at)).slice(0, 5));
      } else {
        if (section === 'students') {
          const snap = await getDocs(collection(db, 'users'));
          setRows(snap.docs.map((item) => ({ id: item.id, uid: item.id, ...item.data() })));
          return;
        }
        const snap = await getDocs(collection(db, COLLECTIONS[section]));
        setRows(snap.docs.map((item) => ({ id: item.id, ...item.data() })));
        if (section === 'certificates') {
          const users = await getDocs(collection(db, 'users'));
          setStudents(users.docs.map((item) => {
            const d = item.data();
            const name = String(d.displayName || d.username || (typeof d.email === 'string' ? d.email.split('@')[0] : '') || '').trim();
            return { uid: item.id, name, label: `${name || 'Student'}${typeof d.email === 'string' ? ` (${d.email})` : ''}` };
          }).sort((x, y) => x.label.localeCompare(y.label)));
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Owner data could not be loaded.');
    } finally {
      setSectionLoading(false);
      setLoadedFor(section);
    }
  };

  const run = async (action: () => Promise<void>, done: string) => {
    try {
      await action();
      setToast({ ok: true, text: done });
    } catch (err) {
      setToast({ ok: false, text: err instanceof Error ? err.message : 'That action failed.' });
    }
  };

  const resolveSupport = (id: string, status: 'In Progress' | 'Resolved' | 'Rejected') => run(async () => {
    await updateDoc(doc(firebase().db, 'supportRequests', id), { status, updatedAt: serverTimestamp() });
    await loadSection();
  }, `Request marked ${status.toLowerCase()}.`);

  const revokeCertificate = async (id: string) => {
    if (!window.confirm('Revoke this certificate?')) return;
    await run(async () => {
      await updateDoc(doc(firebase().db, 'certificates', id), { revoked: true, revokedAt: serverTimestamp() });
      await addDoc(collection(firebase().db, 'adminActivityLogs'), { action: 'revoke-certificate', certificateId: id, at: serverTimestamp() });
      await loadSection();
    }, 'Certificate revoked.');
  };

  const issue = async () => {
    const student = students.find((x) => x.uid === certStudent);
    if (!student) { setCertMsg({ ok: false, text: 'Choose a student first.' }); return; }
    if (!window.confirm(`Issue a ${LANG[certCourse].name} certificate to ${student.name || student.label}?`)) return;
    setCertBusy(true);
    setCertMsg(null);
    try {
      const { result, certificateId } = await issueRemote(student.uid, certCourse);
      setCertMsg({ ok: true, text: result === 'duplicate' ? `This student already has a ${LANG[certCourse].name} certificate (${certificateId}). Nothing was changed.` : `Issued ${LANG[certCourse].name} certificate ${certificateId}. The student can see and print it from My certificates.` });
      await loadSection();
    } catch (err) {
      setCertMsg({ ok: false, text: err instanceof Error ? err.message : 'The certificate could not be issued.' });
    } finally {
      setCertBusy(false);
    }
  };

  const moderate = async (uid: string, moderation: 'warn' | 'suspend' | 'disable' | 'restore') => {
    const reason = window.prompt(`${moderation === 'restore' ? 'Reason for restoration' : `Reason for ${moderation}`}?`);
    if (!reason?.trim()) return;
    const until = moderation === 'suspend' ? window.prompt('Suspension end date (YYYY-MM-DD)', new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)) : null;
    const status = moderation === 'disable' ? 'disabled' : moderation === 'suspend' ? 'suspended' : moderation === 'warn' ? 'warned' : 'active';
    await run(async () => {
      await updateDoc(doc(firebase().db, 'users', uid), {
        accountStatus: status,
        suspensionReason: moderation === 'restore' ? null : reason.trim(),
        suspensionUntil: until ? `${until}T23:59:59.000Z` : null,
        statusUpdatedAt: serverTimestamp(),
      });
      await addDoc(collection(firebase().db, 'moderationActions'), { uid, action: moderation, reason: reason.trim(), at: serverTimestamp() });
      await addDoc(collection(firebase().db, `notifications/${uid}/items`), {
        type: 'moderation',
        title: moderation === 'warn' ? 'Account warning' : moderation === 'restore' ? 'Account restored' : `Account ${moderation}`,
        body: reason.trim(),
        read: false,
        createdAt: serverTimestamp(),
      });
      await addDoc(collection(firebase().db, 'adminActivityLogs'), { action: moderation, studentUid: uid, reason: reason.trim(), at: serverTimestamp() });
      await loadSection();
    }, `Account ${status}.`);
  };

  const decideAppeal = async (id: string, decision: 'uphold' | 'reverse') => {
    const reason = window.prompt(`Reason for ${decision === 'reverse' ? 'reversing' : 'upholding'} the appeal?`);
    if (!reason?.trim()) return;
    await run(async () => {
      await updateDoc(doc(firebase().db, 'appeals', id), {
        status: decision === 'reverse' ? 'Resolved - reversed' : 'Resolved - upheld',
        decision,
        decisionReason: reason.trim(),
        decidedAt: serverTimestamp(),
      });
      if (decision === 'reverse') {
        const appeal = await getDocs(collection(firebase().db, 'appeals'));
        const row = appeal.docs.find((item) => item.id === id);
        const uid = row?.data().uid as string | undefined;
        if (uid) {
          await updateDoc(doc(firebase().db, 'users', uid), { accountStatus: 'active', suspensionUntil: null, suspensionReason: null, statusUpdatedAt: serverTimestamp() });
          await addDoc(collection(firebase().db, `notifications/${uid}/items`), { type: 'appeal', title: 'Appeal decision', body: `Your appeal was reversed. ${reason.trim()}`, read: false, createdAt: serverTimestamp() });
        }
      }
      await loadSection();
    }, 'Appeal decision saved.');
  };

  const publishAnnouncement = async () => {
    if (!announcementTitle.trim() || !announcementMessage.trim()) return;
    await run(async () => {
      await addDoc(collection(firebase().db, 'announcements'), {
        title: announcementTitle.trim(),
        message: announcementMessage.trim(),
        pinned: false,
        audience: 'all',
        publishedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setAnnouncementTitle('');
      setAnnouncementMessage('');
      await loadSection();
    }, 'Announcement published.');
  };

  const createGroup = async () => {
    if (!groupName.trim() || !groupDescription.trim()) return;
    await run(async () => {
      await addDoc(collection(firebase().db, 'communityGroups'), {
        name: groupName.trim(),
        description: groupDescription.trim(),
        memberCount: 0,
        createdAt: serverTimestamp(),
      });
      setGroupName('');
      setGroupDescription('');
    }, 'Group created.');
  };

  const tabs = useMemo(() => tabsFor(section), [section]);
  const filtered = useMemo(() => {
    const test = tabs.find((t) => t.id === tab)?.test ?? (() => true);
    const q = search.trim().toLowerCase();
    return rows.filter((row) => test(row) && (!q || JSON.stringify(row).toLowerCase().includes(q)));
  }, [rows, tabs, tab, search]);
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((Math.min(page, pages) - 1) * PAGE_SIZE, Math.min(page, pages) * PAGE_SIZE);

  const columns = useMemo(() => {
    const first = rows[0];
    if (!first) return [] as string[];
    const skip = section === 'students' ? new Set(['uid', 'id', 'email', 'displayName', 'username']) : new Set(['uid']);
    return Object.keys(first).filter((k) => !HIDDEN_KEYS.has(k) && !skip.has(k)).slice(0, section === 'students' ? 4 : 6);
  }, [rows, section]);

  const exportCsv = () => {
    const head = section === 'students' ? ['Name', 'Email', ...columns.map(prettyKey)] : columns.map(prettyKey);
    const lines = filtered.map((row) => {
      const cells = section === 'students' ? [studentName(row), String(row.email ?? ''), ...columns.map((k) => formatValue(row[k]))] : columns.map((k) => formatValue(row[k]));
      return cells.map((c) => `"${c.replace(/"/g, '""')}"`).join(',');
    });
    const blob = new Blob([[head.map((h) => `"${h}"`).join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `codepath-${section}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (authorized === null) return <SkeletonRegion label="Checking owner access"><SkTable rows={3} /></SkeletonRegion>;
  if (!authorized) {
    return (
      <div className="ow">
        <style>{CSS}</style>
        <div className="ow-denied">
          <ShieldCheck size={36} aria-hidden="true" />
          <h1>Owner access required</h1>
          <p>This dashboard is available only to the platform owner. Sign in with the owner account, then sign out and in again if you were just given access.</p>
        </div>
      </div>
    );
  }

  const current = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0];
  const me = firebase().auth.currentUser;
  const myName = me?.displayName || (me?.email ? me.email.split('@')[0] : 'Owner');
  const attention = counts.reports + counts.support;
  const badgeFor = (id: Section) => (id === 'community' ? counts.reports : id === 'support' ? counts.support : 0);

  const actionsFor = (row: Row): ReactNode => {
    const id = String(row.id);
    if (section === 'support') {
      return <div className="ow-actions"><button type="button" onClick={() => void resolveSupport(id, 'In Progress')}>In progress</button><button type="button" className="solid" onClick={() => void resolveSupport(id, 'Resolved')}>Resolve</button></div>;
    }
    if (section === 'certificates') {
      return <div className="ow-actions"><button type="button" className="danger" disabled={row.revoked === true} onClick={() => void revokeCertificate(id)}>Revoke</button></div>;
    }
    if (section === 'appeals') {
      return <div className="ow-actions"><button type="button" className="solid" onClick={() => void decideAppeal(id, 'reverse')}>Reverse</button><button type="button" onClick={() => void decideAppeal(id, 'uphold')}>Uphold</button></div>;
    }
    if (section === 'students') {
      return <div className="ow-actions"><button type="button" onClick={() => void moderate(id, 'warn')}>Warn</button><button type="button" onClick={() => void moderate(id, 'suspend')}>Suspend</button><button type="button" className="danger" onClick={() => void moderate(id, 'disable')}>Disable</button><button type="button" className="solid" onClick={() => void moderate(id, 'restore')}>Restore</button></div>;
    }
    return null;
  };
  const hasActions = section === 'support' || section === 'certificates' || section === 'appeals' || section === 'students';

  const table = firstLoad ? (
    <SkeletonRegion label={`Loading ${section}`} onRetry={() => void loadSection()}><SkTable rows={5} /></SkeletonRegion>
  ) : error ? (
    <button type="button" className="ow-btn" onClick={() => void loadSection()}>Try again</button>
  ) : filtered.length === 0 ? (
    <div className="ow-empty"><current.Icon size={28} aria-hidden="true" /><p>No records found.</p></div>
  ) : (
    <>
      <div className="ow-tablewrap" role="region" aria-label={`${current.label} table`} tabIndex={0}>
        <table className="ow-table">
          <thead>
            <tr>
              {section === 'students' && <th>Student</th>}
              {columns.map((key) => <th key={key}>{prettyKey(key)}</th>)}
              {hasActions && <th className="ow-th-actions">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr key={String(row.id)}>
                {section === 'students' && (
                  <td>
                    <div className="ow-person">
                      <span className="ow-avatar" aria-hidden="true">{initials(studentName(row))}</span>
                      <span><b>{studentName(row)}</b><small>{typeof row.email === 'string' ? row.email : String(row.id).slice(0, 10)}</small></span>
                    </div>
                  </td>
                )}
                {columns.map((key) => (
                  <td key={key}>{STATUS_KEYS.has(key) && row[key] !== undefined ? <Badge field={key} value={row[key]} /> : <span title={typeof row[key] === 'string' ? String(row[key]) : undefined}>{formatValue(row[key])}</span>}</td>
                ))}
                {hasActions && <td>{actionsFor(row)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="ow-pager">
        <span>Showing {(Math.min(page, pages) - 1) * PAGE_SIZE + 1} to {(Math.min(page, pages) - 1) * PAGE_SIZE + pageRows.length} of {filtered.length}</span>
        {pages > 1 && (
          <div className="ow-pages">
            {Array.from({ length: Math.min(pages, 5) }, (_, i) => i + 1).map((n) => <button key={n} type="button" className={n === Math.min(page, pages) ? 'on' : ''} onClick={() => setPage(n)} aria-label={`Page ${n}`}>{n}</button>)}
            <button type="button" disabled={Math.min(page, pages) >= pages} onClick={() => setPage((p) => Math.min(pages, p + 1))}>Next</button>
          </div>
        )}
      </div>
    </>
  );

  return (
    <div className="ow">
      <style>{CSS}</style>
      <div className="ow-shell">
        <aside className="ow-side" aria-label="Owner dashboard sections">
          <div className="ow-brand"><b>CODEPATH</b><small>Owner console</small></div>
          <nav className="ow-nav">
            {SECTIONS.map(({ id, label, Icon }) => (
              <button key={id} type="button" className={`ow-nav-item${section === id ? ' on' : ''}`} aria-current={section === id ? 'page' : undefined} onClick={() => { setSection(id); setSearch(''); }}>
                <Icon size={18} aria-hidden="true" /><span>{label}</span>
                {badgeFor(id) > 0 && <i className="ow-dot">{badgeFor(id)}</i>}
              </button>
            ))}
          </nav>
          <div className="ow-side-foot">
            <Link to="/" className="ow-site"><ExternalLink size={16} aria-hidden="true" /><span><b>View site</b><small>CodePath Academy</small></span></Link>
            <div className="ow-me"><span className="ow-avatar" aria-hidden="true">{initials(myName)}</span><span><b>{myName}</b><small>Owner</small></span></div>
          </div>
        </aside>

        <main className="ow-main">
          <header className="ow-head">
            <div className="ow-title"><h1>{current.title}</h1><span>{section === 'overview' ? current.unit : `${rows.length} ${current.unit}`}</span></div>
            <div className="ow-head-tools">
              <label className="ow-search" htmlFor="owner-search"><Search size={16} aria-hidden="true" /><input id="owner-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={section === 'overview' ? 'Search is available inside each section' : `Search ${current.label.toLowerCase()}`} disabled={section === 'overview'} /></label>
              <button type="button" className="ow-icon" onClick={() => setSection(counts.reports ? 'community' : 'support')} aria-label={attention ? `${attention} items need attention` : 'No new items'}><Bell size={18} aria-hidden="true" />{attention > 0 && <i />}</button>
              <button type="button" className="ow-icon" onClick={() => void loadSection()} disabled={sectionLoading} aria-label="Refresh"><RefreshCw size={18} aria-hidden="true" className={sectionLoading ? 'spin' : ''} /></button>
            </div>
          </header>
          {error && <p className="ow-error" role="alert">{error}</p>}

          {section === 'overview' && (firstLoad ? (
            <SkeletonRegion label="Loading overview" onRetry={() => void loadSection()}><SkTable rows={2} /></SkeletonRegion>
          ) : !error && (
            <>
              <section className="ow-hero" aria-label="Platform summary">
                <img className="ow-hero-img anim" src={heroGif} alt="" decoding="async" />
                <img className="ow-hero-img still" src={heroPoster} alt="" decoding="async" />
                <div className="ow-hero-shade" />
                <div className="ow-hero-body">
                  <span className="ow-pill">Owner console</span>
                  <h2>Platform<br />overview</h2>
                  <p>{counts.students} students · {counts.certificates} certificates issued · {attention} item{attention === 1 ? '' : 's'} need attention</p>
                  <div className="ow-hero-btns">
                    <button type="button" className="ow-btn primary" onClick={() => setSection('certificates')}><Award size={16} aria-hidden="true" /> Issue certificate</button>
                    <button type="button" className="ow-btn light" onClick={() => setSection('community')}><Flag size={16} aria-hidden="true" /> Review reports</button>
                  </div>
                </div>
                <div className="ow-tiles">
                  {([['Students', counts.students, 'students'], ['Certificates', counts.certificates, 'certificates'], ['Reports', counts.reports, 'community'], ['Support', counts.support, 'support']] as const).map(([label, value, target]) => (
                    <button key={label} type="button" className="ow-tile" onClick={() => setSection(target)}><b>{value}</b><span>{label}</span></button>
                  ))}
                </div>
              </section>

              <div className="ow-grid">
                <section className="ow-panel">
                  <div className="ow-panel-head"><h2>Newest students</h2><button type="button" onClick={() => setSection('students')}>View all</button></div>
                  {recentStudents.length === 0 ? <p className="ow-muted">No students yet.</p> : (
                    <div className="ow-people">
                      {recentStudents.map((s) => (
                        <div key={String(s.id)} className="ow-person-card">
                          <span className="ow-avatar big" aria-hidden="true">{initials(studentName(s))}</span>
                          <b>{studentName(s)}</b>
                          <small>{typeof s.email === 'string' ? s.email : 'No email'}</small>
                          <Badge field="accountStatus" value={s.accountStatus ?? 'active'} />
                        </div>
                      ))}
                    </div>
                  )}
                </section>
                <div className="ow-col">
                  <section className="ow-panel">
                    <div className="ow-panel-head"><h2>Needs attention</h2></div>
                    <button type="button" className="ow-row" onClick={() => setSection('community')}><span className="ow-row-ico"><Flag size={16} aria-hidden="true" /></span><span><b>Pending reports</b><small>Community moderation</small></span><em>{counts.reports}</em><ChevronRight size={16} aria-hidden="true" /></button>
                    <button type="button" className="ow-row" onClick={() => setSection('support')}><span className="ow-row-ico"><LifeBuoy size={16} aria-hidden="true" /></span><span><b>Open support requests</b><small>Waiting for a reply</small></span><em>{counts.support}</em><ChevronRight size={16} aria-hidden="true" /></button>
                    <button type="button" className="ow-row" onClick={() => setSection('appeals')}><span className="ow-row-ico"><Scale size={16} aria-hidden="true" /></span><span><b>Appeals</b><small>Review decisions</small></span><ChevronRight size={16} aria-hidden="true" /></button>
                  </section>
                  <section className="ow-panel">
                    <div className="ow-panel-head"><h2>Recent activity</h2><button type="button" onClick={() => setSection('activity')}>View all</button></div>
                    {recentLogs.length === 0 ? <p className="ow-muted">No owner actions yet.</p> : recentLogs.map((l) => (
                      <div key={String(l.id)} className="ow-log"><b>{prettyKey(String(l.action ?? 'action'))}</b><small>{formatValue(l.at)}</small></div>
                    ))}
                  </section>
                </div>
              </div>
            </>
          ))}

          {section === 'certificates' && (
            <section className="ow-panel">
              <div className="ow-panel-head"><h2>Issue a certificate</h2></div>
              <p className="ow-muted">The server checks eligibility first: every lesson complete, every quiz passed at 70% or more, and a project where the course has one. A student can hold one certificate per course.</p>
              <div className="ow-form-row">
                <div className="ow-field"><label htmlFor="cert-student">Student</label>
                  <select id="cert-student" value={certStudent} onChange={(event) => setCertStudent(event.target.value)}>
                    <option value="">Choose a student…</option>
                    {students.map((x) => <option key={x.uid} value={x.uid}>{x.label}</option>)}
                  </select>
                </div>
                <div className="ow-field"><label htmlFor="cert-course">Course</label>
                  <select id="cert-course" value={certCourse} onChange={(event) => setCertCourse(event.target.value as Lang)}>
                    {LANG_IDS.map((lang) => <option key={lang} value={lang}>{LANG[lang].name}</option>)}
                  </select>
                </div>
                <button type="button" className="ow-btn primary" disabled={certBusy || !certStudent} onClick={() => void issue()}>{certBusy ? 'Issuing…' : 'Issue certificate'}</button>
              </div>
              {certMsg && <p className={certMsg.ok ? 'ow-note good' : 'ow-note bad'} role={certMsg.ok ? 'status' : 'alert'}>{certMsg.text}</p>}
            </section>
          )}

          {section === 'announcements' && (
            <div className="ow-two">
              <section className="ow-panel">
                <div className="ow-panel-head"><h2>New announcement</h2></div>
                <div className="ow-field"><label htmlFor="announcement-title">Title</label><input id="announcement-title" value={announcementTitle} onChange={(event) => setAnnouncementTitle(event.target.value)} /></div>
                <div className="ow-field"><label htmlFor="announcement-message">Message</label><textarea id="announcement-message" rows={4} value={announcementMessage} onChange={(event) => setAnnouncementMessage(event.target.value)} /></div>
                <button type="button" className="ow-btn primary" disabled={!announcementTitle.trim() || !announcementMessage.trim()} onClick={() => void publishAnnouncement()}>Publish announcement</button>
              </section>
              <section className="ow-panel">
                <div className="ow-panel-head"><h2>New owner group</h2></div>
                <div className="ow-field"><label htmlFor="group-name">Group name</label><input id="group-name" value={groupName} onChange={(event) => setGroupName(event.target.value)} /></div>
                <div className="ow-field"><label htmlFor="group-description">Description</label><textarea id="group-description" rows={4} value={groupDescription} onChange={(event) => setGroupDescription(event.target.value)} /></div>
                <button type="button" className="ow-btn" disabled={!groupName.trim() || !groupDescription.trim()} onClick={() => void createGroup()}>Create group</button>
              </section>
            </div>
          )}

          {section !== 'overview' && (
            <section className="ow-panel ow-table-card">
              {(tabs.length > 0 || filtered.length > 0) && (
                <div className="ow-tabs-row">
                  <div className="ow-tabs" role="tablist" aria-label="Filter">
                    {tabs.map((t) => {
                      const n = rows.filter(t.test).length;
                      return <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.label} <i>{n}</i></button>;
                    })}
                  </div>
                  <button type="button" className="ow-btn" onClick={exportCsv} disabled={filtered.length === 0}><Download size={16} aria-hidden="true" /> Export</button>
                </div>
              )}
              {section === 'announcements' && <h2 className="ow-sub">Published announcements</h2>}
              {section === 'certificates' && <h2 className="ow-sub">Issued certificates</h2>}
              {table}
            </section>
          )}
        </main>
      </div>
      {toast && <div className={`ow-toast ${toast.ok ? 'good' : 'bad'}`} role="status">{toast.text}</div>}
    </div>
  );
}

/* ------------------------------------------------------------------ styles (kept in this file so the page is one paste) */
const CSS = `
.ow { --ow-main: #ffffff; --ow-panel: #f3f6fb; --ow-card: #ffffff; --ow-ink: #0b1f4a; --ow-muted: #5b6b8c; --ow-line: #e0e7f3; --ow-side: #0a1a3d; --ow-accent: #1458d6; --ow-accent-ink: #ffffff; --ow-soft: #eaf0fb;
  --ow-good: #167a45; --ow-good-bg: #e3f6ec; --ow-warn: #a76a00; --ow-warn-bg: #fff2d6; --ow-bad: #c23030; --ow-bad-bg: #fde8e8; color: var(--ow-ink); }
:root:not([data-theme='light']) .ow { --ow-main: #131b16; --ow-panel: #1a231d; --ow-card: #202b24; --ow-ink: #f2f5f0; --ow-muted: #9fb0a5; --ow-line: rgba(255, 255, 255, 0.09); --ow-side: #0b110d; --ow-accent: #ffe17c; --ow-accent-ink: #171e19; --ow-soft: rgba(255, 225, 124, 0.1);
  --ow-good: #7be0a6; --ow-good-bg: rgba(123, 224, 166, 0.13); --ow-warn: #ffd166; --ow-warn-bg: rgba(255, 209, 102, 0.13); --ow-bad: #ff9a9a; --ow-bad-bg: rgba(255, 120, 120, 0.13); }
.ow *, .ow *::before, .ow *::after { box-sizing: border-box; }
.ow h1, .ow h2, .ow p { margin: 0; } .ow button { font-family: inherit; }
.ow-shell { display: grid; grid-template-columns: 250px minmax(0, 1fr); border-radius: 26px; overflow: hidden; border: 1px solid var(--ow-line); background: var(--ow-main); min-height: 640px; }
.ow-side { background: var(--ow-side); color: #fff; padding: 22px 14px 16px; display: flex; flex-direction: column; gap: 22px; }
.ow-brand { padding: 4px 12px; } .ow-brand b { display: block; font-size: 1.6rem; letter-spacing: 0.04em; line-height: 1; } .ow-brand small { color: rgba(255, 255, 255, 0.55); font-size: 0.8rem; }
.ow-nav { display: grid; gap: 4px; }
.ow-nav-item { display: flex; align-items: center; gap: 12px; width: 100%; padding: 11px 14px; border: 0; border-radius: 14px; background: none; color: rgba(255, 255, 255, 0.78); font-size: 0.93rem; font-weight: 600; text-align: left; cursor: pointer; transition: background-color .15s, color .15s; }
.ow-nav-item:hover { background: rgba(255, 255, 255, 0.08); color: #fff; }
.ow-nav-item.on { background: #fff; color: #0b1f4a; }
.ow-dot { margin-left: auto; min-width: 22px; height: 22px; padding: 0 6px; border-radius: 999px; background: #ff6a2b; color: #fff; font-style: normal; font-size: 0.75rem; display: grid; place-items: center; }
.ow-side-foot { margin-top: auto; display: grid; gap: 12px; }
.ow-site { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 14px; background: rgba(255, 255, 255, 0.07); color: #fff; text-decoration: none; }
.ow-site b { display: block; font-size: 0.9rem; } .ow-site small, .ow-me small { color: rgba(255, 255, 255, 0.55); font-size: 0.76rem; }
.ow-me { display: flex; align-items: center; gap: 10px; padding: 4px 6px; } .ow-me b { display: block; font-size: 0.9rem; }
.ow-avatar { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: var(--ow-accent); color: var(--ow-accent-ink); font-weight: 800; font-size: 0.8rem; flex: none; }
.ow-avatar.big { width: 52px; height: 52px; font-size: 1rem; }
.ow-main { min-width: 0; padding: 24px; display: grid; gap: 18px; align-content: start; }
.ow-head { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
.ow-title { display: flex; align-items: baseline; gap: 12px; } .ow-title h1 { font-size: clamp(1.8rem, 4vw, 2.5rem); line-height: 1; } .ow-title span { color: var(--ow-muted); font-size: 0.9rem; }
.ow-head-tools { display: flex; align-items: center; gap: 10px; flex: 1 1 320px; justify-content: flex-end; }
.ow-search { flex: 1 1 260px; max-width: 420px; display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 0 16px; border-radius: 999px; background: var(--ow-panel); color: var(--ow-muted); }
.ow-search:focus-within { box-shadow: 0 0 0 2px var(--ow-accent); } .ow-search input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: var(--ow-ink); font: inherit; font-size: 0.9rem; } .ow-search input:disabled { opacity: 0.6; }
.ow-icon { position: relative; width: 44px; height: 44px; border-radius: 50%; border: 0; background: var(--ow-panel); color: var(--ow-ink); display: grid; place-items: center; cursor: pointer; }
.ow-icon:hover { box-shadow: 0 0 0 2px var(--ow-accent); } .ow-icon i { position: absolute; top: 10px; right: 11px; width: 9px; height: 9px; border-radius: 50%; background: #ff6a2b; }
.ow .spin { animation: ow-spin 0.9s linear infinite; } @keyframes ow-spin { to { transform: rotate(360deg); } }
.ow-btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 42px; padding: 0 18px; border-radius: 999px; border: 1px solid var(--ow-line); background: var(--ow-card); color: var(--ow-ink); font-weight: 700; font-size: 0.88rem; cursor: pointer; }
.ow-btn:hover:not(:disabled) { border-color: var(--ow-accent); }
.ow-btn.primary { background: var(--ow-accent); border-color: var(--ow-accent); color: var(--ow-accent-ink); }
.ow-btn.light { background: #fff; border-color: #fff; color: #0b1f4a; } .ow-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.ow-hero { position: relative; overflow: hidden; isolation: isolate; border-radius: 24px; min-height: 290px; padding: 28px; display: grid; gap: 20px; align-content: space-between; color: #fff; background: #07120d; }
.ow-hero-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; z-index: -2; filter: grayscale(0.4) contrast(1.05); } .ow-hero-img.still { display: none; }
.ow-hero-shade { position: absolute; inset: 0; z-index: -1; background: linear-gradient(90deg, rgba(4, 10, 8, 0.85) 20%, rgba(4, 10, 8, 0.45)); }
.ow-hero-body { display: grid; gap: 12px; justify-items: start; }
.ow-pill { padding: 5px 12px; border-radius: 999px; background: #ff6a2b; color: #fff; font-size: 0.76rem; font-weight: 700; }
.ow-hero h2 { font-size: clamp(2.2rem, 6vw, 4rem); line-height: 0.95; color: #fff; text-transform: uppercase; }
.ow-hero p { color: rgba(255, 255, 255, 0.82); font-size: 0.92rem; }
.ow-hero-btns { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 4px; }
.ow-tiles { display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap; }
.ow-tile { min-width: 92px; padding: 12px 14px; border-radius: 16px; border: 0; background: rgba(255, 255, 255, 0.16); backdrop-filter: blur(6px); color: #fff; text-align: center; cursor: pointer; display: grid; gap: 2px; }
.ow-tile:hover { background: rgba(255, 255, 255, 0.26); } .ow-tile b { font-size: 1.9rem; line-height: 1; } .ow-tile span { font-size: 0.68rem; letter-spacing: 0.1em; text-transform: uppercase; opacity: 0.85; }
.ow-grid { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 16px; align-items: start; } .ow-col { display: grid; gap: 16px; }
.ow-two { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 16px; }
.ow-panel { background: var(--ow-panel); border-radius: 22px; padding: 18px; display: grid; gap: 12px; min-width: 0; }
.ow-panel-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; } .ow-panel-head h2 { font-size: 1.05rem; }
.ow-panel-head button { border: 0; background: none; color: var(--ow-ink); font-weight: 700; font-size: 0.82rem; cursor: pointer; text-decoration: underline; text-underline-offset: 3px; }
.ow-muted { color: var(--ow-muted); font-size: 0.88rem; }
.ow-people { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; }
.ow-person-card { background: var(--ow-card); border-radius: 16px; padding: 14px; display: grid; gap: 4px; justify-items: start; min-width: 0; }
.ow-person-card b, .ow-person-card small { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ow-person-card small { color: var(--ow-muted); font-size: 0.78rem; margin-bottom: 4px; }
.ow-row { display: flex; align-items: center; gap: 12px; width: 100%; padding: 12px 14px; border: 0; border-radius: 14px; background: var(--ow-card); color: var(--ow-ink); text-align: left; cursor: pointer; }
.ow-row:hover { box-shadow: 0 0 0 2px var(--ow-accent); } .ow-row > span:nth-child(2) { flex: 1; min-width: 0; } .ow-row b { display: block; font-size: 0.9rem; } .ow-row small { color: var(--ow-muted); font-size: 0.78rem; } .ow-row em { font-style: normal; font-weight: 800; font-size: 1.1rem; }
.ow-row-ico { width: 34px; height: 34px; border-radius: 10px; display: grid; place-items: center; background: var(--ow-side); color: #fff; flex: none; }
.ow-log { display: flex; justify-content: space-between; gap: 10px; padding: 10px 14px; border-radius: 12px; background: var(--ow-card); font-size: 0.88rem; } .ow-log small { color: var(--ow-muted); white-space: nowrap; }
.ow-form-row { display: grid; grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) auto; gap: 12px; align-items: end; }
.ow-field { display: grid; gap: 6px; } .ow-field label { font-size: 0.8rem; font-weight: 700; color: var(--ow-muted); }
.ow-field input, .ow-field select, .ow-field textarea { width: 100%; min-height: 44px; padding: 10px 14px; border-radius: 14px; border: 1px solid var(--ow-line); background: var(--ow-card); color: var(--ow-ink); font: inherit; }
.ow-field input:focus, .ow-field select:focus, .ow-field textarea:focus { outline: 2px solid var(--ow-accent); outline-offset: 1px; }
.ow-note { padding: 12px 14px; border-radius: 12px; font-size: 0.9rem; } .ow-note.good { background: var(--ow-good-bg); color: var(--ow-good); } .ow-note.bad, .ow-error { background: var(--ow-bad-bg); color: var(--ow-bad); } .ow-error { padding: 12px 14px; border-radius: 12px; }
.ow-table-card { padding: 16px; }
.ow-tabs-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.ow-tabs { display: flex; gap: 8px; flex-wrap: wrap; }
.ow-tabs button { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 16px; border-radius: 999px; border: 1px solid var(--ow-line); background: var(--ow-card); color: var(--ow-ink); font-weight: 600; font-size: 0.86rem; cursor: pointer; }
.ow-tabs button i { font-style: normal; color: var(--ow-muted); } .ow-tabs button.on { background: var(--ow-ink); border-color: var(--ow-ink); color: var(--ow-main); } .ow-tabs button.on i { color: #ff8a55; }
.ow-sub { font-size: 1.05rem; }
.ow-tablewrap { overflow-x: auto; background: var(--ow-card); border-radius: 18px; }
.ow-table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
.ow-table th { text-align: left; padding: 14px 16px; font-size: 0.76rem; font-weight: 600; color: var(--ow-muted); background: var(--ow-panel); white-space: nowrap; }
.ow-table td { padding: 14px 16px; border-top: 1px solid var(--ow-line); vertical-align: middle; max-width: 280px; overflow-wrap: anywhere; }
.ow-table tbody tr:hover { background: var(--ow-soft); } .ow-th-actions { text-align: right; }
.ow-person { display: flex; align-items: center; gap: 10px; min-width: 190px; } .ow-person b { display: block; } .ow-person small { color: var(--ow-muted); }
.ow-badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 0.76rem; font-weight: 700; white-space: nowrap; }
.ow-badge.good { background: var(--ow-good-bg); color: var(--ow-good); } .ow-badge.warn { background: var(--ow-warn-bg); color: var(--ow-warn); } .ow-badge.bad { background: var(--ow-bad-bg); color: var(--ow-bad); } .ow-badge.info { background: var(--ow-soft); color: var(--ow-muted); }
.ow-actions { display: flex; gap: 6px; justify-content: flex-end; flex-wrap: wrap; }
.ow-actions button { padding: 7px 14px; border-radius: 999px; border: 1px solid var(--ow-line); background: var(--ow-card); color: var(--ow-ink); font-size: 0.8rem; font-weight: 700; cursor: pointer; }
.ow-actions button:hover:not(:disabled) { border-color: var(--ow-accent); } .ow-actions button.solid { background: var(--ow-ink); border-color: var(--ow-ink); color: var(--ow-main); } .ow-actions button.danger { color: var(--ow-bad); } .ow-actions button:disabled { opacity: 0.45; cursor: not-allowed; }
.ow-pager { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; color: var(--ow-muted); font-size: 0.84rem; }
.ow-pages { display: flex; gap: 6px; } .ow-pages button { min-width: 36px; height: 36px; padding: 0 12px; border-radius: 999px; border: 0; background: var(--ow-card); color: var(--ow-ink); font-weight: 700; cursor: pointer; } .ow-pages button.on { background: var(--ow-ink); color: var(--ow-main); } .ow-pages button:disabled { opacity: 0.45; cursor: not-allowed; }
.ow-empty { display: grid; justify-items: center; gap: 8px; padding: 48px 20px; color: var(--ow-muted); background: var(--ow-card); border-radius: 18px; }
.ow-denied { display: grid; justify-items: center; gap: 10px; text-align: center; padding: 56px 20px; border-radius: 22px; border: 1px solid var(--ow-line); background: var(--ow-panel); } .ow-denied p { max-width: 52ch; color: var(--ow-muted); } .ow-denied svg { color: var(--ow-accent); }
.ow-toast { position: fixed; right: 20px; bottom: 24px; z-index: 90; padding: 12px 16px; border-radius: 14px; font-weight: 600; box-shadow: 0 12px 30px rgba(0, 0, 0, 0.25); max-width: min(360px, calc(100vw - 40px)); }
.ow-toast.good { background: var(--ow-good-bg); color: var(--ow-good); border: 1px solid var(--ow-good); } .ow-toast.bad { background: var(--ow-bad-bg); color: var(--ow-bad); border: 1px solid var(--ow-bad); }
@media (max-width: 1000px) { .ow-grid { grid-template-columns: 1fr; } }
@media (max-width: 860px) {
  .ow-shell { grid-template-columns: 1fr; border-radius: 20px; }
  .ow-side { padding: 12px; gap: 10px; } .ow-brand, .ow-side-foot { display: none; }
  .ow-nav { display: flex; overflow-x: auto; gap: 6px; scrollbar-width: none; } .ow-nav::-webkit-scrollbar { display: none; } .ow-nav-item { width: auto; white-space: nowrap; flex: none; padding: 10px 14px; }
  .ow-main { padding: 16px; } .ow-form-row { grid-template-columns: 1fr; } .ow-head-tools { justify-content: stretch; } .ow-search { max-width: none; }
  .ow-hero { padding: 20px; } .ow-tiles { justify-content: flex-start; } .ow-tile { flex: 1 1 70px; min-width: 70px; }
}
@media (prefers-reduced-motion: reduce) { .ow .spin { animation: none; } .ow-hero-img.anim { display: none; } .ow-hero-img.still { display: block; } }
`;