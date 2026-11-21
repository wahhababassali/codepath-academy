export interface ClassQuestion {
  id: string;
  question: string;
  code?: string;
  options: string[];
  answer: number; // index into options
  explanation: string;
}
export interface ClassTask {
  id: string;
  chapter: number | 0; // 0 = course project
  title: string;
  kind: 'Programming exercise' | 'Project' | 'Fill in the blanks';
  brief: string[];
  requirements: string[];
  starterCode: string;
  stdin?: string;
  expectedOutput: string;
  hint: string;
  solution: string;
}
export interface ClassChapter {
  id: string;
  number: number;
  title: string;
  blurb: string;
  questions: ClassQuestion[];
}
