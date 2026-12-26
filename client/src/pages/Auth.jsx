import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarDays, Layers, MailCheck, Timer } from 'lucide-react';
import { api } from '../lib/api.js';
import { useForm } from '../lib/useForm.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { Field, FormMessage, Logo, PasswordInput } from '../components/ui.jsx';

const PASSWORD_HINT = 'At least 8 characters, with a letter and a number.';

const POINTS = [
  [CalendarDays, 'Plan the week', 'Fit study blocks around your classes.'],
  [Timer, 'Focus in rounds', 'Time your work and see where it goes.'],
  [Layers, 'Remember more', 'Keep notes and review flashcards.'],
];

// [column, first row, rows, color, label]
const SAMPLE = [
  [1, 1, 3, 'blue', 'Calculus'],
  [1, 5, 2, 'orange', 'Lab report'],
  [2, 2, 3, 'orange', 'Physics'],
  [2, 6, 2, 'magenta', 'Essay outline'],
  [3, 1, 3, 'blue', 'Calculus'],
  [3, 5, 3, 'aqua', 'Databases'],
  [4, 2, 2, 'orange', 'Physics'],
  [4, 5, 2, 'blue', 'Problem set'],
  [5, 1, 2, 'aqua', 'Databases'],
  [5, 4, 2, 'magenta', 'Writing'],
];

function AuthPage({ title, sub, foot, children }) {
  return (
    <div className="auth">
      <main className="auth-form">
        <Link to="/" className="auth-logo" aria-label="Termwise home page"><Logo /></Link>
        <div className="auth-inner">
          <h1>{title}</h1>
          {sub && <p className="auth-sub">{sub}</p>}
          {children}
          {foot && <p className="auth-foot">{foot}</p>}
        </div>
      </main>
      <aside className="auth-side">
        <Link to="/" className="auth-logo" aria-label="Termwise home page"><Logo /></Link>
        <div className="auth-story">
          <p className="auth-line">Your classes, deadlines and revision in <mark>one week</mark> you can actually finish.</p>
          <ul className="auth-points">
            {POINTS.map(([Icon, title, text]) => (
              <li key={title}><Icon size={20} aria-hidden="true" /><span><strong>{title}</strong>{text}</span></li>
            ))}
          </ul>
        </div>
        <div className="sample-week" aria-hidden="true">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((day, index) => <b key={day} style={{ gridColumn: index + 1 }} className={index === 2 ? 'now' : ''}>{day}</b>)}
          {SAMPLE.map(([column, row, span, color, label], index) => (
            <span key={index} style={{ gridColumn: column, gridRow: `${row + 1} / span ${span}`, '--subject': `var(--c-${color})` }}>{label}</span>
          ))}
        </div>
      </aside>
    </div>
  );
}

export function Login() {
  const { enter } = useAuth();
  const form = useForm({ email: '', password: '', remember: true }, async (values) => enter(await api('/auth/login', { method: 'POST', body: values })));
  return (
    <AuthPage title="Log in" sub="Pick up where you left off." foot={<>New here? <Link to="/signup">Create an account</Link></>}>
      <form onSubmit={form.submit} noValidate>
        <FormMessage>{form.message}</FormMessage>
        <Field label="Email" error={form.errors.email}>{(props) => <input {...props} {...form.bind('email')} type="email" autoComplete="email" autoFocus />}</Field>
        <Field label="Password" error={form.errors.password}>{(props) => <PasswordInput {...props} {...form.bind('password')} autoComplete="current-password" />}</Field>
        <div className="auth-row">
          <label className="check"><input type="checkbox" checked={form.values.remember} onChange={(event) => form.set({ remember: event.target.checked })} /> Keep me logged in</label>
          <Link to="/forgot-password">Forgot password?</Link>
        </div>
        <button className="button primary wide" disabled={form.busy}>{form.busy ? 'Logging in…' : 'Log in'}</button>
      </form>
    </AuthPage>
  );
}

export function Signup() {
  const { enter } = useAuth();
  const form = useForm({ name: '', email: '', password: '' }, async (values) => enter(await api('/auth/signup', { method: 'POST', body: values })));
  return (
    <AuthPage title="Create your account" sub="Set up your subjects in a few minutes." foot={<>Already have an account? <Link to="/login">Log in</Link></>}>
      <form onSubmit={form.submit} noValidate>
        <FormMessage>{form.message}</FormMessage>
        <Field label="Name" error={form.errors.name}>{(props) => <input {...props} {...form.bind('name')} autoComplete="name" maxLength={80} autoFocus />}</Field>
        <Field label="Email" error={form.errors.email}>{(props) => <input {...props} {...form.bind('email')} type="email" autoComplete="email" />}</Field>
        <Field label="Password" hint={PASSWORD_HINT} error={form.errors.password}>{(props) => <PasswordInput {...props} {...form.bind('password')} autoComplete="new-password" />}</Field>
        <button className="button primary wide" disabled={form.busy}>{form.busy ? 'Creating account…' : 'Create account'}</button>
      </form>
    </AuthPage>
  );
}

export function ForgotPassword() {
  const [sent, setSent] = useState('');
  const form = useForm({ email: '' }, async (values) => {
    await api('/auth/forgot-password', { method: 'POST', body: values });
    setSent(values.email);
  });
  const back = <Link to="/login">Back to log in</Link>;
  if (sent) {
    return (
      <AuthPage title="Check your email" foot={back}>
        <p className="sent"><MailCheck size={22} /> If {sent} has an account, a reset link is on its way. It works for one hour.</p>
      </AuthPage>
    );
  }
  return (
    <AuthPage title="Reset your password" sub="Enter your email and we will send you a link." foot={back}>
      <form onSubmit={form.submit} noValidate>
        <FormMessage>{form.message}</FormMessage>
        <Field label="Email" error={form.errors.email}>{(props) => <input {...props} {...form.bind('email')} type="email" autoComplete="email" autoFocus />}</Field>
        <button className="button primary wide" disabled={form.busy}>{form.busy ? 'Sending…' : 'Send reset link'}</button>
      </form>
    </AuthPage>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { enter } = useAuth();
  const { toast } = useFeedback();
  const navigate = useNavigate();
  const form = useForm({ password: '' }, async (values) => {
    enter(await api('/auth/reset-password', { method: 'POST', body: { ...values, token } }));
    toast('Password changed. You are logged in.');
    navigate('/', { replace: true });
  });
  const again = <Link to="/forgot-password">Request a new link</Link>;
  if (!token) return <AuthPage title="This link is incomplete" sub="Open the full link from your email, or request a new one." foot={again} />;
  return (
    <AuthPage title="Choose a new password" sub="This logs you out on your other devices." foot={again}>
      <form onSubmit={form.submit} noValidate>
        <FormMessage>{form.message}</FormMessage>
        <Field label="New password" hint={PASSWORD_HINT} error={form.errors.password}>{(props) => <PasswordInput {...props} {...form.bind('password')} autoComplete="new-password" autoFocus />}</Field>
        <button className="button primary wide" disabled={form.busy}>{form.busy ? 'Saving…' : 'Save password'}</button>
      </form>
    </AuthPage>
  );
}
