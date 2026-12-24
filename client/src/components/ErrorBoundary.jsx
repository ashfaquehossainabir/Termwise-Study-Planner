import { Component } from 'react';
import { Logo } from './ui.jsx';

// Without this, one unexpected error would leave an empty white page.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="splash">
        <Logo />
        <p role="alert">Something went wrong on this page. Your saved work is safe.</p>
        <button type="button" className="button primary" onClick={() => window.location.reload()}>Reload the page</button>
      </div>
    );
  }
}
