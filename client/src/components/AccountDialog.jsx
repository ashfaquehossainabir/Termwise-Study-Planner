import { useEffect, useRef, useState } from 'react';
import { CalendarArrowDown, Camera, Database, Download, KeyRound, LoaderCircle, LogOut, Mail, MonitorSmartphone, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import { api } from '../lib/api.js';
import { useNow } from '../lib/dates.js';
import { shrinkPhoto } from '../lib/photo.js';
import { useForm } from '../lib/useForm.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { Avatar, Field, FormMessage, Modal, PasswordInput } from './ui.jsx';

const TABS = [
  { id: 'profile', label: 'Profile', icon: UserRound, view: Profile },
  { id: 'security', label: 'Security', icon: ShieldCheck, view: Security },
  { id: 'data', label: 'Your data', icon: Database, view: YourData },
];

export default function AccountDialog({ onClose }) {
  const { user } = useAuth();
  const [tab, setTab] = useState('profile');
  const View = TABS.find((item) => item.id === tab).view;
  const since = new Date(user.createdAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  return (
    <Modal title="Your account" size="account" onClose={onClose}>
      <aside className="account-side">
        <div className="account-who">
          <Photo />
          <div><strong>{user.name}</strong><span>{user.email}</span><small>Member since {since}</small></div>
        </div>
        <nav aria-label="Account sections">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" className={`nav-item ${id === tab ? 'active' : ''}`} aria-current={id === tab ? 'true' : undefined} onClick={() => setTab(id)}><Icon size={18} /><span>{label}</span></button>
          ))}
        </nav>
        <LogoutButton />
      </aside>
      <div className="account-view" key={tab}><View /></div>
    </Modal>
  );
}

const LOGOUT_DELAY = 3000;

// Shows a spinner, waits, then ends the session. Closing the dialog cancels the logout.
function LogoutButton() {
  const { logout } = useAuth();
  const { toast } = useFeedback();
  const [leaving, setLeaving] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const leave = () => {
    if (leaving) return;
    setLeaving(true);
    timer.current = setTimeout(() => {
      logout().catch((error) => {
        setLeaving(false);
        toast(error.message, { error: true });
      });
    }, LOGOUT_DELAY);
  };
  return (
    <button type="button" className="button quiet-danger wide logout-button" aria-busy={leaving} aria-disabled={leaving} onClick={leave}>
      {leaving ? <LoaderCircle size={17} className="spin" aria-hidden="true" /> : <LogOut size={17} aria-hidden="true" />}
      <span role="status">{leaving ? 'Logging out…' : 'Log out'}</span>
    </button>
  );
}

function Photo() {
  const { user, update } = useAuth();
  const { toast } = useFeedback();
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  const pick = async (event) => {
    const file = event.target.files[0];
    event.target.value = ''; // Lets the same file be chosen again.
    if (!file) return;
    setBusy(true);
    try {
      await update({ avatar: await shrinkPhoto(file) });
      toast('Photo updated.');
    } catch (error) {
      toast(error.message, { error: true });
    } finally {
      setBusy(false);
    }
  };
  return (
    <button type="button" className="photo" aria-label="Change profile photo" title="Change photo" disabled={busy} onClick={() => input.current.click()}>
      <Avatar user={user} size="large" />
      <span className="photo-badge"><Camera size={15} /></span>
      <input ref={input} type="file" accept="image/*" hidden onClick={(event) => event.stopPropagation()} onChange={pick} />
    </button>
  );
}

function Profile() {
  const { user, update } = useAuth();
  const { toast } = useFeedback();
  const form = useForm({ name: user.name, email: user.email, currentPassword: '' }, async ({ name, email, currentPassword }) => {
    const changed = email.trim().toLowerCase() !== user.email;
    await update({ name, ...(changed && { email, currentPassword }) });
    form.set({ email: email.trim().toLowerCase(), currentPassword: '' });
    toast('Profile saved.');
  });
  const { values, bind, errors } = form;
  const newEmail = values.email.trim().toLowerCase() !== user.email;
  const removePhoto = () => update({ avatar: '' }).then(() => toast('Photo removed.')).catch((error) => toast(error.message, { error: true }));
  return (
    <form onSubmit={form.submit} noValidate>
      <h3>Profile</h3>
      <p className="muted">Your name and the email you log in with.</p>
      <FormMessage>{form.message}</FormMessage>
      <Field label="Name" error={errors.name}>{(props) => <input {...props} {...bind('name')} maxLength={80} autoComplete="name" />}</Field>
      <Field label="Email address" error={errors.email} hint={newEmail ? 'Check the spelling. You will log in with this address.' : ''}>{(props) => <input {...props} {...bind('email')} type="email" autoComplete="email" />}</Field>
      {newEmail && (
        <Field label="Current password" error={errors.currentPassword} hint="Needed to change your email.">{(props) => <PasswordInput {...props} {...bind('currentPassword')} autoComplete="current-password" />}</Field>
      )}
      <div className="button-row">
        <button className="button primary" disabled={form.busy || (!newEmail && values.name.trim() === user.name)}>{form.busy ? 'Saving…' : 'Save changes'}</button>
        {user.avatar && <button type="button" className="button" onClick={removePhoto}>Remove photo</button>}
      </div>
    </form>
  );
}

// One action with its explanation, used in the lists below.
const Row = ({ icon: Icon, title, text, children }) => (
  <div className="account-row"><span className="row-icon"><Icon size={18} /></span><div><strong>{title}</strong><p>{text}</p></div>{children}</div>
);

function Security() {
  const { user, setUser } = useAuth();
  const { toast } = useFeedback();
  const [busy, setBusy] = useState('');
  const form = useForm({ currentPassword: '', newPassword: '' }, async (values) => {
    setUser((await api('/account/password', { method: 'POST', body: values })).user);
    form.set({ currentPassword: '', newPassword: '' });
    toast('Password changed. Other devices were logged out.');
  });
  const run = async (name, path, body, message) => {
    setBusy(name);
    try {
      await api(path, { method: 'POST', body });
      toast(message);
    } catch (error) {
      toast(error.message, { error: true });
    } finally {
      setBusy('');
    }
  };
  return (
    <>
      <form onSubmit={form.submit} noValidate>
        <h3>Change password</h3>
        <p className="muted">This logs you out on your other devices.</p>
        <FormMessage>{form.message}</FormMessage>
        <Field label="Current password" error={form.errors.currentPassword}>{(props) => <PasswordInput {...props} {...form.bind('currentPassword')} autoComplete="current-password" />}</Field>
        <Field label="New password" hint="At least 8 characters, with a letter and a number." error={form.errors.newPassword}>{(props) => <PasswordInput {...props} {...form.bind('newPassword')} autoComplete="new-password" />}</Field>
        <button className="button primary" disabled={form.busy || !form.values.currentPassword || !form.values.newPassword}><KeyRound size={16} /> {form.busy ? 'Saving…' : 'Change password'}</button>
      </form>
      <div className="account-rows">
        <Row icon={Mail} title="Forgot your current password?" text={`Get a reset link at ${user.email}.`}>
          <button type="button" className="button small" disabled={busy === 'reset'} onClick={() => run('reset', '/auth/forgot-password', { email: user.email }, 'Reset link requested. Check your email.')}>Send link</button>
        </Row>
        <Row icon={MonitorSmartphone} title="Other devices" text="Log out everywhere except here.">
          <button type="button" className="button small" disabled={busy === 'others'} onClick={() => run('others', '/account/logout-others', undefined, 'Other devices were logged out.')}>Log out others</button>
        </Row>
      </div>
    </>
  );
}

function YourData() {
  const { enter } = useAuth();
  const { toast } = useFeedback();
  const { today } = useNow();
  const [deleting, setDeleting] = useState(false);
  const form = useForm({ password: '' }, async (values) => {
    await api('/account', { method: 'DELETE', body: values });
    enter({ user: null });
    toast('Your account was deleted.');
  });
  return (
    <>
      <h3>Your data</h3>
      <p className="muted">Everything here belongs to you.</p>
      <div className="account-rows first">
        <Row icon={Download} title="Download a copy" text="Everything you have added, in one file.">
          <a className="button small" href="/api/account/export" download>Download</a>
        </Row>
        <Row icon={CalendarArrowDown} title="Calendar file" text="Classes, exams, study blocks and deadlines for Google, Apple or Outlook.">
          <a className="button small" href={`/api/calendar?today=${today}`} download>Download</a>
        </Row>
      </div>
      <section className="danger-zone">
        <h3>Delete account</h3>
        <p>All subjects, tasks, exams, notes, flashcards and study history are deleted for good. This cannot be undone.</p>
        {deleting ? (
          <form onSubmit={form.submit} noValidate>
            <FormMessage>{form.message}</FormMessage>
            <Field label="Enter your password to confirm" error={form.errors.password}>{(props) => <PasswordInput {...props} {...form.bind('password')} autoComplete="current-password" autoFocus />}</Field>
            <div className="button-row">
              <button className="button danger" disabled={form.busy || !form.values.password}><Trash2 size={16} /> {form.busy ? 'Deleting…' : 'Delete for good'}</button>
              <button type="button" className="button" onClick={() => setDeleting(false)}>Keep my account</button>
            </div>
          </form>
        ) : (
          <button type="button" className="button quiet-danger" onClick={() => setDeleting(true)}><Trash2 size={16} /> Delete account</button>
        )}
      </section>
    </>
  );
}
