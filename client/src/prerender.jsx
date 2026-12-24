import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { QueryClient } from '@tanstack/react-query';
import Root from './Root.jsx';

// Renders a public page the way a logged-out visitor sees it.
export function render(path) {
  const client = new QueryClient();
  client.setQueryData(['me'], null);
  return renderToString(<Root client={client} router={StaticRouter} location={path} />);
}
