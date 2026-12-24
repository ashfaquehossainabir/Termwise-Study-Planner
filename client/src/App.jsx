import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';
import { NOT_FOUND, pageFor } from './lib/seo.js';
import Seo from './components/Seo.jsx';
import { Splash } from './components/ui.jsx';
import { ForgotPassword, Login, ResetPassword, Signup } from './pages/Auth.jsx';
import Landing from './pages/Landing.jsx';
import NotFound from './pages/NotFound.jsx';

// Loaded after login, so the public pages stay small and quick.
const Workspace = lazy(() => import('./Workspace.jsx'));

// Pages of the app ask for a login first. Any other address does not exist.
function LoginFirst() {
  const { pathname, search } = useLocation();
  if (pageFor(pathname) === NOT_FOUND) return <NotFound visitor />;
  return <Navigate to="/login" replace state={{ from: pathname + search }} />;
}

export default function App() {
  const { user, status, retry } = useAuth();
  if (status !== 'ready') return <Splash failed={status === 'error'} onRetry={retry} />;
  return (
    <>
      <Seo />
      {user ? (
        <Suspense fallback={<Splash />}><Workspace /></Suspense>
      ) : (
        <Routes>
          <Route index element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="*" element={<LoginFirst />} />
        </Routes>
      )}
    </>
  );
}
