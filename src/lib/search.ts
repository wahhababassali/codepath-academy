import type { Topic } from '../types';
import type { GlossaryItem, Project } from '../content';

export interface SearchHit {
  kind: 'lesson' | 'glossary' | 'project';
  id: string;
  title: string;
  detail: string;
  to: string;
  score: number;
}

function words(q: string): string[] {
  return q.toLowerCase().split(/[^a-z0-9_.#+]+/).filter((w) => w.length > 0);
}

/** Count how many query words appear in `text`; every word must match somewhere to count. */
function weight(text: string, ws: string[]): number {
  const t = text.toLowerCase();
  let s = 0;
  for (const w of ws) {
    if (!t.includes(w)) return 0;
    s += 1;
  }
  return s;
}

function lessonText(t: Topic): string {
  const parts: string[] = [t.summary, ...t.objectives, ...t.intro];
  for (const s of t.sections) {
    parts.push(s.heading);
    for (const b of s.body) {
      if (b.type === 'p' || b.type === 'note') parts.push(b.text);
      if (b.type === 'list') parts.push(...b.items);
    }
  }
  for (const e of t.examples) parts.push(e.title, e.description);
  return parts.join(' ');
}

export function search(query: string, topics: Topic[], glossary: GlossaryItem[], projects: Project[]): SearchHit[] {
  const ws = words(query);
  if (!ws.length) return [];
  const hits: SearchHit[] = [];
  for (const t of topics) {
    const inTitle = weight(t.title, ws);
    const inBody = inTitle ? 0 : weight(lessonText(t), ws);
    if (inTitle || inBody) {
      hits.push({ kind: 'lesson', id: t.id, title: t.title, detail: t.summary, to: `/lesson/${t.id}`, score: inTitle ? 100 + inTitle : 20 + inBody });
    }
  }
  for (const g of glossary) {
    const inTerm = weight(g.term, ws);
    const inDef = inTerm ? 0 : weight(`${g.definition} ${g.explanation ?? ''} ${g.example ?? ''}`, ws);
    if (inTerm || inDef) {
      const exact = g.term.toLowerCase() === query.trim().toLowerCase();
      hits.push({
        kind: 'glossary',
        id: `${g.courseId}:${g.topicId ?? 'general'}:${g.term}`,
        title: g.term,
        detail: g.definition,
        to: `/glossary?course=${g.courseId}&q=${encodeURIComponent(g.term)}`,
        score: exact ? 150 : inTerm ? 80 + inTerm : 10 + inDef,
      });
    }
  }
  for (const p of projects) {
    const s = weight(`${p.title} ${p.goal}`, ws);
    if (s) hits.push({ kind: 'project', id: p.id, title: p.title, detail: p.goal, to: `/projects/${p.id}`, score: 50 + s });
  }
  return hits.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title));
}
