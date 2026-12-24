import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { TimerProvider } from './context/TimerContext.jsx';
import Layout from './components/Layout.jsx';
import { ResetPassword } from './pages/Auth.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Planner from './pages/Planner.jsx';
import Tasks from './pages/Tasks.jsx';
import Subject from './pages/Subject.jsx';
import Flashcards from './pages/Flashcards.jsx';
import Deck from './pages/Deck.jsx';
import Notes from './pages/Notes.jsx';
import Subjects from './pages/Subjects.jsx';
import Exams from './pages/Exams.jsx';
import Focus from './pages/Focus.jsx';
import Insights from './pages/Insights.jsx';
import Settings from './pages/Settings.jsx';
import NotFound from './pages/NotFound.jsx';

// Leaves the login pages for the page the person first asked for.
function Continue() {
  const { state } = useLocation();
  return <Navigate to={state?.from ?? '/'} replace />;
}

// Everything behind the login.
export default function Workspace() {
  const { user } = useAuth();
  return (
    <Routes>
      {['/login', '/signup', '/forgot-password'].map((path) => <Route key={path} path={path} element={<Continue />} />)}
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<TimerProvider key={user.id}><Layout /></TimerProvider>}>
        <Route index element={<Dashboard />} />
        <Route path="/planner" element={<Planner />} />
        <Route path="/tasks" element={<Tasks />} />
        <Route path="/subjects" element={<Subjects />} />
        <Route path="/subjects/:id" element={<Subject />} />
        <Route path="/flashcards" element={<Flashcards />} />
        <Route path="/flashcards/:id" element={<Deck />} />
        <Route path="/notes" element={<Notes />} />
        <Route path="/exams" element={<Exams />} />
        <Route path="/focus" element={<Focus />} />
        <Route path="/insights" element={<Insights />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
