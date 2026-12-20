import { Link } from 'react-router-dom';
import { ArrowRight, Award, BookOpen, CheckCircle2, Code2, Hammer, LineChart, ListChecks, Search, Trophy, Users, Target } from 'lucide-react';
import '../about.css';
import { Reveal, Stagger, StaggerItem } from '../lib/motion';
import { LANGUAGES } from '../content/languages';
import { LOGOS } from '../lib/langLogos';
import { SOCIAL } from '../content/social';

const STEPS = [
  { t: 'Choose a course', d: 'Pick one of eight languages.', Icon: Search },
  { t: 'Structured lessons', d: 'Short lessons, in order.', Icon: BookOpen },
  { t: 'Topic quizzes', d: 'Check what you understood.', Icon: ListChecks },
  { t: 'Coding exercises', d: 'Write code and compare results.', Icon: Code2 },
  { t: 'Practical projects', d: 'Build small, real programs.', Icon: Hammer },
  { t: 'Track progress', d: 'See your progress and earn certificates.', Icon: LineChart },
];

const FEATURES = [
  { t: 'Structured lessons', d: 'Each course follows a clear order from basics to more advanced topics.', Icon: BookOpen, to: '/courses' },
  { t: 'Topic quizzes', d: 'Quizzes explain the answers so mistakes become learning.', Icon: ListChecks, to: '/learn' },
  { t: 'Coding exercises', d: 'Practice in the built-in editor and challenges.', Icon: Code2, to: '/editor' },
  { t: 'Projects', d: 'Apply what you learned in small hands-on projects.', Icon: Hammer, to: '/projects' },
  { t: 'Progress tracking', d: 'Your lessons, scores and activity in one dashboard.', Icon: LineChart, to: '/progress' },
  { t: 'Achievements', d: 'Earn achievements as you complete milestones.', Icon: Trophy, to: '/dashboard' },
  { t: 'Certificates', d: 'Finish a course and receive a certificate anyone can verify online.', Icon: Award, to: '/certificates' },
  { t: 'Community', d: 'Ask questions and share what you are learning.', Icon: Users, to: '/community' },
];

const ICONS: { key: keyof typeof SOCIAL; label: string; path: string }[] = [
  { key: 'instagram', label: 'Instagram', path: 'M7.5 2h9A5.5 5.5 0 0 1 22 7.5v9a5.5 5.5 0 0 1-5.5 5.5h-9A5.5 5.5 0 0 1 2 16.5v-9A5.5 5.5 0 0 1 7.5 2zm0 2A3.5 3.5 0 0 0 4 7.5v9A3.5 3.5 0 0 0 7.5 20h9a3.5 3.5 0 0 0 3.5-3.5v-9A3.5 3.5 0 0 0 16.5 4zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6zm5.25-3.6a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3z' },
  { key: 'linkedin', label: 'LinkedIn', path: 'M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4v11.5H3zM9.75 9.75h3.83v1.57h.05c.53-1 1.84-2.07 3.78-2.07 4.04 0 4.79 2.66 4.79 6.12v5.88h-4v-5.2c0-1.24-.02-2.83-1.73-2.83-1.73 0-2 1.35-2 2.74v5.29h-4z' },
  { key: 'github', label: 'GitHub', path: 'M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.7c-2.78.6-3.37-1.34-3.37-1.34-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1-.07 1.53 1.03 1.53 1.03.89 1.53 2.34 1.09 2.91.83.09-.65.35-1.09.63-1.34-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.25-.45-1.27.1-2.64 0 0 .84-.27 2.75 1.02a9.5 9.5 0 0 1 5 0c1.91-1.29 2.75-1.02 2.75-1.02.55 1.37.2 2.39.1 2.64.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.68-4.57 4.93.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2z' },
];

export function About() {
  return (
    <div className="about2">
      <section className="ab2-hero" aria-labelledby="ab2-h">
        <div className="ab2-hero-text">
          <p className="ab2-eyebrow">About CodePath Academy</p>
          <h1 id="ab2-h">Learn to code, one clear step at a time.</h1>
          <p className="ab2-lead">A free learning platform with structured lessons, quizzes, coding exercises and projects across eight programming languages.</p>
          <div className="ab2-cta">
            <Link className="ab2-btn primary" to="/courses">Explore Courses <ArrowRight size={18} aria-hidden="true" /></Link>
            <Link className="ab2-btn" to="/learn">Start Learning</Link>
          </div>
        </div>
        <div className="ab2-visual" aria-hidden="true">
          <div className="ab2-win">
            <div className="ab2-dots"><i /><i /><i /></div>
            <pre><code><span className="k">function</span> <span className="f">learn</span>(step) {'{'}{'\n'}  <span className="k">return</span> <span className="s">"practice"</span> + step;{'\n'}{'}'}{'\n\n'}<span className="c">// lesson → quiz → project</span></code></pre>
          </div>
          <div className="ab2-chip c1"><CheckCircle2 size={16} /> Quiz passed</div>
          <div className="ab2-chip c2"><Award size={16} /> Certificate</div>
        </div>
      </section>

      <section className="ab2-sec ab2-about" aria-labelledby="ab2-what">
        <Reveal>
          <h2 id="ab2-what">What CodePath Academy is</h2>
          <p>CodePath Academy is a place to learn programming through practice. Each course is organised into lessons, followed by quizzes, exercises and projects, so you read a little and then use it.</p>
        </Reveal>
        <div className="ab2-trio">
          <Reveal delay={0.05}><div className="ab2-card"><Target size={22} aria-hidden="true" /><h3>Our mission</h3><p>Make learning to program clear and approachable for anyone, with an emphasis on doing rather than only reading.</p></div></Reveal>
          <Reveal delay={0.1}><div className="ab2-card"><Users size={22} aria-hidden="true" /><h3>Who it is for</h3><p>Beginners starting out, students following a course, and learners who want to try another language.</p></div></Reveal>
          <Reveal delay={0.15}><div className="ab2-card"><Hammer size={22} aria-hidden="true" /><h3>Practical focus</h3><p>Quizzes, coding exercises and projects keep every topic tied to something you can run and check.</p></div></Reveal>
        </div>
      </section>

      <section className="ab2-sec" aria-labelledby="ab2-courses">
        <Reveal><h2 id="ab2-courses">Eight courses</h2><p className="ab2-sub">Pick a language and start from the first lesson.</p></Reveal>
        <Stagger className="ab2-courses" as="ul">
          {LANGUAGES.map((l) => {
            const logo = LOGOS[l.id];
            return (
              <StaggerItem key={l.id} as="li">
                <Link className="ab2-course" to={l.path ?? '/courses'}>
                  <span className="ab2-logo" aria-hidden="true">{logo ? <img src={logo} alt="" width="48" height="48" loading="lazy" /> : <b style={{ background: l.hue }}>{l.mark}</b>}</span>
                  <strong>{l.name}</strong>
                  <span className="ab2-blurb">{l.blurb}</span>
                  <span className="ab2-go">Open course <ArrowRight size={16} aria-hidden="true" /></span>
                </Link>
              </StaggerItem>
            );
          })}
        </Stagger>
      </section>

      <section className="ab2-sec" aria-labelledby="ab2-how">
        <Reveal><h2 id="ab2-how">How learning works</h2></Reveal>
        <ol className="ab2-steps">
          {STEPS.map((s, i) => (
            <li key={s.t}><span className="ab2-num">{i + 1}</span><s.Icon size={22} aria-hidden="true" /><strong>{s.t}</strong><span>{s.d}</span></li>
          ))}
        </ol>
      </section>

      <section className="ab2-sec" aria-labelledby="ab2-feat">
        <Reveal><h2 id="ab2-feat">What you get</h2></Reveal>
        <Stagger className="ab2-feats" as="ul">
          {FEATURES.map((f) => (
            <StaggerItem key={f.t} as="li"><Link className="ab2-feat" to={f.to}><f.Icon size={22} aria-hidden="true" /><strong>{f.t}</strong><span>{f.d}</span></Link></StaggerItem>
          ))}
        </Stagger>
        <p className="ab2-sub">Every certificate has a public verification page, so anyone can confirm it is genuine.</p>
      </section>

      <section className="ab-creator" aria-labelledby="creator-h">
        <span className="ab-avatar" aria-hidden="true">WA</span>
        <div className="ab-who">
          <p className="eyebrow">The person behind it</p>
          <h2 id="creator-h">Creator and developer</h2>
          <p className="ab-name">Wahhab Abdulai Ali</p>
          <dl className="facts">
            <div><dt>Name</dt><dd>Wahhab Abdulai Ali</dd></div>
            <div><dt>Role</dt><dd>Computer Science Student</dd></div>
            <div><dt>Institution</dt><dd>Nanjing University of Information Science and Technology (NUIST), China</dd></div>
          </dl>
          <div className="ab-social" aria-label="Social profiles">
            {ICONS.map((ic) => {
              const url = SOCIAL[ic.key];
              const svg = <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d={ic.path} /></svg>;
              return url ? (
                <a key={ic.key} className="ab-soc" href={url} target="_blank" rel="noopener noreferrer" aria-label={`${ic.label} (opens in a new tab)`}>{svg}<span>{ic.label}</span></a>
              ) : (
                <button key={ic.key} type="button" className="ab-soc off" disabled title={`${ic.label} link not added yet`} aria-label={`${ic.label}: link not added yet`}>{svg}<span>{ic.label}</span></button>
              );
            })}
          </div>
        </div>
      </section>


      <section className="ab2-close" aria-labelledby="ab2-end">
        <h2 id="ab2-end">Ready to write your first line of code?</h2>
        <p>Choose a course and begin with lesson one.</p>
        <div className="ab2-cta center">
          <Link className="ab2-btn primary" to="/courses">Explore Courses <ArrowRight size={18} aria-hidden="true" /></Link>
          <Link className="ab2-btn" to="/learn">Start Learning</Link>
        </div>
      </section>
    </div>
  );
}
