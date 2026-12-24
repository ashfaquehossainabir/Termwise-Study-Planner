import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Clock, Layers, Pencil, Play, Plus } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useTimer } from '../context/TimerContext.jsx';
import { useAddNote, useClasses, useDecks, useExams, useNotes, useSubjects, useSummary, useTasks } from '../lib/data.js';
import { addDays, daysBetween, formatDay, formatMinutes, formatRange, startOfWeek, useNow, WEEKDAYS } from '../lib/dates.js';
import { gradeStatus } from '../lib/grades.js';
import { BackLink, colorVar, Countdown, Empty, PageHead, Ready, Ring } from '../components/ui.jsx';
import TaskRow from '../components/TaskRow.jsx';
import TaskForm from '../forms/TaskForm.jsx';
import ExamForm from '../forms/ExamForm.jsx';
import ClassForm from '../forms/ClassForm.jsx';
import DeckForm from '../forms/DeckForm.jsx';
import SubjectForm from '../forms/SubjectForm.jsx';

// A card with a title and an add button. Shows a short line while it is empty.
function Part({ title, add, onAdd, empty, count, children }) {
  return (
    <section className="card part">
      <div className="card-head"><h2>{title}</h2><button type="button" className="text-button" onClick={onAdd}><Plus size={16} /> {add}</button></div>
      {count ? children : <p className="muted">{empty}</p>}
    </section>
  );
}

// Everything about one subject on one page.
export default function Subject() {
  const { id } = useParams();
  const { user } = useAuth();
  const { today } = useNow();
  const navigate = useNavigate();
  const { startFor } = useTimer();
  const addNote = useAddNote();
  const weekStart = startOfWeek(today, user.settings.weekStartsOn);
  const subjects = useSubjects();
  const classes = useClasses();
  const tasks = useTasks();
  const exams = useExams();
  const notes = useNotes();
  const decks = useDecks(today);
  const summary = useSummary(weekStart, addDays(weekStart, 6), today);
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const subject = subjects.byId.get(id);
  const mine = (list) => list.items.filter((item) => item.subject === id);
  const defaults = { subject: id };
  const fromWeekStart = (slot) => ((slot.weekday - user.settings.weekStartsOn + 7) % 7) * 1440 + slot.start;

  return (
    <div style={colorVar(subject)}>
      <BackLink to="/subjects">All subjects</BackLink>
      <Ready queries={[subjects, classes, tasks, exams, notes, decks, summary]}>
        {() => {
          if (!subject) return <section className="card"><Empty title="This subject no longer exists" action={<Link className="button primary" to="/subjects">See all subjects</Link>} /></section>;
          const minutes = summary.data.totals.filter((row) => row.subject === id).reduce((sum, row) => sum + row.minutes, 0);
          const goal = subject.weeklyTargetMinutes;
          const open = mine(tasks).filter((task) => !task.done).sort((a, b) => (a.due ?? '9').localeCompare(b.due ?? '9'));
          const slots = mine(classes).sort((a, b) => fromWeekStart(a) - fromWeekStart(b));
          const subjectExams = mine(exams);
          const subjectNotes = mine(notes).sort((a, b) => b.pinned - a.pinned || b.updatedAt.localeCompare(a.updatedAt));
          const subjectDecks = mine(decks);
          const grade = gradeStatus(subject, exams.items);
          return (
            <>
              <div className="subject-hero">
                <PageHead title={subject.name} sub={[subject.code, subject.teacher].filter(Boolean).join(', ')}>
                  <button type="button" className="icon-button outlined" aria-label={`Edit ${subject.name}`} title="Edit subject" onClick={() => setDialog({ type: 'subject' })}><Pencil size={17} /></button>
                  <button type="button" className="button primary" onClick={() => { startFor({ subject: id, label: subject.name }); navigate('/focus'); }}><Play size={17} /> Start focus</button>
                </PageHead>
                <div className="subject-stats">
                  {goal > 0 && <Ring value={minutes / goal} size={58} stroke={7} label="Weekly study goal">{Math.round((minutes / goal) * 100)}%</Ring>}
                  <dl>
                    <div><dt>Studied this week</dt><dd>{formatMinutes(minutes)}{goal > 0 && <small> of {formatMinutes(goal)}</small>}</dd></div>
                    <div><dt>Open tasks</dt><dd>{open.length}</dd></div>
                    <div><dt>Current grade</dt><dd>{grade.current === null ? 'No scores' : `${grade.current.toFixed(1)}%`}</dd></div>
                  </dl>
                </div>
              </div>
              <div className="dashboard">
                <div className="stack">
                  <Part title="Tasks" add="Add task" onAdd={() => setDialog({ type: 'task' })} count={open.length} empty="Nothing to hand in right now.">
                    <ul className="task-list">{open.map((task) => <TaskRow key={task.id} task={task} subject={null} today={today} onOpen={(item) => setDialog({ type: 'task', item })} />)}</ul>
                  </Part>
                  <Part title="Notes" add="New note" onAdd={() => addNote(defaults)} count={subjectNotes.length} empty="Your class notes for this subject will show here.">
                    <ul className="note-tiles">
                      {subjectNotes.slice(0, 6).map((note) => <li key={note.id}><Link to={`/notes?note=${note.id}`}><strong>{note.title || 'Untitled note'}</strong><span>{note.body.trim().slice(0, 160) || 'Nothing written yet'}</span></Link></li>)}
                    </ul>
                  </Part>
                </div>
                <div className="stack">
                  <Part title="Exams and results" add="Add exam" onAdd={() => setDialog({ type: 'exam' })} count={subjectExams.length} empty="No exams added yet.">
                    <ul className="exam-lines">
                      {subjectExams.map((exam) => (
                        <li key={exam.id}>
                          <button type="button" onClick={() => setDialog({ type: 'exam', item: exam })}>
                            {exam.score === null && exam.date >= today ? <Countdown days={daysBetween(today, exam.date)} /> : <span className="countdown past"><b>{exam.score === null ? '–' : Math.round(exam.score)}</b>{exam.score === null ? 'no score' : '%'}</span>}
                            <span><strong>{exam.title}</strong><small>{formatDay(exam.date)}{exam.topics.length > 0 && `, ${exam.topics.filter((topic) => topic.done).length} of ${exam.topics.length} topics ready`}</small></span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    {grade.tone !== 'muted' || grade.current !== null ? <p className={`grade-note ${grade.tone}`}>{grade.message}</p> : null}
                  </Part>
                  <Part title="Flashcards" add="Add deck" onAdd={() => setDialog({ type: 'deck' })} count={subjectDecks.length} empty="Make a deck for terms, formulas or dates.">
                    <ul className="deck-lines">{subjectDecks.map((deck) => <li key={deck.id}><Link to={`/flashcards/${deck.id}`}><Layers size={17} /><span>{deck.name}</span><small className={deck.ready ? 'ready' : ''}>{deck.ready ? `${deck.ready} ready` : `${deck.cards} ${deck.cards === 1 ? 'card' : 'cards'}`}</small></Link></li>)}</ul>
                  </Part>
                  <Part title="Class times" add="Add class" onAdd={() => setDialog({ type: 'class' })} count={slots.length} empty="Weekly classes show up in your planner.">
                    <ul className="slots">{slots.map((slot) => <li key={slot.id}><button type="button" onClick={() => setDialog({ type: 'class', item: slot })}><Clock size={14} /><b>{WEEKDAYS[slot.weekday].slice(0, 3)}</b><time>{formatRange(slot.start, slot.end)}</time><span>{slot.location}</span></button></li>)}</ul>
                  </Part>
                </div>
              </div>
            </>
          );
        }}
      </Ready>
      {dialog?.type === 'task' && <TaskForm task={dialog.item} defaults={defaults} onClose={close} />}
      {dialog?.type === 'exam' && <ExamForm exam={dialog.item} defaults={defaults} onClose={close} />}
      {dialog?.type === 'class' && <ClassForm slot={dialog.item} defaults={defaults} onClose={close} />}
      {dialog?.type === 'deck' && <DeckForm defaults={defaults} onClose={close} />}
      {dialog?.type === 'subject' && subject && <SubjectForm subject={subject} onClose={close} />}
    </div>
  );
}
