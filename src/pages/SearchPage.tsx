import { Link, useSearchParams } from 'react-router-dom';
import { ALL_GLOSSARY, ALL_TOPICS, PROJECTS } from '../content';
import { search } from '../lib/search';
import { PageHero } from '../components/PageHero';

const LABEL = { lesson: 'Lesson', glossary: 'Glossary', project: 'Project' } as const;

export function SearchPage() {
  const [params] = useSearchParams();
  const q = (params.get('q') ?? '').trim();
  const hits = q ? search(q, ALL_TOPICS, ALL_GLOSSARY, PROJECTS) : [];
  const groups = (['lesson', 'glossary', 'project'] as const).map((k) => ({ k, items: hits.filter((h) => h.kind === k) }));

  return (
    <>
      <PageHero art="search" title="Search" />
      {!q ? (
        <p className="lede">Type in the search box at the top to find lessons, glossary terms and projects.</p>
      ) : hits.length === 0 ? (
        <>
          <p className="lede">No results for “{q}”.</p>
          <p className="muted">Try a single keyword such as <em>loop</em>, <em>String</em> or <em>cast</em>. Only lessons that have been written are searched; the rest of the curriculum is listed under <Link to="/learn">Learning paths</Link>.</p>
        </>
      ) : (
        <>
          <p className="lede" role="status">{hits.length} {hits.length === 1 ? 'result' : 'results'} for “{q}”.</p>
          {groups.filter((g) => g.items.length).map((g) => (
            <section key={g.k} aria-labelledby={`s-${g.k}`}>
              <h2 id={`s-${g.k}`}>{LABEL[g.k]}s ({g.items.length})</h2>
              <ul className="results-list">
                {g.items.slice(0, 20).map((h) => (
                  <li key={h.id} className="card">
                    <Link to={h.to}><strong>{h.title}</strong></Link>
                    <p className="muted small">{h.detail.length > 180 ? `${h.detail.slice(0, 177)}…` : h.detail}</p>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </>
      )}
    </>
  );
}
