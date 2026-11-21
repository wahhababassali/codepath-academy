import { useId, type CSSProperties } from 'react';
import { heatGrid, type TrendPoint } from '../lib/analytics';

/** Circular progress. */
export function Ring({ value, size = 120, stroke = 10, label, sub }: { value: number; size?: number; stroke?: number; label: string; sub?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <figure className="ring2" style={{ width: size, height: size }} role="img" aria-label={`${label}: ${Math.round(pct)} percent`}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
        <circle cx={size / 2} cy={size / 2} r={r} className="ring2-bg" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} className="ring2-fg" strokeWidth={stroke} strokeDasharray={c} style={{ '--c': c, '--to': c * (1 - pct / 100) } as CSSProperties} />
      </svg>
      <figcaption><b>{Math.round(pct)}%</b>{sub && <span>{sub}</span>}</figcaption>
    </figure>
  );
}

/** Line chart of quiz scores (0 to 100). */
export function TrendChart({ points }: { points: TrendPoint[] }) {
  const id = useId();
  const W = 520;
  const H = 190;
  const pad = { l: 34, r: 14, t: 14, b: 26 };
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const x = (i: number) => pad.l + (points.length === 1 ? iw / 2 : (iw * i) / (points.length - 1));
  const y = (v: number) => pad.t + ih * (1 - v / 100);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' ');
  const area = points.length > 1 ? `${line} L${x(points.length - 1).toFixed(1)} ${pad.t + ih} L${x(0).toFixed(1)} ${pad.t + ih} Z` : '';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="trend" role="img" aria-label={`Quiz scores over your last ${points.length} quizzes: ${points.map((p) => `${p.value}%`).join(', ')}`}>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--teal-card)" stopOpacity="0.35" />
          <stop offset="1" stopColor="var(--teal-card)" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 25, 50, 75, 100].map((g) => (
        <g key={g}>
          <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} className="grid-line" />
          <text x={pad.l - 8} y={y(g) + 4} textAnchor="end" className="axis">{g}</text>
        </g>
      ))}
      <line x1={pad.l} x2={W - pad.r} y1={y(70)} y2={y(70)} className="goal-line" />
      <text x={W - pad.r} y={y(70) - 5} textAnchor="end" className="axis goal">70% goal</text>
      {area && <path d={area} fill={`url(#${id}-g)`} className="trend-area" />}
      {points.length > 1 && <path d={line} className="trend-line" pathLength={1} />}
      {points.map((p, i) => (
        <g key={p.at + ':' + i} className="trend-dot" style={{ animationDelay: `${0.5 + i * 0.06}s` }}>
          <circle cx={x(i)} cy={y(p.value)} r={5} />
          <title>{`${p.label}: ${p.value}% on ${new Date(p.at).toLocaleDateString()}`}</title>
        </g>
      ))}
      {points.map((p, i) => (points.length <= 8 || i % 2 === 0 ? <text key={i} x={x(i)} y={H - 6} textAnchor="middle" className="axis">{p.label}</text> : null))}
    </svg>
  );
}

/** Radar chart for 3 or more skills (0 to 100). */
export function Radar({ axes }: { axes: { label: string; value: number }[] }) {
  const S = 260;
  const c = S / 2;
  const R = 82;
  const n = axes.length;
  const pt = (i: number, v: number) => {
    const a = (-Math.PI / 2) + (2 * Math.PI * i) / n;
    return [c + Math.cos(a) * R * v, c + Math.sin(a) * R * v] as const;
  };
  const poly = (v: (i: number) => number) => axes.map((_, i) => pt(i, v(i)).map((q) => q.toFixed(1)).join(',')).join(' ');
  return (
    <svg viewBox={`0 0 ${S} ${S}`} className="radar" role="img" aria-label={`Skills: ${axes.map((a) => `${a.label} ${a.value}%`).join(', ')}`}>
      {[0.25, 0.5, 0.75, 1].map((k) => <polygon key={k} points={poly(() => k)} className="radar-ring" />)}
      {axes.map((_, i) => { const [x, y] = pt(i, 1); return <line key={i} x1={c} y1={c} x2={x} y2={y} className="radar-ring" />; })}
      <polygon points={poly((i) => axes[i].value / 100)} className="radar-shape" />
      {axes.map((a, i) => { const [x, y] = pt(i, a.value / 100); return <circle key={a.label} cx={x} cy={y} r={4} className="radar-dot"><title>{`${a.label}: ${a.value}%`}</title></circle>; })}
      {axes.map((a, i) => {
        const [x, y] = pt(i, 1.28);
        return <text key={a.label} x={x} y={y + 4} textAnchor={x < c - 6 ? 'end' : x > c + 6 ? 'start' : 'middle'} className="axis lbl">{a.label}</text>;
      })}
    </svg>
  );
}

/** Calendar heat map: one square per day, darker means more activity. */
export function Heatmap({ heat, weeks = 16 }: { heat: Record<string, number>; weeks?: number }) {
  const cols = heatGrid(heat, weeks);
  const level = (n: number) => (n <= 0 ? 0 : n === 1 ? 1 : n <= 3 ? 2 : n <= 6 ? 3 : 4);
  return (
    <div className="heat" role="img" aria-label={`Activity over the last ${weeks} weeks`}>
      {cols.map((col, ci) => (
        <div key={ci} className="heat-col">
          {col.map((d, di) => (
            <i key={d.key} className={`heat-cell l${level(d.count)}${d.future ? ' future' : ''}`} style={{ animationDelay: `${(ci * 7 + di) * 4}ms` }} title={`${d.key}: ${d.count} ${d.count === 1 ? 'activity' : 'activities'}`} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function BarRow({ label, value, note, tone = 'teal' }: { label: string; value: number; note?: string; tone?: 'teal' | 'yellow' | 'good' | 'bad' }) {
  return (
    <div className="barrow">
      <div className="barrow-top"><span>{label}</span><b>{note ?? `${value}%`}</b></div>
      <div className={`bar2 ${tone}`} role="img" aria-label={`${label}: ${value} percent`}><i style={{ '--w': `${Math.max(0, Math.min(100, value))}%` } as CSSProperties} /></div>
    </div>
  );
}
