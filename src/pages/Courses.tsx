import { LanguageCards } from '../components/LanguageCards';
import { PageHero } from '../components/PageHero';

export function Courses() {
  return (
    <>
      <p className="eyebrow">Academy</p>
      <PageHero gif art="globe" eyebrow="Courses" title="Courses" lede="Pick a course and learn at your own pace." />
      <LanguageCards />
      <aside className="note tip">
        <span className="lab">What this means</span>
        <p>Every course listed here includes lessons and quizzes. Languages without an in-browser runner use local practice tasks; their examples are displayed for study and are not executed by this app.</p>
      </aside>
    </>
  );
}
