import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { Workbench, type Starter } from '../components/Workbench';
import { TOPICS } from '../content';
import { PageHero } from '../components/PageHero';

export function EditorPage() {
  const loc = useLocation();
  const inc = loc.state as { code?: string; stdin?: string; title?: string } | null;
  const starters = useMemo<Starter[]>(
    () => TOPICS.flatMap((t) => t.examples.filter((e) => e.runnable).map((e) => ({ key: `${t.id}/${e.id}`, label: `L${t.level}.${t.order} ${e.title}`, code: e.code, stdin: e.stdin ?? '' }))),
    [],
  );
  const incoming = inc?.code ? { key: 'incoming', label: inc.title ?? 'From a lesson', code: inc.code, stdin: inc.stdin ?? '' } : null;

  return (
    <>
      <PageHero art="code" eyebrow="Practice" title="Java editor" lede={<>Write a program and run it on a real Java compiler. Your class must be called <code>Main</code> and have a <code>main</code> method. Each tab is its own program, and your tabs are kept in this browser.</>} />
      <Workbench starters={starters} incoming={incoming} />
      <aside className="note tip">
        <span className="lab">How it runs</span>
        <p>Your code is sent to the public Wandbox service, which compiles it with a recent OpenJDK and runs it. It needs an internet connection, and each run has a time limit. Programs must be a single file; helper classes can go in the same file. Use the menu button for examples, and the save button to download <code>Main.java</code>.</p>
      </aside>
    </>
  );
}
