import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { fullTitle, pageFor, robotsFor } from '../lib/seo.js';

// The server sends the right tags with each page. This keeps them right while moving
// between pages without a reload.
export default function Seo() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const signedIn = Boolean(user);
  useEffect(() => {
    const page = pageFor(pathname, signedIn);
    document.title = fullTitle(page);
    document.querySelector('meta[name="description"]')?.setAttribute('content', page.description);
    document.querySelector('meta[name="robots"]')?.setAttribute('content', robotsFor(page));
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.href = new URL(pathname, canonical.href).href;
  }, [pathname, signedIn]);
  return null;
}
