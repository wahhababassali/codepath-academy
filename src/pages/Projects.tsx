import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useApp } from '../lib/auth';
import { getProject, PROJECTS } from '../content';
import { OUTLINE } from '../content/curriculum';
import { RunnableEditor } from '../components/RunnableEditor';
import { CodeBlock } from '../components/CodeBlock';
import { NotFound } from './NotFound';
import { PageHero } from '../components/PageHero';

export function Projects() {
  const { progress } = useApp();
  return (
    <>
      <PageHero art="folder" eyebrow="Build" title="Practical projects" lede="Small programs you build yourself. Each has a goal, steps, hints and an expected output. When your program prints exactly that output, the project is marked complete." />
      <div className="grid projects">
        {PROJECTS.map((p) => (
          <article key={p.id} className="card project">
            <p className="eyebrow">{p.difficulty}</p>
            <h2>{p.title}</h2>
            <p>{p.goal}</p>
            <p className="muted small">Uses: {p.topics.map((t) => OUTLINE[t]).join('; ')}</p>
            <div className="btns">
              <Link className="btn" to={`/projects/${p.id}`}>{progress.projects[p.id] ? 'Open again' : 'Start project'}</Link>
              {progress.projects[p.id] && <span className="chip good">Completed</span>}
            </div>
          </article>
        ))}
      </div>
      <aside className="note version">
        <span className="lab">More projects</span>
        <p>Larger capstone projects (a to-do API, a chat application and a mini banking system) belong to the last lesson of Level 6, which is still being written.</p>
      </aside>
    </>
  );
}

export function ProjectDetail() {
  const { id } = useParams();
  const project = getProject(id);
  const { progress, completeProject } = useApp();
  const [showHints, setShowHints] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  if (!project) return <NotFound />;
  const done = Boolean(progress.projects[project.id]);

  return (
    <>
      <Link to="/projects" className="back">← All projects</Link>
      <p className="eyebrow">{project.difficulty} {done && <span className="chip good">Completed</span>}</p>
      <PageHero art="folder" eyebrow="Project" title={project.title} lede={project.goal} />
      <div className="grid two">
        <section className="card"><h2>Requirements</h2><ul>{project.requirements.map((r, i) => <li key={i}>{r}</li>)}</ul></section>
        <section className="card"><h2>Steps</h2><ol>{project.steps.map((r, i) => <li key={i}>{r}</li>)}</ol></section>
      </div>
      <section className="card">
        <h2>Expected output</h2>
        <div className="out static"><pre>{project.expectedOutput}</pre></div>
      </section>
      <section aria-labelledby="proj-code">
        <h2 id="proj-code">Your code</h2>
        <RunnableEditor initialCode={project.starterCode} initialStdin={project.stdin} expectedOutput={project.expectedOutput} label={`Code for ${project.title}`} onPass={() => completeProject(project.id, project.topics[0])} rows={16} />
      </section>
      <div className="btns">
        <button type="button" className="mini dark" onClick={() => setShowHints((v) => !v)} aria-expanded={showHints}>{showHints ? 'Hide hints' : 'Show hints'}</button>
        <button type="button" className="mini dark" onClick={() => setShowSolution((v) => !v)} aria-expanded={showSolution}>{showSolution ? 'Hide solution' : 'Show solution'}</button>
      </div>
      {showHints && <aside className="note tip"><span className="lab">Hints</span><ul>{project.hints.map((h, i) => <li key={i}>{h}</li>)}</ul></aside>}
      {showSolution && <CodeBlock code={project.solution} title="Solution" />}
    </>
  );
}
