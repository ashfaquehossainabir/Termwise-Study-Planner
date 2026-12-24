import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryCache, QueryClient } from '@tanstack/react-query';
import '@fontsource-variable/instrument-sans';
import './styles/base.css';
import './styles/components.css';
import './styles/layout.css';
import './styles/pages.css';
import './styles/study.css';
import './styles/landing.css';
import Root from './Root.jsx';

const queryClient = new QueryClient({
  queryCache: new QueryCache({
    // A session that ended elsewhere sends the person back to the login page.
    onError: (error) => error.status === 401 && queryClient.setQueryData(['me'], null),
  }),
  defaultOptions: {
    queries: { staleTime: 30_000, retry: (count, error) => count < 2 && !(error.status >= 400 && error.status < 500) },
  },
});

const container = document.getElementById('root');
const app = <Root client={queryClient} router={BrowserRouter} />;
if (container.firstElementChild) {
  // The server only sends a finished page to people without a session, so nobody is logged in.
  queryClient.setQueryData(['me'], null);
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}
