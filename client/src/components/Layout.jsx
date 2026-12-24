import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { BookOpen, CalendarDays, CalendarPlus, ChartColumn, ChevronsUpDown, CircleCheckBig, GraduationCap, House, Layers, LogOut, Menu, Moon, NotebookPen, Pause, Play, Plus, Repeat, Search, Settings, Sun, Timer } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { MODES, useCountdown, useTimer } from '../context/TimerContext.jsx';
import { useNow } from '../lib/dates.js';
import { useAddNote } from '../lib/data.js';
import { Avatar, Logo, Modal, NavItem } from './ui.jsx';
import AccountDialog from './AccountDialog.jsx';
import CommandPalette from './CommandPalette.jsx';
import { BellButton, ReminderList, useReminders, useStartAlerts } from './Reminders.jsx';
import TaskForm from '../forms/TaskForm.jsx';
import BlockForm, { nextSlot } from '../forms/BlockForm.jsx';
import ClassForm from '../forms/ClassForm.jsx';
import ExamForm from '../forms/ExamForm.jsx';
import DeckForm from '../forms/DeckForm.jsx';
import SubjectForm from '../forms/SubjectForm.jsx';

const GROUPS = [
  { title: 'Plan', items: [{ to: '/', label: 'Today', icon: House }, { to: '/planner', label: 'Planner', icon: CalendarDays }, { to: '/tasks', label: 'Tasks', icon: CircleCheckBig }] },
  { title: 'Study', items: [{ to: '/focus', label: 'Focus', icon: Timer }, { to: '/flashcards', label: 'Flashcards', icon: Layers }, { to: '/notes', label: 'Notes', icon: NotebookPen }] },
  { title: 'Courses', items: [{ to: '/subjects', label: 'Subjects', icon: BookOpen }, { to: '/exams', label: 'Exams', icon: GraduationCap }, { to: '/insights', label: 'Insights', icon: ChartColumn }] },
];
const SETTINGS = { to: '/settings', label: 'Settings', icon: Settings };
const PAGES = [...GROUPS.flatMap((group) => group.items), SETTINGS];
const TABS = ['/', '/planner', '/tasks', '/focus'].map((to) => PAGES.find((page) => page.to === to));
const ACTIONS = [
  { type: 'task', label: 'Task', icon: CircleCheckBig },
  { type: 'block', label: 'Study block', icon: CalendarPlus },
  { type: 'note', label: 'Note', icon: NotebookPen },
  { type: 'deck', label: 'Flashcard deck', icon: Layers },
  { type: 'class', label: 'Weekly class', icon: Repeat },
  { type: 'exam', label: 'Exam', icon: GraduationCap },
  { type: 'subject', label: 'Subject', icon: BookOpen },
];
const SHORTCUT = /mac/i.test(navigator.platform) ? '⌘K' : 'Ctrl K';

function TimerPill() {
  const { timer, start, pause } = useTimer();
  const { minutes, seconds } = useCountdown();
  return (
    <div className="timer-pill">
      <Link to="/focus" aria-label="Open focus timer"><strong className="digits">{minutes}<i>:</i>{seconds}</strong><span>{timer.mode === 'focus' ? timer.label || MODES.focus : MODES[timer.mode]}</span></Link>
      <button type="button" aria-label={timer.endsAt ? 'Pause timer' : 'Resume timer'} onClick={timer.endsAt ? pause : start}>
        {timer.endsAt ? <Pause size={15} /> : <Play size={15} />}
      </button>
    </div>
  );
}

const NewList = ({ onPick }) => ACTIONS.map(({ type, label, icon: Icon }) => (
  <button key={type} type="button" className="menu-item" onClick={() => onPick(type)}><Icon size={18} /> {label}</button>
));

// Opens and closes a menu under its button.
function useMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => (event.type === 'keydown' ? event.key === 'Escape' : !ref.current.contains(event.target)) && setOpen(false);
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function NewMenu({ onPick }) {
  const { open, setOpen, ref } = useMenu();
  return (
    <div className="new-menu" ref={ref}>
      <button type="button" className="button primary" aria-expanded={open} onClick={() => setOpen(!open)}><Plus size={18} /> New</button>
      {open && <div className="menu"><NewList onPick={(type) => { setOpen(false); onPick(type); }} /></div>}
    </div>
  );
}

function BellMenu({ reminders }) {
  const { open, setOpen, ref } = useMenu();
  return (
    <div className="bell-menu" ref={ref}>
      <BellButton count={reminders.entries.length} aria-expanded={open} onClick={() => setOpen(!open)} />
      {open && <div className="menu"><h2>Reminders</h2><ReminderList reminders={reminders} onPick={() => setOpen(false)} /></div>}
    </div>
  );
}

function ThemeButton() {
  const { user, update } = useAuth();
  const { toast } = useFeedback();
  const { theme } = user.settings;
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  const change = () => update({ settings: { theme: dark ? 'light' : 'dark' } }).catch((error) => toast(error.message, { error: true }));
  return <button type="button" className="icon-button theme-button" aria-label={dark ? 'Use light theme' : 'Use dark theme'} title={dark ? 'Light theme' : 'Dark theme'} onClick={change}>{dark ? <Sun size={19} /> : <Moon size={19} />}</button>;
}

export default function Layout() {
  const { user, logout } = useAuth();
  const { toast } = useFeedback();
  const { started } = useTimer();
  const { today, minute } = useNow();
  const { pathname } = useLocation();
  const [panel, setPanel] = useState(null); // 'drawer', 'new', 'reminders', 'search' or 'account'
  const [dialog, setDialog] = useState(null);
  const reminders = useReminders();
  useStartAlerts(reminders);
  const badges = { '/tasks': reminders.late, '/flashcards': reminders.cards };
  const addNote = useAddNote();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    const open = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        // Leave a form that is already open alone.
        if (!document.querySelector('dialog[open]')) setPanel('search');
      }
    };
    window.addEventListener('keydown', open);
    return () => window.removeEventListener('keydown', open);
  }, []);

  const leave = () => logout().catch((error) => toast(error.message, { error: true }));
  const closePanel = useCallback(() => setPanel(null), []);
  const close = () => setDialog(null);
  const create = (type) => {
    setPanel(null);
    if (type === 'note') addNote({});
    else setDialog({ type });
  };

  const nav = (onClick) => (
    <>
      {GROUPS.map((group) => (
        <div key={group.title} className="nav-group">
          <p>{group.title}</p>
          {group.items.map((item) => <NavItem key={item.to} {...item} badge={badges[item.to]} onClick={onClick} />)}
        </div>
      ))}
    </>
  );
  const foot = (onClick) => (
    <div className="nav-foot">
      <NavItem {...SETTINGS} onClick={onClick} />
      <button type="button" className="nav-item" title="Log out" onClick={leave}><LogOut size={20} /><span>Log out</span></button>
      <button type="button" className="who" aria-label="Open your account" title="Your account" onClick={() => setPanel('account')}><Avatar user={user} /><span className="who-text"><strong>{user.name}</strong><span>{user.email}</span></span><ChevronsUpDown size={16} /></button>
    </div>
  );

  return (
    <div className="shell">
      <a className="skip" href="#main">Skip to content</a>
      <aside className="sidebar">
        <Link to="/" aria-label="Termwise, go to Today"><Logo /></Link>
        <nav aria-label="Main">{nav()}</nav>
        {foot()}
      </aside>

      <div className="content">
        <header className="topbar">
          <button type="button" className="icon-button menu-button" aria-label="Open menu" onClick={() => setPanel('drawer')}><Menu size={22} /></button>
          <Link to="/" className="topbar-logo" aria-label="Termwise, go to Today"><Logo /></Link>
          <button type="button" className="search-button" aria-label="Search" onClick={() => setPanel('search')}><Search size={18} /><span>Search</span><kbd>{SHORTCUT}</kbd></button>
          <div className="topbar-end">
            {started && pathname !== '/focus' && <TimerPill />}
            <ThemeButton />
            <BellMenu reminders={reminders} />
            <NewMenu onPick={create} />
          </div>
          <BellButton count={reminders.entries.length} onClick={() => setPanel('reminders')} />
          <button type="button" className="account-button" aria-label="Open your account" onClick={() => setPanel('account')}><Avatar user={user} /></button>
        </header>
        <main id="main" tabIndex={-1}><div key={pathname} className="page"><Outlet context={{ openAccount: () => setPanel('account') }} /></div></main>
      </div>

      <nav className="tabbar" aria-label="Quick">
        {TABS.slice(0, 2).map((item) => <NavItem key={item.to} {...item} />)}
        <button type="button" className="tab-new" aria-label="Add something new" onClick={() => setPanel('new')}><Plus size={24} /></button>
        {TABS.slice(2).map((item) => <NavItem key={item.to} {...item} badge={badges[item.to]} />)}
      </nav>

      {panel === 'drawer' && <Modal title={<Logo />} size="drawer" onClose={closePanel}><nav aria-label="Main">{nav(closePanel)}</nav>{foot(closePanel)}</Modal>}
      {panel === 'new' && <Modal title="Add new" size="small" onClose={closePanel}><div className="new-list"><NewList onPick={create} /></div></Modal>}
      {panel === 'reminders' && <Modal title="Reminders" size="small" onClose={closePanel}><div className="new-list"><ReminderList reminders={reminders} onPick={closePanel} /></div></Modal>}
      {panel === 'account' && <AccountDialog onClose={closePanel} />}
      {panel === 'search' && <CommandPalette pages={PAGES} actions={ACTIONS} onCreate={create} onOpen={setDialog} onClose={closePanel} />}

      {dialog?.type === 'task' && <TaskForm task={dialog.item} onClose={close} />}
      {dialog?.type === 'block' && <BlockForm defaults={nextSlot(today, minute)} onClose={close} />}
      {dialog?.type === 'class' && <ClassForm onClose={close} />}
      {dialog?.type === 'exam' && <ExamForm exam={dialog.item} onClose={close} />}
      {dialog?.type === 'deck' && <DeckForm onClose={close} />}
      {dialog?.type === 'subject' && <SubjectForm onClose={close} />}
    </div>
  );
}
