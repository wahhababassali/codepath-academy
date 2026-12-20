// The academy catalogue. Course availability is independent of whether an in-browser runner exists.
export interface Language {
  id: string;
  name: string;
  mark: string; // short badge text
  blurb: string;
  status: 'available' | 'soon';
  /** Where the course starts, for languages that are available. */
  path?: string;
  hue: string; // badge colour
}

export const LANGUAGES: Language[] = [
  { id: 'java', name: 'Java', mark: 'Jv', blurb: 'From your first program to real-world projects. 35 lessons, quizzes, a glossary and a live code editor.', status: 'available', path: '/learn', hue: '#0b6a5f' },
  { id: 'python', name: 'Python', mark: 'Py', blurb: 'A friendly first language for automation, data and AI. Lessons, quizzes and a live code editor.', status: 'available', path: '/learn/python', hue: '#2f6fb0' },
  { id: 'javascript', name: 'JavaScript', mark: 'JS', blurb: 'The language of the web. Runs right in your browser, no setup, with lessons, quizzes and a live code editor.', status: 'available', path: '/learn/javascript', hue: '#c9a227' },
  { id: 'cpp', name: 'C++', mark: 'C+', blurb: 'Fast, close-to-the-machine programming for games and systems. Practice tasks are completed locally.', status: 'available', path: '/learn/cpp', hue: '#5b4a9e' },
  { id: 'csharp', name: 'C#', mark: 'C#', blurb: 'Apps, games with Unity and services on .NET. Practice tasks are completed locally.', status: 'available', path: '/learn/csharp', hue: '#6a3d9a' },
  { id: 'kotlin', name: 'Kotlin', mark: 'Kt', blurb: 'Modern Android and server development. Practice tasks are completed locally.', status: 'available', path: '/learn/kotlin', hue: '#b0572b' },
  { id: 'go', name: 'Go', mark: 'Go', blurb: 'Simple, fast programs for cloud services. Practice tasks are completed locally.', status: 'available', path: '/learn/go', hue: '#1c8fa3' },
  { id: 'mysql', name: 'MySQL', mark: 'MY', blurb: 'Design relational databases and write MySQL queries, from first tables to transactions and optimization. Queries are practiced locally.', status: 'available', path: '/learn/mysql', hue: '#3c7a4a' },
];
