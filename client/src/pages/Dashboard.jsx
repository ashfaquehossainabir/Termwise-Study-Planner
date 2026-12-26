import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarPlus, Check, CircleCheckBig, Flame, GraduationCap, Layers, MapPin, NotebookPen, Play, Plus, Timer, WandSparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTimer } from '../context/TimerContext.jsx';
import { useAddNote, useBlocks, useClasses, useDecks, useExams, useNotes, useSubjects, useSummary, useTasks, useToggle } from '../lib/data.js';
import { addDays, daysBetween, daysFrom, formatDay, formatMinutes, formatRange, formatTime, startOfWeek, useNow, weekdayOf } from '../lib/dates.js';
import { colorVar, COLORS, Countdown, Empty, Progress, Ready, Ring, SubjectTag, Tick } from '../components/ui.jsx';
import ReviewDialog from '../components/ReviewDialog.jsx';
import TaskRow from '../components/TaskRow.jsx';
import TaskForm from '../forms/TaskForm.jsx';
import SubjectForm from '../forms/SubjectForm.jsx';
import ClassForm from '../forms/ClassForm.jsx';
import BlockForm, { nextSlot } from '../forms/BlockForm.jsx';
import AutoPlanDialog from '../forms/AutoPlanDialog.jsx';

function greetingFor(hour) {
  if (hour >= 5 && hour < 12) return 'Good morning';   // 5:00 AM – 11:59 AM
  if (hour >= 12 && hour < 14) return 'Good noon';     // 12:00 PM – 1:59 PM
  if (hour >= 14 && hour < 17) return 'Good afternoon'; // 2:00 PM – 4:59 PM
  if (hour >= 17 && hour < 21) return 'Good evening';  // 5:00 PM – 8:59 PM
  return 'Good night';                                 // 9:00 PM – 4:59 AM
}

export default function Dashboard() {
  const { user } = useAuth();
  const { today, minute, hour } = useNow();
  const weekStart = startOfWeek(today, user.settings.weekStartsOn);
  const subjects = useSubjects();
  const classes = useClasses();
  const tasks = useTasks();
  const exams = useExams();
  const blocks = useBlocks(today, today);
  const notes = useNotes();
  const decks = useDecks(today);
  const addNote = useAddNote();
  const summary = useSummary(weekStart, addDays(weekStart, 6), today);
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);

  const greeting = `${greetingFor(hour)}, ${user.name.split(' ')[0]}`;

  return (
    <>
      <Ready queries={[subjects, classes, tasks, exams, blocks, notes, decks, summary]}>
        {() => {
          const setup = [
            { label: 'Add your first subject', done: subjects.items.length > 0, type: 'subject' },
            { label: 'Add your weekly classes', done: classes.items.length > 0, type: 'class' },
            { label: 'Add something you need to finish', done: tasks.items.length > 0, type: 'task' },
          ];
          const upcoming = tasks.items
            .filter((task) => (!task.done || task.completedOn === today) && task.due && task.due <= addDays(today, 7))
            .sort((a, b) => a.done - b.done || a.due.localeCompare(b.due));
          const nextExams = exams.items.filter((exam) => exam.date >= today && exam.score === null).slice(0, 4);
          const agenda = todaysAgenda({ today, subjects, classes, exams, blocks });
          const studied = summary.data.totals.reduce((sum, row) => sum + row.minutes, 0);
          return (
            <>
            <Hero {...{ greeting, today, minute, agenda, subjects, studied }} goal={user.settings.weeklyGoalMinutes} onPlan={() => setDialog({ type: 'plan' })} />
            <Stats {...{ today, summary: summary.data, tasks: tasks.items, exam: nextExams[0], goal: user.settings.weeklyGoalMinutes, studyDays: user.settings.studyDays.length }} />
            <div className="dashboard">
              <div className="stack">
                {setup.some((step) => !step.done) && (
                  <section className="card setup">
                    <h2>Set up your term</h2>
                    <ol>
                      {setup.map((step, index) => (
                        <li key={step.type} className={step.done ? 'done' : ''}>
                          <span className="step">{step.done ? <Check size={15} strokeWidth={3} /> : index + 1}</span>
                          <span>{step.label}</span>
                          {!step.done && <button type="button" className="button small" disabled={step.type === 'class' && !setup[0].done} onClick={() => setDialog({ type: step.type })}>Add</button>}
                        </li>
                      ))}
                    </ol>
                  </section>
                )}
                <section className="card">
                  <div className="card-head"><h2>Today’s schedule</h2><Link to="/planner">Open planner</Link></div>
                  <Schedule {...{ minute, subjects }} items={agenda} onAdd={() => setDialog({ type: 'block' })} onEdit={(block) => setDialog({ type: 'block', block })} />
                </section>
                <section className="card">
                  <div className="card-head"><h2>Due this week</h2><Link to="/tasks">All tasks</Link></div>
                  {upcoming.length ? (
                    <ul className="task-list">{upcoming.slice(0, 7).map((task) => <TaskRow key={task.id} task={task} subject={subjects.byId.get(task.subject)} today={today} onOpen={(item) => setDialog({ type: 'task', task: item })} />)}</ul>
                  ) : (
                    <Empty title="Nothing due in the next 7 days">Tasks with a due date show up here.</Empty>
                  )}
                </section>
              </div>
              <div className="stack">
                <ReviewCard decks={decks.items} onStart={() => setDialog({ type: 'review' })} />
                <WeekCard summary={summary.data} subjects={subjects} days={daysFrom(weekStart, 7)} today={today} />
                <section className="card">
                  <div className="card-head"><h2>Exams ahead</h2><Link to="/exams">All exams</Link></div>
                  {nextExams.length ? (
                    <ul className="exam-list">
                      {nextExams.map((exam) => {
                        const days = daysBetween(today, exam.date);
                        const ready = exam.topics.filter((topic) => topic.done).length;
                        const subject = subjects.byId.get(exam.subject);
                        return (
                          <li key={exam.id} style={colorVar(subject)}>
                            <Countdown days={days} />
                            <div>
                              <strong>{exam.title}</strong>
                              <SubjectTag subject={subject} />
                              {exam.topics.length > 0 && <><Progress value={ready / exam.topics.length} label={`${exam.title} revision`} /><small>{ready} of {exam.topics.length} topics ready</small></>}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <Empty title="No exams coming up">Add one to get a countdown and a revision list.</Empty>
                  )}
                </section>
                <RecentNotes {...{ notes: notes.items, subjects }} onAdd={() => addNote({})} />
              </div>
            </div>
            </>
          );
        }}
      </Ready>
      {dialog?.type === 'task' && <TaskForm task={dialog.task} onClose={close} />}
      {dialog?.type === 'subject' && <SubjectForm onClose={close} />}
      {dialog?.type === 'class' && <ClassForm onClose={close} />}
      {dialog?.type === 'review' && <ReviewDialog onClose={close} />}
      {dialog?.type === 'plan' && <AutoPlanDialog onClose={close} />}
      {dialog?.type === 'block' && <BlockForm block={dialog.block} defaults={nextSlot(today, minute)} onClose={close} />}
    </>
  );
}

function ReviewCard({ decks, onStart }) {
  const ready = decks.reduce((sum, deck) => sum + deck.ready, 0);
  return (
    <section className="card review-card">
      <span className="row-icon"><Layers size={20} /></span>
      <div>
        <h2>{ready ? `${ready} ${ready === 1 ? 'flashcard' : 'flashcards'} to review` : 'Flashcards'}</h2>
        <p className="muted">{ready ? `About ${Math.max(1, Math.round(ready / 5))} min` : decks.length ? 'You are up to date today.' : 'Learn terms and formulas a little each day.'}</p>
      </div>
      {ready ? <button type="button" className="button primary" onClick={onStart}>Start</button> : <Link className="button" to="/flashcards">{decks.length ? 'Decks' : 'Make a deck'}</Link>}
    </section>
  );
}

function RecentNotes({ notes, subjects, onAdd }) {
  const recent = [...notes].sort((a, b) => b.pinned - a.pinned || b.updatedAt.localeCompare(a.updatedAt)).slice(0, 3);
  return (
    <section className="card">
      <div className="card-head"><h2>Notes</h2>{recent.length ? <Link to="/notes">All notes</Link> : null}</div>
      {recent.length ? (
        <ul className="deck-lines">{recent.map((note) => <li key={note.id} style={colorVar(subjects.byId.get(note.subject))}><Link to={`/notes?note=${note.id}`}><i /><span>{note.title || 'Untitled note'}</span></Link></li>)}</ul>
      ) : (
        <Empty title="No notes yet" action={<button type="button" className="button" onClick={onAdd}><NotebookPen size={16} /> New note</button>}>Write down what you learn in class.</Empty>
      )}
    </section>
  );
}

function todaysAgenda({ today, subjects, classes, exams, blocks }) {
  return [
    ...classes.items.filter((slot) => slot.weekday === weekdayOf(today)).map((slot) => ({ ...slot, type: 'class', title: subjects.byId.get(slot.subject)?.name })),
    ...exams.items.filter((exam) => exam.date === today && exam.start !== null).map((exam) => ({ ...exam, type: 'exam' })),
    ...blocks.items.map((block) => ({ ...block, type: 'block' })),
  ].sort((a, b) => a.start - b.start);
}

const endOf = (item) => item.end ?? item.start + 60;
const nextIndex = (items, minute) => items.findIndex((item) => !item.done && endOf(item) > minute);

function useStartBlock() {
  const { startFor } = useTimer();
  const navigate = useNavigate();
  return (item) => {
    startFor({ subject: item.subject, task: item.task, block: item.id, label: item.title });
    navigate('/focus');
  };
}

function Hero({ greeting, today, minute, agenda, subjects, studied, goal, onPlan }) {
  const start = useStartBlock();
  const next = agenda[nextIndex(agenda, minute)];
  const subject = next && subjects.byId.get(next.subject);
  return (
    <section className="hero">
      <div className="hero-text">
        <p>{formatDay(today, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <h1>{greeting}</h1>
        <button type="button" className="button hero-plan" onClick={onPlan}><WandSparkles size={17} /> Plan my time</button>
      </div>
      <div className="hero-next">
        {next ? (
          <>
            <p>{next.start <= minute ? 'Happening now' : 'Up next'}</p>
            <strong>{next.title}</strong>
            <span>{next.end ? formatRange(next.start, next.end) : formatTime(next.start)}{next.type === 'block' ? subject && `, ${subject.name}` : next.location && `, ${next.location}`}</span>
            {next.type === 'block' && <button type="button" className="button" onClick={() => start(next)}><Play size={16} /> Start focus</button>}
          </>
        ) : (
          <>
            <p>Up next</p>
            <strong>Nothing else today</strong>
            <span>Start a focus round, or enjoy the free time.</span>
            <Link className="button" to="/focus"><Timer size={16} /> Open timer</Link>
          </>
        )}
      </div>
      <div className="hero-goal">
        <Ring value={studied / goal} size={132} stroke={12} label="Weekly study goal"><b>{Math.round((studied / goal) * 100)}%</b></Ring>
        <p><b>{formatMinutes(studied)}</b>of {formatMinutes(goal)} this week</p>
      </div>
    </section>
  );
}

function Stats({ today, summary, tasks, exam, goal, studyDays }) {
  const focus = summary.totals.filter((row) => row.date === today).reduce((sum, row) => sum + row.minutes, 0);
  const due = tasks.filter((task) => !task.done && task.due === today).length;
  const late = tasks.filter((task) => !task.done && task.due && task.due < today).length;
  const days = exam && daysBetween(today, exam.date);
  const cards = [
    { to: '/focus', icon: Timer, color: 'blue', label: 'Studied today', value: formatMinutes(focus), note: `Aim for ${formatMinutes(Math.round(goal / studyDays))}` },
    { to: '/tasks', icon: CircleCheckBig, color: 'aqua', label: 'Due today', value: due, note: late ? `${late} overdue` : 'Nothing overdue', late: late > 0 },
    { to: '/insights', icon: Flame, color: 'orange', label: 'Study streak', value: `${summary.streak} ${summary.streak === 1 ? 'day' : 'days'}`, note: focus ? 'Today counts' : 'Study today to add one' },
    { to: '/exams', icon: GraduationCap, color: 'magenta', label: 'Next exam', value: exam ? (days === 0 ? 'Today' : `${days} ${days === 1 ? 'day' : 'days'}`) : 'None', note: exam?.title ?? 'Add one to count down' },
  ];
  return (
    <ul className="stats">
      {cards.map(({ to, icon: Icon, color, label, value, note, late: warn }) => (
        <li key={label}>
          <Link to={to} className="card" style={{ '--subject': `var(--c-${color})` }}>
            <span className="stat-icon"><Icon size={20} /></span>
            <span className="stat-label">{label}</span>
            <strong>{value}</strong>
            <small className={warn ? 'late' : ''}>{note}</small>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Schedule({ items, minute, subjects, onAdd, onEdit }) {
  const toggle = useToggle('blocks');
  const start = useStartBlock();

  if (!items.length) {
    return <Empty icon={CalendarPlus} title="Today is open" action={<button type="button" className="button" onClick={onAdd}><Plus size={16} /> Add a study block</button>}>Plan one focused hour and it will show here.</Empty>;
  }
  const next = nextIndex(items, minute);
  return (
    <ol className="schedule">
      {items.map((item, index) => {
        const live = item.start <= minute;
        const past = endOf(item) <= minute;
        return (
          <li key={item.id} className={`${past ? 'past' : ''} ${item.done ? 'done' : ''}`} style={colorVar(subjects.byId.get(item.subject))}>
            <time>{formatTime(item.start)}{item.end && <span>{formatTime(item.end)}</span>}</time>
            <div className="schedule-item">
              <div>
                {item.type === 'block' ? <button type="button" className="link-title" onClick={() => onEdit(item)}>{item.title}</button> : <strong>{item.title}</strong>}
                <span className="schedule-meta">
                  {index === next && <em>{live ? 'Now' : 'Next'}</em>}
                  {item.type === 'class' ? 'Class' : item.type === 'exam' ? 'Exam' : subjects.byId.get(item.subject)?.name ?? 'Study'}
                  {item.location && <span><MapPin size={13} /> {item.location}</span>}
                </span>
              </div>
              {item.type === 'block' && (
                <div className="schedule-actions">
                  {!item.done && (
                    <button type="button" className="icon-button" aria-label={`Start timer for ${item.title}`} title="Start focus timer" onClick={() => start(item)}>
                      <Play size={17} />
                    </button>
                  )}
                  <Tick checked={item.done} label={`Done: ${item.title}`} onChange={(done) => toggle.mutate({ id: item.id, done })} />
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

// Study time for each day of this week, with the total per subject below.
function WeekCard({ summary, subjects, days, today }) {
  const sum = (rows) => rows.reduce((total, row) => total + row.minutes, 0);
  const order = (id) => (id ? COLORS.indexOf(subjects.byId.get(id)?.color) : 99);
  const ids = [...new Set(summary.totals.map((row) => row.subject))].sort((a, b) => order(a) - order(b));
  const top = Math.max(60, ...days.map((day) => sum(summary.totals.filter((row) => row.date === day))));
  return (
    <section className="card week-card">
      <div className="card-head"><h2>This week</h2><Link to="/insights">Insights</Link></div>
      <ol className="week-days">
        {days.map((day) => {
          const rows = summary.totals.filter((row) => row.date === day);
          const text = `${formatDay(day, { weekday: 'long' })}: ${formatMinutes(sum(rows))}`;
          return (
            <li key={day} className={day === today ? 'today' : ''} title={text}>
              <div role="img" aria-label={text}>
                {ids.map((id) => ({ id, minutes: sum(rows.filter((row) => row.subject === id)) })).filter((part) => part.minutes).map((part) => (
                  <span key={part.id ?? 'none'} style={{ ...colorVar(subjects.byId.get(part.id)), height: `${(part.minutes / top) * 100}%` }} />
                ))}
              </div>
              <b aria-hidden="true">{formatDay(day, { weekday: 'narrow' })}</b>
            </li>
          );
        })}
      </ol>
      {ids.length > 0 ? (
        <ul className="week-parts">
          {ids.map((id) => <li key={id ?? 'none'} style={colorVar(subjects.byId.get(id))}><i />{subjects.byId.get(id)?.name ?? 'No subject'}<b>{formatMinutes(sum(summary.totals.filter((row) => row.subject === id)))}</b></li>)}
        </ul>
      ) : <p className="muted">Finish a focus round to see it here.</p>}
    </section>
  );
}
