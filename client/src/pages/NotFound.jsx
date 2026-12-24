import { Link } from 'react-router-dom';
import { Empty, Logo, PageHead } from '../components/ui.jsx';

export default function NotFound({ visitor = false }) {
  if (visitor) {
    return (
      <main className="missing">
        <Logo />
        <h1>Page not found</h1>
        <p>There is nothing at this address. It may have moved, or the link may be wrong.</p>
        <Link className="button primary" to="/">Go to the home page</Link>
      </main>
    );
  }
  return (
    <>
      <PageHead title="Page not found" />
      <section className="card"><Empty title="There is nothing at this address" action={<Link className="button primary" to="/">Go to Today</Link>} /></section>
    </>
  );
}
