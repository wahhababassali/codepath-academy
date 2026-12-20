import { useMemo, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { Workbench, type Starter } from '../components/Workbench';
import { COURSES } from '../content/courses';
import { PageHero } from '../components/PageHero';
import { LANG, LANG_IDS } from '../lib/langs';
import { CodeLang } from '../components/CodeBlock';
import type { RunLanguage } from '../lib/runner';

const RUN_LANG_IDS: RunLanguage[] = LANG_IDS;

function startersFor(language: RunLanguage): Starter[] {
  return COURSES[language].topics.flatMap((topic) =>
    topic.examples.map((example) => ({
      key: `${topic.id}/${example.id}`,
      label: `${LANG[language].name} ${topic.level}.${topic.order} ${example.title}`,
      code: example.code,
      stdin: example.stdin ?? '',
    })),
  );
}

const LEDE: Record<RunLanguage, ReactNode> = {
  java: <>Write Java and run it on a real compiler. The public Wandbox service compiles your program. Use <code>Scanner</code> and the input panel for answers.</>,
  python: <>Write Python and run it on a real interpreter. The public Wandbox service runs your program. Use <code>input()</code> and the input panel.</>,
  javascript: <>Write JavaScript and run it in a time-limited browser worker. Use <code>console.log()</code> and the input panel.</>,
  cpp: <>Write C++ and compile it through the public Wandbox service when a stable compiler is available. Use <code>std::cin</code> and the input panel.</>,
  mysql: <>Write MySQL queries. This page provides a SQL editing surface, but no MySQL-compatible server or embedded engine is configured, so queries cannot be executed here.</>,
  csharp: <>Write C# and compile it through the public Wandbox service when a stable compiler is available. Use <code>Console.ReadLine()</code> and the input panel.</>,
  kotlin: <>Write Kotlin and compile it through the public Wandbox service when a stable compiler is available. Use <code>readLine()</code> and the input panel.</>,
  go: <>Write Go and compile it through the public Wandbox service when a stable compiler is available. Use <code>fmt.Scan</code> and the input panel.</>,
};

const HOW: Record<RunLanguage, ReactNode> = {
  java: <>Java runs on the public Wandbox service with a recent OpenJDK. Your source is sent to that service; an internet connection is required. Each tab is one program. Input uses the Input panel. Save downloads <code>Main.java</code>.</>,
  python: <>Python runs on public Wandbox CPython. Your source is sent to that service; an internet connection is required. Each tab is one program. Save downloads <code>main.py</code>.</>,
  javascript: <>JavaScript runs in a time-limited Web Worker in this browser; your code is not sent to an execution API. Network access and DOM access are disabled. Save downloads <code>main.js</code>.</>,
  cpp: <>C++ uses a stable C++ compiler reported by public Wandbox. Your source and input are sent there for execution; availability depends on Wandbox and internet access. Save downloads <code>main.cpp</code>.</>,
  mysql: <>No MySQL runtime is connected. CREATE, INSERT, SELECT, UPDATE, DELETE, joins and aggregates are not executed in this editor. Use a MySQL installation on your own computer to run queries.</>,
  csharp: <>C# uses a stable C# compiler reported by public Wandbox. Your source and input are sent there for execution; availability depends on Wandbox and internet access. Save downloads <code>Program.cs</code>.</>,
  kotlin: <>Kotlin uses a stable Kotlin compiler reported by public Wandbox. Your source and input are sent there for execution; availability depends on Wandbox and internet access. Save downloads <code>Main.kt</code>.</>,
  go: <>Go uses a stable Go compiler reported by public Wandbox. Your source and input are sent there for execution; availability depends on Wandbox and internet access. Save downloads <code>main.go</code>.</>,
};

export function EditorPage() {
  const loc = useLocation();
  const inc = loc.state as { code?: string; stdin?: string; title?: string; lang?: RunLanguage } | null;
  const [language, setLanguage] = useState<RunLanguage>(inc?.lang && RUN_LANG_IDS.includes(inc.lang) ? inc.lang : 'java');
  const starters = useMemo(() => startersFor(language), [language]);
  const incoming = inc?.code && (inc.lang ?? 'java') === language ? { key: 'incoming', label: inc.title ?? 'From a lesson', code: inc.code, stdin: inc.stdin ?? '' } : null;

  return (
    <>
      <PageHero art="code" eyebrow="Practice" title={`${LANG[language].name} editor`} lede={LEDE[language]} />
      <div className="lang-switch" role="group" aria-label="Choose a language">
        {RUN_LANG_IDS.map((l) => (
          <button key={l} type="button" aria-pressed={language === l} onClick={() => setLanguage(l)}>{LANG[l].name}</button>
        ))}
      </div>
      <CodeLang.Provider value={language}>
        <Workbench key={language} language={language} starters={starters} incoming={incoming} />
      </CodeLang.Provider>
      <aside className="note tip">
        <span className="lab">How it runs</span>
        <p>{HOW[language]}</p>
      </aside>
    </>
  );
}
