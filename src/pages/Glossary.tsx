import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { COURSES } from '../content/courses';
import { GLOSSARIES, GLOSSARY_COURSES, type GlossaryCourse } from '../content';
import { PageHero } from '../components/PageHero';

const CHUNK = 40;
const COURSE_IDS = Object.keys(GLOSSARY_COURSES) as GlossaryCourse[];

export function Glossary() {
  const [params, setParams] = useSearchParams();
  const requestedCourse = params.get('course') as GlossaryCourse | null;
  const courseId = requestedCourse && COURSE_IDS.includes(requestedCourse) ? requestedCourse : 'java';
  const entries = GLOSSARIES[courseId];
  const courseName = GLOSSARY_COURSES[courseId];
  const q = params.get('q') ?? '';
  const cat = params.get('cat') ?? '';
  const topic = params.get('topic') ?? '';
  const letter = params.get('letter') ?? '';

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const categories = useMemo(() => [...new Set(entries.map((g) => g.category))].sort(), [entries]);
  const letters = useMemo(() => [...new Set(entries.map((g) => g.term[0].toLocaleUpperCase()))].sort(), [entries]);
  const courseTopics = COURSES[courseId].topics;
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return entries.filter((g) => {
      if (cat && g.category !== cat) return false;
      if (topic && g.topicId !== topic) return false;
      if (letter && g.term[0].toLocaleUpperCase() !== letter) return false;
      if (!needle) return true;
      return g.term.toLowerCase().includes(needle)
        || g.definition.toLowerCase().includes(needle)
        || (g.explanation ?? '').toLowerCase().includes(needle)
        || (g.example ?? '').toLowerCase().includes(needle);
    });
  }, [entries, q, cat, topic, letter]);

  const [limit, setLimit] = useState(CHUNK);
  useEffect(() => setLimit(CHUNK), [q, cat, topic, letter, courseId]);
  const visible = shown.slice(0, limit);
  const selectCourse = (nextCourse: GlossaryCourse) => {
    const next = new URLSearchParams(params);
    next.set('course', nextCourse);
    next.delete('cat');
    next.delete('topic');
    next.delete('letter');
    setParams(next, { replace: true });
  };

  return (
    <>
      <PageHero gif art="search" eyebrow="Reference" title={`${courseName} glossary`}
        lede={`${entries.length} ${courseName} terms to search and browse.`} />
      <div className="card filters">
        <div className="field">
          <label htmlFor="g-course">Course glossary</label>
          <select id="g-course" value={courseId} onChange={(e) => selectCourse(e.target.value as GlossaryCourse)}>
            {COURSE_IDS.map((id) => <option key={id} value={id}>{GLOSSARY_COURSES[id]}</option>)}
          </select>
        </div>
        <div className="field grow">
          <label htmlFor="g-q">Search terms</label>
          <input id="g-q" type="search" value={q} onChange={(e) => set('q', e.target.value)} placeholder="Try: loop, cast, String" autoComplete="off" />
        </div>
        {courseTopics.length > 0 && (
          <div className="field">
            <label htmlFor="g-topic">Lesson</label>
            <select id="g-topic" value={topic} onChange={(e) => set('topic', e.target.value)}>
              <option value="">All lessons</option>
              {courseTopics.map((t) => <option key={t.id} value={t.id}>L{t.level}.{t.order} {t.title}</option>)}
            </select>
          </div>
        )}
      </div>
      <div className="chips" role="group" aria-label="Browse terms alphabetically">
        <button type="button" className={`chipbtn${letter === '' ? ' on' : ''}`} aria-pressed={letter === ''} onClick={() => set('letter', '')}>All letters</button>
        {letters.map((l) => <button key={l} type="button" className={`chipbtn${letter === l ? ' on' : ''}`} aria-pressed={letter === l} onClick={() => set('letter', l)}>{l}</button>)}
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
            <div className="term card" key={`${g.courseId}:${g.topicId ?? 'general'}:${g.term}`}>
              <dt>{g.term} <span className="chip">{g.category}</span></dt>
              <dd>
                <p>{g.definition}</p>
                {g.explanation && <p>{g.explanation}</p>}
                {g.example && <pre className="inline-example"><code>{g.example}</code></pre>}
                {(g.topicId || (g.related && g.related.length > 0)) && <p className="small muted">
                  {g.topicId && g.topicTitle && <>From <Link to={`/lesson/${g.topicId}`}>{g.topicTitle}</Link></>}
                  {g.related && g.related.length > 0 && (
                    <> · Related: {g.related.map((r, i) => (
                      <span key={r}>{i > 0 && ', '}<button type="button" className="linkish" onClick={() => set('q', r)}>{r}</button></span>
                    ))}</>
                  )}
                </p>}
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
