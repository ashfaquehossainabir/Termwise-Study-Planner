import { StrictMode } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { FeedbackProvider } from './context/FeedbackContext.jsx';

// Shared by the browser and by the build step that writes the public pages as HTML.
export default function Root({ client, router: Router, ...routerProps }) {
  return (
    <StrictMode>
      <ErrorBoundary>
        <QueryClientProvider client={client}>
          <Router {...routerProps}>
            <FeedbackProvider>
              <AuthProvider>
                <App />
              </AuthProvider>
            </FeedbackProvider>
          </Router>
        </QueryClientProvider>
      </ErrorBoundary>
    </StrictMode>
  );
}
