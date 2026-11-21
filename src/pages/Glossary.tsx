import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { GLOSSARY, TOPICS } from '../content';
import { OUTLINE } from '../content/curriculum';
import { PageHero } from '../components/PageHero';

const CHUNK = 40;

export function Glossary() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const cat = params.get('cat') ?? '';
  const topic = params.get('topic') ?? '';

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const categories = useMemo(() => [...new Set(GLOSSARY.map((g) => g.category))].sort(), []);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return GLOSSARY.filter((g) => {
      if (cat && g.category !== cat) return false;
      if (topic && g.topicId !== topic) return false;
      if (!needle) return true;
      return g.term.toLowerCase().includes(needle) || g.definition.toLowerCase().includes(needle) || (g.example ?? '').toLowerCase().includes(needle);
    });
  }, [q, cat, topic]);

  const [limit, setLimit] = useState(CHUNK);
  useEffect(() => setLimit(CHUNK), [q, cat, topic]);
  const visible = shown.slice(0, limit);

  return (
    <>
      <PageHero art="search" eyebrow="Reference" title="Java glossary"
        lede={`${GLOSSARY.length} terms from the ${TOPICS.length} lessons that are available. New terms appear as more lessons are added.`} />
      <div className="card filters">
        <div className="field grow">
          <label htmlFor="g-q">Search terms</label>
          <input id="g-q" type="search" value={q} onChange={(e) => set('q', e.target.value)} placeholder="Try: loop, cast, String" autoComplete="off" />
        </div>
        <div className="field">
          <label htmlFor="g-topic">Lesson</label>
          <select id="g-topic" value={topic} onChange={(e) => set('topic', e.target.value)}>
            <option value="">All lessons</option>
            {TOPICS.map((t) => <option key={t.id} value={t.id}>L{t.level}.{t.order} {OUTLINE[t.id]}</option>)}
          </select>
        </div>
      </div>
      <div className="chips" role="group" aria-label="Filter by category">
        <button type="button" className={`chipbtn${cat === '' ? ' on' : ''}`} aria-pressed={cat === ''} onClick={() => set('cat', '')}>All</button>
        {categories.map((c) => <button key={c} type="button" className={`chipbtn${cat === c ? ' on' : ''}`} aria-pressed={cat === c} onClick={() => set('cat', c)}>{c}</button>)}
      </div>
      <p className="muted small" role="status">{shown.length} {shown.length === 1 ? 'term' : 'terms'}</p>
      {shown.length === 0 ? (
        <p className="empty card">No terms match. Try a shorter search, or clear the filters.</p>
      ) : (
        <dl className="terms">
          {visible.map((g) => (
            <div className="term card" key={`${g.topicId}:${g.term}`}>
              <dt>{g.term} <span className="chip">{g.category}</span></dt>
              <dd>
                <p>{g.definition}</p>
                {g.example && <pre className="inline-example"><code>{g.example}</code></pre>}
                <p className="small muted">
                  From <Link to={`/lesson/${g.topicId}`}>{g.topicTitle}</Link>
                  {g.related && g.related.length > 0 && (
                    <> · Related: {g.related.map((r, i) => (
                      <span key={r}>{i > 0 && ', '}<button type="button" className="linkish" onClick={() => set('q', r)}>{r}</button></span>
                    ))}</>
                  )}
                </p>
              </dd>
            </div>
          ))}
        </dl>
      )}
      {shown.length > limit && (
        <div className="more">
          <button type="button" className="btn alt" onClick={() => setLimit((n) => n + CHUNK)}>Show {Math.min(CHUNK, shown.length - limit)} more ({shown.length - limit} left)</button>
          <button type="button" className="linkish" onClick={() => setLimit(shown.length)}>Show all</button>
        </div>
      )}
    </>
  );
}
