import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellRing, CalendarClock, CircleAlert, CircleCheckBig, GraduationCap, Layers } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useFeedback } from '../context/FeedbackContext.jsx';
import { useBlocks, useClasses, useDecks, useExams, useSubjects, useTasks } from '../lib/data.js';
import { formatTime, relativeDay, daysBetween, useNow, weekdayOf } from '../lib/dates.js';
import { Empty } from './ui.jsx';

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;

// What needs attention now, and the timed things still to come today.
export function useReminders() {
  const { today, minute } = useNow();
  const classes = useClasses();
  const blocks = useBlocks(today, today);
  const exams = useExams();
  const tasks = useTasks();
  const decks = useDecks(today);
  const subjects = useSubjects();

  const timed = [
    ...classes.items.filter((slot) => slot.weekday === weekdayOf(today)).map((slot) => ({ ...slot, title: subjects.byId.get(slot.subject)?.name ?? 'Class' })),
    ...exams.items.filter((exam) => exam.date === today && exam.start !== null),
    ...blocks.items.filter((block) => !block.done),
  ].filter((item) => item.start > minute).sort((a, b) => a.start - b.start);

  const open = tasks.items.filter((task) => !task.done && task.due);
  const late = open.filter((task) => task.due < today).length;
  const due = open.filter((task) => task.due === today).length;
  const cards = decks.items.reduce((sum, deck) => sum + deck.ready, 0);
  const soon = exams.items.filter((exam) => exam.score === null && exam.date >= today && daysBetween(today, exam.date) <= 3);
  const entries = [
    late > 0 && { key: 'late', to: '/tasks', icon: CircleAlert, tone: 'late', title: `${plural(late, 'task')} overdue`, note: 'Finish or move them' },
    due > 0 && { key: 'due', to: '/tasks', icon: CircleCheckBig, title: `${plural(due, 'task')} due today` },
    ...soon.map((exam) => ({ key: exam.id, to: '/exams', icon: GraduationCap, title: exam.title, note: `${relativeDay(exam.date, today)}${exam.start === null ? '' : `, ${formatTime(exam.start)}`}` })),
    cards > 0 && { key: 'cards', to: '/flashcards', icon: Layers, title: `${plural(cards, 'flashcard')} to review` },
  ].filter(Boolean);
  return { today, minute, timed, entries, late, cards };
}

export function ReminderList({ reminders, onPick }) {
  const { entries, timed } = reminders;
  const rows = [...entries, ...timed.slice(0, 3).map((item) => ({ key: item.id, to: '/planner', icon: CalendarClock, title: item.title, note: `${formatTime(item.start)}${item.location ? `, ${item.location}` : ''}` }))];
  if (!rows.length) return <Empty icon={Bell} title="Nothing needs you right now">Deadlines, exams and classes show up here.</Empty>;
  return (
    <ul className="reminders">
      {rows.map(({ key, to, icon: Icon, title, note, tone }) => (
        <li key={key}><Link to={to} onClick={onPick} className={tone}><Icon size={19} /><span><strong>{title}</strong>{note && <small>{note}</small>}</span></Link></li>
      ))}
    </ul>
  );
}

export function BellButton({ count, ...props }) {
  const label = count ? `Reminders, ${count} new` : 'Reminders';
  return <button type="button" className="icon-button bell" aria-label={label} title="Reminders" {...props}>{count ? <BellRing size={19} /> : <Bell size={19} />}{count > 0 && <i aria-hidden="true">{count}</i>}</button>;
}

const SEEN = 'termwise-reminded';
// True once per item and day, also when the app is open in several tabs.
function firstTime(day, id) {
  try {
    const seen = JSON.parse(localStorage.getItem(SEEN));
    const ids = seen?.day === day ? seen.ids : [];
    if (ids.includes(id)) return false;
    localStorage.setItem(SEEN, JSON.stringify({ day, ids: [...ids, id] }));
  } catch {
    // Storage is blocked: a reminder may show twice.
  }
  return true;
}

// Announces classes, exams and study blocks shortly before they start.
export function useStartAlerts({ today, minute, timed }) {
  const { user } = useAuth();
  const { toast } = useFeedback();
  const { reminders, reminderMinutes } = user.settings;
  useEffect(() => {
    if (!reminders) return;
    for (const item of timed) {
      const left = item.start - minute;
      if (left > reminderMinutes || !firstTime(today, item.id)) continue;
      const text = `${item.title} starts in ${plural(left, 'minute')}.`;
      toast(text);
      if (document.hidden && window.Notification?.permission === 'granted') {
        try {
          new Notification(text, { body: item.location || undefined, icon: '/icon-192.png', tag: item.id });
        } catch {
          // Some phones do not allow notifications from a web page. The message in the app still shows.
        }
      }
    }
  }, [today, minute, timed, reminders, reminderMinutes, toast]);
}
