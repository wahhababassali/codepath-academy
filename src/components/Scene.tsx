import { ILLUSTRATIONS } from '../content/illustrations';
import type { Plain } from '../content/plain';

/** A small picture story: big coloured pictures with a word under each, joined by arrows. */
export function Scene({ scene, layout, title }: { scene: Plain['scene']; layout: Plain['layout']; title: string }) {
  return (
    <ol className={`scene ${layout}`} aria-label={title}>
      {scene.map((s, i) => (
        <li key={i}>
          <svg viewBox="0 0 32 32" width="72" height="72" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: ILLUSTRATIONS[s.icon] ?? '' }} />
          <span>{s.label}</span>
        </li>
      ))}
    </ol>
  );
}
