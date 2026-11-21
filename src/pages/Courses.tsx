import { LanguageCards } from '../components/LanguageCards';
import { PageHero } from '../components/PageHero';

export function Courses() {
  return (
    <>
      <p className="eyebrow">Academy</p>
      <PageHero art="globe" eyebrow="Languages" title="Languages" lede="CodePath Academy is growing into a place to learn many programming languages. Java is ready today. The others below are planned and are not available yet: there are no lessons for them so far." />
      <LanguageCards />
      <aside className="note tip">
        <span className="lab">What this means</span>
        <p>Everything you do now, such as lessons, quizzes, the editor and challenges, is for Java. When another language is ready it will appear here and its card will open its learning path.</p>
      </aside>
    </>
  );
}
