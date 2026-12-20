import { useEffect, type ReactNode } from 'react';
import { HashRouter, MemoryRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './lib/auth';
import { Layout } from './components/Layout';
import { SkPage, SkeletonRegion } from './components/Skeleton';
import { Dashboard } from './pages/Dashboard';
import { Home } from './pages/Home';
import { Learn } from './pages/Learn';
import { Lesson } from './pages/Lesson';
import { Quiz } from './pages/Quiz';
import { EditorPage } from './pages/EditorPage';
import { Auth } from './pages/Auth';
import { Courses } from './pages/Courses';
import { Challenge } from './pages/Challenge';
import { Glossary } from './pages/Glossary';
import { ProjectDetail, Projects } from './pages/Projects';
import { ProgressPage } from './pages/ProgressPage';
import { Account } from './pages/Account';
import { About } from './pages/About';
import { SearchPage } from './pages/SearchPage';
import { NotFound } from './pages/NotFound';
import { Feedback } from './pages/Feedback';
import { ClassChapter, ClassHub, ClassQuiz, ClassTaskPage } from './pages/ClassWork';
import { ColorModeProvider } from './components/ColorMode';
import { Community } from './pages/Community';
import { CommunityPost } from './pages/CommunityPost';
import { Certificates } from './pages/Certificates';
import { Owner } from './pages/Owner';
import { ScrollEffects } from './lib/motion';
import { readRoute, writeRoute } from './lib/routeMemory';
import { Profile } from './pages/Profile';

// HashRouter keeps every route working when the site is hosted on any static server
// or opened directly as a single HTML file.
// Previews that load a page as inline content (about:srcdoc, data:) have no usable address for the
// hash router, so those fall back to an in-memory router: every page still works, but the address
// bar does not change and reloading returns to the start.
function RememberRoute() {
  const loc = useLocation();
  useEffect(() => { writeRoute(loc.pathname + loc.search); }, [loc.pathname, loc.search]);
  return null;
}

function AppRouter({ children }: { children: ReactNode }) {
  const usable = /^(https?|file|blob):$/.test(location.protocol);
  return usable ? <HashRouter>{children}</HashRouter> : <MemoryRouter initialEntries={[readRoute()]}><RememberRoute />{children}</MemoryRouter>;
}

// Everything for studying needs an account. The home page, the About page and the sign-in page stay open.
function RequireAccount() {
  const { user, authReady } = useApp();
  const loc = useLocation();
  if (!authReady) return <SkeletonRegion label="Loading"><SkPage /></SkeletonRegion>;
  if (!user) return <Navigate to="/auth" replace state={{ from: loc.pathname + loc.search }} />;
  return <Outlet />;
}

export default function App() {
  return (
    <ColorModeProvider>
      <AppProvider>
        <AppRouter>
          <ScrollEffects />
          <Routes>
            <Route index element={<Home />} />
            <Route path="auth" element={<Auth />} />
            <Route element={<Layout />}>
              <Route path="verify/:id" element={<Certificates />} />
              <Route element={<RequireAccount />}>
                <Route path="dashboard" element={<Dashboard />} />
                <Route path="learn" element={<Learn />} />
                <Route path="learn/python" element={<Learn language="python" />} />
                <Route path="learn/javascript" element={<Learn language="javascript" />} />
                <Route path="learn/cpp" element={<Learn language="cpp" />} />
                <Route path="learn/mysql" element={<Learn language="mysql" />} />
                <Route path="learn/csharp" element={<Learn language="csharp" />} />
                <Route path="learn/kotlin" element={<Learn language="kotlin" />} />
                <Route path="learn/go" element={<Learn language="go" />} />
                <Route path="lesson/:id" element={<Lesson />} />
                <Route path="quiz/:id" element={<Quiz />} />
                <Route path="editor" element={<EditorPage />} />
                <Route path="challenge" element={<Challenge />} />
                <Route path="glossary" element={<Glossary />} />
                <Route path="class" element={<ClassHub />} />
                <Route path="class/task/:id" element={<ClassTaskPage />} />
                <Route path="class/quiz/:id" element={<ClassQuiz />} />
                <Route path="class/:id" element={<ClassChapter />} />
                <Route path="feedback" element={<Feedback />} />
                <Route path="projects" element={<Projects />} />
                <Route path="projects/:id" element={<ProjectDetail />} />
                <Route path="progress" element={<ProgressPage />} />
                <Route path="account" element={<Account />} />
                <Route path="profile/:uid" element={<Profile />} />
                <Route path="search" element={<SearchPage />} />
                <Route path="community" element={<Community />} />
                <Route path="community/post/:id" element={<CommunityPost />} />
                <Route path="certificates" element={<Certificates />} />
                <Route path="owner" element={<Owner />} />
              </Route>
              <Route path="courses" element={<Courses />} />
              <Route path="about" element={<About />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </AppRouter>
      </AppProvider>
    </ColorModeProvider>
  );
}
