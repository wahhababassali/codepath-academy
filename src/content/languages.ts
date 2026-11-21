// The academy catalogue. Only Java has lessons today. Every other language is listed as "coming soon":
// there is deliberately no content, no links and no sign-up for them yet.
export interface Language {
  id: string;
  name: string;
  mark: string; // short badge text
  blurb: string;
  status: 'available' | 'soon';
  hue: string; // badge colour
}

export const LANGUAGES: Language[] = [
  { id: 'java', name: 'Java', mark: 'Jv', blurb: 'From your first program to real-world projects. 35 lessons, quizzes, a glossary and a live code editor.', status: 'available', hue: '#0b6a5f' },
  { id: 'python', name: 'Python', mark: 'Py', blurb: 'A friendly first language for automation, data and AI.', status: 'soon', hue: '#2f6fb0' },
  { id: 'javascript', name: 'JavaScript', mark: 'JS', blurb: 'The language of the web, for pages that react to people.', status: 'soon', hue: '#c9a227' },
  { id: 'cpp', name: 'C++', mark: 'C+', blurb: 'Fast, close-to-the-machine programming for games and systems.', status: 'soon', hue: '#5b4a9e' },
  { id: 'csharp', name: 'C#', mark: 'C#', blurb: 'Apps, games with Unity and services on .NET.', status: 'soon', hue: '#6a3d9a' },
  { id: 'kotlin', name: 'Kotlin', mark: 'Kt', blurb: 'Modern Android and server development.', status: 'soon', hue: '#b0572b' },
  { id: 'go', name: 'Go', mark: 'Go', blurb: 'Simple, fast programs for cloud services.', status: 'soon', hue: '#1c8fa3' },
  { id: 'sql', name: 'SQL', mark: 'SQ', blurb: 'Ask questions of data in databases.', status: 'soon', hue: '#3c7a4a' },
];
